import * as THREE from 'three';
import { makeDeepScreen } from './deepProps';

/** Cosmetic game-world destructible art. The caller owns HP and collision. */
export interface AftermathArt {
 readonly group:THREE.Group;
 /** HP ratio is the owning fictional game object's current health, from 0 to 1. */
 update(dt:number,hpRatio:number,powered?:boolean):void;
 dispose():void;
}
export interface AftermathFenceOptions { width?:number;height?:number;seed?:number }
export interface AftermathScreenOptions { width?:number;height?:number;seed?:number }
export interface AftermathVehicleOptions { seed?:number }

const Y=new THREE.Vector3(0,1,0);
const clampRatio=(v:number,fallback:number)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):fallback;
const stepDt=(dt:number)=>Math.max(0,Math.min(.25,Number.isFinite(dt)?dt:0));
const metal=(color:number,roughness=.78,metalness=.42)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const DARK_WIRE=new THREE.Color(0x4f4540),DARK_FRAME=new THREE.Color(0x39383a),DARK_STAND=new THREE.Color(0x15181b),CHARRED=new THREE.Color(0x100f0e);
function box(w:number,h:number,d:number,material:THREE.Material,x=0,y=0,z=0){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
 m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
}
function cylinder(radius:number,height:number,material:THREE.Material,x=0,y=0,z=0){
 const m=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,8),material);
 m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;return m;
}
function disposeOwned(root:THREE.Object3D){
 const seenG=new Set<THREE.BufferGeometry>(),seenM=new Set<THREE.Material>();
 root.traverse(o=>{
  const mesh=o as THREE.Mesh;if(!mesh.geometry||!mesh.material)return;
  if(!seenG.has(mesh.geometry)){seenG.add(mesh.geometry);mesh.geometry.dispose()}
  for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])if(!seenM.has(m)){seenM.add(m);m.dispose()}
 });
 root.removeFromParent();
}
function rng(seed:number){let n=Math.trunc(seed)>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}}
let dustMap:THREE.DataTexture|undefined;
function getDustMap(){
 if(dustMap)return dustMap;
 const size=32,pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const d=Math.hypot((x+.5-size/2)/(size/2),(y+.5-size/2)/(size/2));
  const i=(y*size+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=255;
  pixels[i+3]=Math.round(Math.pow(Math.max(0,1-d),2)*255);
 }
 dustMap=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
 dustMap.needsUpdate=true;return dustMap;
}
/** One bounded cosmetic point cloud per damaged prop. No physics or gameplay. */
function makeDust(parent:THREE.Group,originY:number,seed:number,color:number,scale:number){
 let age=99,life=1.35,points:THREE.Points<THREE.BufferGeometry,THREE.PointsMaterial>|null=null;
 const n=14,xy=new Float32Array(n*3),velocity=new Float32Array(n*3),rand=rng(seed);
 const trigger=(destroyed:boolean)=>{
  if(!points){
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.BufferAttribute(xy,3));
   points=new THREE.Points(geometry,new THREE.PointsMaterial({color,size:.48*scale,map:getDustMap(),transparent:true,depthWrite:false,opacity:.75,sizeAttenuation:true}));
   points.name='aftermath-dust';points.frustumCulled=false;parent.add(points);
  }
  life=destroyed?2.2:1.0;age=0;points.visible=true;
  for(let i=0;i<n;i++){
   const p=i*3,a=rand()*Math.PI*2,r=.18+rand()*.55*scale;
   xy[p]=Math.cos(a)*r;xy[p+1]=originY+.1+rand()*.25;xy[p+2]=Math.sin(a)*r;
   velocity[p]=Math.cos(a)*(.15+rand()*.55);velocity[p+1]=.30+rand()*.65;velocity[p+2]=Math.sin(a)*(.15+rand()*.55);
  }
  points.geometry.attributes.position.needsUpdate=true;
 };
 return {trigger,update(dt:number){
  if(!points||!points.visible)return;
  age+=stepDt(dt);
  if(age>=life){points.visible=false;return}
  for(let i=0;i<xy.length;i++)xy[i]+=velocity[i]*dt;
  points.geometry.attributes.position.needsUpdate=true;
  points.material.opacity=.68*(1-age/life);points.material.size=(.36+.38*age/life)*scale;
 },dispose(){if(points){points.geometry.dispose();points.material.dispose();points.removeFromParent();points=null}}};
}
/** Create a row of believable metallic diamond-mesh panels. Local +Z is front. */
export function createAftermathFence({width=3.25,height=1.85,seed=1}:AftermathFenceOptions={}):AftermathArt {
 width=Math.min(12,Math.max(.9,width));height=Math.min(4,Math.max(.65,height));
 const group=new THREE.Group();group.name='aftermath-wire-fence';
 const frame=metal(0x6d7a7c),wireMat=metal(0x87989b,.68,.54),baseMat=metal(0x576066,.98,.05);
 const panel=new THREE.Group();panel.name='wire-fence-panel';group.add(panel);
 const posts=new THREE.Group();group.add(posts);
 const stumps=new THREE.Group();stumps.name='wire-fence-stumps';stumps.visible=false;group.add(stumps);
 for(const s of [-1,1]){
  const x=s*width/2;
  posts.add(cylinder(.055,height+.15,frame,x,(height+.15)/2,0));
  posts.add(cylinder(.08,.12,baseMat,x,.06,0));
  posts.add(cylinder(.069,.055,frame,x,height+.175,0));
  stumps.add(cylinder(.067,.20,frame,x,.1,0),cylinder(.095,.10,baseMat,x,.05,0));
 }
 for(const y of [.17,height-.1]){
  const rail=cylinder(.037,width,frame,0,y,0);rail.rotation.z=Math.PI/2;panel.add(rail);
 }
 const x0=-width/2+.03,x1=width/2-.03,y0=.19,y1=height-.13;
 const rods:{a:THREE.Vector3;b:THREE.Vector3}[]=[];
 // x = intercept +/- y in each family, clipped to the visual rectangle.
 const add=(a:THREE.Vector3,b:THREE.Vector3)=>{if(a.distanceToSquared(b)>.001)rods.push({a,b})};
 const spacing=.19;
 for(const sign of [-1,1]){
  for(let intercept=x0-(y1-y0);intercept<=x1+(y1-y0);intercept+=spacing){
   const a0=(x0-intercept)/sign,a1=(x1-intercept)/sign;
   const lo=Math.max(0,Math.min(a0,a1)),hi=Math.min(y1-y0,Math.max(a0,a1));
   if(hi<=lo)continue;
   add(new THREE.Vector3(intercept+sign*lo,y0+lo,-.012*sign),new THREE.Vector3(intercept+sign*hi,y0+hi,-.012*sign));
  }
 }
 const lattice=new THREE.InstancedMesh(new THREE.CylinderGeometry(.014,.014,1,5),wireMat,rods.length);
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),centre=new THREE.Vector3(),d=new THREE.Vector3();
 rods.forEach(({a,b},i)=>{
  d.subVectors(b,a);centre.addVectors(a,b).multiplyScalar(.5);q.setFromUnitVectors(Y,d.clone().normalize());s.set(1,d.length(),1);
  m.compose(centre,q,s);lattice.setMatrixAt(i,m);
 });lattice.instanceMatrix.needsUpdate=true;lattice.name='wire-fence-diamond-mesh';lattice.castShadow=true;lattice.receiveShadow=true;panel.add(lattice);
 let previous=1,settle=0,destroyed=false;const dust=makeDust(group,.5,seed,0x9b8c77,.85);
 return {group,update(dt,ratio){
  const hp=clampRatio(ratio,previous),elapsed=stepDt(dt);
  if(hp<previous-.001)dust.trigger(hp<=0);
  if(hp<=0){if(!destroyed)settle=0;destroyed=true;settle=Math.min(1,settle+elapsed*5)}
  else{destroyed=false;settle=0}
  const fatigue=Math.max(0,1-hp);
  if(hp!==previous){wireMat.color.set(0x87989b).lerp(DARK_WIRE,fatigue*.88);frame.color.set(0x6d7a7c).lerp(DARK_FRAME,fatigue*.85)}
  panel.rotation.x=destroyed?Math.PI*.50*(1-Math.pow(1-settle,3)):fatigue*.16;
  panel.rotation.z=destroyed?0:fatigue*.055;
  panel.position.y=destroyed?.035:0;
  posts.visible=!destroyed;stumps.visible=destroyed;
  dust.update(elapsed);previous=hp;
 },dispose(){dust.dispose();disposeOwned(group)}};
}
/** Roadside display with an illuminated telemetry face, standing pedestal and
 * persistent cracked/dark display after abstract damage. */
export function createAftermathScreen({width=2.4,height=1.22,seed=1}:AftermathScreenOptions={}):AftermathArt {
 width=Math.min(6,Math.max(.7,width));height=Math.min(3,Math.max(.55,height));
 const group=new THREE.Group();group.name='aftermath-road-screen';
 const standMat=metal(0x303d45,.8,.38),baseMat=metal(0x4b5151,.99,.05);
 const standHeight=.65+height*.3;
 group.add(box(width*.62,.15,.75,baseMat,0,.075,0));
 group.add(box(.16,standHeight,.19,standMat,0,standHeight*.5+.1,0));
 group.add(box(width*.55,.13,.19,standMat,0,standHeight+.06,0));
 const head=new THREE.Group();head.position.y=standHeight+.1+height*.5;group.add(head);
 const screen=makeDeepScreen({width,height,seed});head.add(screen.group);
 const depth=Math.max(.08,width*.1)*.5+.018;
 const scorch=box(width*.90,height*.77,.006,new THREE.MeshBasicMaterial({color:0x070c10,transparent:true,opacity:0,depthWrite:false}),0,height*.04,depth);
 scorch.name='screen-scorched-glass';scorch.visible=false;head.add(scorch);
 const r=rng(seed+9),crackPoints:number[]=[];
 const center=new THREE.Vector3(width*.11,height*.18,depth+.008);
 for(let i=0;i<7;i++){
  const angle=i*2*Math.PI/7+(r()-.5)*.35;
  const edge=new THREE.Vector3(Math.max(-width*.42,Math.min(width*.42,center.x+Math.cos(angle)*width*.42)),Math.max(-height*.35,Math.min(height*.42,center.y+Math.sin(angle)*height*.5)),center.z);
  const mid=center.clone().lerp(edge,.42);mid.x+=(r()-.5)*width*.09;mid.y+=(r()-.5)*height*.11;
  crackPoints.push(...center.toArray(),...mid.toArray(),...mid.toArray(),...edge.toArray());
  const branch=mid.clone().lerp(edge,.46);branch.x+=Math.sin(angle)*width*.10;branch.y-=Math.cos(angle)*height*.12;
  branch.x=Math.max(-width*.43,Math.min(width*.43,branch.x));branch.y=Math.max(-height*.34,Math.min(height*.42,branch.y));
  crackPoints.push(...mid.toArray(),...branch.toArray());
 }
 const crackGeom=new THREE.BufferGeometry();crackGeom.setAttribute('position',new THREE.Float32BufferAttribute(crackPoints,3));
 const cracks=new THREE.LineSegments(crackGeom,new THREE.LineBasicMaterial({color:0xc1ddeb,transparent:true,opacity:.75}));
 cracks.name='screen-glass-cracks';cracks.visible=false;head.add(cracks);
 let previous=1,age=0;const dust=makeDust(group,standHeight+height*.55,seed,0x535e67,.9);
 return {group,update(dt,ratio,powered=true){
  const hp=clampRatio(ratio,previous),elapsed=stepDt(dt);age+=elapsed;
  if(hp<previous-.001)dust.trigger(hp<=0);
  const active=powered&&hp>.20&&(hp>.64||Math.sin(age*5.7+seed)>.05);
  screen.update(elapsed,active);
  cracks.visible=hp<.85;cracks.material.opacity=.30+.63*(1-hp);
  scorch.visible=hp<.85;(scorch.material as THREE.MeshBasicMaterial).opacity=hp<=0?.96:(1-hp)*.65;
  head.rotation.z=hp<=0?-.13:(1-hp)*-.09;
  if(hp!==previous)standMat.color.set(0x303d45).lerp(DARK_STAND,(1-hp)*.65);
  dust.update(elapsed);previous=hp;
 },dispose(){screen.dispose();dust.dispose();disposeOwned(group)}};
}
/** Wrap an already-created artist vehicle, preserving transform and leaving
 * its source geometry and cache materials unmodified. Late GLB swaps are
 * recolored on subsequent damaged updates. Keep the returned wrapper in world. */
export function decorateAftermathVehicle(vehicle:THREE.Group,{seed=1}:AftermathVehicleOptions={}):AftermathArt {
 const group=new THREE.Group();group.name='aftermath-damageable-vehicle';group.position.copy(vehicle.position);group.quaternion.copy(vehicle.quaternion);group.scale.copy(vehicle.scale);
 const priorParent=vehicle.parent;
 vehicle.position.set(0,0,0);vehicle.rotation.set(0,0,0);vehicle.scale.set(1,1,1);
 if(priorParent){priorParent.remove(vehicle);priorParent.add(group)}group.add(vehicle);
 type Tint={mesh:THREE.Mesh;original:THREE.Material|THREE.Material[];owned:THREE.Material[]};
 const tints=new Map<THREE.Mesh,Tint>();
 let previous=1,lastRatio=1;const dust=makeDust(group,.88,seed,0x544d48,1.4);
 const tint=(hp:number)=>{
  const seen=new Set<THREE.Mesh>();
  vehicle.traverse(o=>{
   const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;seen.add(mesh);
   let entry=tints.get(mesh);const newEntry=!entry;
   if(!entry){
    // Never mutate an artist mesh's shared source material.
    const original=mesh.material,arr=Array.isArray(original)?original:[original],owned=arr.map(m=>m.clone());
    mesh.material=Array.isArray(original)?owned:owned[0];entry={mesh,original,owned};tints.set(mesh,entry);
   }
   if(!newEntry&&hp===lastRatio)return;
   const src=Array.isArray(entry.original)?entry.original:[entry.original];
   entry.owned.forEach((m,i)=>{
    const material=m as THREE.MeshStandardMaterial,base=src[i] as THREE.MeshStandardMaterial;
    if(material.color&&base.color)material.color.copy(base.color).lerp(CHARRED,(1-hp)*.95);
    if(typeof base.roughness==='number')material.roughness=THREE.MathUtils.lerp(base.roughness,.98,1-hp);
    if(typeof base.metalness==='number')material.metalness=base.metalness*(.15+.85*hp);
    if(material.emissive&&base.emissive){material.emissive.copy(base.emissive).multiplyScalar(hp);material.emissiveIntensity=(base.emissiveIntensity??1)*hp}
   });
  });
  // The async vehicle loader can swap the fallback mesh, releasing old mats.
  // Dispose only our clones; cached source resources still belong to the loader.
  for(const [mesh,entry] of tints)if(!seen.has(mesh)){entry.owned.forEach(m=>m.dispose());tints.delete(mesh)}
 };
 const restore=()=>{for(const entry of tints.values()){entry.mesh.material=entry.original;entry.owned.forEach(m=>m.dispose())}tints.clear()};
 return {group,update(dt,ratio){
  const hp=clampRatio(ratio,previous),elapsed=stepDt(dt);
  if(hp<previous-.001)dust.trigger(hp<=0);
  if(hp<1){tint(hp);lastRatio=hp;}
  else if(lastRatio<1){restore();lastRatio=1}
  vehicle.rotation.z=THREE.MathUtils.lerp(vehicle.rotation.z,hp<=0?.065:(1-hp)*.018,Math.min(1,elapsed*6));
  dust.update(elapsed);previous=hp;
 },dispose(){restore();dust.dispose();group.removeFromParent()}};
}
