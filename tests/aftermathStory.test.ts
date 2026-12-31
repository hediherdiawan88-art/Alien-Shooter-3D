import assert from 'node:assert/strict';
import {test} from 'node:test';
import {AFTERMATH_MISSIONS,AFTERMATH_STORY_IDS,AFTERMATH_LEGENDARY_IDS,canStartMission,missionLockName,normalizeAftermath,makeDailyGoal,dailyGoalForSave,applyAftermathResult,canBeginNewGamePlus,beginNewGamePlus,afterMathDifficulty,bossNameForMission,relicBonuses,MAX_NG_PLUS,type AftermathState} from '../src/game/aftermathStory';
import {DEFAULT_SAVE} from '../src/game/data';
import type {MissionResult,SaveData} from '../src/game/types';
const base=()=>({...structuredClone(DEFAULT_SAVE),aftermath:normalizeAftermath(null)});
const result=(id:string,patch:Partial<MissionResult>={}):MissionResult=>({missionId:id,missionTitle:id,victory:true,kills:100,score:5000,creditsEarned:0,rewardBonus:0,elapsedTime:180,isFreeRoam:false,nestsDestroyed:0,...patch});
test('Aftermath expands only after Matriarch, old missions and Free Roam remain available',()=>{
 const save=base();assert.equal(AFTERMATH_MISSIONS.length,6);
 for(const id of ['m1-outpost','m2-refinery','m3-canyon','m4-volcanic','m5-boss','m6-freeroam'])assert.ok(canStartMission(save,id));
 for(const id of [...AFTERMATH_STORY_IDS,...AFTERMATH_LEGENDARY_IDS])assert.equal(canStartMission(save,id),false);
 save.completedMissions.push('m5-boss');assert.equal(missionLockName(save,'m8-infected-woods'),'Kota Industri Nox');
 for(const id of AFTERMATH_STORY_IDS){assert.ok(canStartMission(save,id));save.completedMissions.push(id);}
 for(const id of AFTERMATH_LEGENDARY_IDS)assert.ok(canStartMission(save,id));
 const ids=AFTERMATH_MISSIONS.map(m=>m.id);assert.equal(new Set(ids).size,ids.length);
 for(const m of AFTERMATH_MISSIONS){assert.ok(m.waves.length>0&&m.arenaRadius>0&&m.rewardCredits>0);assert.equal(m.type==='boss',m.waves.some(w=>w.hasBoss===true));}
 assert.equal(bossNameForMission('m5-boss'),'Matriarch Leviathan');
 assert.equal(bossNameForMission('m12-null-behemoth'),'Null Behemoth');
});
test('offline daily is deterministic, cumulative, claimed once, and clock rollback does not duplicate',()=>{
 const day=new Date(2026,11,31,12);const goal=dailyGoalForSave(base(),day);
 assert.deepEqual(goal,makeDailyGoal('2026-12-31'));
 let s=base();
 const earning=result('m6-freeroam',{kills:500,score:50000,victory:true,isFreeRoam:true,nestsDestroyed:10});
 for(let i=0;i<4;i++)s=applyAftermathResult(s,earning,day);
 assert.equal(s.credits,base().credits+goal.reward);
 assert.equal(s.aftermath?.daily?.claimed,true);
 s=applyAftermathResult(s,earning,new Date(2026,11,30,12));
 assert.equal(s.credits,base().credits+goal.reward);
 assert.equal(dailyGoalForSave(s,new Date(2027,0,1,12)).date,'2027-01-01');
 const malformed=normalizeAftermath({cycle:Infinity,relics:['not-real','swift-coil','swift-coil'],cycleWins:['m1-outpost'],daily:{date:'2000-02-31'}});
 assert.deepEqual(malformed,{cycle:0,relics:['swift-coil'],cycleWins:[],daily:null,wins:0});
});
test('NG+ never resets old progress, requires clearing chapter each cycle, and difficulty is bounded',()=>{
 let s=base();assert.equal(canBeginNewGamePlus(s),false);
 s.completedMissions.push('m5-boss',...AFTERMATH_STORY_IDS);
 assert.ok(canBeginNewGamePlus(s));
 const oldCompleted=[...s.completedMissions];s=beginNewGamePlus(s);
 assert.equal(s.aftermath?.cycle,1);assert.deepEqual(s.completedMissions,oldCompleted);
 assert.equal(canBeginNewGamePlus(s),false);
 for(const id of AFTERMATH_STORY_IDS)s=applyAftermathResult(s,result(id),new Date(2026,11,31));
 assert.ok(canBeginNewGamePlus(s));assert.ok(afterMathDifficulty(s,'m12-null-behemoth')>afterMathDifficulty(s,'m10-legendary'));
 for(let i=1;i<MAX_NG_PLUS;i++){s=beginNewGamePlus(s);for(const id of AFTERMATH_STORY_IDS)s=applyAftermathResult(s,result(id),new Date(2026,11,31));}
 assert.equal(s.aftermath?.cycle,MAX_NG_PLUS);assert.equal(canBeginNewGamePlus(s),false);
});
test('final and legendary bosses grant unique permanent relic bonuses, defeat does not grant them',()=>{
 let s=base();s=applyAftermathResult(s,result('m10-legendary',{victory:false}));assert.equal(s.aftermath?.relics.length,0);
 s=applyAftermathResult(s,result('m10-legendary'));assert.ok(s.aftermath?.relics.includes('reactor-heart'));
 s=applyAftermathResult(s,result('m11-glass-wraith'));assert.ok(s.aftermath?.relics.includes('field-prism'));
 s=applyAftermathResult(s,result('m12-null-behemoth'));assert.ok(s.aftermath?.relics.includes('ember-core'));
 const bonus=relicBonuses(s.aftermath);assert.ok(bonus.hp>=18&&bonus.shield>=18);
 assert.equal(s.aftermath?.relics.length,new Set(s.aftermath?.relics).size);
});

import {generateInterconnectedWorld} from '../src/game/worldGen';
import {styleAftermathWorld} from '../src/game/aftermathStory';
test('new locations theme actual map props while preserving every waypoint and safe route',()=>{
 for(const id of AFTERMATH_STORY_IDS.slice(0,3))for(let seed=1;seed<=10;seed++){
  const layout=generateInterconnectedWorld(seed,84,false);
  const before=structuredClone(layout);
  const themed=styleAftermathWorld(layout,id);
  assert.deepEqual(themed.roads,before.roads);
  assert.deepEqual(themed.waypoints.map(({name,...p})=>p),before.waypoints.map(({name,...p})=>p));
  assert.notEqual(themed.zoneSummaries[0].name,before.zoneSummaries[0].name);
  assert.ok(themed.props.length>=before.props.length);
  for(const p of themed.props.slice(before.props.length)){
   assert.ok(Math.hypot(p.x,p.z)<themed.arenaRadius-4);
   assert.ok(themed.waypoints.every(w=>Math.hypot(p.x-w.x,p.z-w.z)>=7));
   assert.ok(themed.props.every(other=>other===p||Math.hypot(other.x-p.x,other.z-p.z)>=other.colliderRadius+p.colliderRadius+1.2-1e-6));
  }
 }
});
