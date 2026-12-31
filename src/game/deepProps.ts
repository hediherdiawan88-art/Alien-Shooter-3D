import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Visual-only environmental props. Colliders are owned by the enclosing game level. */
export type DeepPropKind='covered_car'|'plastic_crate_02'|'utility_box_01'|'barrel_03'|'hand_truck'|'chemistry_set'|'concrete_road_barrier_02';
export interface DeepPropPlacement {x:number;y:number;z:number;width:number;height:number;depth:number;yaw?:number}
const loader=new GLTFLoader();
const pending=new Map<DeepPropKind,Promise<THREE.Group>>();
const ready=new Map<DeepPropKind,THREE.Group>();
const templates=new Map<string,THREE.Group>();

function load(kind:DeepPropKind):Promise<THREE.Group>{
 let p=pending.get(kind);
 if(!p){
  p=loader.loadAsync('/models/deep-sector/'+kind+'.glb').then(g=>{
   const group=g.scene;
   group.traverse(child=>{if((child as THREE.Mesh).isMesh){child.castShadow=true;child.receiveShadow=true}});
   ready.set(kind,group);
   return group;
  }).catch(e=>{pending.delete(kind);throw e});
  pending.set(kind,p);
 }
 return p;
}
/** Keep the model's original proportions; fit and root it on the floor. */
export function fitDeepProp(model:THREE.Object3D,width:number,height:number,depth:number):THREE.Group{
 const wrapper=new THREE.Group(),pivot=new THREE.Group();
 wrapper.add(pivot);pivot.add(model);
 const b=new THREE.Box3().setFromObject(pivot),s=b.getSize(new THREE.Vector3());
 if(![s.x,s.y,s.z,width,height,depth].every(n=>Number.isFinite(n)&&n>0))return wrapper;
 // GLTF artist models may be X-long or Z-long. Rotate to match the allocated footprint.
 if(Math.abs(s.x-s.z)>.05 && (s.x>s.z)!==(width>depth))pivot.rotation.y=Math.PI/2;
 pivot.updateMatrixWorld(true);
 const oriented=new THREE.Box3().setFromObject(pivot),size=oriented.getSize(new THREE.Vector3());
 pivot.scale.setScalar(Math.min(width/size.x,height/size.y,depth/size.z));
 pivot.updateMatrixWorld(true);
 const fit=new THREE.Box3().setFromObject(pivot),center=fit.getCenter(new THREE.Vector3());
 pivot.position.set(-center.x,-fit.min.y,-center.z);
 return wrapper;
}
function template(kind:DeepPropKind,src:THREE.Group,p:DeepPropPlacement){
 const key=[kind,p.width,p.height,p.depth].join(':');
 if(!templates.has(key)){
  const fitted=fitDeepProp(src.clone(true),p.width,p.height,p.depth);
  fitted.traverse(child=>{child.userData.deepShared=true});
  templates.set(key,fitted);
 }
 return templates.get(key)!.clone(true);
}
function fallback(kind:DeepPropKind,p:DeepPropPlacement){
 const geometry=kind==='barrel_03'?new THREE.CylinderGeometry(Math.min(p.width,p.depth)*.46,Math.min(p.width,p.depth)*.46,p.height,10):new THREE.BoxGeometry(p.width*.9,p.height*.9,p.depth*.9);
 const material=new THREE.MeshStandardMaterial({color:kind==='barrel_03'?'#455b66':'#434a4d',roughness:.88,metalness:.16});
 const m=new THREE.Mesh(geometry,material);m.position.y=p.height*.5;m.castShadow=true;m.receiveShadow=true;return m;
}
/** Add an offline GLB with cached instances and a temporary silhouette while it loads.
 * Dimensions are local-axis limits; position is the floor contact, not centre of bounds.
 * A failed load retains the temporary silhouette. No level or combat logic is changed.
 */
export function addDeepProp(parent:THREE.Object3D,kind:DeepPropKind,p:DeepPropPlacement):THREE.Group{
 const root=new THREE.Group();root.name='deep-prop:'+kind;
 root.userData.deepAsset=kind;root.position.set(p.x,p.y,p.z);root.rotation.y=p.yaw??0;
 parent.add(root);
 const cached=ready.get(kind);
 if(cached){root.add(template(kind,cached,p));return root}
 const m=fallback(kind,p);root.add(m);
 void load(kind).then(src=>{
  if(!root.parent||root.userData.deepDisposed)return;
  root.remove(m);m.geometry.dispose();m.material.dispose();
  root.add(template(kind,src,p));
 }).catch(()=>{/* preserve a visible offline fallback */});
 return root;
}

/** Release a prop instance without disposing cached artist resources.
 * Generic world traversal may dispose normal meshes, but MUST skip
 * child.userData.deepShared. Mark root deepDisposed before removing world.
 */
export function disposeDeepProp(root:THREE.Object3D){
 root.userData.deepDisposed=true;
 root.traverse(child=>{
  const mesh=child as THREE.Mesh;
  if(!mesh.isMesh||mesh.userData.deepShared)return;
  mesh.geometry.dispose();
  for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material])mat.dispose();
 });
 root.removeFromParent();
}
/** Bounded deterministic monitor flicker. Random changes are deliberately gentle
 * (rare status transitions at 1.6–6s intervals, rather than rapid flashing).
 */
export function makeScreenClock(seed:number){
 let state=(Math.trunc(seed)>>>0)||1,timer=0,elapsed=0,target=.85,level=.85,palette=0;
 const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 return {step(seconds:number,powered=true){
  const dt=Math.max(0,Math.min(.25,Number.isFinite(seconds)?seconds:0));
  elapsed+=dt;timer-=dt;
  if(timer<=0){timer=1.6+random()*4.4;palette=Math.floor(random()*3);target=random()<.15?.12:.65+random()*.35}
  const goal=powered?target*(.98+.02*Math.sin(elapsed*3.2+seed)):.025;
  level+=(goal-level)*Math.min(1,dt*6);
  return {level:Math.max(.025,Math.min(1,level)),palette};
 }};
}
const displayMaps:THREE.CanvasTexture[]=[];
function displayMap(variant:number):THREE.CanvasTexture|null{
 if(typeof document==='undefined')return null;
 const key=variant%3;
 if(displayMaps[key])return displayMaps[key];
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 ctx.fillStyle='#111d21';ctx.fillRect(0,0,256,128);
 ctx.strokeStyle='#304149';ctx.lineWidth=1;
 for(let x=8;x<250;x+=14){ctx.beginPath();ctx.moveTo(x,22);ctx.lineTo(x,115);ctx.stroke()}
 for(let y=22;y<116;y+=13){ctx.beginPath();ctx.moveTo(7,y);ctx.lineTo(248,y);ctx.stroke()}
 ctx.fillStyle='#ddf9ee';ctx.font='bold 10px monospace';ctx.fillText(['SECTOR-0 :: BIOS','BUNKER :: TELEMETRY','LAB :: AIR SYSTEM'][key],8,15);
 ctx.strokeStyle='#f0fdf4';ctx.lineWidth=2;
 ctx.beginPath();for(let x=8;x<176;x+=3){
  const y=74+Math.sin(x*.12+key)*11+Math.cos(x*.29+key)*7+Math.sin(x*.53)*3;
  if(x===8)ctx.moveTo(x,y);else ctx.lineTo(x,y)
 }ctx.stroke();
 ctx.fillStyle='#b0decf';
 for(let row=0;row<6;row++){const w=14+((row*19+key*11)%31);ctx.fillRect(198,32+row*12,w,5)}
 ctx.font='8px monospace';ctx.fillText(['0125 / NOMINAL','ROOM 04 / SCAN','SYS / LOCAL LINK'][key],8,122);
 ctx.fillStyle='rgba(0,0,0,0.15)';for(let y=0;y<128;y+=3)ctx.fillRect(0,y,256,1);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.name='DeepSectorMonitor:'+key;
 displayMaps[key]=tex;return tex;
}
const screenColors=[0x45f6cf,0x56acff,0xffb956];
export interface DeepScreen {group:THREE.Group;update(dt:number,powered?:boolean):void;dispose():void}
/** Wall-mounted monitor; local +Z is front, origin is centre of its face. */
export function makeDeepScreen({width,height,seed=1}:{width:number;height:number;seed?:number}):DeepScreen {
 const group=new THREE.Group();group.name='deep-screen';
 const casing=new THREE.Mesh(new THREE.BoxGeometry(width,height,Math.max(.08,width*.10)),new THREE.MeshStandardMaterial({color:0x20272b,roughness:.58,metalness:.44}));
 casing.castShadow=true;casing.receiveShadow=true;group.add(casing);
 const map=displayMap((Math.abs(Math.trunc(seed))%3));
 const mat=new THREE.MeshStandardMaterial({map:map??null,emissiveMap:map??null,color:0x7db9ab,emissive:screenColors[0],emissiveIntensity:.75,roughness:.4,metalness:0});
 const screen=new THREE.Mesh(new THREE.PlaneGeometry(width*.91,height*.78),mat);
 screen.position.set(0,height*.04,Math.max(.08,width*.10)*.501);group.add(screen);
 const led=new THREE.Mesh(new THREE.SphereGeometry(Math.min(width,height)*.025,8,6),new THREE.MeshBasicMaterial({color:screenColors[0]}));
 led.position.set(width*.40,-height*.43,screen.position.z+.015);group.add(led);
 const clock=makeScreenClock(seed);
 let prev=-1;
 return {group,update(dt,powered=true){
   const state=clock.step(dt,powered);
   mat.emissiveIntensity=state.level*1.4;
   mat.color.setScalar(.12+.88*state.level);
   if(state.palette!==prev){mat.emissive.setHex(screenColors[state.palette]);led.material.color.setHex(screenColors[state.palette]);prev=state.palette}
   led.visible=powered&&state.level>.18;
  },dispose(){group.removeFromParent();for(const mesh of [casing,screen,led]){mesh.geometry.dispose();mesh.material.dispose()}}
 };
}
