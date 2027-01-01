import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ARMOR_UPGRADES,DEFAULT_SAVE,getWeapon,WEAPONS} from '../src/game/data';
import {computePlayerStats,computeWeaponStats,getWeaponUpgradeCost,getArmorUpgradeCost,loadSaveData} from '../src/game/storage';
import {ARMOR_UPGRADE_CAP,WEAPON_UPGRADE_CAP,armorEffects} from '../src/game/veteranUpgrades';
import {awardHeroXp,getHeroProgress,heroProgressInfo,HERO_LEVEL_CAP,HERO_SKILL_CAP,HERO_XP_CAP,upgradeHeroSkill} from '../src/game/progression';

test('legacy ranks keep all original weapon statistics and upgrade prices',()=>{
 for(const w of WEAPONS){
  for(let level=1;level<=5;level++){
   const save=structuredClone(DEFAULT_SAVE);
   save.weaponUpgrades[w.id]={damage:level,fireRate:level,mag:level};
   const computed=computeWeaponStats(save,w.id);
   assert.equal(computed.damage,Math.round(w.baseDamage*(1+(level-1)*.24)));
   assert.equal(computed.magSize,Math.round(w.magSize*(1+(level-1)*.22)));
   assert.equal(computed.fireRate,Number((w.fireRate*(1+(level-1)*.14)).toFixed(2)));
   assert.equal(getWeaponUpgradeCost(w.id,level),Math.round(w.upgradeBaseCost*Math.pow(1.6,level-1)));
  }
 }
 for(const a of ARMOR_UPGRADES)for(let level=1;level<=5;level++)assert.equal(getArmorUpgradeCost(a.id,level),Math.round(a.baseCost*Math.pow(a.costMultiplier,level-1)));
});
test('veteran rank 12 provides measurable increases with gradual price ramp',()=>{
 const five=structuredClone(DEFAULT_SAVE),max=structuredClone(DEFAULT_SAVE);
 for(const w of WEAPONS){
  five.weaponUpgrades[w.id]={damage:5,fireRate:5,mag:5};
  max.weaponUpgrades[w.id]={damage:12,fireRate:12,mag:12};
  const a=computeWeaponStats(five,w.id),b=computeWeaponStats(max,w.id);
  assert.ok(b.damage>a.damage&&b.magSize>a.magSize&&b.fireRate>a.fireRate&&b.pierce>a.pierce);
  assert.ok(b.reloadTime<=a.reloadTime&&b.reloadTime>=.65);
  for(let r=5;r<WEAPON_UPGRADE_CAP-1;r++){
   assert.ok(getWeaponUpgradeCost(w.id,r+1)>getWeaponUpgradeCost(w.id,r));
   assert.ok(getWeaponUpgradeCost(w.id,r+1)/getWeaponUpgradeCost(w.id,r)<1.25);
  }
 }
 for(const a of ARMOR_UPGRADES){five.armorUpgrades[a.id]=5;max.armorUpgrades[a.id]=ARMOR_UPGRADE_CAP;assert.equal(a.maxLevel,12);}
 const a=computePlayerStats(five),b=computePlayerStats(max);
 assert.ok(b.maxHp>a.maxHp&&b.maxShield>a.maxShield&&b.shieldRegenRate>a.shieldRegenRate&&b.moveSpeed>a.moveSpeed&&b.maxGrenades>a.maxGrenades&&b.dashCooldown<a.dashCooldown);
 assert.ok(b.damageReduction<=.62&&b.dashCooldown>=.65);
 assert.equal(armorEffects.plating(12).hp,226);
});
test('save migration preserves existing ranks, clamps invalid values and allows new hero mastery',()=>{
 const data=structuredClone(DEFAULT_SAVE);
 data.credits=99999;data.weaponUpgrades.rifle={damage:5,fireRate:12,mag:1};
 (data.weaponUpgrades.smg as any)={damage:999,mag:-1};
 data.armorUpgrades.plating=5;data.armorUpgrades.shield=99;
 const previous=(globalThis as any).window;
 try{
  (globalThis as any).window={localStorage:{getItem:()=>JSON.stringify(data)}};
  let save=loadSaveData();
  assert.equal(save.credits,99999);
  assert.deepEqual(save.weaponUpgrades.rifle,{damage:5,fireRate:12,mag:1});
  assert.deepEqual(save.weaponUpgrades.smg,{damage:12,fireRate:1,mag:1});
  assert.equal(save.armorUpgrades.plating,5);assert.equal(save.armorUpgrades.shield,12);
  save=awardHeroXp(save,'vanguard',HERO_XP_CAP);
  for(let i=0;i<25;i++)save=upgradeHeroSkill(save,'vanguard','vitality');
  assert.equal(heroProgressInfo(save).level,HERO_LEVEL_CAP);
  assert.equal(getHeroProgress(save).skills.vitality,HERO_SKILL_CAP);
 }finally{(globalThis as any).window=previous;}
});
