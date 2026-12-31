import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SectorZeroEngine} from '../src/game/engine';
import {DEFAULT_SAVE,getMission} from '../src/game/data';

const methods=SectorZeroEngine.prototype as any;
test('engine activates boss targeting only for the user-selected boss mission',()=>{
 const boss={kind:'boss',hp:3800,x:0,z:-18,radius:2.85};
 const fixture={
  fieldAidCooldown:0,fieldAidStatus:0,fieldAid:0,aiEnabled:true,
  playerX:0,playerZ:0,playerHp:100,playerMaxHp:100,playerShield:100,playerMaxShield:100,
  arenaRadius:34,aiTick:0,roamTimer:7,roam:{x:20,z:0},
  enemies:[boss],bullets:[],waypointBeacons:[],nests:[],pickups:[],breakables:[],obstacles:[],
  save:DEFAULT_SAVE,activeWeaponId:'rifle',
  mission:getMission('m5-boss'),missionFinishPending:false
 };
 const neutral={held:false,x:0,z:0};
 let decision=methods.planAI.call(fixture,.05,neutral);
 assert.equal(decision.fire,true);assert.equal(decision.aim,boss);assert.equal(decision.status,'AUTO BOSS');
 fixture.mission=getMission('m1');fixture.aiTick=0;
 decision=methods.planAI.call(fixture,.05,neutral);assert.equal(decision.fire,false);
 fixture.mission=getMission('m5-boss');fixture.missionFinishPending=true;fixture.aiTick=0;
 decision=methods.planAI.call(fixture,.05,neutral);assert.equal(decision.fire,false);
});
test('boss defeat waits for confirmation when AI is on; manual mission retains normal completion',()=>{
 const make=(aiEnabled:boolean)=>{
   const group=new THREE.Group(),root=new THREE.Group(),shadow=new THREE.Group();group.add(root,shadow);
   const boss={kind:'boss',x:0,z:-5,radius:3,scoreValue:200,creditValue:20,rig:{root},shadow};
   let ended=0,hud=0;
   const e={aiEnabled,missionFinishPending:false,mode:'playing',bossEntity:boss,enemies:[boss],entityGroup:group,
      kills:0,comboCount:0,score:0,creditsEarned:0,waveSpawnQueue:['crawler'],
      groundHeightAt:()=>0,spawnParticles:()=>{},addDecal:()=>{},triggerExplosion:()=>{},
      clearBossEffects:()=>{},showBanner:()=>{},emitHud:()=>hud++,finishMission:(won:boolean)=>{assert.equal(won,true);ended++}};
   methods.killEnemy.call(e,boss);
   return {e,getEnded:()=>ended,getHud:()=>hud};
 };
 const auto=make(true);
 assert.equal(auto.e.missionFinishPending,true);assert.equal(auto.e.bossEntity,null);assert.equal(auto.getEnded(),0);
 assert.equal(auto.getHud(),1);assert.equal(auto.e.waveSpawnQueue.length,0);
 methods.confirmMission.call(auto.e);assert.equal(auto.getEnded(),1);
 const manual=make(false);assert.equal(manual.getEnded(),1);
});
