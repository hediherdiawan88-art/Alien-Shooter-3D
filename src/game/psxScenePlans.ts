import type {Point} from './survivorAi';
import type {CitizenPlan,CivilianKind,CitizenRole} from './psxCivilians';
import {containsRuin,toLocal,toWorld,wallBlocked,type RuinPlan} from './ruin';
import type {GeneratedWorld} from './worldGen';
import {planCivilians,citizenDist} from './psxCivilians';

/** Every campaign has a small nearby support team plus refugees in its city. */
export function campaignCivilianPlans(layout:GeneratedWorld,clear:(p:Point)=>boolean){
 return planCivilians(layout,null,null,clear).slice(0,11);
}
type Placement={x:number;z:number;role:CitizenRole;kind:CivilianKind;phase:number};
const placements:Placement[]=[
 {x:-7,z:21,role:'doctor',kind:'doctor-a',phase:.4},
 {x:7,z:21,role:'rescuer',kind:'rescuer-b',phase:2.1},
 {x:4,z:23.7,role:'citizen',kind:'civilian-c',phase:1.4},
];
/** Perimeter of boss arenas, outside the center where the encounter starts.
 * Only passive rescuers/refugees; no additional health restoration here. */
export function bossCivilianPlans(radius:number,clear:(p:Point)=>boolean):CitizenPlan[]{
 const out:CitizenPlan[]=[];
 for(const [i,p] of [{x:-9,z:9,role:'rescuer',kind:'rescuer-a'},{x:9,z:10,role:'rescuer',kind:'rescuer-b'},{x:3.8,z:14,role:'citizen',kind:'civilian-d'}].entries()){
  for(let j=0;j<12;j++){
   const a=j*2.399963,dist=j===0?0:2+(j%4)*.7;
   const q={x:p.x+Math.cos(a)*dist,z:p.z+Math.sin(a)*dist};
   if(q.z>6&&Math.hypot(q.x,q.z)<radius-3&&clear(q)&&out.every(x=>citizenDist(x,q)>2.1)){
    out.push({...q,role:p.role as CitizenRole,kind:p.kind as CivilianKind,phase:i*1.8});break;
   }
  }
 }
 return out;
}
/** Interior personnel remain on the entrance side of the first wall instead of
 * wandering through the maze or materializing in a sealed room. */
export function indoorCivilianClear(plan:RuinPlan,p:Point){
 const l=toLocal(plan,p);
 return containsRuin(plan,p,-.8)&&!wallBlocked(l,.65,plan)&&
   (plan.bunker?l.z>17.5&&Math.abs(l.x)<10.5:l.z>6.6&&Math.abs(l.x)<10.3);
}
export function indoorCivilianPlans(plan:RuinPlan,clear:(p:Point)=>boolean):CitizenPlan[]{
 const list=plan.bunker?placements:[
  {x:-3.6,z:11,role:'doctor',kind:'doctor-b',phase:.6},
  {x:3.6,z:11.9,role:'rescuer',kind:'rescuer-a',phase:2.2},
  {x:1,z:9.3,role:'citizen',kind:'civilian-a',phase:1.2},
 ] as Placement[];
 const out:CitizenPlan[]=[];
 for(const {x,z,role,kind,phase} of list){
  for(let i=0;i<20;i++){
   const r=i===0?0:1+(i%4)*.65,a=i*2.399963;
   const q=toWorld(plan,{x:x+Math.cos(a)*r,z:z+Math.sin(a)*r});
   if(!indoorCivilianClear(plan,q)||!clear(q)||out.some(p=>citizenDist(p,q)<2))continue;
   out.push({...q,role,kind,phase});break;
  }
 }
 return out;
}
