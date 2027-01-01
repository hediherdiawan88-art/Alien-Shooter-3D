"""Create four self-contained, artist-textured fictional game props.
Usage: python tools/extract-psx-mutants.py characters_psx.glb
Original mesh, atlas and authored A-pose by Elbolillo (CC BY 4.0).
New morph targets are approximate cosmetic locomotion poses, not source rig.
"""
import copy
import json
import math
from pathlib import Path
import struct
import sys

SOURCE = 'https://sketchfab.com/3d-models/characters-psx-d940162487c3493b9e203d624fdd763a'
MODELS = {
    'rotwalker': 'Character_Monster_01',
    'bonewraith': 'Character_Monster_02',
    'shade': 'Character_Monster_03',
    'maw': 'Character_Monster_04',
}

def smooth(a, b, v):
    t = max(0, min(1, (v-a)/(b-a)))
    return t*t*(3-2*t)

def rx(p, theta):
    x,y,z=p
    c,s=math.cos(theta),math.sin(theta)
    return x,y*c-z*s,y*s+z*c

def rz(p, theta):
    x,y,z=p
    c,s=math.cos(theta),math.sin(theta)
    return x*c-y*s,x*s+y*c,z

def mix(p,q,w): return tuple(x+(y-x)*w for x,y in zip(p,q))
def sub(p,q): return tuple(x-y for x,y in zip(p,q))
def add(p,q): return tuple(x+y for x,y in zip(p,q))

def pose(p, n, height, bottom, action, wide):
    x,y,z = p
    yy=(y-bottom)/height
    xx=abs(x)/height
    side=1 if x>=0 else -1
    # Smooth masks retain pelvis, shoulders and torso continuity.
    leg=(1-smooth(.43,.55,yy))*smooth(.008,.04,xx)
    arm=smooth(.085,.145,xx)*smooth(.29,.38,yy)*(1-smooth(.74,.82,yy))
    # Local mesh is authored A-pose; arms on wider monsters rest angled out.
    # Only change distal limbs, never edit face or torso texture/geometry.
    if action=='lunge':
        la=-side*.12
        aa=-.56
        roll=-side*(.32 if wide else .10)
    else:
        step=1 if action=='strideLeft' else -1
        la=step*side*.38
        aa=-step*side*.34
        roll=-side*(.24 if wide else .04)
    hip=(side*height*.052,bottom+.51*height,0)
    shoulder=(side*height*.104,bottom+.77*height,0)
    pp=mix(p,add(rx(sub(p,hip),la),hip),leg)
    nn=mix(n,rx(n,la),leg)
    armpos=add(rx(rz(sub(p,shoulder),roll),aa),shoulder)
    armnorm=rx(rz(n,roll),aa)
    pp=mix(pp,armpos,arm)
    nn=mix(nn,armnorm,arm)
    norm=math.sqrt(sum(v*v for v in nn)) or 1
    return pp, tuple(v/norm for v in nn)

def extract(data, doc, name, label, destination):
    mesh = next(m for m in doc['meshes'] if m['name'].startswith(name+'_') and m['name'].endswith('_0') and m['name']==f'{name}_{name}_0')
    pr=mesh['primitives'][0]
    output=bytearray()
    views=[];accessors=[]
    def write_view(value,target=None):
        output.extend(b'\0'*(-len(output)%4))
        index=len(views)
        v={'buffer':0,'byteOffset':len(output),'byteLength':len(value)}
        if target:v['target']=target
        views.append(v);output.extend(value);return index
    def source_view(i):
        v=doc['bufferViews'][i];start=v.get('byteOffset',0)
        return data[start:start+v['byteLength']]
    def read_accessor(i):
        a=doc['accessors'][i];fmt={5126:'f',5123:'H',5125:'I',5121:'B'}[a['componentType']]
        count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        sz=struct.calcsize('<'+fmt*count)
        v=doc['bufferViews'][a['bufferView']]
        start=v.get('byteOffset',0)+a.get('byteOffset',0)
        stride=v.get('byteStride',sz)
        return [struct.unpack_from('<'+fmt*count,data,start+j*stride) for j in range(a['count'])]
    def write_accessor(values,component_type,kind,target=34962):
        flat=[x for v in values for x in v]
        fmt={5126:'f',5123:'H',5125:'I',5121:'B'}[component_type]
        raw=struct.pack('<'+fmt*len(flat),*flat)
        i=len(accessors)
        accessors.append({'bufferView':write_view(raw,target),'componentType':component_type,'count':len(values),'type':kind,'min':[min(v[i] for v in values) for i in range(len(values[0]))],'max':[max(v[i] for v in values) for i in range(len(values[0]))]})
        return i
    # Cyclic XYZ permutation preserves handedness; source +X forward, +Z up.
    do_axis=lambda q:(q[1],q[2],q[0])
    positions=[do_axis(x) for x in read_accessor(pr['attributes']['POSITION'])]
    normals=[do_axis(x) for x in read_accessor(pr['attributes']['NORMAL'])]
    bottom=min(p[1] for p in positions);height=max(p[1] for p in positions)-bottom
    uv=read_accessor(pr['attributes']['TEXCOORD_0'])
    attributes={'POSITION':write_accessor(positions,5126,'VEC3'),'NORMAL':write_accessor(normals,5126,'VEC3'),'TEXCOORD_0':write_accessor(uv,5126,'VEC2')}
    inds=read_accessor(pr['indices'])
    indices=write_accessor(inds,5123 if len(positions)<65536 else 5125,'SCALAR',34963)
    targets=[]
    for action in ('strideLeft','strideRight','lunge'):
        pp,nn=zip(*[pose(p,n,height,bottom,action,label in ('shade','maw')) for p,n in zip(positions,normals)])
        targets.append({'POSITION':write_accessor([sub(p,q) for p,q in zip(pp,positions)],5126,'VEC3'),'NORMAL':write_accessor([sub(n,q) for n,q in zip(nn,normals)],5126,'VEC3')})
    material=copy.deepcopy(doc['materials'][pr['material']])
    tex=copy.deepcopy(doc['textures'][material['pbrMetallicRoughness']['baseColorTexture']['index']])
    image=copy.deepcopy(doc['images'][tex['source']])
    image['bufferView']=write_view(source_view(image['bufferView']))
    sampler=doc['samplers'][tex.get('sampler',0)]
    tex['source']=0;tex['sampler']=0
    material['pbrMetallicRoughness']['baseColorTexture']['index']=0
    output.extend(b'\0'*(-len(output)%4))
    gltf={
      'asset':{'version':'2.0','generator':'Sector Zero PSX Extractor','extras':{'author':'Elbolillo','source':SOURCE,'license':'CC-BY-4.0','title':'Characters_psx','changes':'Separated and reoriented one mesh, added cosmetic morph poses; original atlas preserved.'}},
      'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'name':label,'mesh':0}],
      'meshes':[{'name':name,'weights':[0,0,0],'extras':{'targetNames':['strideLeft','strideRight','lunge']},'primitives':[{'attributes':attributes,'indices':indices,'material':0,'mode':4,'targets':targets}]}],
      'materials':[material],'samplers':[sampler],'images':[image],'textures':[tex],
      'bufferViews':views,'accessors':accessors,'buffers':[{'byteLength':len(output)}]}
    encoded=json.dumps(gltf,separators=(',',':')).encode();encoded+=b' '*(-len(encoded)%4)
    size=12+8+len(encoded)+8+len(output)
    destination.write_bytes(struct.pack('<4sII',b'glTF',2,size)+struct.pack('<II',len(encoded),0x4e4f534a)+encoded+struct.pack('<II',len(output),0x004e4942)+output)
    print(label,len(positions),len(inds)//3,size)

if __name__=='__main__':
    source=Path(sys.argv[1])
    with source.open('rb') as f:
        assert struct.unpack('<4sII',f.read(12))[:2]==(b'glTF',2)
        n,t=struct.unpack('<II',f.read(8));assert t==0x4e4f534a;doc=json.loads(f.read(n))
        n,t=struct.unpack('<II',f.read(8));assert t==0x004e4942;data=f.read(n)
    assert doc['asset']['extras']['source']==SOURCE
    out=Path(__file__).resolve().parent.parent/'public/models/psx-mutants'
    out.mkdir(parents=True,exist_ok=True)
    for label,name in MODELS.items(): extract(data,doc,name,label,out/(label+'.glb'))
