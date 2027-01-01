import assert from 'node:assert/strict';
import test from 'node:test';
import {beginExpedition,visitExpeditionSector,nextExpeditionIndex,markNest,markScenery,expeditionNestsCleared,expeditionFinished,expeditionResult,expeditionPressure,expeditionSeed,expeditionGates,styleExpeditionWorld,normalizeExpedition,applyExpeditionResult,EXPEDITION_ENTRY,EXPEDITION_IDS,EXPEDITION_MISSIONS} from '../src/game/expedition';
import {generateInterconnectedWorld} from '../src/game/worldGen';
import {canStartMission,missionLockName} from '../src/game/aftermathStory';
import {DEFAULT_SAVE,MISSIONS} from '../src/game/data';
import type {MissionResult} from '../src/game/types';

test('existing missions stay accessible; only expedition entry unlocked after Apex Warden',()=>{
 const s=structuredClone(DEFAULT_SAVE);assert.equal(canStartMission(s,EXPEDITION_ENTRY),false);
 s.completedMissions.push('m10-legendary');assert.equal(canStartMission(s,EXPEDITION_ENTRY),true);
 for(const id of EXPEDITION_IDS.slice(1))assert.equal(canStartMission(s,id),false);
 assert.equal(MISSIONS.filter(m=>EXPEDITION_IDS.includes(m.id as any)).length,4);
 assert.equal(missionLockName(s,EXPEDITION_ENTRY),null);
});
test('adjacent sectors travel freely both directions; each nest and scenery recorded only once',()=>{
 const r=beginExpedition(321);assert.equal(nextExpeditionIndex(r,'back'),null);
 markNest(r,1);markNest(r,1);markNest(r,99);markScenery(r,'broken',4);markScenery(r,'broken',4);
 const seed=expeditionSeed(r);
 assert.ok(visitExpeditionSector(r,'forward'));assert.equal(r.index,1);assert.notEqual(expeditionSeed(r),seed);
 markNest(r,0);assert.ok(visitExpeditionSector(r,'back'));assert.equal(expeditionSeed(r),seed);
 assert.deepEqual(r.cleared[0],[1]);assert.deepEqual(r.broken[0],[4]);assert.equal(expeditionNestsCleared(r),2);
 assert.ok(visitExpeditionSector(r,'forward'));assert.ok(visitExpeditionSector(r,'forward'));assert.ok(visitExpeditionSector(r,'forward'));
 assert.equal(nextExpeditionIndex(r,'forward'),null);assert.equal(r.visited.length,4);
});
test('final reward requires every unique nest and final elite; old saves normalize',()=>{
 const r=beginExpedition(55);
 for(let i=0;i<4;i++){for(let n=0;n<4;n++)markNest(r,n);if(i<3)visitExpeditionSector(r,'forward');}
 assert.equal(expeditionNestsCleared(r),16);assert.equal(expeditionFinished(r),false);r.kingDefeated=true;
 const summary=expeditionResult(r);assert.equal(summary.completed,true);
 const s=structuredClone(DEFAULT_SAVE);delete s.expedition;
 const result:MissionResult={missionId:EXPEDITION_ENTRY,missionTitle:'test',victory:true,kills:99,score:10000,creditsEarned:0,rewardBonus:0,elapsedTime:120,isFreeRoam:true,nestsDestroyed:16,expedition:summary};
 const next=applyExpeditionResult(s,result);assert.equal(next.expedition?.successful,1);assert.equal(next.expedition?.bestNests,16);assert.equal(next.expedition?.furthest,4);
 assert.equal(normalizeExpedition({runs:2,successful:99,bestNests:999,furthest:999}).successful,2);
 assert.equal(normalizeExpedition({runs:Infinity}).runs,0);
});
test('time pressure rises across time and depth while enemy counts remain bounded',()=>{
 const start=expeditionPressure(0,0,0),mid=expeditionPressure(600,1,0),late=expeditionPressure(3600,3,4);
 assert.ok(mid.hp>start.hp&&late.hp>mid.hp&&late.damage>start.damage);
 assert.ok(late.spawnInterval<mid.spawnInterval&&mid.spawnInterval<start.spawnInterval);
 assert.ok(late.maxEnemies<=30&&late.heat<=10);
 assert.ok(Number.isFinite(expeditionPressure(Infinity,-1,999).hp));
});
test('4 sectors add clear road corridors to accessible gates with deterministic layout and no objective moved',()=>{
 for(let i=0;i<4;i++)for(let seed=1;seed<=18;seed++){
  const m=EXPEDITION_MISSIONS[i],world=generateInterconnectedWorld(seed,m.arenaRadius,true);
  const wp=world.waypoints.map(w=>[w.x,w.z]);const oldRoads=world.roads.length;styleExpeditionWorld(world,i);
  const gates=expeditionGates(i,m.arenaRadius);
  assert.deepEqual(world.waypoints.map(w=>[w.x,w.z]),wp);assert.equal(world.roads.length,oldRoads+gates.length);
  for(const g of gates){assert.ok(Math.hypot(g.x,g.z)<m.arenaRadius-5);assert.ok(world.roads.some(r=>r.bx===g.x&&r.bz===g.z));assert.ok(world.props.every(p=>Math.hypot(p.x-g.x,p.z-g.z)>p.colliderRadius+5.3));}
  assert.ok(world.props.filter(p=>p.kind==='tree_pine').length===0||i===0);
 }
});
