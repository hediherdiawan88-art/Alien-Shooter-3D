import {test} from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SAVE, OPERATIVES } from '../src/game/data';
import { computePlayerStats, loadSaveData, persistSaveData } from '../src/game/storage';
import { awardHeroXp, getHeroLevel, getHeroProgress, heroProgressInfo, upgradeHeroSkill, xpForLevel, HERO_XP_CAP, HERO_LEVEL_CAP, HERO_SKILL_CAP } from '../src/game/progression';
import type { SaveData } from '../src/game/types';

test('legacy save total kills migrate to veteran selected hero once, all old credits/missions preserved',()=>{
 const old:SaveData={...structuredClone(DEFAULT_SAVE),totalKills:100,credits:1337,selectedOperative:'specter',unlockedOperatives:['vanguard','specter'],completedMissions:['m1-outpost','m5-boss']};
 delete old.heroProgress;delete old.homeTier;delete old.aftermath;
 const store=new Map<string,string>([['sector_zero_alien_shooter_save_v1',JSON.stringify(old)]]);
 const existing=(globalThis as any).window;
 try {
  (globalThis as any).window={localStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)}};
  const restored=loadSaveData();
  assert.equal(restored.credits,1337);assert.deepEqual(restored.completedMissions,old.completedMissions);
  assert.equal(getHeroProgress(restored,'specter').xp,1500);
  assert.equal(getHeroProgress(restored,'vanguard').xp,0);
  persistSaveData(restored);
  assert.equal(getHeroProgress(loadSaveData(),'specter').xp,1500);
  assert.equal(loadSaveData().homeTier,0);
 } finally {(globalThis as any).window=existing;}
});
test('XP and upgrades stay per-hero, spend only earned points, bounded levels',()=>{
 let save=structuredClone(DEFAULT_SAVE);
 save={...save,unlockedOperatives:['vanguard','survivor-lis']};
 save=awardHeroXp(save,'vanguard',xpForLevel(4));
 assert.equal(getHeroLevel(save),4);assert.equal(heroProgressInfo(save).points,6);
 const stats=computePlayerStats(save);
 save=upgradeHeroSkill(save,'vanguard','vitality');
 assert.equal(computePlayerStats(save).maxHp,stats.maxHp+12);
 assert.equal(heroProgressInfo(save).points,5);
 save={...save,selectedOperative:'survivor-lis'};
 assert.equal(getHeroLevel(save),1);
 assert.equal(heroProgressInfo(save).points,0);
 assert.equal(upgradeHeroSkill(save,'survivor-lis','vitality'),save);
 save=awardHeroXp(save,'survivor-lis',1e9);
 assert.equal(getHeroProgress(save).xp,HERO_XP_CAP);
 assert.equal(getHeroLevel(save),HERO_LEVEL_CAP);
 for(let i=0;i<20;i++)save=upgradeHeroSkill(save,'survivor-lis','stamina');
 assert.equal(getHeroProgress(save).skills.stamina,HERO_SKILL_CAP);
 assert.ok(computePlayerStats(save).dashCooldown<2.8);
 assert.equal(getHeroProgress(save,'vanguard').skills.vitality,1);
});
test('seven hero classes including unique artist survivors have valid stats and existing assets',()=>{
 assert.equal(OPERATIVES.length,7);
 assert.equal(new Set(OPERATIVES.map(o=>o.id)).size,7);
 for (const hero of OPERATIVES) {
   const stats=computePlayerStats({...structuredClone(DEFAULT_SAVE),selectedOperative:hero.id});
   assert.ok(stats.maxHp>0&&stats.moveSpeed>0&&stats.maxShield>0);
 }
 const shaun=computePlayerStats({...structuredClone(DEFAULT_SAVE),selectedOperative:'survivor-shaun'});
 assert.ok(shaun.pickupMagnetRange>computePlayerStats(DEFAULT_SAVE).pickupMagnetRange);
});
