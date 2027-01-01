import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignCivilianPlans,bossCivilianPlans,indoorCivilianPlans,indoorCivilianClear} from '../src/game/psxScenePlans';
import {generateInterconnectedWorld} from '../src/game/worldGen';
import {toLocal,wallBlocked,clearRuinLane} from '../src/game/ruin';
import {citizenDist} from '../src/game/psxCivilians';

test('campaign populations instantiate bounded support and refugees across seeded mission maps',()=>{
 for(const radius of [57,70,83,88])for(let seed=1;seed<=20;seed++){
  const l=generateInterconnectedWorld(seed,radius,false);
  const clear=(p:{x:number;z:number})=>Math.hypot(p.x,p.z)<radius-2&&l.props.every(o=>citizenDist(p,o)>o.colliderRadius+.55);
  const p=campaignCivilianPlans(l,clear);
  assert.ok(p.length>=6&&p.length<=11);assert.ok(p.some(a=>a.role==='doctor'));assert.ok(p.some(a=>a.role==='rescuer'));
  assert.ok(p.every(clear));
 }
});
test('boss perimeter contains only non-healing visitors, not boss spawn center',()=>{
 for(const radius of [34,38,39,42]){
  const clear=(p:{x:number;z:number})=>Math.hypot(p.x,p.z)<radius-2&&citizenDist(p,{x:9,z:10})>2;
  const people=bossCivilianPlans(radius,clear);
  assert.equal(people.length,3);assert.ok(people.every(p=>p.role!=='doctor'&&p.z>6&&clear(p)));
 }
});
test('surface, B1 and B2 personnel remain in first room and cannot path through partition',()=>{
 for(const ruin of [{x:44,z:3,yaw:Math.PI/2},{x:0,z:0,yaw:0,bunker:true},{x:0,z:0,yaw:0,bunker:true,lab:true}]){
  const p=indoorCivilianPlans(ruin,()=>true);
  assert.equal(p.length,3);
  assert.ok(p.some(a=>a.role==='doctor')&&p.some(a=>a.role==='rescuer'));
  for(const a of p){assert.ok(indoorCivilianClear(ruin,a));assert.ok(!wallBlocked(toLocal(ruin,a),.65,ruin));}
  assert.ok(!indoorCivilianClear(ruin,{x:ruin.x,z:ruin.z}));
 }
 assert.equal(clearRuinLane({x:0,z:0,yaw:0,bunker:true},{x:0,z:21},{x:0,z:12}),false);
});
