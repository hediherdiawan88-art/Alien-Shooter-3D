import * as THREE from 'three';
import type {GeneratedWorld} from './worldGen';
import type {Point} from './survivorAi';

/** Fictional ruined observation platform, intended only for the game world. */
export const TOWER_DECK=5.8;
export const TOWER_RADIUS=2.65;
export const TOWER_CLIMB_SECONDS=1.65;
export interface WatchtowerSite extends Point {id:number;entry:Point;name:string;}
export type TowerPhase='climbing'|'perched'|'descending';
export interface TowerRide {site:WatchtowerSite;phase:TowerPhase;progress:number;baseY:number;entryY:number;start:Point;}
export function planWatchtowers(layout:GeneratedWorld,centers:readonly Point[],excluded:(p:Point,radius:number)=>boolean=()=>false):WatchtowerSite[]{
 const result:WatchtowerSite[]=[];
 const roadDistance=(p:Point,r:GeneratedWorld['roads'][number])=>{
  const dx=r.bx-r.ax,dz=r.bz-r.az,t=Math.max(0,Math.min(1,((p.x-r.ax)*dx+(p.z-r.az)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(p.x-r.ax-dx*t,p.z-r.az-dz*t);
 };
 const clear=(p:Point,r:number)=>Math.hypot(p.x,p.z)<layout.arenaRadius-r-3&&
  !excluded(p,r)&&layout.props.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>o.colliderRadius+r+1)&&
  layout.breakables.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>r+2)&&layout.waypoints.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>r+7)&&
  result.every(o=>Math.hypot(o.x-p.x,o.z-p.z)>r+8)&&layout.roads.every(o=>roadDistance(p,o)>r+3.3);
 for(const [i,c] of centers.entries()){
  let found=false;
  for(const radius of [17,23,29,36,43,50]){
   for(let n=0;n<32;n++){
    const a=n*Math.PI/16+(layout.seed%31)*.14+i*.41;
    const p={x:c.x+Math.cos(a)*radius,z:c.z+Math.sin(a)*radius};
    const entry={x:p.x,z:p.z+4.25};
    if(!clear(p,TOWER_RADIUS)||!clear(entry,1.3))continue;
    result.push({...p,id:i,entry,name:'Menara Reruntuhan '+(i+1)});found=true;break;
   }
   if(found)break;
  }
 }
 return result;
}
export function towerEntryDistance(site:WatchtowerSite,p:Point){return Math.hypot(site.entry.x-p.x,site.entry.z-p.z);}
export function beginClimb(site:WatchtowerSite,player:Point,baseY:number,entryY:number):TowerRide|null {
 return towerEntryDistance(site,player)>2.8?null:{site,phase:'climbing',progress:0,baseY,entryY,start:{...player}};
}
export function beginDescent(ride:TowerRide):TowerRide|null{
 return ride.phase==='perched'?{...ride,phase:'descending',progress:0}:null;
}
export function advanceTower(ride:TowerRide,dt:number){
 if(ride.phase==='perched')return {ride,x:ride.site.x,z:ride.site.z,y:ride.baseY+TOWER_DECK};
 const p=Math.min(1,ride.progress+Math.max(0,dt)/TOWER_CLIMB_SECONDS),t=p*p*(3-2*p);
 const start=ride.phase==='climbing'?ride.start:ride.site,end=ride.phase==='climbing'?ride.site:ride.site.entry;
 const ground=ride.entryY,deck=ride.baseY+TOWER_DECK;
 const y=ride.phase==='climbing'?ground+(deck-ground)*t:deck+(ground-deck)*t;
 const x=start.x+(end.x-start.x)*t,z=start.z+(end.z-start.z)*t;
 const next=p<1?{...ride,progress:p}:ride.phase==='climbing'?{...ride,phase:'perched' as const,progress:1}:null;
 return {ride:next,x,z,y};
}
export function towerGroundMeleeAllowed(ride:TowerRide|null,playerY:number,groundY:number){
 return !ride||playerY-groundY<1.1;
}

/** Low-poly ruined steel-and-concrete watchtower; matched to existing scenery.
 * No external downloads. All components are unique, disposable game artwork. */
export function buildWatchtower(site:WatchtowerSite,groundY:number){
 const group=new THREE.Group();group.name=site.name;group.position.set(site.x,groundY,site.z);
 const steel=new THREE.MeshStandardMaterial({color:'#514a43',metalness:.55,roughness:.83});
 const rust=new THREE.MeshStandardMaterial({color:'#84553d',metalness:.42,roughness:.87});
 const concrete=new THREE.MeshStandardMaterial({color:'#65676a',roughness:.94});
 const dark=new THREE.MeshStandardMaterial({color:'#2b353c',metalness:.48,roughness:.74});
 const glow=new THREE.MeshBasicMaterial({color:'#67e8f9'});
 const box=(w:number,h:number,d:number,x:number,y:number,z:number,m:THREE.Material,rot=0)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);
  mesh.position.set(x,y,z);mesh.rotation.z=rot;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
 };
 const bar=(a:THREE.Vector3,b:THREE.Vector3,width:number,m:THREE.Material)=>{
  const d=b.clone().sub(a),mesh=new THREE.Mesh(new THREE.BoxGeometry(width,d.length(),width),m);
  mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  mesh.castShadow=true;group.add(mesh);
 };
 for(const x of [-1.9,1.9])for(const z of [-1.9,1.9]){
  box(.87,.55,.87,x,.275,z,concrete);box(.22,TOWER_DECK-.3,.22,x,TOWER_DECK/2,z,wreckTint(x,z));
 }
 function wreckTint(x:number,z:number){return x*z>0?steel:rust;}
 for(const side of [-1.9,1.9]){
  for(const h of [1.8,3.7,5.6]){
   box(4.0,.14,.18,0,h,side,steel);box(.18,.14,4.0,side,h,0,steel);
  }
  bar(new THREE.Vector3(-1.9,.6,side),new THREE.Vector3(1.9,5.55,side),.14,rust);
  bar(new THREE.Vector3(side,.6,-1.9),new THREE.Vector3(side,5.55,1.9),.14,steel);
 }
 box(4.65,.28,4.65,0,TOWER_DECK-.14,0,dark);
 for(let i=0;i<9;i++)box(4.4,.035,.24,0,TOWER_DECK+.018,-1.96+i*.49,i%3===0?rust:steel);
 // Torn rails and broken canopy leave the player silhouette and camera clear.
 for(const x of [-2.15,2.15]){
  for(const z of [-2.15,.1,2.15])box(.1,1.02,.1,x,TOWER_DECK+.51,z,rust);
  box(.15,.12,4.3,x,TOWER_DECK+1.02,0,steel);
 }
 box(4.39,.14,.13,0,TOWER_DECK+1.0,-2.15,steel);
 box(1.23,.13,.14,-1.55,TOWER_DECK+.85,2.15,steel,.16);
 box(1.03,.13,.14,1.66,TOWER_DECK+.78,2.15,rust,-.22);
 box(.21,2.6,.21,-2.08,TOWER_DECK+1.3,-2.1,steel);
 box(2.5,.12,1.85,-1.05,TOWER_DECK+2.48,-1.55,rust,-.18);
 // Visual ladder and entry marker for an explicit player-only transition.
 for(const x of [-.53,.53])box(.13,TOWER_DECK+.17,.16,x,TOWER_DECK*.5,2.38,steel);
 for(let y=.38;y<TOWER_DECK+.12;y+=.44)box(1.1,.095,.13,0,y,2.42,y%2>.7?steel:rust);
 box(.3,.13,.42,0,TOWER_DECK+1.14,2.22,glow);
 const ring=new THREE.Mesh(new THREE.RingGeometry(1.02,1.22,30),new THREE.MeshBasicMaterial({color:'#67e8f9',transparent:true,opacity:.7,side:THREE.DoubleSide,depthWrite:false}));
 ring.rotation.x=-Math.PI/2;ring.position.set(0,.16,4.25);group.add(ring);
 return {group,ring,dispose(){group.removeFromParent();const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();group.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){geometries.add(m.geometry);for(const a of Array.isArray(m.material)?m.material:[m.material])materials.add(a);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
