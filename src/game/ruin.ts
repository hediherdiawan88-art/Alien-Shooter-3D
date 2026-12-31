/** The ruin is a small, authored game-level inside the existing Free Roam map.
 * Local Z points towards the entrance. Everything is visual fictional gameplay. */
import * as THREE from 'three';
import type { Point } from './survivorAi';
import { buildPathChevron } from './models';
export interface RuinPlan {x:number;z:number;yaw:number;bunker?:boolean}
export interface RuinWall {x:number;z:number;w:number;d:number;h:number}
export const RUIN_WIDTH=24, RUIN_DEPTH=30;
export const RUIN_WALLS:RuinWall[]=[
 {x:-12,z:0,w:.7,d:30,h:6.4},{x:12,z:0,w:.7,d:30,h:6.1},
 {x:0,z:-15,w:24,d:.7,h:7},
 {x:-7.4,z:15,w:9.2,d:.7,h:6},{x:7.4,z:15,w:9.2,d:.7,h:5.7},
 {x:-3.7,z:5,w:16.6,d:.65,h:5.5},
 {x:3.7,z:-5,w:16.6,d:.65,h:5.8},
];
export const BUNKER_WIDTH=40,BUNKER_DEPTH=52,BUNKER_Y=-12;
export const BUNKER_WALLS:RuinWall[]=[
 {x:-20,z:0,w:.8,d:52,h:7.2},{x:20,z:0,w:.8,d:52,h:7.2},{x:0,z:-26,w:40,d:.8,h:7.5},
 {x:-11.6,z:26,w:16.8,d:.8,h:7},{x:11.6,z:26,w:16.8,d:.8,h:7},
 {x:-5,z:16,w:30,d:.75,h:6.4},{x:5,z:6,w:30,d:.75,h:6.4},
 {x:-5,z:-4,w:30,d:.75,h:6.4},{x:5,z:-14,w:30,d:.75,h:6.4},
];
export const BUNKER_ENTRANCE={x:0,z:24},BUNKER_EXIT={x:0,z:27.4},BUNKER_GENERATOR={x:-14,z:-22};
export const BUNKER_ENEMIES:Point[]=[{x:-13,z:21},{x:14,z:21},{x:15,z:10},{x:1,z:11},{x:-14,z:10},{x:-15,z:0},{x:0,z:0},{x:14,z:0},{x:15,z:-9},{x:0,z:-9},{x:-14,z:-10},{x:-15,z:-22},{x:0,z:-22},{x:14,z:-22}];
export const BUNKER_CRATES:Point[]=[{x:-17,z:22},{x:17,z:12},{x:-17,z:0},{x:17,z:-9},{x:13,z:-23},{x:-7,z:-23}];
export const BUNKER_ROUTE:Point[]=[{x:-14,z:-22},{x:-14,z:-9},{x:14,z:-9},{x:14,z:0},{x:-14,z:0},{x:-14,z:10},{x:14,z:10},{x:14,z:21},{x:0,z:21},{x:0,z:28}];
export const RUIN_STAIRS={x:0,z:-12};
const wallsFor=(p:RuinPlan)=>p.bunker?BUNKER_WALLS:RUIN_WALLS;
export function bunkerRoom(z:number){return z>16?0:z>6?1:z>-4?2:z>-14?3:4;}
export function bunkerWaypoint(from:Point,to:Point):Point|null{
 const a=bunkerRoom(from.z),b=bunkerRoom(to.z);
 if(a===b)return null;
 const deeper=b>a,edge=deeper?a:b;
 const z=[16,6,-4,-14][edge],x=edge%2===0?14:-14;
 // Follow the center of the open aisle before crossing into the next room.
 return {x,z:z+(deeper?-2.2:2.2)};
}
export const RUIN_ENEMIES:Point[]=[{x:-7,z:10},{x:7,z:9},{x:8,z:0},{x:-2,z:0},{x:-8,z:-1},{x:-7,z:-10},{x:1,z:-11},{x:8,z:-11}];
export const RUIN_CRATES:Point[]=[{x:-9,z:12},{x:9,z:2},{x:7,z:-12},{x:-3,z:-12}];
export function toWorld(p:RuinPlan,v:Point):Point{
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw);return{x:p.x+v.x*c+v.z*s,z:p.z-v.x*s+v.z*c};
}
export function toLocal(p:RuinPlan,v:Point):Point{
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),x=v.x-p.x,z=v.z-p.z;return{x:x*c-z*s,z:x*s+z*c};
}
export function containsRuin(p:RuinPlan,v:Point,margin=0){
 const l=toLocal(p,v);return Math.abs(l.x)<(p.bunker?BUNKER_WIDTH:RUIN_WIDTH)/2+margin&&Math.abs(l.z)<(p.bunker?BUNKER_DEPTH:RUIN_DEPTH)/2+margin;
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
export function wallBlocked(v:Point,r=.1,plan?:RuinPlan){
 return (plan?wallsFor(plan):RUIN_WALLS).some(w=>Math.abs(v.x-w.x)<w.w/2+r&&Math.abs(v.z-w.z)<w.d/2+r);
}
/** Exact walls in the fictional map, independent of camera cutaway opacity. */
export function clearRuinLane(plan:RuinPlan,from:Point,to:Point,padding=0):boolean {
 const a=toLocal(plan,from),b=toLocal(plan,to);
 return !wallsFor(plan).some(w=>{
   let lo=0,hi=1;
   for(const axis of ['x','z'] as const){
     const half=(axis==='x'?w.w:w.d)/2+padding,delta=b[axis]-a[axis],offset=a[axis]-w[axis];
     if(Math.abs(delta)<1e-9){if(Math.abs(offset)>half)return false;continue;}
     const t1=(-half-offset)/delta,t2=(half-offset)/delta;
     lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
     if(lo>hi)return false;
   }
   return true;
 });
}
/** Portal pairs are on either side of every room opening. Route walking
 * through the openings rather than straight into a partition. */
export function ruinRoomCenters(p:RuinPlan):Point[]{
 return (p.bunker?[{x:0,z:21},{x:0,z:11},{x:0,z:1},{x:0,z:-9},{x:0,z:-21}]:[{x:0,z:10},{x:0,z:0},{x:0,z:-10}]).map(v=>toWorld(p,v));
}
export function ruinWalkNext(p:RuinPlan,from:Point,to:Point):Point|null {
 const pad=.719;
 if(clearRuinLane(p,from,to,pad))return to;
 const portals=p.bunker?[{x:14,z:16},{x:-14,z:6},{x:14,z:-4},{x:-14,z:-14}]:
   [{x:8,z:5},{x:-8,z:-5},{x:0,z:15}];
 const nodes=[from,to,...portals.flatMap(q=>[-2,2].map(d=>toWorld(p,{x:q.x,z:q.z+d})))];
 const dist=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),used=new Set<number>();dist[0]=0;
 for(let step=0;step<nodes.length;step++){
   let u=-1;for(let i=0;i<nodes.length;i++)if(!used.has(i)&&(u<0||dist[i]<dist[u]))u=i;
   if(u<0||!Number.isFinite(dist[u]))break;if(u===1)break;used.add(u);
   for(let v=1;v<nodes.length;v++){
     if(used.has(v)||!clearRuinLane(p,nodes[u],nodes[v],pad))continue;
     const d=dist[u]+Math.hypot(nodes[u].x-nodes[v].x,nodes[u].z-nodes[v].z);
     if(d<dist[v]){dist[v]=d;prev[v]=u;}
   }
 }
 if(prev[1]<0)return null;
 let n=1;while(prev[n]>0)n=prev[n];return nodes[n];
}
/** Axis-separated movement is stable even against tall walls. */
export function resolveRuinMove(p:RuinPlan,from:Point,to:Point,r:number):Point{
 const a=toLocal(p,from),b=toLocal(p,to);
 const n=Math.max(1,Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.32));
 const dx=(b.x-a.x)/n,dz=(b.z-a.z)/n;let x=a.x,z=a.z;
 for(let i=0;i<n;i++){if(!wallBlocked({x:x+dx,z},r,p))x+=dx;if(!wallBlocked({x,z:z+dz},r,p))z+=dz;}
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
 const l=toLocal(p,v);return wallsFor(p).find(w=>Math.abs(l.x-w.x)<w.w/2+.2&&Math.abs(l.z-w.z)<w.d/2+.2);
}
export function wallSurface(p:RuinPlan,w:RuinWall,v:Point):Point{
 const l=toLocal(p,v);return toWorld(p,w.w>w.d?{x:Math.max(w.x-w.w/2,Math.min(w.x+w.w/2,l.x)),z:w.z+(l.z>=w.z?1:-1)*w.d/2}:{x:w.x+(l.x>=w.x?1:-1)*w.w/2,z:Math.max(w.z-w.d/2,Math.min(w.z+w.d/2,l.z))});
}
export function wallNormal(p:RuinPlan,w:RuinWall,v:Point){
 const l=toLocal(p,v);const n=w.w>w.d?{x:0,z:l.z>=w.z?1:-1}:{x:l.x>=w.x?1:-1,z:0};
 return {x:n.x*Math.cos(p.yaw)+n.z*Math.sin(p.yaw),y:0,z:-n.x*Math.sin(p.yaw)+n.z*Math.cos(p.yaw)};
}
export function wallCircles(p:RuinPlan){
 return wallsFor(p).flatMap(w=>{
  const span=Math.max(w.w,w.d),n=Math.ceil(span/1.25);
  return Array.from({length:n},(_,i)=>({...toWorld(p,{x:w.x+(w.w>w.d?((i+.5)/n-.5)*w.w:0),z:w.z+(w.d>=w.w?((i+.5)/n-.5)*w.d:0)}),radius:.48}));
 });
}
export interface RuinVisual {group:THREE.Group;walls:THREE.Mesh[];arrows:THREE.Group[];power:(on:boolean)=>void;dispose:()=>void}
export function buildRuin(p:RuinPlan):RuinVisual{
 const group=new THREE.Group();group.position.set(p.x,p.bunker?BUNKER_Y:0,p.z);group.rotation.y=p.yaw;
 const loader=new THREE.TextureLoader(),textures=new Set<THREE.Texture>();
 const tex=(name:string,srgb:boolean)=>{const t=loader.load('/models/environment/ruin/'+name);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;textures.add(t);return t;};
 const brick=tex('brick.jpg',true),normal=tex('brick-normal.jpg',false),trim=tex('trim.jpg',true);
 const mats=new Set<THREE.Material>();
 const material=(args:THREE.MeshStandardMaterialParameters)=>{const m=new THREE.MeshStandardMaterial(args);mats.add(m);return m;};
 const concrete=material({color:p.bunker?'#454a50':'#665f58',roughness:1,map:trim});
 const rust=material({color:'#52463a',metalness:.32,roughness:.9});
 const soot=material({color:'#332f29',roughness:1});
 const light=material({color:'#4ade80',emissive:'#22c55e',emissiveIntensity:2.6,roughness:.4});
 const lamp=material({color:'#fff3ba',emissive:'#f59e0b',emissiveIntensity:2.2});
 const floorMat=material({color:p.bunker?'#55616a':'#595a52',roughness:1,map:trim});
 const block=(x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material)=>{
  const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);b.position.set(x,y,z);b.castShadow=true;b.receiveShadow=true;group.add(b);return b;
 };
 // Raised slab, dark foundation, steel lintels and exposed broken top edges.
 block(0,.035,0,p.bunker?40.5:24.5,.16,p.bunker?52.4:30.4,floorMat);
 const walls:THREE.Mesh[]=[];
 wallsFor(p).forEach((w,i)=>{
  const tm=brick.clone(),nm=normal.clone();textures.add(tm);textures.add(nm);
  tm.repeat.set(Math.max(w.w,w.d)/2.8,w.h/2.8);nm.repeat.copy(tm.repeat);
  const m=material({color:p.bunker?'#84929b':'#b5aba1',map:tm,normalMap:nm,normalScale:new THREE.Vector2(.45,.45),roughness:.99,transparent:true});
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
 if(!p.bunker){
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
 }else{
   // Larger underground industrial complex: damaged ventilation trunks, old control cabinets,
   // structural columns and blue/amber practical lights; all from existing game materials.
   for(const z of [-22,-12,-2,8,21]){
     for(const x of [-18.6,18.6]){
       block(x,2.1,z,.6,4.2,.85,rust);
       block(x,5.4,z,.55,.48,5.6,rust);
       block(x,3.4,z,.25,.7,.32,lamp);
     }
   }
   for(let i=0;i<15;i++){
     const x=(i%2===0?-1:1)*18.25,z=-23+(i*3.4)%46;
     const junk=block(x,.36,z,.9,.72,1.35,i%3===0?rust:concrete);junk.rotation.y=.32*i;
   }
   // Generator and cyan interaction marker, at the last room.
   block(BUNKER_GENERATOR.x,.8,BUNKER_GENERATOR.z,1.65,1.6,1.15,rust);
   block(BUNKER_GENERATOR.x,1.9,BUNKER_GENERATOR.z,.85,.6,.68,light);
   const ring=new THREE.Mesh(new THREE.RingGeometry(1.4,1.65,36),new THREE.MeshBasicMaterial({color:'#38bdf8',side:THREE.DoubleSide,transparent:true,opacity:.85}));
   ring.rotation.x=-Math.PI/2;ring.position.set(BUNKER_GENERATOR.x,.20,BUNKER_GENERATOR.z);group.add(ring);mats.add(ring.material);
   block(0,4.0,26,6.4,.55,1,rust);
   for(const x of [-3.2,3.2]){block(x,2,26,.32,4,.85,rust);block(x,3.2,26.4,.25,.6,.3,light);}
 }
 // Stair marker on the surface level (bright cyan, distinct from exit arrows).
 if(!p.bunker){
   for(let i=0;i<4;i++)block(0,.12+i*.07,-12.6+i*.42,3.8,.12+i*.14,.4,rust);
   block(-2,1.15,-12,.2,2.3,2.2,light);block(2,1.15,-12,.2,2.3,2.2,light);
   const ring=new THREE.Mesh(new THREE.RingGeometry(1.5,1.7,36),new THREE.MeshBasicMaterial({color:'#38bdf8',side:THREE.DoubleSide}));
   ring.rotation.x=-Math.PI/2;ring.position.set(0,.5,-12);group.add(ring);mats.add(ring.material);
 }
 // Permanent luminous return arrows, following the actual corridor openings.
 const nodes=p.bunker?BUNKER_ROUTE:[{x:-8,z:-12},{x:-8,z:-2},{x:8,z:0},{x:8,z:9},{x:0,z:10},{x:0,z:18}];
 const arrows:THREE.Group[]=[],generatorArrows:THREE.Group[]=[];
 for(let j=0;j<nodes.length-1;j++){
  const a=nodes[j],b=nodes[j+1],dx=b.x-a.x,dz=b.z-a.z,steps=Math.max(2,Math.ceil(Math.hypot(dx,dz)/3));
  for(let n=0;n<steps;n++){
   const t=n/steps,arrow=buildPathChevron();
   arrow.position.set(a.x+dx*t,.19,a.z+dz*t);arrow.rotation.y=Math.atan2(dx,dz)+Math.PI;
   const m=(arrow.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;m.color.set('#34d399');m.opacity=.8;
   group.add(arrow);arrows.push(arrow);mats.add(m);
   if(p.bunker){
    const guide=buildPathChevron(),norm=Math.hypot(dx,dz)||1;
    guide.position.set(arrow.position.x+dz/norm*.95,.20,arrow.position.z-dx/norm*.95);
    guide.scale.setScalar(.72);guide.rotation.y=arrow.rotation.y+Math.PI;guide.visible=false;
    const gm=(guide.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;gm.color.set('#fbbf24');gm.opacity=.85;
    group.add(guide);generatorArrows.push(guide);mats.add(gm);
   }
  }
 }
 const exitLight=new THREE.PointLight('#34d399',22,12,2);exitLight.position.set(0,3.3,p.bunker?26:15);group.add(exitLight);
 const powered:THREE.PointLight[]=[];
 if(p.bunker){for(const z of [-22,-8,1,11,21]){const pot=new THREE.PointLight(z%2?'#78baff':'#ffb471',22,14,2);pot.position.set(z%2?-12:12,4.1,z);group.add(pot);powered.push(pot);}}
 const power=(on:boolean)=>{if(!p.bunker)return;lamp.emissiveIntensity=on?2.2:0;powered.forEach(l=>l.intensity=on?22:0);exitLight.intensity=on?22:9;generatorArrows.forEach(a=>a.visible=!on);};
 return {group,walls,arrows,power,dispose(){group.removeFromParent();group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose()});mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose())}};
}
