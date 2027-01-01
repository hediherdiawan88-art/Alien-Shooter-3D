import * as THREE from 'three';
import {GLTFLoader, type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createRng,type GeneratedWorld} from './worldGen';
import type {Point} from './survivorAi';

export type CivilianKind='civilian-a'|'civilian-b'|'civilian-c'|'civilian-d'|'doctor-a'|'doctor-b'|'rescuer-a'|'rescuer-b';
export type CitizenRole='citizen'|'doctor'|'rescuer';
export interface CitizenPlan extends Point {role:CitizenRole;kind:CivilianKind;phase:number;}
export type CitizenMotion='patrol'|'flee'|'recover'|'shelter';
export interface CitizenState extends CitizenPlan {
 anchor:Point;panic:number;danger:Point|null;pace:number;
 motion?:CitizenMotion;goal?:Point|null;repath?:number;rest?:number;patrolIndex?:number;
}
export const citizenDist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
export const safeDoctor=(p:Point,enemies:readonly Point[])=>!enemies.some(e=>citizenDist(p,e)<10);
const civilians:CivilianKind[]=['civilian-a','civilian-b','civilian-c','civilian-d'];
/** Reserved positions, away from buildings, nests and outside the ruin. */
export function planCivilians(layout:GeneratedWorld,home:Point|null,market:Point|null,isClear:(p:Point)=>boolean):CitizenPlan[]{
 const rng=createRng(layout.seed^0xc17a),out:CitizenPlan[]=[];
 const city=layout.zones.find(z=>z.id==='city')??{x:30,z:0};
 function place(anchor:Point,role:CitizenRole,kind:CivilianKind,rmin:number,rmax:number){
  const phase=rng()*Math.PI*2;
  for(let i=0;i<48;i++){
   const r=rmin+(rmax-rmin)*((i%6)/5),a=phase+i*2.399963;
   const p={x:anchor.x+Math.cos(a)*r,z:anchor.z+Math.sin(a)*r};
   if(isClear(p)&&out.every(n=>citizenDist(n,p)>2.1)&&layout.waypoints.every(n=>citizenDist(n,p)>4.5)){
    out.push({...p,kind,role,phase});return;
   }
  }
 }
 const camp=home??{x:layout.spawnX,z:layout.spawnZ};
 place(camp,'doctor','doctor-a',3.1,7);
 place(camp,'rescuer','rescuer-a',4,8);
 place(camp,'citizen','civilian-c',4.5,9);
 const spawn={x:layout.spawnX,z:layout.spawnZ};
 for(let i=0;i<3;i++)place(spawn,'citizen',civilians[i],5,11);
 place(city,'doctor','doctor-b',7,14);
 place(city,'rescuer','rescuer-b',7,14);
 for(let i=0;i<5;i++)place(city,'citizen',civilians[i%4],6,17);
 if(market){place(market,'rescuer','rescuer-a',4,8);place(market,'citizen','civilian-d',4,8);}
 return out;
}
/** Check an entire planned segment, not just its end. Steps recheck dynamic
 * clearance too, so another citizen arriving later cannot be crossed. */
function clearSegment(a:Point,b:Point,clear:(p:Point)=>boolean){
 const d=citizenDist(a,b),n=Math.max(1,Math.ceil(d/.32));
 for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};if(!clear(q))return false;}
 return true;
}
function project(p:Point,heading:number,len:number):Point{
 return {x:p.x+Math.sin(heading)*len,z:p.z+Math.cos(heading)*len};
}
function hazardDistance(p:Point,threats:readonly Point[]){
 let d=15;for(const e of threats)d=Math.min(d,citizenDist(p,e));return d;
}
const angles=[0,.48,-.48,.95,-.95,1.43,-1.43,2.05,-2.05,Math.PI];
/** Pick one committed escape waypoint, preferably a safe straight corridor.
 * A route is held through small threat fluctuations, not re-aimed every frame. */
function chooseEscape(s:CitizenState,danger:Point,threats:readonly Point[],clear:(p:Point)=>boolean):Point|null{
 const d=citizenDist(s,danger),heading=d<.01?s.phase:Math.atan2(s.x-danger.x,s.z-danger.z);
 const current=hazardDistance(s,threats);
 let best:Point|null=null,bestScore=-Infinity;
 for(const off of angles){
  for(const len of [8,5,2.5]){
   const aim=project(s,heading+off,len);
   const safe=hazardDistance(aim,threats);
   // Never choose a destination closer to the immediate threat merely to
   // keep moving. In a dead end the actor stops and waits for a clear route.
   if(safe<current+.25||citizenDist(aim,danger)<d+.25)continue;
   const score=safe*1.9+len*.19-Math.abs(off)*.8-citizenDist(aim,s.anchor)*.025;
   if(score<=bestScore||!clearSegment(s,aim,clear))continue;
   // Avoid paths passing through a nearby enemy even if the end is safe.
   let routeSafe=true;
   for(const u of [.25,.5,.75]){
    const q={x:s.x+(aim.x-s.x)*u,z:s.z+(aim.z-s.z)*u};
    if(hazardDistance(q,threats)<Math.min(2.1,current-.05)){routeSafe=false;break;}
   }
   if(routeSafe){best=aim;bestScore=score;}
  }
 }
 return best;
}
function chooseReturn(s:CitizenState,dest:Point,clear:(p:Point)=>boolean):Point|null{
 if(clearSegment(s,dest,clear))return dest;
 const d=citizenDist(s,dest),heading=Math.atan2(dest.x-s.x,dest.z-s.z);
 let best:Point|null=null,score=Infinity;
 for(const off of angles){
  if(Math.abs(off)>2.06)continue;
  for(const len of [Math.min(4,d),Math.min(2,d),.8]){
   if(len<.3)continue;
   const aim=project(s,heading+off,len),distance=citizenDist(aim,dest);
   const n=distance+Math.abs(off)*.45;
   if(distance>d+.35||n>=score||!clearSegment(s,aim,clear))continue;
   best=aim;score=n;
  }
 }
 return best;
}
export function stepCitizen(s:CitizenState,dt:number,t:number,enemies:readonly Point[],sound:Point|null,isClear:(p:Point)=>boolean):CitizenState{
 const step=Math.min(.12,Math.max(0,dt));
 if(!step)return {...s,pace:0};
 let closest:Point|null=null,best=10;
 for(const e of enemies){const d=citizenDist(s,e);if(d<best){best=d;closest=e;}}
 if(sound&&citizenDist(s,sound)<7&&!closest)closest=sound;
 const nearby=enemies.filter(e=>citizenDist(s,e)<20);
 const threats=nearby.length?nearby:closest?[closest]:[];
 const panic=closest?3.5:Math.max(0,s.panic-step);
 let danger=closest?{x:closest.x,z:closest.z}:s.danger;
 let motion:CitizenMotion=s.motion??'patrol',goal=s.goal??null;
 let retry=Math.max(0,(s.repath??0)-step),rest=Math.max(0,(s.rest??0)-step),patrolIndex=s.patrolIndex??0;
 const pack=(pace:number,p:Point=s):CitizenState=>({...s,x:p.x,z:p.z,panic,danger,pace,motion,goal,repath:retry,rest,patrolIndex});
 if(panic>0&&danger){
  if(motion!=='flee'&&motion!=='shelter'){goal=null;retry=0;motion='flee';rest=0;}
  // A nearby threat actually blocking the committed route is a valid
  // emergency replan; merely being the new closest enemy is not.
  if(goal&&closest){
   const d=citizenDist(s,goal);
   if(d>.25){
    const q=project(s,Math.atan2(goal.x-s.x,goal.z-s.z),Math.min(1.35,d));
    if(hazardDistance(q,threats)<Math.min(2.3,hazardDistance(s,threats)-.18)){
     goal=null;retry=0;
    }
   }
  }
  if(goal&&citizenDist(s,goal)<.25){goal=null;motion='shelter';retry=.45;}
  if(!goal&&retry<=0){
   // With no active threat and after reaching cover, keep still until
   // the panic timer expires; do not blindly sprint away from old noise.
   if(!closest&&motion==='shelter')return pack(0);
   const hazards=threats.length?threats:[danger];
   goal=chooseEscape(s,danger,hazards,isClear);retry=.42;
   motion=goal?'flee':'shelter';
  }
  if(!goal)return pack(0);
 }else{
  danger=null;
  if(motion==='flee'||motion==='shelter'){motion='recover';goal=null;retry=0;rest=0;}
  if(motion==='recover'){
   if(citizenDist(s,s.anchor)<.25){goal=null;motion='patrol';rest=1.8;retry=0;return pack(0);}
   if(goal&&citizenDist(s,goal)<.25){goal=null;retry=0;}
   if(!goal&&retry<=0){goal=chooseReturn(s,s.anchor,isClear);retry=.45;}
  }else{
   // Walk to one nearby patrol point, then stop. Doctors remain at
   // their post rather than orbiting it.
   if(s.role==='doctor'){
    if(citizenDist(s,s.anchor)<.25)return pack(0);
    motion='recover';goal=chooseReturn(s,s.anchor,isClear);retry=.45;
   }else{
    if(goal&&citizenDist(s,goal)<.25){goal=null;rest=2.4+(Math.sin(s.phase+patrolIndex)*.5+.5)*1.3;}
    if(!goal&&retry<=0&&rest<=0){
     const radius=s.role==='rescuer'?2.9:2.3;
     for(let i=0;i<5&&!goal;i++){
      const a=s.phase+(patrolIndex++)*2.399963;
      goal=chooseReturn(s,project(s.anchor,a,radius),isClear);
     }
     if(!goal)rest=1.6;
     retry=.5;
    }
   }
  }
  if(!goal)return pack(0);
 }
 const d=citizenDist(s,goal);
 if(d<.25)return pack(0);
 const speed=motion==='flee'?3.8:s.role==='doctor'?1.55:1.35;
 const len=Math.min(d,speed*step),a=Math.atan2(goal.x-s.x,goal.z-s.z);
 const p=project(s,a,len);
 if(!clearSegment(s,p,isClear)){
  // Do not flip left/right each frame at a wall. Pause briefly, then
  // find a full clear next segment from the current position.
  goal=null;retry=Math.max(retry,.28);
  return pack(0);
 }
 return pack(len/step,p);
}
interface CitizenArt{group:THREE.Group;update:(dt:number,pace:number)=>void;dispose:()=>void;}
const cache=new Map<CivilianKind,Promise<GLTF>>();
const loader=new GLTFLoader();
export async function loadPsxCivilian(kind:CivilianKind):Promise<CitizenArt>{
 let pending=cache.get(kind);if(!pending){pending=loader.loadAsync('/models/psx-civilians/'+kind+'.glb').catch(e=>{cache.delete(kind);throw e});cache.set(kind,pending);}
 const src=await pending,model=clone(src.scene),group=new THREE.Group();
 group.name='PSX_CIVILIAN_'+kind;group.add(model);
 const materials:THREE.Material[]=[];
 model.traverse(o=>{const m=o as THREE.Mesh;if(!m.isMesh)return;
  m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;
  function mat(input:THREE.Material){const copy=input.clone();materials.push(copy);
   if(copy instanceof THREE.MeshStandardMaterial){copy.metalness=0;copy.roughness=.9;copy.emissive.set('#28313a');copy.emissiveIntensity=.18;if(copy.map)copy.emissiveMap=copy.map;}
   return copy;
  }
  m.material=Array.isArray(m.material)?m.material.map(mat):mat(m.material);
 });
 const mixer=new THREE.AnimationMixer(model);
 let current:THREE.AnimationAction|undefined;
 let gait='Idle';
 const select=(name:string)=>{
  const clip=src.animations.find(x=>x.name===name);if(!clip)return;
  const next=mixer.clipAction(clip);if(next===current)return;
  const previous=current;
  const phase=previous&&previous.getClip().name!=='Idle'&&name!=='Idle'?previous.time/Math.max(.01,previous.getClip().duration):0;
  if(previous)previous.fadeOut(.18);
  next.reset().setEffectiveWeight(1);next.time=phase*clip.duration;next.fadeIn(.18).play();current=next;
 };
 select('Idle');mixer.update(.15);
 return {group,update(dt,pace){
  gait=pace>(gait==='Run'?1.95:2.55)?'Run':pace>(gait==='Idle'?.23:.12)?'Walk':'Idle';
  select(gait);if(current)current.timeScale=gait==='Run'?Math.min(1.25,Math.max(.6,pace/3.8)):gait==='Walk'?Math.min(1.35,Math.max(.5,pace/1.35)):1;
  mixer.update(Math.min(.12,dt));
 },
 dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);group.removeFromParent();materials.forEach(m=>m.dispose());}};
}
interface PopulationOptions{
 plans:readonly CitizenPlan[];ground:(x:number,z:number)=>number;clear:(p:Point)=>boolean;
 lowDetail?:boolean; load?:typeof loadPsxCivilian;
 /** Optional scene occlusion: residents do not panic through solid walls. */
 canSense?:(from:Point,to:Point)=>boolean;
}
interface Citizen {state:CitizenState;art?:CitizenArt;marker:THREE.Group;}
/** Ambient NPCs are intentionally not in enemy/hitbox collections, including when panicking. */
export class PsxPopulation {
 readonly group=new THREE.Group();private actors:Citizen[]=[];private time=0;private disposed=false;
 private ringGeo=new THREE.RingGeometry(.33,.40,16);
 private crossGeo=new THREE.BoxGeometry(.13,.045,.46);
 private citizenMat=new THREE.MeshBasicMaterial({color:'#8bc4ba',transparent:true,opacity:.4,depthWrite:false});
 private medicalMat=new THREE.MeshBasicMaterial({color:'#51fba5',transparent:true,opacity:.84,depthWrite:false});
 private rescueMat=new THREE.MeshBasicMaterial({color:'#ffbd70',transparent:true,opacity:.75,depthWrite:false});
 constructor(private opts:PopulationOptions){
  this.group.name='PSX_POPULATION';
  for(const p of opts.plans){
   const marker=new THREE.Group();marker.name='civilian-marker';marker.visible=false;
   const mat=p.role==='doctor'?this.medicalMat:p.role==='rescuer'?this.rescueMat:this.citizenMat;
   const ring=new THREE.Mesh(this.ringGeo,mat);ring.rotation.x=-Math.PI/2;ring.position.y=.07;marker.add(ring);
   if(p.role==='doctor')for(const a of [0,Math.PI/2]){const cross=new THREE.Mesh(this.crossGeo,mat);cross.rotation.y=a;cross.position.y=.1;marker.add(cross);}
   this.group.add(marker);
   const actor:Citizen={state:{...p,anchor:{x:p.x,z:p.z},panic:0,danger:null,pace:0},marker};this.actors.push(actor);
   (opts.load??loadPsxCivilian)(p.kind).then(art=>{
    if(this.disposed){art.dispose();return;}actor.art=art;this.group.add(art.group);art.group.rotation.y=p.phase;
    const s=actor.state;art.group.position.set(s.x,opts.ground(s.x,s.z),s.z);
   }).catch(()=>{});
  }
 }
 update(dt:number,player:Point,enemies:readonly Point[],sound:Point|null){
  if(this.disposed)return;
  const step=Math.min(.12,Math.max(0,dt));this.time+=step;
  for(const a of this.actors){
   const s=a.state,dist=citizenDist(s,player),visible=dist<43;
   if(dist<60){
    const perceive=(p:Point)=>!this.opts.canSense||this.opts.canSense(s,p);
    const perceived=enemies.filter(e=>citizenDist(s,e)<20&&perceive(e));
    const heard=sound&&citizenDist(s,sound)<7&&perceive(sound)?sound:null;
    const next=stepCitizen(s,step,this.time,perceived,heard,p=>this.opts.clear(p)&&this.actors.every(b=>b===a||citizenDist(p,b.state)>.67));
    a.state=next;
    if(a.art){
     if(next.pace>.10){const yaw=Math.atan2(next.x-s.x,next.z-s.z),delta=Math.atan2(Math.sin(yaw-a.art.group.rotation.y),Math.cos(yaw-a.art.group.rotation.y));a.art.group.rotation.y+=delta*Math.min(1,step*12);}
     a.art.group.position.set(next.x,this.opts.ground(next.x,next.z),next.z);if(visible)a.art.update(step,next.pace);
    }
   }
   if(a.art)a.art.group.visible=visible;
   a.marker.visible=visible&&!!a.art&&a.state.role!=='citizen';a.marker.position.set(a.state.x,this.opts.ground(a.state.x,a.state.z),a.state.z);
  }
 }
 doctorNear(player:Point,enemies:readonly Point[]){
  return this.actors.some(a=>!!a.art&&a.state.role==='doctor'&&a.state.panic<=0&&citizenDist(a.state,player)<3.2&&(!this.opts.canSense||this.opts.canSense(a.state,player))&&safeDoctor(a.state,enemies.filter(e=>!this.opts.canSense||this.opts.canSense(a.state,e))));
 }
 get snapshot(){return this.actors.map(a=>({...a.state,loaded:!!a.art}));}
 dispose(){if(this.disposed)return;this.disposed=true;this.actors.forEach(a=>a.art?.dispose());this.actors=[];this.group.removeFromParent();this.group.clear();this.ringGeo.dispose();this.crossGeo.dispose();this.citizenMat.dispose();this.medicalMat.dispose();this.rescueMat.dispose();}
}
