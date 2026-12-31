/** The ruin is a small, authored game-level inside the existing Free Roam map.
 * Local Z points towards the entrance. Everything is visual fictional gameplay. */
import * as THREE from 'three';
import type { Point } from './survivorAi';
import { buildPathChevron } from './models';
export interface RuinPlan {x:number;z:number;yaw:number}
export interface RuinWall {x:number;z:number;w:number;d:number;h:number}
export const RUIN_WIDTH=24, RUIN_DEPTH=30;
export const RUIN_WALLS:RuinWall[]=[
 {x:-12,z:0,w:.7,d:30,h:6.4},{x:12,z:0,w:.7,d:30,h:6.1},
 {x:0,z:-15,w:24,d:.7,h:7},
 {x:-7.4,z:15,w:9.2,d:.7,h:6},{x:7.4,z:15,w:9.2,d:.7,h:5.7},
 {x:-3.7,z:5,w:16.6,d:.65,h:5.5},
 {x:3.7,z:-5,w:16.6,d:.65,h:5.8},
];
export const RUIN_ENEMIES:Point[]=[{x:-7,z:10},{x:7,z:9},{x:8,z:0},{x:-2,z:0},{x:-8,z:-1},{x:-7,z:-10},{x:1,z:-11},{x:8,z:-11}];
export const RUIN_CRATES:Point[]=[{x:-9,z:12},{x:9,z:2},{x:7,z:-12},{x:-3,z:-12}];
export function toWorld(p:RuinPlan,v:Point):Point{
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return{x:p.x+v.x*c+v.z*s,z:p.z-v.x*s+v.z*c};
}
export function toLocal(p:RuinPlan,v:Point):Point{
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),x=v.x-p.x,z=v.z-p.z;return{x:x*c-z*s,z:x*s+z*c};
}
export function containsRuin(p:RuinPlan,v:Point,margin=0){
 const l=toLocal(p,v);return Math.abs(l.x)<RUIN_WIDTH/2+margin&&Math.abs(l.z)<RUIN_DEPTH/2+margin;
}
export function chooseRuin(city:Point,arena:number):RuinPlan{
 const a=Math.atan2(city.x,city.z),out=Math.round(a/(Math.PI/2))*(Math.PI/2);
 // Entrance faces city center; footprint is kept in playable bounds.
 const yaw=out+Math.PI;
 for(const d of [23,22,21,20,19,18]){
  const p={x:city.x+Math.sin(out)*d,z:city.z+Math.cos(out)*d,yaw};
  if([-13,13].every(x=>[-16,16].every(z=>{const q=toWorld(p,{x,z});return Math.hypot(q.x,q.z)<arena-2;})))return p;
 }
 const d=18;return {x:city.x+Math.sin(out)*d,z:city.z+Math.cos(out)*d,yaw};
}
export function wallBlocked(v:Point,r=.1){
 return RUIN_WALLS.some(w=>Math.abs(v.x-w.x)<w.w/2+r&&Math.abs(v.z-w.z)<w.d/2+r);
}
/** Axis-separated movement is stable even against tall walls. */
export function resolveRuinMove(p:RuinPlan,from:Point,to:Point,r:number):Point{
 const a=toLocal(p,from),b=toLocal(p,to);
 const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.32));
 const dx=(b.x-a.x)/n,dz=(b.z-a.z)/n;let x=a.x,z=a.z;
 for(let i=0;i<n;i++){if(!wallBlocked({x:x+dx,z},r))x+=dx;if(!wallBlocked({x,z:z+dz},r))z+=dz;}
 return toWorld(p,{x,z});
}
/** Waypoints through existing room openings, in reverse to the exit. */
export function exitRoute(p:RuinPlan,v:Point):Point[]{
 const l=toLocal(p,v),nodes:Point[]=[];
 if(l.z<-5.5)nodes.push({x:-8,z:-9},{x:-8,z:-2});
 if(l.z<4.4)nodes.push({x:8,z:0},{x:8,z:9});
 nodes.push({x:0,z:10},{x:0,z:18});
 return nodes.map(q=>toWorld(p,q));
}
export function wallNear(p:RuinPlan,v:Point):RuinWall|undefined{
 const l=toLocal(p,v);return RUIN_WALLS.find(w=>Math.abs(l.x-w.x)<w.w/2+.2&&Math.abs(l.z-w.z)<w.d/2+.2);
}
export function wallSurface(p:RuinPlan,w:RuinWall,v:Point):Point{
 const l=toLocal(p,v);return toWorld(p,w.w>w.d?{x:Math.max(w.x-w.w/2,Math.min(w.x+w.w/2,l.x)),z:w.z+(l.z>=w.z?1:-1)*w.d/2}:{x:w.x+(l.x>=w.x?1:-1)*w.w/2,z:Math.max(w.z-w.d/2,Math.min(w.z+w.d/2,l.z))});
}
export function wallNormal(p:RuinPlan,w:RuinWall,v:Point){
 const l=toLocal(p,v);const n=w.w>w.d?{x:0,z:l.z>=w.z?1:-1}:{x:l.x>=w.x?1:-1,z:0};
 return {x:n.x*Math.cos(p.yaw)+n.z*Math.sin(p.yaw),y:0,z:-n.x*Math.sin(p.yaw)+n.z*Math.cos(p.yaw)};
}
export function wallCircles(p:RuinPlan){
 return RUIN_WALLS.flatMap(w=>{
  const span=Math.max(w.w,w.d),n=Math.ceil(span/1.25);
  return Array.from({length:n},(_,i)=>({...toWorld(p,{x:w.x+(w.w>w.d?((i+.5)/n-.5)*w.w:0),z:w.z+(w.d>=w.w?((i+.5)/n-.5)*w.d:0)}),radius:.48}));
 });
}
export interface RuinVisual {group:THREE.Group;walls:THREE.Mesh[];arrows:THREE.Group[];dispose:()=>void}
export function buildRuin(p:RuinPlan):RuinVisual{
 const group=new THREE.Group();group.position.set(p.x,0,p.z);group.rotation.y=p.yaw;
 const loader=new THREE.TextureLoader(),textures=new Set<THREE.Texture>();
 const tex=(name:string,srgb:boolean)=>{const t=loader.load('/models/environment/ruin/'+name);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;textures.add(t);return t;};
 const brick=tex('brick.jpg',true),normal=tex('brick-normal.jpg',false),trim=tex('trim.jpg',true);
 const mats=new Set<THREE.Material>();
 const material=(args:THREE.MeshStandardMaterialParameters)=>{const m=new THREE.MeshStandardMaterial(args);mats.add(m);return m;};
 const concrete=material({color:'#665f58',roughness:1,map:trim});
 const rust=material({color:'#52463a',metalness:.32,roughness:.9});
 const soot=material({color:'#332f29',roughness:1});
 const light=material({color:'#4ade80',emissive:'#22c55e',emissiveIntensity:2.6,roughness:.4});
 const lamp=material({color:'#fff3ba',emissive:'#f59e0b',emissiveIntensity:2.2});
 const floorMat=material({color:'#595a52',roughness:1,map:trim});
 const block=(x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material)=>{
  const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);b.position.set(x,y,z);b.castShadow=true;b.receiveShadow=true;group.add(b);return b;
 };
 // Raised slab, dark foundation, steel lintels and exposed broken top edges.
 block(0,.035,0,24.5,.16,30.4,floorMat);
 const walls:THREE.Mesh[]=[];
 RUIN_WALLS.forEach((w,i)=>{
  const tm=brick.clone(),nm=normal.clone();textures.add(tm);textures.add(nm);
  tm.repeat.set(Math.max(w.w,w.d)/2.8,w.h/2.8);nm.repeat.copy(tm.repeat);
  const m=material({color:'#b5aba1',map:tm,normalMap:nm,normalScale:new THREE.Vector2(.45,.45),roughness:.99,transparent:true});
  const wall=block(w.x,w.h/2+.08,w.z,w.w,w.h,w.d,m);walls.push(wall);
  // Concrete footing and individual ruined upper masonry, all noncolliding decoration.
  block(w.x,.28,w.z,w.w+.08,.44,w.d+.08,concrete);
  const long=w.w>w.d,wid=Math.max(w.w,w.d),parts=Math.floor(wid/2.8);
  for(let j=0;j<parts;j++){
   if((j+i)%3===0)continue;
   const shift=(j+.5)/parts*wid-wid/2,hh=.2+((i+j)%3)*.16;
   block(w.x+(long?shift:0),w.h+hh*.5,w.z+(long?0:shift),long?1.6:w.w,hh,long?w.d:1.6,concrete);
  }
 });
 // Collapsed industrial roof remains near outer edges, away from traversable corridor.
 for(const x of [-10.7,10.7]){
  const beam=block(x,5.8,-11,.28,.32,7.2,rust);beam.rotation.z=x>0?.12:-.14;
  block(x,2.55,-14.55,1.1,5.0,.6,concrete);
 }
 for(const x of [-7.3,7.3]){
  // Dark recessed-looking industrial window panels and oxidized surrounds.
  block(x,4.15,-14.57,3.25,2.3,.16,soot);
  block(x,5.38,-14.5,3.5,.16,.22,rust);block(x,2.94,-14.5,3.5,.16,.22,rust);
  for(const dx of [-1.65,0,1.65])block(x+dx,4.15,-14.5,.14,2.36,.19,rust);
 }
 for(const [x,z,angle] of [[-10.5,-11,.22],[10.1,12,-.55],[-10.4,2,1.1],[10.4,-9,.7]]){
  const beam=block(x,.24,z,.24,.26,2.8,rust);beam.rotation.y=angle;
  for(let i=0;i<3;i++){const shard=block(x+(i-1)*.35,.13+i*.04,z+i*.36,.48,.26+i*.1,.58,concrete);shard.rotation.y=angle+i*.72;}
 }
 block(0,3.8,15,5.6,.5,.9,rust);
 for(const x of [-2.8,2.8]){block(x,2,15,.32,4,.85,rust);block(x,3.1,15.52,.22,.5,.18,light);}
 // Interior practical lighting, trim, pipe conduits, broken debris and strip signage.
 for(const [x,z] of [[-10,11],[10,1],[-10,-10],[10,-11]]){
  block(x,3.8,z,.26,.8,.3,lamp);
  if(z===11||z===-10){const pl=new THREE.PointLight('#ffc17b',15,10,2);pl.position.set(x,3.6,z);group.add(pl);}
 }
 for(const z of [-12,-2,9])for(const x of [-11.1,11.1])block(x,3.3,z,.22,.22,4.8,rust);
 for(let i=0;i<14;i++){
  const x=(i%2===0?-1:1)*(10.7-(i%3)*.25),z=-13+(i*2.7)%26;
  const d=block(x,.12,z,.55+(i%3)*.2,.25,.6,concrete);d.rotation.y=i*.83;
 }
 // Permanent luminous return arrows, following the actual corridor openings.
 const nodes=[{x:-8,z:-12},{x:-8,z:-2},{x:8,z:0},{x:8,z:9},{x:0,z:10},{x:0,z:18}];
 const arrows:THREE.Group[]=[];
 for(let j=0;j<nodes.length-1;j++){
  const a=nodes[j],b=nodes[j+1],dx=b.x-a.x,dz=b.z-a.z,steps=Math.max(2,Math.ceil(Math.hypot(dx,dz)/3));
  for(let n=0;n<steps;n++){
   const t=n/steps,arrow=buildPathChevron();
   arrow.position.set(a.x+dx*t,.19,a.z+dz*t);arrow.rotation.y=Math.atan2(dx,dz)+Math.PI;
   const m=(arrow.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;m.color.set('#34d399');m.opacity=.8;
   group.add(arrow);arrows.push(arrow);mats.add(m);
  }
 }
 const exitLight=new THREE.PointLight('#34d399',22,12,2);exitLight.position.set(0,3.3,15);group.add(exitLight);
 return {group,walls,arrows,dispose(){group.removeFromParent();group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()});mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose())}};
}
