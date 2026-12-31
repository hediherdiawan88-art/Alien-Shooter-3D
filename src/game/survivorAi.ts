// Pure gameplay-only companion policy. No mission destination or completion command.
export interface Point { x: number; z: number }
export interface Threat extends Point { radius: number; kind: string; hp: number }
export interface Supply extends Point { type: string; life: number }
export interface Circle extends Point { radius: number }
export interface CompanionInput {
  pos: Point; hp: number; shield: number; range: number; arenaRadius: number;
  threats: Threat[]; danger: (Point & {radius?:number})[]; supplies: Supply[]; crates: Point[];
  obstacles: Circle[]; forbidden: Circle[]; roam: Point;
  manual: { held: boolean; x: number; z: number };
  enabled: boolean;
  /** Only true after the player has explicitly entered the story boss arena. */
  allowBoss?: boolean;
  walkNext?: (goal:Point)=>Point|null;
  walkClear?: (from:Point,to:Point)=>boolean;
}
export interface CompanionDecision { x: number; z: number; aim: Point | null; fire: boolean; status: string }
export const distance = (a: Point,b: Point) => Math.hypot(a.x-b.x,a.z-b.z);
function norm(x:number,z:number) {
 const len=Math.hypot(x,z);
 return len>1 ? {x:x/len,z:z/len} : {x,z};
}
function towards(a:Point,b:Point) {
 const len=distance(a,b); return len<.1 ? {x:0,z:0} : {x:(b.x-a.x)/len,z:(b.z-a.z)/len};
}
function closest<T extends Point>(pos:Point, all:T[], pred:(v:T)=>boolean): T|undefined {
 let best:T|undefined, d=Infinity;
 for (const p of all) if(pred(p)) { const n=distance(pos,p); if(n<d){best=p;d=n;} }
 return best;
}
// Sample an abstract game-world lane for collision avoidance. Never choose goal circles.
function blocked(from:Point,to:Point,circles:Circle[], padding=.8) {
 const dx=to.x-from.x,dz=to.z-from.z,den=dx*dx+dz*dz;
 return circles.some(c=>{
   if(distance(from,c)<c.radius+padding && distance(to,c)>=distance(from,c)) return false;
   const t=den>0?Math.max(0,Math.min(1,((c.x-from.x)*dx+(c.z-from.z)*dz)/den)):0;
   return Math.hypot(c.x-from.x-t*dx,c.z-from.z-t*dz)<c.radius+padding;
 });
}
function steer(i:CompanionInput,want:Point) {
 const n=Math.hypot(want.x,want.z); if(n<.05)return {x:0,z:0};
 const base=Math.atan2(want.z,want.x),step=i.walkClear?Math.min(1.0,3.7*n):3.7;
 for (const off of [0,.45,-.45,.9,-.9,1.35,-1.35,1.9,-1.9,Math.PI]) {
   const x=Math.cos(base+off),z=Math.sin(base+off);
   const end={x:i.pos.x+x*step,z:i.pos.z+z*step};
   if(Math.hypot(end.x,end.z)>i.arenaRadius-3 || (i.walkClear&&!i.walkClear(i.pos,end)) || blocked(i.pos,end,i.obstacles) || blocked(i.pos,end,i.forbidden,.3)) continue;
   return {x:x*Math.min(1,n),z:z*Math.min(1,n)};
 }
 return {x:0,z:0};
}
export function decideCompanion(i:CompanionInput): CompanionDecision {
 const direct=norm(i.manual.x,i.manual.z);
 const stopped={x:0,z:0,aim:null,fire:false,status:'AI OFF'};
 if(!i.enabled)return {...stopped,...direct,status:i.manual.held?'MANUAL':'AI OFF'};
 const allowed=(t:Threat)=>t.hp>0&&(t.kind!=='boss'||i.allowBoss===true);
 const inSight=(t:Threat)=>allowed(t)&&distance(i.pos,t)<Math.min(i.range*.85,35)&&!blocked(i.pos,t,i.obstacles,.02);
 // Boss combat is scoped to the explicitly chosen boss mission. Prefer a
 // nearby ordinary alien only when it threatens the hero's immediate space.
 const nearby=closest(i.pos,i.threats,t=>inSight(t)&&t.kind!=='boss'&&distance(i.pos,t)<5);
 const boss=i.allowBoss?closest(i.pos,i.threats,t=>inSight(t)&&t.kind==='boss'):undefined;
 const target=nearby??boss??closest(i.pos,i.threats,inSight);
 let aim:Point|null=target??null;
 let fire=!!target;
 if(i.manual.held) return {...direct,aim,fire,status:'MANUAL · AI FIRE'};
 const nearest=closest(i.pos,i.threats,t=>t.hp>0);
 const nearestAllowed=closest(i.pos,i.threats,allowed);
 const danger=closest(i.pos,i.danger,p=>distance(i.pos,p)<(p.radius??3.5));
 const retreat=nearest&&distance(i.pos,nearest)<(nearest.kind==='boss'&&i.allowBoss ? Math.min(i.range*(i.hp<.45?.45:.28),i.hp<.45?9:6.8) : (i.hp<.45?9:4.4));
 let want:Point={x:0,z:0}; let status='EXPLORE';
 const walk=(goal:Point)=>{if(!i.walkNext)return towards(i.pos,goal);const q=i.walkNext(goal);if(!q)return {x:0,z:0};const d=distance(i.pos,q);const dir=towards(i.pos,q);return {x:dir.x*Math.min(1,d/.65),z:dir.z*Math.min(1,d/.65)};};
 if(danger||retreat) {
   const threat=danger??nearest!; want=towards(threat,i.pos);
   if(Math.hypot(want.x,want.z)<.1)want={x:1,z:0};
   status='EVADE';
 } else {
   const supply=closest(i.pos,i.supplies,p=>p.life>1&&distance(i.pos,p)<48&&(
      (p.type==='medkit'&&i.hp<.83)||(p.type==='shield'&&i.shield<.82)
   ));
   const relic=closest(i.pos,i.supplies,p=>p.type==='relic'&&p.life>1&&distance(i.pos,p)<17);
   if(supply){want=walk(supply);status=supply.type==='medkit'?'CARI MEDKIT':'CARI ARMOR';}
   else if(relic&&!nearestAllowed){want=walk(relic);status='CARI RELIK';}
   else if(target) {
     const d=distance(i.pos,target);
     if(target.kind==='boss'){
       const comfortable=Math.max(4,Math.min(i.range*.55,15));
       if(d>comfortable)want=walk(target);
       else if(d<comfortable*.66)want=towards(target,i.pos);
       else want={x:0,z:0};
       status='AUTO BOSS';
     }else{
       if(d>Math.min(i.range*.46,16))want=walk(target);
       else if(d<7)want=towards(target,i.pos);
       else want={x:0,z:0};
       status='AUTO HUNT';
     }
   } else if(nearestAllowed&&(nearestAllowed.kind==='boss'||distance(i.pos,nearestAllowed)<45)) {
     want=walk(nearestAllowed);status=nearestAllowed.kind==='boss'?'AUTO BOSS':'AUTO HUNT';
   } else {
     const crate=closest(i.pos,i.crates,c=>distance(i.pos,c)<24&&(i.hp<.85||i.shield<.72));
     if(crate){
       want=distance(i.pos,crate)>7?walk(crate):{x:0,z:0};
       if(distance(i.pos,crate)<i.range*.7&&!blocked(i.pos,crate,i.obstacles,.02)){aim=crate;fire=true}
       status='CARI SUPLAI';
     }else {
       want=walk(i.roam);
     }
   }
 }
 return {...steer(i,want),aim,fire,status};
}
export function nextRoam(origin:Point,radius:number,random:()=>number,avoid:Circle[]):Point{
 for(let n=0;n<18;n++){
   const a=random()*Math.PI*2, d=10+random()*20;
   const p={x:origin.x+Math.cos(a)*d,z:origin.z+Math.sin(a)*d};
   if(Math.hypot(p.x,p.z)<radius-5&&!avoid.some(c=>distance(p,c)<c.radius+4)) return p;
 }
 return {x:origin.x*.6,z:origin.z*.6};
}
