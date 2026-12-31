import { ARMOR_UPGRADES, DEFAULT_SAVE, getOperative, getWeapon } from './data';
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
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      weaponUpgrades: {
        ...structuredClone(DEFAULT_SAVE.weaponUpgrades),
        ...(parsed.weaponUpgrades ?? {}),
      },
      armorUpgrades: {
        ...structuredClone(DEFAULT_SAVE.armorUpgrades),
        ...(parsed.armorUpgrades ?? {}),
      },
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
  return Math.round(def.upgradeBaseCost * Math.pow(1.6, currentLevel - 1));
}

export function getArmorUpgradeCost(upgradeId: ArmorUpgradeId, currentLevel: number): number {
  const def = ARMOR_UPGRADES.find((u) => u.id === upgradeId)!;
  return Math.round(def.baseCost * Math.pow(def.costMultiplier, currentLevel - 1));
}

export function computeWeaponStats(save: SaveData, weaponId: WeaponId): ComputedWeaponStats {
  const def = getWeapon(weaponId);
  const up = save.weaponUpgrades[weaponId] ?? { damage: 1, fireRate: 1, mag: 1 };
  return {
    damage: Math.round(def.baseDamage * (1 + (up.damage - 1) * 0.24)),
    fireRate: Number((def.fireRate * (1 + (up.fireRate - 1) * 0.14)).toFixed(2)),
    magSize: Math.round(def.magSize * (1 + (up.mag - 1) * 0.22)),
    reloadTime: Math.max(0.65, def.reloadTime * (1 - (up.mag - 1) * 0.08)),
    pellets: def.pellets,
    spread: Math.max(0.008, def.spread * (1 - (up.damage - 1) * 0.04)),
    projectileSpeed: def.projectileSpeed,
    range: def.range,
    pierce: def.pierce + (up.damage >= 5 ? 1 : 0),
    splashRadius: def.splashRadius,
  };
}

export function computePlayerStats(save: SaveData) {
  const op = getOperative(save.selectedOperative);
  const plating = save.armorUpgrades.plating ?? 1;
  const shield = save.armorUpgrades.shield ?? 1;
  const servos = save.armorUpgrades.servos ?? 1;
  const ordnance = save.armorUpgrades.ordnance ?? 1;

  return {
    maxHp: Math.round(op.baseHp + (plating - 1) * 25),
    damageReduction: Math.min(0.55, op.armorDamageReduction + (plating - 1) * 0.04),
    maxShield: Math.round(op.baseShield + (shield - 1) * 22),
    shieldRegenRate: op.shieldRegenRate * (1 + (shield - 1) * 0.2),
    moveSpeed: op.baseSpeed * (1 + (servos - 1) * 0.06),
    dashCooldown: Math.max(1.2, 2.8 * (1 - (servos - 1) * 0.1)),
    critChance: Math.min(0.6, op.critBonus),
    maxGrenades: 2 + Math.floor((ordnance - 1) / 2),
    grenadeDamage: Math.round(145 * (1 + (ordnance - 1) * 0.25)),
    grenadeRadius: 6.2 + (ordnance - 1) * 0.5,
    pickupMagnetRange: 4.5 + (ordnance - 1) * 1.1,
  };
}
