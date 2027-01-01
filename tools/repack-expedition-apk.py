#!/usr/bin/env python3
"""Repackage an authorized previous APK wrapper after a web-only source update.
Preserves the native dex/resources and updates only its version fields + web bundle.
Signing and certificate verification happen separately with the existing owner key.
"""
import argparse, pathlib, struct, zipfile, re
p=argparse.ArgumentParser()
p.add_argument('base',type=pathlib.Path)
p.add_argument('dist',type=pathlib.Path)
p.add_argument('output',type=pathlib.Path)
a=p.parse_args()
old_name='0.11.3-vista-3d'
new_name='0.12.3-fpsscope'
assert len(old_name)==len(new_name)

def manifest_version(data):
    b=bytearray(data)
    assert struct.unpack_from('<H',b,0)[0]==0x0003
    resource_ids=[]; manifest_count=0; code_patched=0
    o=8
    while o<len(b):
        typ,hs,size=struct.unpack_from('<HHI',b,o)
        assert hs>=8 and size>=hs and o+size<=len(b)
        if typ==0x0180:
            resource_ids=list(struct.unpack_from('<'+'I'*((size-hs)//4),b,o+hs))
        elif typ==0x0102:
            _,name,attrstart,attrsize,count,_,_,_=struct.unpack_from('<IIHHHHHH',b,o+hs)
            if manifest_count==0:
                assert attrsize==20 and resource_ids
                for i in range(count):
                    at=o+hs+attrstart+i*attrsize
                    ns,n,raw,typed_size,z,typdata,val=struct.unpack_from('<IIIHBBI',b,at)
                    if n<len(resource_ids) and resource_ids[n]==0x0101021b:
                        assert typed_size==8 and typdata in (0x10,0x11) and val==16
                        struct.pack_into('<I',b,at+16,20)
                        code_patched+=1
            manifest_count+=1
        o+=size
    assert code_patched==1 and o==len(b)
    old=old_name.encode('utf-16le');new=new_name.encode('utf-16le')
    assert b.count(old)==1
    return bytes(b).replace(old,new,1)

with zipfile.ZipFile(a.base) as source, zipfile.ZipFile(a.output,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as out:
    for info in source.infolist():
        n=info.filename
        if n.startswith('assets/web/') or n.upper().startswith('META-INF/'):
            continue
        data=source.read(n)
        if n=='AndroidManifest.xml':data=manifest_version(data)
        out.writestr(info,data)
    for f in sorted(a.dist.rglob('*')):
        if not f.is_file():continue
        rel=f.relative_to(a.dist).as_posix()
        data=f.read_bytes()
        if rel=='index.html':
            text=data.decode()
            text=re.sub(r'<link\b[^>]*https://fonts\.(?:googleapis|gstatic)\.com[^>]*>','',text,flags=re.S)
            data=text.encode()
        info=zipfile.ZipInfo('assets/web/'+rel)
        info.compress_type=zipfile.ZIP_DEFLATED
        out.writestr(info,data)
print('Native wrapper preserved; web assets and version replaced.')
