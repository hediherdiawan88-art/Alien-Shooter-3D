import * as THREE from 'three';
import {GLTFLoader, type GLTF} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {createRng,type GeneratedWorld} from './worldGen';
import type {Point} from './survivorAi';

export type CivilianKind='civilian-a'|'civilian-b'|'civilian-c'|'civilian-d'|'doctor-a'|'doctor-b'|'rescuer-a'|'rescuer-b';
export type CitizenRole='citizen'|'doctor'|'rescuer';
export interface CitizenPlan extends Point {role:CitizenRole;kind:CivilianKind;phase:number;}
export interface CitizenState extends CitizenPlan {anchor:Point;panic:number;danger:Point|null;pace:number;}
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
export function stepCitizen(s:CitizenState,dt:number,t:number,enemies:readonly Point[],sound:Point|null,isClear:(p:Point)=>boolean):CitizenState{
 const step=Math.min(.12,Math.max(0,dt));
 if(!step)return {...s,pace:0};
 let closest:Point|null=null,best=10;
 for(const e of enemies){const d=citizenDist(s,e);if(d<best){best=d;closest=e;}}
 if(sound&&citizenDist(s,sound)<7&&!closest)closest=sound;
 const panic=closest?3.5:Math.max(0,s.panic-step);
 const danger=closest??s.danger;
 let dest:Point;
 if(panic>0&&danger){
  let dx=s.x-danger.x,dz=s.z-danger.z,d=Math.hypot(dx,dz);
  if(d<.01){dx=Math.sin(s.phase);dz=Math.cos(s.phase);d=1;}
  dest={x:s.x+dx/d*6,z:s.z+dz/d*6};
 }else{
  const walk=s.role==='doctor'?0:s.role==='rescuer'?2.9:2.3;
  dest={x:s.anchor.x+Math.sin(t*.29+s.phase)*walk,z:s.anchor.z+Math.cos(t*.22+s.phase)*walk};
 }
 const d=citizenDist(s,dest);if(d<.18)return {...s,panic,danger,pace:0};
 const speed=panic>0?3.8:s.role==='doctor'?1.55:1.35;
 const len=Math.min(d,speed*step),a=Math.atan2(dest.x-s.x,dest.z-s.z);
 for(const off of [0,.60,-.60,1.18,-1.18,1.65,-1.65]){
  const p={x:s.x+Math.sin(a+off)*len,z:s.z+Math.cos(a+off)*len};
  if(isClear(p)&&(!closest||citizenDist(p,closest)>=citizenDist(s,closest)-.05)){
   return {...s,...p,panic,danger,pace:len/step};
  }
 }
 return {...s,panic,danger,pace:0};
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
 const select=(name:string)=>{
  const clip=src.animations.find(x=>x.name===name);if(!clip)return;
  const next=mixer.clipAction(clip);if(next===current)return;
  if(current)current.fadeOut(.13);next.reset().setEffectiveWeight(1).fadeIn(.13).play();current=next;
 };
 select('Idle');mixer.update(.15);
 return {group,update(dt,pace){select(pace>2.25?'Run':pace>.14?'Walk':'Idle');if(current)current.timeScale=pace>2.25?Math.min(1.25,pace/3.8):pace>.14?Math.min(1.35,Math.max(.5,pace/1.35)):1;mixer.update(Math.min(.12,dt));},
 dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);group.removeFromParent();materials.forEach(m=>m.dispose());}};
}
interface PopulationOptions{
 plans:readonly CitizenPlan[];ground:(x:number,z:number)=>number;clear:(p:Point)=>boolean;
 lowDetail?:boolean; load?:typeof loadPsxCivilian;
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
    const next=stepCitizen(s,step,this.time,enemies,sound,p=>this.opts.clear(p)&&this.actors.every(b=>b===a||citizenDist(p,b.state)>.67));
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
  return this.actors.some(a=>!!a.art&&a.state.role==='doctor'&&a.state.panic<=0&&citizenDist(a.state,player)<3.2&&safeDoctor(a.state,enemies));
 }
 get snapshot(){return this.actors.map(a=>({...a.state,loaded:!!a.art}));}
 dispose(){if(this.disposed)return;this.disposed=true;this.actors.forEach(a=>a.art?.dispose());this.actors=[];this.group.removeFromParent();this.group.clear();this.ringGeo.dispose();this.crossGeo.dispose();this.citizenMat.dispose();this.medicalMat.dispose();this.rescueMat.dispose();}
}
