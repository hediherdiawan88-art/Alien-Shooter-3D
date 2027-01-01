"""Blender 4.3: selected user-provided Characters_psx CC BY 4.0 meshes.
Blender --background --python scripts/prepare-psx-civilians.py -- input.glb output_dir
Adds original simple humanoid skin and three looping actions; no original animations exist.
"""
import bpy, sys, math, os
from mathutils import Vector, Matrix
src,out=sys.argv[sys.argv.index('--')+1:];os.makedirs(out,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
choices={
 'civilian-a':'Character_01_Character_01_0','civilian-b':'Character_02_Character_02_0',
 'civilian-c':'Character_Female_02_Character_Female_02_0','civilian-d':'Character_12_Character_12_0',
 'doctor-a':'Character_25_Doctor_Character_25_Doctor_0','doctor-b':'Character_24_Female_Doctor_Character_24_Female_Doctor_0',
 'rescuer-a':'Character_23_Firefighter_Character_23_Firefighter_0','rescuer-b':'Character_21_Female_Firefighter_Character_21_Female_Firefighter'}
objects={o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
def smooth(x): return max(0,min(1,x))
for name,key in choices.items():
 orig=objects[key];mesh=orig.data.copy();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o)
 points=[orig.matrix_world@v.co for v in mesh.vertices];lo=min(v.z for v in points);hi=max(v.z for v in points)
 cx=(max(v.x for v in points)+min(v.x for v in points))/2;cy=(max(v.y for v in points)+min(v.y for v in points))/2
 scale=2.05/(hi-lo)
 for v,p in zip(mesh.vertices,points):v.co=((p.y-cy)*scale,-(p.x-cx)*scale,(p.z-lo)*scale)
 w=max(abs(v.co.x) for v in mesh.vertices); wide=max(.33,w*.85)
 arm=bpy.data.armatures.new(name+'_rig');rig=bpy.data.objects.new(name+'_rig',arm);bpy.context.collection.objects.link(rig)
 bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
 defs={}
 def bone(n,h,t,parent=None):
  b=arm.edit_bones.new(n);b.head=h;b.tail=t
  if parent:b.parent=arm.edit_bones[parent]
  defs[n]=(Vector(h),Vector(t));return b
 bone('hips',(0,0,1.02),(0,0,1.18));bone('spine',(0,0,1.18),(0,0,1.67),'hips');bone('head',(0,0,1.67),(0,0,2.02),'spine')
 for side,sg in [('L',1),('R',-1)]:
  bone('thigh'+side,(sg*.11,0,1.03),(sg*.15,0,.57),'hips')
  bone('shin'+side,(sg*.15,0,.57),(sg*.16,0,.10),'thigh'+side)
  bone('foot'+side,(sg*.16,0,.10),(sg*.16,-.13,.05),'shin'+side)
  bone('upper'+side,(sg*.19,0,1.63),(sg*wide*.68,-.01,1.33),'spine')
  bone('fore'+side,(sg*wide*.68,-.01,1.33),(sg*wide,-.035,1.10),'upper'+side)
 bpy.ops.object.mode_set(mode='OBJECT')
 groups={n:o.vertex_groups.new(name=n) for n in defs}
 for v in mesh.vertices:
  x,y,z=v.co;side='L' if x>=0 else 'R';ax=abs(x)
  # Anatomical regions prevent left/right cross-weighting at duplicated UV vertices.
  if z<1.00:
   if z<.15: pairs=[('foot'+side,1)]
   elif z<.48:pairs=[('shin'+side,1)]
   elif z<.68:
    t=smooth((z-.48)/.20);pairs=[('shin'+side,1-t),('thigh'+side,t)]
   else:
    t=smooth((z-.91)/.09);pairs=[('thigh'+side,1-t),('hips',t)]
  elif z>1.77:pairs=[('head',1)]
  elif ax>max(.245,wide*.47) and z<1.69:
   t=smooth((z-1.19)/.28);pairs=[('fore'+side,1-t),('upper'+side,t)]
   fade=smooth((ax-max(.20,wide*.38))/.095)
   pairs=[(n,wt*fade) for n,wt in pairs]+[('spine',1-fade)]
  else:
   t=smooth((z-1.15)/.23);pairs=[('hips',1-t),('spine',t)]
  for n,a in pairs:
   if a>1e-5: groups[n].add([v.index],a,'REPLACE')
 o.parent=rig;m=o.modifiers.new('Actor skin','ARMATURE');m.object=rig
 # Cache actions as NLA tracks so Three GLTFLoader has named animation clips.
 rig.animation_data_create();bpy.context.scene.render.fps=24
 for action,amp,armamp,bob,count in [('Idle',0,.03,.008,48),('Walk',.42,.25,.03,28),('Run',.74,.44,.055,20)]:
  a=bpy.data.actions.new(action);rig.animation_data.action=a
  for frame in range(0,count+1,2):
   phase=frame/count*2*math.pi
   for p in rig.pose.bones:p.rotation_mode='XYZ';p.rotation_euler=(0,0,0)
   for side,sg in [('L',1),('R',-1)]:
    wave=math.sin(phase)*sg
    rig.pose.bones['thigh'+side].rotation_euler.x=amp*wave
    rig.pose.bones['shin'+side].rotation_euler.x=-max(0,wave)*amp*.85
    rig.pose.bones['foot'+side].rotation_euler.x=amp*.18*wave
    rig.pose.bones['upper'+side].rotation_euler.x=-armamp*wave
    rig.pose.bones['fore'+side].rotation_euler.x=-armamp*.35
   rig.pose.bones['spine'].rotation_euler.x=.08 if action=='Run' else .02*math.sin(phase)
   rig.pose.bones['head'].rotation_euler.z=.026*math.sin(phase)
   rig.pose.bones['hips'].location=(0,bob*math.sin(phase*2),0)
   for p in rig.pose.bones:p.keyframe_insert(data_path='rotation_euler',frame=frame,group=p.name)
   rig.pose.bones['hips'].keyframe_insert(data_path='location',frame=frame)
  rig.animation_data.action=None;track=rig.animation_data.nla_tracks.new();track.name=action;track.strips.new(action,0,a)
  track.mute=True
 for tr in rig.animation_data.nla_tracks:tr.mute=False
 # Reset pose before export; glTF exports independent NLA tracks.
 for p in rig.pose.bones:p.rotation_euler=(0,0,0);p.location=(0,0,0)
 for mat in mesh.materials:
  if not mat or not mat.use_nodes:continue
  for node in mat.node_tree.nodes:
   if node.type=='TEX_IMAGE' and node.image:
    im=node.image
    if max(im.size)>512:
     r=512/max(im.size);im.scale(max(1,round(im.size[0]*r)),max(1,round(im.size[1]*r)));im.pack()
 bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);o.select_set(True);bpy.context.view_layer.objects.active=rig
 bpy.ops.export_scene.gltf(filepath=os.path.join(out,name+'.glb'),use_selection=True,export_format='GLB',export_animations=True,export_animation_mode='NLA_TRACKS',export_skins=True,export_image_format='AUTO',export_yup=True)
 bpy.data.objects.remove(o,do_unlink=True);bpy.data.objects.remove(rig,do_unlink=True)
 print('DONE',name)
