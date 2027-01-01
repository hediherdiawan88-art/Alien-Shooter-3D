import { armorEffects, rankGain, upgradeRank, veteranCost, WEAPON_UPGRADE_CAP } from './veteranUpgrades';
import { normalizeExpedition } from './expedition';
import { ARMOR_UPGRADES, DEFAULT_SAVE, getOperative, getWeapon, OPERATIVES } from './data';
import { getHeroLevel, getHeroProgress, migrateHeroProgress } from './progression';
import { normalizeAftermath, relicBonuses } from './aftermathStory';
import type {
  ArmorUpgradeId,
  ComputedWeaponStats,
  SaveData,
  WeaponId,
} from './types';

const STORAGE_KEY = 'sector_zero_alien_shooter_save_v1';

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const selectedOperative = OPERATIVES.some(o=>o.id===parsed.selectedOperative) ? parsed.selectedOperative! : DEFAULT_SAVE.selectedOperative;
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      selectedOperative,
      heroFinishes: Object.fromEntries(Object.entries(parsed.heroFinishes??{}).filter(([id,finish])=>['survivor-lis','survivor-matt'].includes(id)&&['original','ash','ocean','ember'].includes(String(finish)))),
      weaponFinishes: Object.fromEntries(Object.entries(parsed.weaponFinishes??{}).filter(([id,finish])=>['rifle','shotgun','smg','plasma','minigun'].includes(id)&&['original','ash','ocean','ember'].includes(String(finish)))),
      homeTier: typeof parsed.homeTier==='number'&&Number.isFinite(parsed.homeTier)?Math.max(0,Math.min(2,Math.floor(parsed.homeTier))):0,
      aftermath: normalizeAftermath(parsed.aftermath),
      expedition: normalizeExpedition(parsed.expedition),
      heroProgress: migrateHeroProgress({heroProgress:parsed.heroProgress,selectedOperative,totalKills:parsed.totalKills??0}),
      weaponUpgrades: Object.fromEntries(Object.keys(DEFAULT_SAVE.weaponUpgrades).map(id=>{
        const ranks=parsed.weaponUpgrades?.[id as WeaponId];
        return [id,{damage:upgradeRank(ranks?.damage,WEAPON_UPGRADE_CAP),fireRate:upgradeRank(ranks?.fireRate,WEAPON_UPGRADE_CAP),mag:upgradeRank(ranks?.mag,WEAPON_UPGRADE_CAP)}];
      })) as SaveData['weaponUpgrades'],
      armorUpgrades: Object.fromEntries(ARMOR_UPGRADES.map(up=>[up.id,upgradeRank(parsed.armorUpgrades?.[up.id],up.maxLevel)])) as SaveData['armorUpgrades'],
      unlockedOperatives: Array.isArray(parsed.unlockedOperatives) && parsed.unlockedOperatives.length > 0
        ? parsed.unlockedOperatives
        : ['vanguard'],
      unlockedWeapons: Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
        ? parsed.unlockedWeapons
        : ['rifle'],
      loadout: Array.isArray(parsed.loadout) && parsed.loadout.length > 0
        ? parsed.loadout.slice(0, 4)
        : ['rifle'],
      completedMissions: Array.isArray(parsed.completedMissions)
        ? parsed.completedMissions
        : [],
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function getWeaponUpgradeCost(weaponId: WeaponId, currentLevel: number): number {
  const def = getWeapon(weaponId);
  return veteranCost(def.upgradeBaseCost,1.6,currentLevel);
}

export function getArmorUpgradeCost(upgradeId: ArmorUpgradeId, currentLevel: number): number {
  const def = ARMOR_UPGRADES.find((u) => u.id === upgradeId)!;
  return veteranCost(def.baseCost,def.costMultiplier,currentLevel);
}

export function computeWeaponStats(save: SaveData, weaponId: WeaponId): ComputedWeaponStats {
  const def = getWeapon(weaponId);
  const up = save.weaponUpgrades[weaponId] ?? { damage: 1, fireRate: 1, mag: 1 };
  return {
    damage: Math.round(def.baseDamage * (1 + rankGain(up.damage,.24,.12))),
    fireRate: Number((def.fireRate * (1 + rankGain(up.fireRate,.14,.07))).toFixed(2)),
    magSize: Math.round(def.magSize * (1 + rankGain(up.mag,.22,.10))),
    reloadTime: Math.max(0.65, def.reloadTime * (1 - rankGain(up.mag,.08,.035))),
    pellets: def.pellets,
    spread: Math.max(0.008, def.spread * (1 - rankGain(up.damage,.04,.02))),
    projectileSpeed: def.projectileSpeed,
    range: def.range,
    pierce: def.pierce + (up.damage >= 5 ? 1 : 0) + (up.damage >= 10 ? 1 : 0),
    splashRadius: def.splashRadius,
  };
}

export function computePlayerStats(save: SaveData) {
  const op = getOperative(save.selectedOperative);
  const plating = armorEffects.plating(save.armorUpgrades.plating ?? 1);
  const shield = armorEffects.shield(save.armorUpgrades.shield ?? 1);
  const servos = armorEffects.servos(save.armorUpgrades.servos ?? 1);
  const ordnance = armorEffects.ordnance(save.armorUpgrades.ordnance ?? 1);
  const level=getHeroLevel(save), skills=getHeroProgress(save).skills;
  const levelBonus=level-1;
  const relics=relicBonuses(save.aftermath);

  return {
    maxHp: Math.round(op.baseHp + plating.hp + levelBonus*3 + skills.vitality*12 + relics.hp),
    damageReduction: Math.min(0.62, op.armorDamageReduction + plating.reduction + skills.guard*.012),
    maxShield: Math.round(op.baseShield + shield.shield + levelBonus*2 + skills.guard*9 + relics.shield),
    shieldRegenRate: op.shieldRegenRate * (1 + shield.regen + skills.recovery*.06),
    moveSpeed: op.baseSpeed * (1 + servos.speed + skills.mobility*.02 + Math.min(.15,levelBonus*.0025) + relics.speed),
    dashCooldown: Math.max(((save.armorUpgrades.servos??1)>5||skills.stamina>10) ? .65 : .9, 2.8 * (1 - servos.dash - skills.stamina*.035)),
    critChance: Math.min(0.6, op.critBonus + skills.focus*.012),
    maxGrenades: ordnance.capacity,
    grenadeDamage: Math.round(145 * (1 + ordnance.damage)),
    grenadeRadius: 6.2 + ordnance.radius,
    pickupMagnetRange: 4.5 + ordnance.magnet + (op.id==='survivor-shaun'?1.8:0),
  };
}
