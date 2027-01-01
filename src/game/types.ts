export type GameScreen =
  | 'menu'
  | 'missions'
  | 'armory'
  | 'playing'
  | 'paused'
  | 'victory'
  | 'defeat';

export type ArmoryTab = 'operative' | 'weapons' | 'armor';

export type WeaponId = 'rifle' | 'shotgun' | 'smg' | 'plasma' | 'minigun';
export type OperativeId = 'vanguard' | 'specter' | 'juggernaut' | 'survivor-lis' | 'survivor-matt' | 'survivor-sam' | 'survivor-shaun';
export type HeroSkillId = 'vitality' | 'guard' | 'mobility' | 'stamina' | 'recovery' | 'focus';
export interface HeroProgress {
  xp: number;
  skills: Record<HeroSkillId, number>;
}
export type ArmorUpgradeId = 'plating' | 'shield' | 'servos' | 'ordnance';
export type EnemyKind = 'crawler' | 'stalker' | 'spitter' | 'brute' | 'boss';
export type MissionType = 'campaign' | 'boss' | 'freeroam';
export type BiomeId = 'outpost' | 'refinery' | 'canyon' | 'volcanic' | 'wasteland';

export interface OperativeDef {
  id: OperativeId;
  name: string;
  callsign: string;
  role: string;
  description: string;
  unlockCost: number;
  baseHp: number;
  baseShield: number;
  baseSpeed: number;
  critBonus: number;
  armorDamageReduction: number;
  shieldRegenRate: number;
  colors: {
    primary: string;
    secondary: string;
    visor: string;
    accent: string;
  };
  stats: {
    hpLabel: number; // 0-100 display bar
    speedLabel: number;
    shieldLabel: number;
    critLabel: number;
  };
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  shortName: string;
  category: string;
  description: string;
  unlockCost: number;
  baseDamage: number;
  fireRate: number; // shots per second
  magSize: number;
  reloadTime: number; // seconds
  pellets: number;
  spread: number; // radians
  projectileSpeed: number;
  range: number;
  pierce: number;
  splashRadius: number;
  muzzleColor: string;
  tracerColor: string;
  accentColor: string;
  knockback: number;
  upgradeBaseCost: number;
  weightFactor: number; // move speed multiplier while equipped
}

export interface ArmorUpgradeDef {
  id: ArmorUpgradeId;
  name: string;
  description: string;
  effectLabel: (level: number) => string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
}

export interface WaveDef {
  counts: Partial<Record<Exclude<EnemyKind, 'boss'>, number>>;
  spawnInterval: number;
  hasBoss?: boolean;
}

export interface BiomePalette {
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogDensity: number;
  groundBase: string;
  groundSecondary: string;
  groundAccent: string;
  rockColor: string;
  sunColor: string;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  rimColor: string;
  rimIntensity: number;
  beaconColor: string;
  ambientDustColor: string;
  exposure: number;
  emissiveFloorColor?: string;
}

export interface MissionDef {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  type: MissionType;
  biome: BiomeId;
  difficulty: 'Normal' | 'Berat' | 'Ekstrem' | 'Bebas';
  description: string;
  objective: string;
  rewardCredits: number;
  arenaRadius: number;
  terrainHeightAmp: number;
  waves: WaveDef[];
  nestCount?: number;
  palette: BiomePalette;
}

export interface WeaponUpgradeState {
  damage: number; // 1..12
  fireRate: number; // 1..12
  mag: number; // 1..12
}

export type WeaponFinish='original'|'ash'|'ocean'|'ember';

export interface SaveData {
  weaponFinishes?:Partial<Record<WeaponId,WeaponFinish>>;
  heroFinishes?:Partial<Record<OperativeId,WeaponFinish>>;
  credits: number;
  /** Progress is per hero; optional for 0.8.0 backwards compatibility. */
  heroProgress?: Partial<Record<OperativeId, HeroProgress>>;
  homeTier?: number;
  aftermath?: import('./aftermathStory').AftermathState;
  expedition?: import('./expedition').ExpeditionProgress;
  totalKills: number;
  bestScore: number;
  selectedOperative: OperativeId;
  unlockedOperatives: OperativeId[];
  selectedWeapon: WeaponId;
  unlockedWeapons: WeaponId[];
  loadout: WeaponId[]; // up to 4 equipped weapons for instant switching
  weaponUpgrades: Record<WeaponId, WeaponUpgradeState>;
  armorUpgrades: Record<ArmorUpgradeId, number>;
  completedMissions: string[];
  soundEnabled: boolean;
  musicEnabled: boolean;
  flashlightDefault: boolean;
}

export interface ComputedWeaponStats {
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  pellets: number;
  spread: number;
  projectileSpeed: number;
  range: number;
  pierce: number;
  splashRadius: number;
}

export type ZoneId = 'field' | 'warehouse' | 'forest' | 'city' | 'vehicles';
export type BreakableKind = 'wood_crate' | 'supply_crate' | 'bio_pod' | 'scrap_box';
export type PickupType = 'medkit' | 'credit' | 'ammo' | 'shield' | 'boost' | 'relic' | 'drone';

export interface WorldZoneSummary {
  id: ZoneId;
  name: string;
  x: number;
  z: number;
  radius: number;
  color: string;
}

export interface WorldRoadSummary {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  isMainRoute: boolean;
}

export interface HudSnapshot {
  towerScope?:{zoom:number;ready:boolean;flash:number};
  watchtowers?:Array<{id:number;x:number;z:number}>;
  towerState?:{phase:import('./watchtower').TowerPhase|'ground';nearby:boolean;name:string};
  expedition?: {index:number;total:number;heat:number;cleared:number;totalNests:number;kingDefeated:boolean;regionName:string};
  cameraView?:import('./cameraView').CameraView;
  cameraInterior?:boolean;
  heroLevel?: number;
  heroXp?: number;
  homeTier?: number;
  homeLocation?: {x:number;z:number}|null;
  companionSignal?: string|null;
  aiEnabled: boolean;
  aiStatus: string;
  fieldAid: number;
  eliteName: string|null;
  eliteHp: number;
  eliteMaxHp: number;
  missionFinishPending: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  weaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  grenades: number;
  maxGrenades: number;
  grenadeCooldown: number;
  dashCooldown: number;
  flashlightOn: boolean;
  score: number;
  creditsEarned: number;
  kills: number;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  nestsDestroyed: number;
  totalNests: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  elapsedTime: number;
  hitMarkerTimer: number;
  damageFlash: number;
  missionBanner: string | null;
  isFreeRoam: boolean;
  comboCount: number;
  currentZoneName: string;
  activeWaypointName: string | null;
  activeWaypointDist: number;
  routeProgress: number;
  routeTotal: number;
  breakablesBroken: number;
  boostTimer: number;
  relicTimer?: number;
  droneTimer?: number;
  citySites?:Array<{kind:'market'|'cache'|'crash';x:number;z:number;label:string}>;
  cityMarketNearby?:boolean;
  weatherLabel?:string;
  bunkerStatus?: {inside:boolean;power:boolean;done:boolean;exit:{x:number;z:number};generator:{x:number;z:number}|null;distance:number;level?:1|2;labEntry?:{x:number;z:number}|null;visited?:number[];safe?:number[]}|null;
  ruinStatus?: {inside:boolean;remaining:number;cleared:boolean;entry:{x:number;z:number};distance:number;entryDistance:number}|null;
  worldEvent?: {label:string;color:string;x:number;z:number;distance:number;seconds:number;remaining:number}|null;
  minimapPlayer: { x: number; z: number; yaw: number };
  minimapEnemies: Array<{ x: number; z: number; kind: EnemyKind }>;
  minimapNests: Array<{ x: number; z: number; alive: boolean }>;
  minimapPickups: Array<{ x: number; z: number; type: string }>;
  minimapZones: WorldZoneSummary[];
  minimapRoads: WorldRoadSummary[];
  minimapActiveTarget: { x: number; z: number } | null;
  arenaRadius: number;
}

export interface MissionResult {
  expedition?: import('./expedition').ExpeditionResult;
  missionId: string;
  missionTitle: string;
  victory: boolean;
  kills: number;
  score: number;
  creditsEarned: number;
  rewardBonus: number;
  elapsedTime: number;
  isFreeRoam: boolean;
  nestsDestroyed: number;
}
