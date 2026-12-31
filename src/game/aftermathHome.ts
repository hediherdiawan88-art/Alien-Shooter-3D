import * as THREE from 'three';
import { loadDeepActor, type DeepActor, type DeepActorKind } from './deepActors';
import { addDeepProp, disposeDeepProp } from './deepProps';

/** A non-combat, offline visual home hub. The engine owns gameplay and saves. */
export interface HomePoint { x:number;z:number }
export interface HomePlayer extends HomePoint { y:number }
export interface AftermathHomeOptions extends HomePlayer {
 tier:number;
 lowDetail?:boolean;
 groundHeightAt?:(x:number,z:number)=>number;
 dogKind?:'shepherd'|'pug';
 /** Dependency injection for deterministic tests, optional in production. */
 loadActor?:(kind:DeepActorKind)=>Promise<DeepActor|null>;
}
export const HOME_TIER_LABELS=['POS SINGGAH','POS LOGISTIK','MARKAS AFTERMATH'] as const;
export const clampHomeTier=(value:number)=>Math.max(0,Math.min(2,Math.trunc(Number.isFinite(value)?value:0)));

/** Follow a player at a friendly distance, without attacking or teleporting through levels. */
export function stepHomeCompanion(pos:HomePoint,player:HomePoint,dt:number):HomePoint & {pace:number;teleported:boolean} {
 const safeDt=Math.max(0,Math.min(Number.isFinite(dt)?dt:0,.12));
 const dx=player.x-pos.x,dz=player.z-pos.z,dist=Math.hypot(dx,dz);
 if(!Number.isFinite(dist)||dist<1e-5)return {...pos,pace:0,teleported:false};
 // A scene restoration or very distant player should not keep a companion stranded.
 if(dist>32)return {x:player.x-2.3,z:player.z+1.6,pace:0,teleported:true};
 const step=Math.min(Math.max(0,dist-2.5),safeDt*Math.min(7.7,1.7+Math.max(0,dist-2.5)*1.8));
 return {x:pos.x+dx/dist*step,z:pos.z+dz/dist*step,pace:safeDt>0?step/safeDt:0,teleported:false};
}
/** Optional in-world hint for loose supplies; never collects or grants items. */
export function nearestHomeSupply(player:HomePoint,supplies:readonly HomePoint[],range=13):HomePoint|null {
 let best:HomePoint|null=null,bestDist=range;
 for(const s of supplies){
  const d=Math.hypot(player.x-s.x,player.z-s.z);
  if(d<bestDist){best=s;bestDist=d;}
 }
 return best;
}

export class AftermathHome {
 readonly group=new THREE.Group();
 private readonly structure=new THREE.Group();
 private readonly companionAnchor=new THREE.Group();
 private readonly props:THREE.Group[]=[];
 private readonly visitors:{actor:DeepActor;x:number;z:number;phase:number}[]=[];
 private dog:DeepActor|null=null;
 private disposed=false;
 private marker:THREE.Group;
 private t=0;
 private tierValue=0;
 private opts:AftermathHomeOptions;
 private readonly ground:(x:number,z:number)=>number;
 private readonly actorLoad:(kind:DeepActorKind)=>Promise<DeepActor|null>;
 private readonly lightMaterials:THREE.MeshStandardMaterial[]=[];
 private companionEnabled=true;
 constructor(options:AftermathHomeOptions){
  this.opts=options;
  this.ground=options.groundHeightAt??(()=>options.y);
  this.actorLoad=options.loadActor??loadDeepActor;
  this.group.name='AFTERMATH_HOME';
  this.group.position.set(options.x,options.y,options.z);
  this.structure.name='home-structure';this.group.add(this.structure);
  this.companionAnchor.name='home-companion';this.companionAnchor.position.set(0,0,3.5);
  this.group.add(this.companionAnchor);
  this.marker=new THREE.Group();this.marker.name='companion-supply-hint';this.marker.visible=false;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.8,.07,8,32),new THREE.MeshBasicMaterial({color:'#34d399',transparent:true,opacity:.8,depthWrite:false}));
  ring.rotation.x=-Math.PI/2;this.marker.add(ring);
  const pin=new THREE.Mesh(new THREE.OctahedronGeometry(.25),new THREE.MeshBasicMaterial({color:'#a7f3d0'}));pin.position.y=.9;this.marker.add(pin);
  this.group.add(this.marker);
  this.setTier(options.tier);
  // Named, passive authored occupants. No weapons, enemies, collisions or item grants.
  this.loadVisitor('survivor-lis',-3.7,2.45,.4);
  this.loadVisitor('survivor-matt',3.7,2.1,2.8);
  void this.actorLoad(options.dogKind??'shepherd').then(actor=>{
   if(!actor)return;
   if(this.disposed){actor.dispose();return;}
   this.dog=actor;this.companionAnchor.add(actor.group);
  }).catch(()=>{});
 }
 get tier(){return this.tierValue}
 get label(){return HOME_TIER_LABELS[this.tierValue]}
 get isDisposed(){return this.disposed}
 get companion(){return this.dog}
 private loadVisitor(kind:DeepActorKind,x:number,z:number,phase:number){
  void this.actorLoad(kind).then(actor=>{
   if(!actor)return;
   if(this.disposed){actor.dispose();return;}
   actor.group.position.set(x,this.localGround(x,z),z);
   actor.group.rotation.y=phase;
   this.group.add(actor.group);this.visitors.push({actor,x,z,phase});
  }).catch(()=>{});
 }
 private localGround(x:number,z:number){return this.ground(x+this.opts.x,z+this.opts.z)-this.opts.y;}
 private releaseStructure(){
  // Artist template instances retain shared geometry/material in the GLB cache.
  for(const prop of this.props)disposeDeepProp(prop);
  this.props.length=0;
  const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
  this.structure.traverse(o=>{const mesh=o as THREE.Mesh;if(mesh.isMesh&&!mesh.userData.deepShared){gs.add(mesh.geometry);for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])ms.add(m);}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());this.structure.clear();this.lightMaterials.length=0;
 }
 setTier(value:number){
  if(this.disposed)return;
  const tier=clampHomeTier(value);
  if(this.structure.children.length&&tier===this.tierValue)return;
  this.releaseStructure();this.tierValue=tier;
  const mat=(color:string,metalness=.08,roughness=.88)=>new THREE.MeshStandardMaterial({color,metalness,roughness});
  const concrete=mat('#65747a'),rubber=mat('#263139'),steel=mat('#4b626a',.45,.65),warm=mat('#bd8d57',.12,.86),dark=mat('#20353b',.27,.68);
  const lamp=new THREE.MeshStandardMaterial({color:'#fff4d3',emissive:'#eaa754',emissiveIntensity:1.9,metalness:.08,roughness:.45});
  const teal=new THREE.MeshStandardMaterial({color:'#b0e9db',emissive:'#34d399',emissiveIntensity:1.55,metalness:.12,roughness:.45});
  this.lightMaterials.push(lamp,teal);
  const mesh=(name:string,geo:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number,localGround=false)=>{
   const o=new THREE.Mesh(geo,m);o.name=name;o.position.set(x,y+(localGround?this.localGround(x,z):0),z);o.castShadow=!this.opts.lowDetail;o.receiveShadow=true;this.structure.add(o);return o;
  };
  const box=(name:string,w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number,localGround=false)=>mesh(name,new THREE.BoxGeometry(w,h,d),m,x,y,z,localGround);
  const prop=(kind:Parameters<typeof addDeepProp>[1],x:number,z:number,width:number,height:number,depth:number,yaw=0)=>{
   const p=addDeepProp(this.structure,kind,{x,y:this.localGround(x,z),z,width,height,depth,yaw});this.props.push(p);return p;
  };
  // Deck, open-air canopy and amber lanterns: a readable home silhouette beside the landing pad.
  const floor=box('shelter-deck',9.5,.13,6.5,concrete,0,.06,-.8);
  floor.receiveShadow=true;
  for(const x of [-4.5,4.5])for(const z of [-3.45,-.15])box('canopy-column',.23,3.15,.23,steel,x,1.575,z);
  const roof=box('canopy-roof',9.6,.2,3.65,dark,0,3.2,-1.8);roof.rotation.x=.04;
  box('roof-rim',9.6,.19,.24,steel,0,3.16,.12);
  box('back-wall',9.1,2.5,.19,steel,0,1.25,-3.72);
  for(const x of [-2.8,2.8])box('back-wall-light',1.7,.15,.08,lamp,x,2.6,-3.58);
  // Low raised benches and a glowing navigation emblem.
  for(const x of [-2.6,2.6]){
   box('bench-seat',2.5,.17,.65,warm,x,.85,-2.75);
   for(const o of [-.82,.82])box('bench-foot',.14,.72,.4,steel,x+o,.39,-2.75);
  }
  const homeRing=mesh('home-emblem',new THREE.TorusGeometry(1.23,.08,8,40),teal,0,.17,1.8);homeRing.rotation.x=-Math.PI/2;
  box('home-icon-h',.18,.05,1.30,teal,-.49,.18,1.8);box('home-icon-h',.18,.05,1.30,teal,.49,.18,1.8);box('home-icon-h',1.0,.05,.17,teal,0,.18,1.8);
  prop('plastic_crate_02',-4.2,1.9,1.1,.8,1.1);
  prop('utility_box_01',4.2,-1.8,.75,1.5,.55,-Math.PI/2);
  if(!this.opts.lowDetail){const light=new THREE.PointLight('#ffca85',9,8.5,2);light.position.set(0,2.8,-.8);this.structure.add(light);}
  // Tier 1 visibly extends the space with a supply wing, solar panels and warm path lights.
  if(tier>=1){
   const storage=new THREE.Group();storage.name='tier1-storage-solar';this.structure.add(storage);
   // Structural details remain in the existing owned group for straightforward disposal.
   box('storage-platform',3.8,.14,4.8,concrete,6.25,.07,-1.7);
   box('storage-awning',3.7,.19,4.6,dark,6.25,2.55,-1.7);
   for(const z of [-3.4,.15])box('storage-post',.2,2.5,.2,steel,7.95,1.25,z);
   for(const x of [-2.4,0,2.4]){
    const panel=box('solar-panel',2.1,.12,1.6,rubber,x,3.51,-2.4);panel.rotation.x=-.28;
    for(let c=-1;c<=1;c++){const slat=box('solar-cell',.55,.035,1.42,mat('#223e56',.38,.38),x+c*.66,3.58,-2.4);slat.rotation.x=-.28;}
   }
   prop('plastic_crate_02',5.6,-2.3,1.25,.85,1.1);prop('plastic_crate_02',7.1,-2.3,1.25,.85,1.1);prop('hand_truck',7.0,.05,.75,1.4,.8);
   for(const x of [-4.2,4.2]){box('path-light-pole',.11,.82,.11,steel,x,.41,2.5);box('path-light',.27,.18,.27,lamp,x,.88,2.5);}
  }
  // Tier 2 adds a little technical workshop, not a new combat mechanic.
  if(tier>=2){
   const workshop=new THREE.Group();workshop.name='tier2-workshop';this.structure.add(workshop);
   box('workshop-deck',3.6,.13,4.6,concrete,-6.4,.065,-1.8);
   box('workshop-canopy',3.6,.21,4.6,dark,-6.4,2.8,-1.8);
   for(const z of [-3.4,.05])box('workshop-post',.2,2.74,.2,steel,-8.0,1.37,z);
   box('workbench',3.0,.20,1.1,warm,-6.4,1.10,-2.6);
   for(const x of [-7.55,-5.25])box('workbench-leg',.18,1.0,.78,steel,x,.53,-2.6);
   box('workshop-console',2.2,.72,.15,rubber,-6.4,1.88,-3.25);
   for(const x of [-7.1,-6.4,-5.7])box('workshop-display',.50,.42,.04,teal,x,1.91,-3.14);
   prop('barrel_03',-7.3,.2,.85,1.0,.85);
   prop('utility_box_01',-5.6,.0,.65,1.25,.55,Math.PI/2);
   box('workshop-lamp',2.60,.15,.13,lamp,-6.4,2.62,-1.8);
  }
 }
 /** Turn the non-combat companion off, preserving the model cache. */
 setCompanionEnabled(on:boolean){this.companionEnabled=on;this.companionAnchor.visible=on;if(!on)this.marker.visible=false;}
 /** Tick only while the parent scene area is active (outdoor). Coordinates are world-space. */
 update(dt:number,player:HomePlayer,supplies:readonly HomePoint[]=[]){
  if(this.disposed||!Number.isFinite(dt)||!Number.isFinite(player.x)||!Number.isFinite(player.z))return;
  const step=Math.max(0,Math.min(dt,.12));this.t+=step;
  for(const m of this.lightMaterials)m.emissiveIntensity=1.7+.10*Math.sin(this.t*1.4);
  for(const v of this.visitors){
   const close=Math.hypot(player.x-this.opts.x-v.x,player.z-this.opts.z-v.z)<8.0;
   v.actor.update(step,0,close&&Math.sin(this.t*.4+v.phase)>.88?'wave':'idle');
   if(close)v.actor.group.rotation.y=THREE.MathUtils.damp(v.actor.group.rotation.y,Math.atan2(player.x-this.opts.x-v.x,player.z-this.opts.z-v.z),3,step);
  }
  const a=this.companionAnchor;
  if(this.companionEnabled){
   const x=a.position.x+this.opts.x,z=a.position.z+this.opts.z;
   const next=stepHomeCompanion({x,z},player,step);
   const mx=next.x-x,mz=next.z-z;
   a.position.set(next.x-this.opts.x,this.localGround(next.x-this.opts.x,next.z-this.opts.z),next.z-this.opts.z);
   if(Math.hypot(mx,mz)>.01){const yaw=Math.atan2(mx,mz),delta=Math.atan2(Math.sin(yaw-a.rotation.y),Math.cos(yaw-a.rotation.y));a.rotation.y+=delta*Math.min(1,step*9);}
   this.dog?.update(step,next.pace,'auto');
   const near=nearestHomeSupply(player,supplies);
   this.marker.visible=!!near;
   if(near){
    this.marker.position.set(near.x-this.opts.x,this.localGround(near.x-this.opts.x,near.z-this.opts.z)+.25,near.z-this.opts.z);
    this.marker.rotation.y=this.t*.7;this.marker.scale.setScalar(1+.09*Math.sin(this.t*3.1));
   }
  }
 }
 dispose(){
  if(this.disposed)return;this.disposed=true;
  this.releaseStructure();
  for(const v of this.visitors)v.actor.dispose();this.visitors.length=0;
  this.dog?.dispose();this.dog=null;
  this.marker.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){m.geometry.dispose();for(const mat of Array.isArray(m.material)?m.material:[m.material])mat.dispose();}});
  this.group.clear();this.group.removeFromParent();
 }
}
