import * as THREE from 'three';
import { createRng, type GeneratedWorld } from './worldGen';
import { addDeepProp, disposeDeepProp } from './deepProps';
import { loadDeepActor, type DeepActor } from './deepActors';
import { createRealisticCharacterRig } from './characterLoader';
import { getOperative } from './data';
import type { Point } from './survivorAi';
import type { EnemyKind } from './types';

export type CitySiteKind='market'|'cache'|'crash';
export interface CitySite extends Point {kind:CitySiteKind;radius:number;yaw:number;label:string}
export interface CityDiscovery extends Point {kind:CitySiteKind;label:string}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z);
const ROAD_CLEARANCE=3.6;

function laneDistance(p:Point,r:GeneratedWorld['roads'][number]){
 const dx=r.bx-r.ax,dz=r.bz-r.az;
 const t=Math.max(0,Math.min(1,((p.x-r.ax)*dx+(p.z-r.az)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(p.x-r.ax-dx*t,p.z-r.az-dz*t);
}

/** Reserved free-roam plots near the existing city, not on its main streets. */
export function planLivingCity(layout:GeneratedWorld,excluded:(p:Point,r:number)=>boolean=()=>false):CitySite[]{
 const zone=layout.zones.find(z=>z.id==='city');if(!zone)return [];
 const rng=createRng(layout.seed^0x6a71ce),sites:CitySite[]=[];
 const base=Math.atan2(zone.z,zone.x),phase=rng()*.2;
 for(const kind of ['market','cache','crash'] as const){
   const radius=kind==='market'?7:kind==='cache'?5.5:8.5;
   const points:Point[]=[];
   // Search city outskirts along rings, with a useful deterministic wider fallback.
   for(const dist of [13,18,23,29,35]){
     for(let i=0;i<24;i++){
       const a=base+phase+i*Math.PI/12;
       points.push({x:zone.x+Math.cos(a)*dist,z:zone.z+Math.sin(a)*dist});
     }
   }
   const possible=points.filter(p=>Math.hypot(p.x,p.z)<layout.arenaRadius-radius-3
    &&Math.hypot(p.x,p.z)>22+radius
    &&!excluded(p,radius)
    &&sites.every(s=>distance(s,p)>s.radius+radius+5)
    &&layout.roads.every(r=>laneDistance(p,r)>radius+ROAD_CLEARANCE)
    &&layout.waypoints.every(w=>distance(w,p)>radius+6));
   possible.sort((a,b)=>distance(a,zone)-distance(b,zone));
   const p=possible[0];if(!p)continue;
   const yaw=Math.atan2(zone.x-p.x,zone.z-p.z);
   sites.push({...p,kind,radius,yaw,label:kind==='market'?'Pos barter penyintas':kind==='cache'?'Gudang rahasia E-09':'Helikopter jatuh'});
 }
 return sites;
}
export function reserveLivingCity(layout:GeneratedWorld,sites:readonly CitySite[]){
 layout.props=layout.props.filter(p=>sites.every(s=>distance(p,s)>s.radius+p.colliderRadius+1));
 layout.breakables=layout.breakables.filter(p=>sites.every(s=>distance(p,s)>s.radius+1));
}

/** Session-local reward gate, cannot be triggered repeatedly by walking back and forth. */
export class CityDiscoveryState{
 private visited=new Set<CitySiteKind>();
 discover(sites:readonly CitySite[],p:Point):CityDiscovery|null{
  for(const s of sites){
   if(this.visited.has(s.kind)||distance(s,p)>1.65)continue;
   this.visited.add(s.kind);return {kind:s.kind,x:s.x,z:s.z,label:s.label};
  }
  return null;
 }
 has(kind:CitySiteKind){return this.visited.has(kind)}
}

/** Fictional variation in ordinary alien color/size/strength only. */
export const ALIEN_MUTATIONS=[
 {id:'ashen',tint:'#f2d7be',hp:1.14,pace:.96,size:1.05},
 {id:'violet',tint:'#d6b7ff',hp:1.22,pace:.91,size:1.08},
 {id:'viridian',tint:'#b5e7c0',hp:1.06,pace:1.09,size:1.02},
] as const;
export function chooseAlienMutation(kind:EnemyKind,rng=Math.random){
 if(kind==='boss'||rng()>=.22)return null;
 return ALIEN_MUTATIONS[Math.min(ALIEN_MUTATIONS.length-1,Math.floor(Math.max(0,rng())*ALIEN_MUTATIONS.length))];
}

export interface LivingCityOptions{
 sites:readonly CitySite[];groundHeightAt:(x:number,z:number)=>number;lowDetail?:boolean;
 loadActor?:typeof loadDeepActor;
}
async function loadMerchant():Promise<DeepActor|null>{
 // Reuse the already bundled, more natural adult hero rig as a civilian
 // trader. Avoid a separate model download or duplicated embedded textures.
 try{
  const rig=await createRealisticCharacterRig(getOperative('survivor-matt'));
  if(rig)return {group:rig.modelGroup,kind:'survivor-matt',animations:['Idle','Walk','Run'],update(dt){rig.updateLocomotion(dt,0);},dispose(){rig.dispose();rig.modelGroup.removeFromParent();}};
 }catch{}
 return loadDeepActor('survivor-shaun');
}
interface SiteArt{
 site:CitySite;root:THREE.Group;actor?:DeepActor;signal:THREE.MeshStandardMaterial;clue:THREE.Group;time:number
}
export class LivingCity{
 readonly group=new THREE.Group();readonly discovered=new CityDiscoveryState();
 private props:THREE.Group[]=[];
 private sites:SiteArt[]=[];
 private disposed=false;
 constructor(private opts:LivingCityOptions){
  this.group.name='LIVING_CITY';for(const s of opts.sites)this.makeSite(s);
 }
 private makeSite(s:CitySite){
  const ground=this.opts.groundHeightAt,root=new THREE.Group();
  root.name='LIVING_CITY_'+s.kind;root.position.set(s.x,ground(s.x,s.z),s.z);
  root.rotation.y=s.yaw;this.group.add(root);
  const mat=(c:string,metal=.1)=>new THREE.MeshStandardMaterial({color:c,roughness:.86,metalness:metal});
  const concrete=mat('#555c5b'),dark=mat('#303a3e',.35),steel=mat('#788080',.45);
  const color=s.kind==='market'?'#34d399':s.kind==='cache'?'#a78bfa':'#fbbf24';
  const signal=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:1.4});
  const box=(name:string,w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number)=>{
   const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.name=name;b.position.set(x,y,z);b.receiveShadow=true;b.castShadow=!this.opts.lowDetail;root.add(b);return b;
  };
  const prop=(k:Parameters<typeof addDeepProp>[1],x:number,z:number,w:number,h:number,d:number,yaw=0)=>{
   const p=addDeepProp(root,k,{x,y:0,z,width:w,height:h,depth:d,yaw});this.props.push(p);return p;
  };
  if(s.kind==='crash'){
   // The actual wreck model is supplied by the engine's artist vehicle loader.
   // These licensed props form its search perimeter; the center stays open.
   for(const x of [-4.8,4.8])prop('concrete_road_barrier_02',x,1.5,.65,.7,2.2);
   prop('plastic_crate_02',-3.8,-3.3,1.3,1.0,1.2);
   prop('hand_truck',4.1,3.0,.9,1.3,.8);
  }else{
   // Open, fully traversable canopy and lane; solid-looking decorations stay
   // well outside the lane and do not contribute new pathfinding blockers.
   box('worn-platform',s.kind==='market'?8.6:6.2,.08,7.4,concrete,0,.04,0);
   const width=s.kind==='market'?4.0:2.9;
   for(const x of [-width,width]){
    for(const z of [-3.4,3.0])box('rusty-column',.22,3.4,.22,steel,x,1.7,z);
    box('side-roof-edge',.19,.22,6.8,dark,x,3.45,-.2);
    box('outer-guard-rail',.14,.3,5.8,steel,x,.45,-.2);
    prop('concrete_road_barrier_02',x,1.5,.6,.6,2.0);
   }
   box('awning',width*2+.4,.18,2.0,dark,0,3.5,-2.5);
   box('roof-beacon',1.4,.16,.14,signal,0,3.55,-1.42);
   prop('plastic_crate_02',-width+.65,-2.6,1.25,.95,1.2);
   prop('utility_box_01',width-.67,-2.55,.78,1.5,.65);
   prop('hand_truck',width-.7,-.8,.8,1.1,.7);
   if(s.kind==='market'){
    prop('plastic_crate_02',-width+.65,-.7,1.25,.95,1.2);
    prop('barrel_03',width-.6,1.6,.75,1.05,.75);
   }
  }
  // Readable diegetic sign, built only in browser where canvas is available.
  if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
   const ctx=canvas.getContext('2d');
   if(ctx){
    ctx.fillStyle='#162027';ctx.fillRect(0,0,512,128);
    ctx.lineWidth=8;ctx.strokeStyle=color;ctx.strokeRect(4,4,504,120);
    ctx.fillStyle=color;ctx.font='bold 34px monospace';ctx.textAlign='center';
    ctx.fillText(s.kind==='market'?'SURVIVOR EXCHANGE':s.kind==='cache'?'E-09 / SUPPLIES':'SOS / CRASH SITE',256,56,475);
    ctx.font='22px monospace';ctx.fillStyle='#d9e5e7';ctx.fillText(s.kind==='market'?'POS PENYINTAS':s.kind==='cache'?'CARI LOGISTIK':'JEJAK PENYINTAS',256,92);
    const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
    const signMaterial=new THREE.MeshBasicMaterial({map:tex});
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(3.9,.98),signMaterial);
    sign.position.set(0,s.kind==='crash'?1.4:2.72,-1.38);root.add(sign);
   }
  }
  // Lit in-world trail visible at night, no radar clutter or extra lights.
  const clue=new THREE.Group();clue.name='site-trail';root.add(clue);
  const trailMat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.72,depthWrite:false});
  for(let i=0;i<5;i++){
   const q=new THREE.Mesh(new THREE.RingGeometry(.20,.31,12),trailMat);
   q.rotation.x=-Math.PI/2;
   const z=1.8+i*.82;
   const xw=s.x+Math.sin(s.yaw)*z,zw=s.z+Math.cos(s.yaw)*z;
   q.position.set(0,ground(xw,zw)-root.position.y+.13,z);clue.add(q);
  }
  const core=new THREE.Mesh(new THREE.TorusGeometry(.70,.045,6,24),signal);
  core.rotation.x=Math.PI/2;core.position.y=.20;root.add(core);
  const art:SiteArt={site:s,root,signal,clue,time:0};this.sites.push(art);
  if(s.kind==='market'){
   void (this.opts.loadActor?this.opts.loadActor('survivor-shaun'):loadMerchant()).then(actor=>{
    if(!actor)return;if(this.disposed){actor.dispose();return;}
    art.actor=actor;actor.group.position.set(1.7,0,-1.5);actor.group.rotation.y=.2;root.add(actor.group);
   }).catch(()=>{});
  }
 }
 /** Returns a one-time discovery effect; the game owns pickups and notifications. */
 update(dt:number,p:Point,nightActive=false):CityDiscovery|null{
   if(this.disposed)return null;
   dt=Math.max(0,Math.min(.12,Number.isFinite(dt)?dt:0));
   for(const a of this.sites){
    a.time+=dt;const close=distance(p,a.site)<11;
    a.signal.emissiveIntensity=(nightActive?1.8:1.1)+Math.sin(a.time*2)*.1;
    a.clue.visible=!this.discovered.has(a.site.kind);
    if(a.actor&&close){
     a.actor.update(dt,0,Math.sin(a.time*.3)>.9?'wave':'idle');
     a.actor.group.rotation.y=Math.atan2(p.x-a.site.x,p.z-a.site.z)-a.site.yaw;
    }
   }
   return this.discovered.discover(this.opts.sites,p);
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  this.props.forEach(disposeDeepProp);this.props=[];
  for(const a of this.sites)a.actor?.dispose();
  // Avoid touching shared skeletal geometry even if actor dispose leaves a root.
  for(const a of this.sites)if(a.actor)a.actor.group.removeFromParent();
  const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
  this.group.traverse(obj=>{const m=obj as THREE.Mesh;if(m.isMesh&&!m.userData.deepShared){gs.add(m.geometry);for(const mat of Array.isArray(m.material)?m.material:[m.material])ms.add(mat);}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>{const map=(m as THREE.MeshBasicMaterial).map;if(map instanceof THREE.CanvasTexture)map.dispose();m.dispose();});this.sites=[];
  this.group.clear();this.group.removeFromParent();
 }
}
