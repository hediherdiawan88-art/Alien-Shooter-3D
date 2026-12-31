import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {eventPosition,eventStatus,nextEventKind,EVENT_KINDS,bossPhaseColor} from '../src/game/worldEvents';
import {SectorZeroEngine} from '../src/game/engine';
import {getMission,DEFAULT_SAVE} from '../src/game/data';
const m=SectorZeroEngine.prototype as any;
test('event placement stays in arena and avoids obstacles',()=>{
 for(let i=0;i<500;i++){
  const p=eventPosition({x:22,z:0},34,[{x:10,z:0,radius:5}]);
  assert.ok(p);assert.ok(Math.hypot(p.x,p.z)<27);assert.ok(Math.hypot(p.x-10,p.z)>=9);
 }
 assert.equal(eventPosition({x:0,z:0},34,[{x:0,z:0,radius:999}]),null);
});
test('random event choices avoid repeats and duplicate elite encounters',()=>{
 for(const kind of EVENT_KINDS)for(let i=0;i<50;i++){const k=nextEventKind(kind,true);assert.notEqual(k,kind);assert.notEqual(k,'elite');}
 assert.equal(new Set([1,2,3].map(bossPhaseColor)).size,3);
});
test('events wait for landing, rescue proximity and enemy clearing, and expire',()=>{
 assert.equal(eventStatus('supply',1,true,0),'wait');assert.equal(eventStatus('supply',3,true,0),'complete');
 assert.equal(eventStatus('rescue',3,true,1),'wait');assert.equal(eventStatus('rescue',3,false,0),'wait');assert.equal(eventStatus('rescue',3,true,0),'complete');
 assert.equal(eventStatus('swarm',3,false,0),'complete');assert.equal(eventStatus('elite',3,true,1),'wait');
 for(const k of EVENT_KINDS)assert.equal(eventStatus(k,65,true,0),'expired');
});
test('actual engine: Free Roam capsule, one reward, reset and no campaign event',()=>{
 const drops:any[]=[],group=new THREE.Group();
 const e:any={mission:getMission('m6-freeroam'),playerX:0,playerZ:0,arenaRadius:60,obstacles:[],nests:[],enemies:[],
  eventTimer:0,previousEvent:null,encounter:null,entityGroup:group,groundHeightAt:()=>0,
  makeEncounterRing:m.makeEncounterRing,releaseEventArt:m.releaseEventArt,clearEncounter:m.clearEncounter,
  showBanner:()=>{},spawnPickup:(...args:any[])=>drops.push(args),spawnShockwave:()=>{},audio:{playPickup:()=>{}}};
 const orig=Math.random;Math.random=()=>0;
 try{
  m.updateWorldEvents.call(e,.1);
  assert.equal(e.encounter.kind,'supply');assert.equal(group.children.length,1);
  const capsule=e.encounter;e.playerX=capsule.x;e.playerZ=capsule.z;
  m.updateWorldEvents.call(e,1);assert.equal(drops.length,0);
  m.updateWorldEvents.call(e,1.6);assert.equal(drops.length,2);assert.equal(drops[0][2],'relic');assert.equal(e.encounter,null);assert.equal(group.children.length,0);
  m.updateWorldEvents.call(e,1);assert.equal(drops.length,2);
  e.mission=getMission('m1-outpost');e.eventTimer=0;m.updateWorldEvents.call(e,1);assert.equal(e.encounter,null);
 } finally{Math.random=orig;}
});
test('actual engine: relic collection grants finite overdrive and shield',()=>{
 const group=new THREE.Group(),mesh=new THREE.Group();group.add(mesh);
 const e:any={pickups:[{type:'relic',x:0,z:0,value:100,life:45,mesh}],entityGroup:group,playerX:0,playerZ:0,
 playerShield:0,playerMaxShield:120,creditsEarned:0,score:0,relicTimer:0,boostTimer:0,groundHeightAt:()=>0,
 audio:{playPickup:()=>{}},showBanner:()=>{}};
 m.updatePickups.call(e,.1,3,1);
 assert.equal(e.relicTimer,24);assert.equal(e.boostTimer,24);assert.equal(e.playerShield,120);assert.equal(e.creditsEarned,100);assert.equal(e.pickups.length,0);
});
