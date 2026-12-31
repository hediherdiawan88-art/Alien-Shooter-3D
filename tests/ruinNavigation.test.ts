import assert from 'node:assert/strict';
import {test} from 'node:test';
import {clearRuinLane,ruinWalkNext,ruinRoomCenters,resolveRuinMove,containsRuin,toWorld,type RuinPlan} from '../src/game/ruin.ts';
import {decideCompanion,distance,type CompanionInput} from '../src/game/survivorAi.ts';
const plans:RuinPlan[]=[{x:20,z:30,yaw:Math.PI/2},{x:0,z:0,yaw:0,bunker:true},{x:0,z:0,yaw:0,bunker:true,lab:true}];
test('wall visibility uses exact solid geometry even in rotated levels',()=>{
 for(const p of plans){
  const a=toWorld(p,{x:0,z:p.bunker?21:10}),b=toWorld(p,{x:0,z:p.bunker?11:0});
  assert.equal(clearRuinLane(p,a,b),false);
  const portalX=p.lab?-15:p.bunker?14:8;
  assert.equal(clearRuinLane(p,toWorld(p,{x:portalX,z:p.bunker?18:7}),toWorld(p,{x:portalX,z:p.bunker?14:3}),.719),true);
 }
});
test('route from every room to every other room without crossing walls',()=>{
 for(const p of plans){
  const rooms=ruinRoomCenters(p);
  for(const start of rooms)for(const goal of rooms){
   let pos=start;
   for(let step=0;step<1600&&distance(pos,goal)>.25;step++){
    const i:CompanionInput={pos,hp:1,shield:1,range:30,arenaRadius:100,threats:[],danger:[],supplies:[],crates:[],obstacles:[],forbidden:[],roam:goal,manual:{held:false,x:0,z:0},enabled:true,walkNext:q=>ruinWalkNext(p,pos,q),walkClear:(a,b)=>clearRuinLane(p,a,b,.719)};
    const d=decideCompanion(i);
    const next={x:pos.x+d.x*.25,z:pos.z+d.z*.25};
    const moved=resolveRuinMove(p,pos,next,.72);
    assert.ok(clearRuinLane(p,pos,moved,0),JSON.stringify({pos,moved,p}));
    assert.ok(containsRuin(p,moved,0));
    pos=moved;
   }
   assert.ok(distance(pos,goal)<.3,JSON.stringify({p,start,goal,pos}));
  }
 }
});
test('navigation can walk away from the inside face of the wall',()=>{
 const p=plans[1],pos={x:0,z:17.096},goal={x:0,z:21};
 assert.deepEqual(ruinWalkNext(p,pos,goal),goal);
});

import {SectorZeroEngine} from '../src/game/engine';
import {DEFAULT_SAVE,getMission} from '../src/game/data';
const engineMethods=SectorZeroEngine.prototype as any;
test('engine ignores unseen aliens and outdoor residents while inside the ruin',()=>{
 for(const plan of plans){
  const pos=toWorld(plan,{x:0,z:plan.bunker?21:10});
  const hidden={...toWorld(plan,{x:0,z:plan.bunker?11:0}),hp:50,radius:1,kind:'crawler'};
  const outside={...toWorld(plan,{x:plan.bunker?21:13,z:pos.z===21?21:10}),hp:50,radius:1,kind:'crawler'};
  const fixture:any={fieldAidCooldown:0,fieldAidStatus:0,fieldAid:0,aiEnabled:true,playerX:pos.x,playerZ:pos.z,
   playerHp:100,playerMaxHp:100,playerShield:100,playerMaxShield:100,arenaRadius:100,aiTick:.08,roamTimer:7,roomRoamIndex:-1,
   roam:pos,aiDecision:{x:1,z:0,aim:hidden,fire:true,status:'AUTO HUNT'},ruinPlan:plan,bunkerActive:!!plan.bunker,
   enemies:[hidden,outside],bullets:[],waypointBeacons:[],nests:[],pickups:[],breakables:[],obstacles:[],
   save:DEFAULT_SAVE,activeWeaponId:'rifle',mission:getMission('m6-freeroam'),missionFinishPending:false};
  const d=engineMethods.planAI.call(fixture,.01,{held:false,x:0,z:0});
  assert.equal(d.aim,null);assert.equal(d.fire,false);assert.equal(d.status,'EXPLORE');
  const live={...toWorld(plan,{x:0,z:plan.bunker?18:7}),hp:50,radius:1,kind:'crawler'};
  fixture.enemies.push(live);fixture.aiTick=0;
  const manual=engineMethods.planAI.call(fixture,.01,{held:true,x:-.5,z:.1});
  assert.equal(manual.aim,live);assert.equal(manual.fire,true);assert.equal(manual.x,-.5);assert.equal(manual.z,.1);
 }
});
test('menu framing cannot reveal hidden accessories',()=>{
 const rig={weaponMount:{visible:false},flashlightMount:{visible:false}};
 const fixture={mode:'showcase',playerRig:rig,realisticChar:{},showcaseOffsetTarget:0};
 engineMethods.setShowcaseFraming.call(fixture,'left');
 engineMethods.setShowcaseFraming.call(fixture,'right');
 assert.equal(rig.weaponMount.visible,false);assert.equal(rig.flashlightMount.visible,false);
});
