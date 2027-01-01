import assert from 'node:assert/strict';
import test from 'node:test';
import {beginExpedition,visitExpeditionSector,nextExpeditionIndex,markNest,markScenery,expeditionNestsCleared,expeditionFinished,expeditionResult,expeditionPressure,expeditionSeed,expeditionGates,styleExpeditionWorld,normalizeExpedition,applyExpeditionResult,EXPEDITION_ENTRY,EXPEDITION_IDS,EXPEDITION_MISSIONS,EXPEDITION_REQUIRED_MISSIONS,EXPEDITION_CENTERS,EXPEDITION_WORLD_RADIUS,generateSeamlessExpedition,markWorldNest,visitExpeditionPosition,expeditionBlend} from '../src/game/expedition';
import {generateInterconnectedWorld} from '../src/game/worldGen';
import {canStartMission,missionLockName} from '../src/game/aftermathStory';
import {DEFAULT_SAVE,MISSIONS} from '../src/game/data';
import type {MissionResult} from '../src/game/types';

test('existing missions stay accessible; only expedition entry unlocked after every finite campaign and boss',()=>{
 const s=structuredClone(DEFAULT_SAVE);assert.equal(canStartMission(s,EXPEDITION_ENTRY),false);
 s.completedMissions.push('m10-legendary');assert.equal(canStartMission(s,EXPEDITION_ENTRY),false);
 s.completedMissions=[...EXPEDITION_REQUIRED_MISSIONS];assert.equal(canStartMission(s,EXPEDITION_ENTRY),true);
 for(const id of EXPEDITION_REQUIRED_MISSIONS){const missing=structuredClone(s);missing.completedMissions=missing.completedMissions.filter(m=>m!==id);assert.equal(canStartMission(missing,EXPEDITION_ENTRY),false);}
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

test('four regions occupy a single connected coordinate space; connector roads are passable',()=>{
 for(let seed=1;seed<24;seed++){
  const world=generateSeamlessExpedition(beginExpedition(seed));
  assert.equal(world.arenaRadius,EXPEDITION_WORLD_RADIUS);
  assert.equal(world.zones.length,20);assert.equal(world.waypoints.length,16);
  assert.deepEqual([world.spawnX,world.spawnZ],[EXPEDITION_CENTERS[0].x,EXPEDITION_CENTERS[0].z]);
  assert.equal(new Set(world.waypoints.map(w=>w.index)).size,16);
  for(const wp of world.waypoints)assert.ok(Math.hypot(wp.x,wp.z)<EXPEDITION_WORLD_RADIUS-5);
  for(const r of world.roads.slice(-4)){
   for(let t=0;t<=1;t+=.01){const x=r.ax+(r.bx-r.ax)*t,z=r.az+(r.bz-r.az)*t;
    assert.ok(Math.hypot(x,z)<EXPEDITION_WORLD_RADIUS-3);
    assert.ok(world.props.every(p=>Math.hypot(x-p.x,z-p.z)>p.colliderRadius+2.8));
   }
  }
  assert.deepEqual(world,generateSeamlessExpedition(beginExpedition(seed)));
 }
});
test('walking across quadrant lines, backtracking and remote nest damage never resets progression',()=>{
 const run=beginExpedition(12);
 markWorldNest(run,15);markWorldNest(run,15);
 assert.equal(expeditionNestsCleared(run),1);assert.deepEqual(run.cleared[3],[3]);
 for(const i of [2,3,1,0]){
  const p=EXPEDITION_CENTERS[i];assert.equal(visitExpeditionPosition(run,p.x,p.z),true);assert.equal(run.index,i);
 }
 assert.deepEqual(run.visited.sort(),[0,1,2,3]);assert.equal(expeditionNestsCleared(run),1);
 assert.equal(visitExpeditionPosition(run,.5,80),false);
 for(let x=-50;x<=50;x++)for(const z of [-90,0,25,90]){
  const a=expeditionBlend(x,z);assert.ok(Math.abs(a.reduce((v,n)=>v+n,0)-1)<1e-8);assert.ok(a.every(n=>n>=0&&n<=1));
 }
});
