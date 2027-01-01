import * as THREE from 'three';
import { eventPosition, nextEventKind, eventStatus, EVENT_LABELS, EVENT_COLORS, bossPhaseColor, type EventKind } from './worldEvents';
import {preloadAftermathVehicleArt,readyAftermathVehicle,upgradeAftermathVehicleWhenReady,type AftermathVehicleAsset} from './aftermathVehicleArt';
import {applyWardrobeFinish} from './wardrobeFinish';
import {updateHeroPropDisplay} from './characterPose';
import {applyWeaponFinish} from './weaponAssets';
import { SUPPORT_SECONDS,SUPPORT_COLOR,supportCrateRoll,remainingSupport,createSupportHalo } from './supportCompanion';
import { SurfaceImpact, type SurfaceKind } from './surfaceImpact';
import { buildRuin, chooseRuin, containsRuin, toWorld, toLocal, resolveRuinMove, wallNear, wallNormal, wallSurface, wallCircles, RUIN_ENEMIES, RUIN_CRATES, RUIN_STAIRS, BUNKER_ENEMIES, BUNKER_CRATES, BUNKER_ENTRANCE, BUNKER_EXIT, BUNKER_GENERATOR, BUNKER_Y, LAB_Y, LAB_STAIRS, LAB_RETURN, LAB_ROOM_NAMES, bunkerRoom, bunkerWaypoint, clearRuinLane, ruinWalkNext, ruinRoomCenters, type RuinPlan, type RuinVisual } from './ruin';
import { CinematicScatter } from './cinematicScatter';
import {BlastVfx} from './blastVfx';
import {cameraProfile,readCameraView,storeCameraView,targetVistaBlend,vistaObstructed,VistaSky,type CameraView} from './cameraView';
import {addDeepProp} from './deepProps';
import {DeepRain,sectorWeather} from './deepWeather';
import {createAftermathFence,createAftermathScreen,decorateAftermathVehicle,type AftermathArt} from './aftermathObjects';
import {LivingCity,planLivingCity,reserveLivingCity,chooseAlienMutation,type CitySite} from './livingCity';
import {preloadPsxMutants,choosePsxMutant,makePsxMutant} from './psxMutants';
import {PsxPopulation,planCivilians,type CitizenPlan} from './psxCivilians';
import {campaignCivilianPlans,bossCivilianPlans,indoorCivilianPlans,indoorCivilianClear} from './psxScenePlans';
import {AftermathHome,HOME_TIER_LABELS} from './aftermathHome';
import {getHeroLevel,getHeroProgress} from './progression';
import {enemyEvolution} from './enemyEvolution';
import {afterMathDifficulty,bossNameForMission,styleAftermathWorld} from './aftermathStory';
import { EXPEDITION_ENTRY, EXPEDITION_KING, EXPEDITION_NESTS, EXPEDITION_SIZE, EXPEDITION_TITLES, EXPEDITION_CENTERS, EXPEDITION_WORLD_RADIUS, EXPEDITION_MISSIONS, EXPEDITION_COLORS, beginExpedition, expeditionSeed, expeditionPressure, expeditionNestsCleared, expeditionResult, isExpedition, markWorldNest, normalizeExpedition, sectorCleared, generateSeamlessExpedition, expeditionBlend, visitExpeditionPosition, expeditionRegionAt, type ExpeditionRun } from './expedition';
import {loadDeepActor,preloadDeepActors,type DeepActorKind} from './deepActors';
import { createTowerScope,stepScope,moveScopeMouse,dragScope,scopeCadence,nearScopeSegment,zoomScope,scopeFov,scopeDirection,pickArcadeReticle,type TowerScope,type ArcadeReticleTarget } from './towerScope';
import { planWatchtowers, buildWatchtower, beginClimb, beginDescent, advanceTower, towerEntryDistance, towerGroundMeleeAllowed, TOWER_RADIUS, type TowerRide, type WatchtowerSite } from './watchtower';
import { decideCompanion, nextRoam, type CompanionDecision, type Point } from './survivorAi';
import { preloadAlienAssets, makeArtistAlien, attachArtistAlien, alienAssetReady, type ArtistAlien } from './alienAssets';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { TacticalAudio } from './audio';
import {
  createRealisticCharacterRig,
  preloadCharacterAssets,
  type LoadedCharacterRig,
} from './characterLoader';
import { getMission, getOperative, getWeapon } from './data';
import {
  buildAlienNestModel,
  buildBarricadeProp,
  buildBreakableProp,
  buildBuildingProp,
  buildCheckpointBeacon,
  buildCrateProp,
  buildEnemyModel,
  buildFuelBarrelProp,
  buildLightTowerProp,
  buildOperativeModel,
  buildPathChevron,
  buildRockOutcrop,
  buildStreetLampProp,
  buildTreeProp,
  buildWarehouseProp,
  buildWreckedVehicleProp,
  type EnemyRig,
  type OperativeRig,
} from './models';
import { computePlayerStats, computeWeaponStats } from './storage';
import {
  createBuildingWallTexture,
  createContactShadowTexture,
  createHelipadTexture,
  createMetalPanelTexture,
  createRoadTexture,
  createSkyGradientTexture,
  createTerrainTextures,
} from './textures';
import {
  generateInterconnectedWorld,
  type GeneratedWorld,
} from './worldGen';
import type {
  BreakableKind,
  EnemyKind,
  HudSnapshot,
  MissionDef,
  MissionResult,
  PickupType,
  SaveData,
  WeaponId,
} from './types';

// Reusable scratch math objects (zero GC in render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

interface ReactiveScenery {
  kind:'fence'|'screen'|'vehicle';hp:number;maxHp:number;art:AftermathArt;collider:ObstacleCollider;
}
interface ObstacleCollider {
  x: number;
  z: number;
  radius: number;
  art?:THREE.Group;
  surface?:SurfaceKind;
  reactive?:ReactiveScenery;
  towerId?:number;
}

interface BarrelEntity {
  id: number;
  x: number;
  z: number;
  radius: number;
  hp: number;
  alive: boolean;
  mesh: THREE.Group;
}

interface NestEntity {
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  spawnTimer: number;
  mesh: THREE.Group;
  core: THREE.Mesh | null;
}

interface EnemyEntity {
  kind: EnemyKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  scoreValue: number;
  creditValue: number;
  attackCooldown: number;
  specialCooldown: number;
  walkPhase: number;
  flashTimer: number;
  rig: EnemyRig;
  shadow: THREE.Mesh;
  hpBarBg?: THREE.Mesh;
  hpBarFill?: THREE.Mesh;
  phase: number;
  elite?: string;
  artist?: ArtistAlien;
}

interface BulletEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  knockback: number;
  fromEnemy: boolean;
  life: number;
  pierceLeft: number;
  splashRadius: number;
  color: string;
  hitSet: Set<EnemyEntity>;
  towerOrigin?:number;
}

interface GrenadeEntity {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fuse: number;
  damage: number;
  radius: number;
}

interface ParticleEntity {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
  scaleStart: number;
  scaleEnd: number;
}

interface ShockwaveEntity {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface PickupEntity {
  type: PickupType;
  x: number;
  z: number;
  value: number;
  life: number;
  mesh: THREE.Group;
}

interface BreakableEntity {
  kind: BreakableKind;
  x: number;
  z: number;
  radius: number;
  hp: number;
  alive: boolean;
  mesh: THREE.Group;
}

interface WaypointBeaconState {
  index: number;
  name: string;
  x: number;
  z: number;
  completed: boolean;
  group: THREE.Group;
  ring: THREE.Mesh;
  pillar: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface PathChevronItem {
  group: THREE.Group;
  phase: number;
  segmentIndex: number; // links spawn/wp[seg-1] -> wp[seg]
}

interface TowerBeacon {
  mat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  phase: number;
  baseIntensity: number;
}

export type EngineMode = 'showcase' | 'playing' | 'paused' | 'ended';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onMissionEnd: (result: MissionResult) => void;
  onContextLost: () => void;
  onHeroXp?: (amount:number)=>void;
}

const isSoftwareWebGL = (() => {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
})();

export class SectorZeroEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio = new TacticalAudio();

  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private worldGroup = new THREE.Group();
  private entityGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private surfaceImpact=new SurfaceImpact(this.fxGroup,isSoftwareWebGL);
  private ruinPlan:RuinPlan|null=null;
  private ruinVisual:RuinVisual|null=null;
  private ruinAvoid:ObstacleCollider[]=[];
  private ruinEntered=false;
  private ruinActors:EnemyEntity[]=[];
  private ruinRewarded=false;
  private homeArrows:THREE.Group[]=[];
  private indoors=false;
  private bunkerActive=false;
  private labActive=false;
  private weatherClock=0;
  private weatherLabel='SIANG';
  private rainVisual:DeepRain|null=null;
  private labArea:ReturnType<SectorZeroEngine['takeArea']>|null=null;
  private labVisited=new Set<number>();
  private bunkerVisited=new Set<number>();
  private bunkerClock=0;
  private bunkerPower=true;
  private bunkerBlackoutDone=false;
  private bunkerBlackoutAt=8;
  private transitionCooldown=0;
  private outdoorArea:ReturnType<SectorZeroEngine['takeArea']>|null=null;
  private bunkerArea:ReturnType<SectorZeroEngine['takeArea']>|null=null;
  private outdoorLight:{sun:number;hemi:number;rim:number;exposure:number;environmentIntensity:number;background:THREE.Scene['background'];fog:THREE.Scene['fog'];flashlight:boolean}|null=null;
  private cinematicScatter = new CinematicScatter(isSoftwareWebGL ? 36 : 64);
  private blastVfx=new BlastVfx(isSoftwareWebGL);

  // Persistent lights
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private muzzleLight: THREE.PointLight;
  private flashLight: THREE.SpotLight;
  private flashLightTarget = new THREE.Object3D();
  private explosionLight: THREE.PointLight;
  private dustPoints: THREE.Points | null = null;

  // Shared geometries & textures
  private contactShadowTex: THREE.CanvasTexture;
  private sharedBulletGeo = new THREE.CapsuleGeometry(0.08, 0.72, 4, 6);
  private sharedPlasmaGeo = new THREE.SphereGeometry(0.24, 8, 8);
  private sharedAcidGeo = new THREE.SphereGeometry(0.28, 8, 8);
  private sharedParticleGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  private sharedRingGeo = new THREE.RingGeometry(0.65, 1.0, 28);
  private sharedDecalGeo = new THREE.CircleGeometry(0.95, 12);
  private sharedDecalMat = new THREE.MeshBasicMaterial({
    color: '#10140f',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // State
  private mode: EngineMode = 'showcase';
  private save: SaveData;
  private mission: MissionDef;
  private expeditionRun:ExpeditionRun|null=null;
  private watchtowers:Array<{site:WatchtowerSite;art:ReturnType<typeof buildWatchtower>}>= [];
  private towerRide:TowerRide|null=null;
  private towerY=0;
  private scopeView:TowerScope|null=null;
  private scopeFireRequested=false;
  private scopeFireHeld=false;
  private scopeFlash=0;
  private scopeHiddenTower:number|null=null;
  private scopeWanted(){return this.towerRide?.phase==='perched'&&!this.aiEnabled;}
  private syncScopeMode(){
    if(this.scopeWanted()&&!this.scopeView){this.scopeView=createTowerScope(this.playerYaw);this.scopeFireRequested=false;this.scopeFireHeld=false;this.mouseDown=false;}
    else if(!this.scopeWanted()&&this.scopeView){
      this.scopeView=null;this.scopeFireRequested=false;this.scopeFireHeld=false;this.scopeFlash=0;
      if(this.playerRig)this.playerRig.root.visible=true;
      const hidden=this.watchtowers?.find(t=>t.site.id===this.scopeHiddenTower);
      if(hidden)hidden.art.group.visible=true;this.scopeHiddenTower=null;
      this.clearInput();
    }
  }
  public triggerScopeFire(){
    if(this.mode==='playing'&&this.scopeWanted()&&this.scopeView&&this.fireTimer<=.20&&this.reloadTimer<=0)this.scopeFireRequested=true;
  }
  public setScopeFireHeld(held:boolean,cancel=false){
    if(!held){this.scopeFireHeld=false;if(cancel)this.scopeFireRequested=false;return;}
    if(this.mode==='playing'&&this.scopeWanted()&&this.scopeView){this.scopeFireHeld=true;this.triggerScopeFire();}
  }
  public scopeZoom(delta:number){
    if(this.scopeWanted()&&this.scopeView){this.scopeView=zoomScope(this.scopeView,delta);this.emitHud();}
  }

  private clearWatchtowers(){for(const t of this.watchtowers??[])t.art.dispose();this.watchtowers=[];this.towerRide=null;this.towerY=0;this.scopeView=null;this.scopeFireRequested=false;this.scopeFireHeld=false;this.scopeFlash=0;this.scopeHiddenTower=null;}
  private heroHeight(){return this.towerRide?this.towerY:this.groundHeightAt(this.playerX,this.playerZ);}
  public toggleWatchtower(){
    if(this.mode!=='playing'||this.bunkerActive||this.indoors||this.missionFinalized)return false;
    if(this.towerRide){
      const next=beginDescent(this.towerRide);if(!next)return false;
      this.towerRide=next;this.syncScopeMode();this.clearInput();this.showBanner('MENURUNI MENARA',1.5);this.emitHud();return true;
    }
    const nearest=this.watchtowers.map(t=>t.site).sort((a,b)=>towerEntryDistance(a,{x:this.playerX,z:this.playerZ})-towerEntryDistance(b,{x:this.playerX,z:this.playerZ}))[0];
    if(!nearest)return false;
    const ride=beginClimb(nearest,{x:this.playerX,z:this.playerZ},this.groundHeightAt(nearest.x,nearest.z),this.groundHeightAt(nearest.entry.x,nearest.entry.z));
    if(!ride)return false;
    this.towerRide=ride;this.towerY=this.groundHeightAt(this.playerX,this.playerZ);this.dashTimer=0;this.clearInput();this.showBanner('MENAIKI MENARA',1.5);this.emitHud();return true;
  }
  private stepWatchtower(dt:number){
    if(!this.towerRide)return;
    const old=this.towerRide.phase,step=advanceTower(this.towerRide,dt);
    this.towerRide=step.ride;this.playerX=step.x;this.playerZ=step.z;this.towerY=step.y;
    if(old==='climbing'&&step.ride?.phase==='perched'){this.showBanner('MENARA · MODE SNIPER',2.5);this.audio.playUiClick();}
    if(!step.ride){this.roamTimer=0;this.aiTick=0;this.showBanner('KEMBALI KE PERMUKAAN',1.6);}
  }
  private expeditionCullTimer=0;
  private expeditionCullObjects:THREE.Object3D[]=[];
  private expeditionSmoke:Array<{x:number;z:number;y:number;permanent:boolean;hits:number;hitAt:number;smokeUntil:number;fireUntil:number;next:number}>=[];
  private buildingSmokeTimer=0;
  private markBuildingHit(obs:ObstacleCollider){
    if(this.bunkerActive||this.indoors)return;
    const a=this.expeditionSmoke?.find(a=>Math.hypot(a.x-obs.x,a.z-obs.z)<.5);if(!a)return;
    a.hits=this.elapsedTime-a.hitAt>3?1:a.hits+1;a.hitAt=this.elapsedTime;
    if(a.hits>=4){a.smokeUntil=this.elapsedTime+16;a.fireUntil=this.elapsedTime+9;a.next=Math.min(a.next,this.elapsedTime);}
  }
  private updateBuildingSmoke(dt:number){
    if(this.bunkerActive||this.indoors||!this.expeditionSmoke?.length)return;
    this.buildingSmokeTimer-=dt;if(this.buildingSmokeTimer>0)return;this.buildingSmokeTimer=.25;
    const nearby=this.expeditionSmoke.filter(a=>(a.permanent||a.smokeUntil>this.elapsedTime)&&Math.hypot(a.x-this.playerX,a.z-this.playerZ)<90)
      .sort((a,b)=>Math.hypot(a.x-this.playerX,a.z-this.playerZ)-Math.hypot(b.x-this.playerX,b.z-this.playerZ)).slice(0,isSoftwareWebGL?4:7);
    for(const a of nearby)if(a.next<=this.elapsedTime){
      this.blastVfx?.emitSmoke(a.x,a.y,a.z,a.permanent?1.15:1.4);
      if(a.fireUntil>this.elapsedTime)this.blastVfx?.emitSceneryFlame(a.x,a.y-.2,a.z);
      a.next=this.elapsedTime+(a.fireUntil>this.elapsedTime?.42:.65);
    }
  }

  private arenaRadius = 34;
  private terrainHeightAmp = 0.45;
  private terrainSeed = 1;

  // Player state
  private playerRig: OperativeRig | null = null;
  private realisticChar: LoadedCharacterRig | null = null;
  private charLoadGen = 0;
  private playerRigPending: Promise<void> = Promise.resolve();
  private renderWaiters: Array<() => void> = [];
  private playerShadow: THREE.Mesh | null = null;
  private laserLine: THREE.Line;
  private playerX = 0;
  private playerZ = 0;
  private playerYaw = 0;
  private playerWalkPhase = 0;
  private playerHp = 120;
  private playerMaxHp = 120;
  private playerShield = 60;
  private playerMaxShield = 60;
  private shieldRegenDelay = 0;
  private shieldFlash = 0;
  private activeWeaponId: WeaponId = 'rifle';
  private ammoMap: Record<WeaponId, number> = { rifle: 32, shotgun: 8, smg: 48, plasma: 18, minigun: 110 };
  private fireTimer = 0;
  private reloadTimer = 0;
  private reloadDuration = 1;
  private grenades = 2;
  private maxGrenades = 2;
  private grenadeCooldown = 0;
  private dashCooldown = 0;
  private dashTimer = 0;
  private dashDirX = 0;
  private dashDirZ = 0;
  private flashlightOn = true;
  private muzzleLightTimer = 0;
  private explosionLightTimer = 0;
  private screenShake = 0;
  private hitMarkerTimer = 0;
  private damageFlash = 0;
  private comboCount = 0;
  private comboTimer = 0;

  // Mission tracking
  private score = 0;
  private creditsEarned = 0;
  private kills = 0;
  private waveIndex = 0;
  private waveSpawnQueue: EnemyKind[] = [];
  private waveSpawnTimer = 0;
  private betweenWaveTimer = 0;
  private elapsedTime = 0;
  private missionBanner: string | null = null;
  private missionBannerTimer = 0;
  private freeRoamSpawnTimer = 0;
  private missionFinalized = false;

  // Dynamic world entities
  private obstacles: ObstacleCollider[] = [];
  private reactiveScenery:ReactiveScenery[]=[];
  private aftermathHome:AftermathHome|null=null;
  private livingCity:LivingCity|null=null;
  private psxPopulation:PsxPopulation|null=null;
  private ruinPopulation:PsxPopulation|null=null;
  private citizenShotTimer=0;
  private citySites:CitySite[]=[];
  private crashGuard:EnemyEntity|null=null;
  private marketTradeTimer=0;
  private barrels: BarrelEntity[] = [];
  private breakables: BreakableEntity[] = [];
  private nests: NestEntity[] = [];
  private enemies: EnemyEntity[] = [];
  private bullets: BulletEntity[] = [];
  private grenadesLive: GrenadeEntity[] = [];
  private particles: ParticleEntity[] = [];
  private shockwaves: ShockwaveEntity[] = [];
  private pickups: PickupEntity[] = [];
  private decals: THREE.Mesh[] = [];
  private towerBeacons: TowerBeacon[] = [];
  private bossEntity: EnemyEntity | null = null;
  private worldLayout: GeneratedWorld | null = null;
  private waypointBeacons: WaypointBeaconState[] = [];
  private pathChevrons: PathChevronItem[] = [];
  private currentWaypointIndex = 0;
  private currentZoneName = 'Lapangan Utama';
  private breakablesBroken = 0;
  private boostTimer = 0;
  private relicTimer = 0;
  private droneTimer=0;
  private dronePulse=0;
  private droneArt:THREE.Group|null=null;
  private eventTimer = 18;
  private previousEvent: EventKind|null = null;
  private encounter: {kind:EventKind;x:number;z:number;age:number;marker:THREE.Group;payload:THREE.Group;actors:EnemyEntity[];npc?:LoadedCharacterRig}|null = null;
  private bossWarning: {x:number;z:number;remaining:number;mesh:THREE.Mesh}|null = null;
  private bossAura: THREE.Mesh|null = null;

  // Input state
  private keys = new Set<string>();
  private aiEnabled = false;
  private aiDecision: CompanionDecision = {x:0,z:0,aim:null,fire:false,status:'AI OFF'};
  private aiTick = 0;
  private roam: Point = {x:10,z:10};
  private roamTimer = 0;
  private roomRoamIndex = -1;
  private moveTouch = {held:false,x:0,z:0};
  private aimTouch = {held:false,x:0,z:0};
  private fieldAid = 2;
  private fieldAidCooldown = 0;
  private fieldAidStatus = 0;
  private eliteTimer = 22;
  private missionFinishPending = false;
  private zoomFactor = 1;
  private cameraView:CameraView=(()=>{try{return readCameraView(typeof window!=='undefined'?window.localStorage:undefined);}catch{return 'vista';}})();
  private vistaBlend=0;
  private vistaSky=new VistaSky();
  private pinchDistance = 0;
  private canvasTouches = new Map<number, {x:number,y:number}>();
  private mouseDown = false;
  private pointerX = 0;
  private pointerY = 0;
  private aimWorldX = 0;
  private aimWorldZ = 4;
  private showcaseAngle = 0.6;
  private showcaseOffsetTarget = -1.6; // positive shifts hero left, negative shifts hero right
  private showcaseOffsetCurrent = -1.6;
  private hudEmitTimer = 0;

  // Loop management
  private frameId = 0;
  private lastTimestamp = 0;
  private disposed = false;

  constructor(container: HTMLElement, initialSave: SaveData, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = structuredClone(initialSave);
    this.callbacks = callbacks;
    this.mission = getMission('m1-outpost');
    this.flashlightOn = initialSave.flashlightDefault;
    this.audio.setSettings(initialSave.soundEnabled, initialSave.musicEnabled);

    // Renderer setup per Three.js SKILL directives
    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareWebGL,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(isSoftwareWebGL ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !isSoftwareWebGL;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.add(this.worldGroup, this.entityGroup, this.fxGroup,this.vistaSky.mesh);
    this.fxGroup.add(this.cinematicScatter.mesh,this.blastVfx.group);

    // Studio environment reflection (PMREM RoomEnvironment) on every device
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(46, width / height, 0.5, 260);
    this.camera.position.set(0, 18, 16);
    this.camera.lookAt(0, 1.2, 0);

    // Lights
    this.hemiLight = new THREE.HemisphereLight('#7d9ab8', '#3d342d', 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffd4a3', 2.3);
    this.sunLight.position.set(26, 32, 18);
    this.sunLight.castShadow = !isSoftwareWebGL;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight, this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#90c2ff', 0.9);
    this.rimLight.position.set(-22, 18, -26);
    this.scene.add(this.rimLight);

    this.muzzleLight = new THREE.PointLight('#ffcf6e', 0, 14, 1.8);
    this.scene.add(this.muzzleLight);

    this.explosionLight = new THREE.PointLight('#ff7b33', 0, 26, 1.6);
    this.scene.add(this.explosionLight);

    this.flashLight = new THREE.SpotLight('#fff4d6', 28, 34, Math.PI / 5.4, 0.55, 1.3);
    this.scene.add(this.flashLight, this.flashLightTarget);
    this.flashLight.target = this.flashLightTarget;

    // Shared texture & geometries
    this.contactShadowTex = createContactShadowTexture();
    this.sharedBulletGeo.rotateX(Math.PI / 2);
    this.sharedRingGeo.rotateX(-Math.PI / 2);
    this.sharedDecalGeo.rotateX(-Math.PI / 2);

    // Tactical laser sight line
    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.2, 0),
      new THREE.Vector3(0, 1.2, 12),
    ]);
    const laserMat = new THREE.LineBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });
    this.laserLine = new THREE.Line(laserGeo, laserMat);
    this.laserLine.frustumCulled = false;
    this.scene.add(this.laserLine);

    // Post-processing bloom only on real GPUs
    if (!isSoftwareWebGL) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.42, // subtle crisp glow
        0.45,
        0.82
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // Build initial hangar showcase scene & preload realistic GLB characters
    void preloadCharacterAssets();
    void preloadAlienAssets();
    void preloadPsxMutants();
    void preloadDeepActors(['infected-basic','infected-arm','infected-chubby','infected-ribcage']);
    this.buildShowcaseScene();

    if (!isSoftwareWebGL) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Event listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousemove', this.handleMouseMove);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('wheel', this.handleWheel, { passive: true });
    window.addEventListener('blur', this.clearInput);
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.addEventListener('pointerdown', this.handlePinchDown);
    this.renderer.domElement.addEventListener('pointermove', this.handlePinchMove);
    this.renderer.domElement.addEventListener('pointerup', this.handlePinchEnd);
    this.renderer.domElement.addEventListener('pointercancel', this.handlePinchEnd);
    window.addEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.lastTimestamp = performance.now();
    this.loop(this.lastTimestamp);
  }

  /** Settles when the selected player model has resolved (or its safe fallback remains)
   * and the engine has rendered a frame using that selection. */
  public async waitForPlayerRig(): Promise<void> {
    await this.playerRigPending;
    if (this.disposed) return;
    await new Promise<void>(resolve => this.renderWaiters.push(resolve));
  }

  public getIsSoftwareGl(): boolean {
    return isSoftwareWebGL;
  }

  public updateSave(nextSave: SaveData) {
    const opChanged = nextSave.selectedOperative !== this.save.selectedOperative;
    const weaponChanged = nextSave.selectedWeapon !== this.save.selectedWeapon;
    this.save = structuredClone(nextSave);
    if(this.mode==='playing'||this.mode==='paused'){
      const stats=computePlayerStats(this.save);
      this.playerHp=Math.min(stats.maxHp,this.playerHp+Math.max(0,stats.maxHp-this.playerMaxHp));
      this.playerShield=Math.min(stats.maxShield,this.playerShield+Math.max(0,stats.maxShield-this.playerMaxShield));
      this.playerMaxHp=stats.maxHp;this.playerMaxShield=stats.maxShield;
      this.aftermathHome?.setTier(this.save.homeTier??0);
    }
    this.audio.setSettings(nextSave.soundEnabled, nextSave.musicEnabled);
    if(this.realisticChar&&!opChanged)applyWardrobeFinish(this.realisticChar.modelGroup,nextSave.heroFinishes?.[nextSave.selectedOperative]??'original');
    if(this.playerRig)applyWeaponFinish(this.playerRig.gunMesh,nextSave.weaponFinishes?.[this.mode==='showcase'?nextSave.selectedWeapon:this.activeWeaponId]??'original');

    if (this.mode === 'showcase' && (opChanged || weaponChanged)) {
      this.rebuildPlayerRig(nextSave.selectedOperative, nextSave.selectedWeapon);
      this.updateLaserColor(nextSave.selectedWeapon);
    }
  }

  public toggleAI() {
    this.aiEnabled = !this.aiEnabled;
    if(this.towerRide?.phase==='perched'){this.clearInput();this.syncScopeMode();}
    this.aiTick = 0;
    this.aiDecision={x:0,z:0,aim:null,fire:false,status:this.aiEnabled?'EXPLORE':'AI OFF'};
    this.audio.playUiClick();
    this.emitHud();
  }
  public setMovementStick(x:number,z:number,held:boolean) {
    const changed=this.moveTouch.held!==held;
    this.moveTouch={held,x:held?x:0,z:held?z:0}; this.aiTick=0;
    if(changed && this.mode==='playing'){
      if(!held&&this.aiEnabled)this.aiDecision={x:0,z:0,aim:null,fire:false,status:'EXPLORE'};
      this.emitHud();
    }
  }
  public setAimStick(x:number,z:number,held:boolean) {
    this.aimTouch={held,x:held?x:0,z:held?z:0};
  }
  public triggerReload(){if(this.mode==='playing')this.startReload();}
  public triggerDash(){
    if(this.mode!=='playing'||this.dashCooldown>0||this.towerRide)return;
    let x=this.moveTouch.x,z=this.moveTouch.z;
    if(!this.moveTouch.held){
      x=(this.keys.has('KeyD')||this.keys.has('ArrowRight')?1:0)-(this.keys.has('KeyA')||this.keys.has('ArrowLeft')?1:0);
      z=(this.keys.has('KeyS')||this.keys.has('ArrowDown')?1:0)-(this.keys.has('KeyW')||this.keys.has('ArrowUp')?1:0);
    }
    const len=Math.hypot(x,z);
    if(len>.1){x/=len;z/=len;}else{x=Math.sin(this.playerYaw);z=Math.cos(this.playerYaw);}
    this.dashDirX=x;this.dashDirZ=z;this.dashTimer=.18;this.dashCooldown=computePlayerStats(this.save).dashCooldown;
    this.audio.playDash();
  }
  public toggleCameraView(){
    if(this.mode!=='playing')return;
    this.cameraView=this.cameraView==='vista'?'tactical':'vista';
    try{storeCameraView(this.cameraView,window.localStorage);}catch{}
    this.audio.playUiClick();this.emitHud();
  }
  public adjustZoom(delta:number){
    if(this.scopeWanted()&&this.scopeView){this.scopeView=zoomScope(this.scopeView,-delta*2.1);return;}
    this.zoomFactor=THREE.MathUtils.clamp(this.zoomFactor+delta,.68,1.45);
  }
  public confirmMission() {
    if(this.mode==='playing' && this.missionFinishPending) this.finishMission(true);
  }
  private clearInput = () => {
    this.keys.clear();this.mouseDown=false;this.scopeFireRequested=false;this.scopeFireHeld=false;
    this.moveTouch={held:false,x:0,z:0};this.aimTouch={held:false,x:0,z:0};
    this.canvasTouches.clear();this.pinchDistance=0;
  };
  private handlePinchDown = (e:PointerEvent)=>{
    if(e.pointerType!=='touch'||this.mode!=='playing')return;
    this.canvasTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    this.renderer.domElement.setPointerCapture(e.pointerId);this.pinchDistance=0;
    if(this.canvasTouches.size===2){const [a,b]=[...this.canvasTouches.values()];this.pinchDistance=Math.hypot(a.x-b.x,a.y-b.y);}

  };
  private handlePinchMove = (e:PointerEvent)=>{
    const previous=this.canvasTouches.get(e.pointerId);if(!previous)return;
    this.canvasTouches.set(e.pointerId,{x:e.clientX,y:e.clientY});
    // While pinching, never rotate. After a finger lifts its remaining position
    // becomes the new drag origin naturally (no gesture jump).
    if(this.canvasTouches.size===1&&this.scopeView&&this.mode==='playing'){
      this.scopeView=dragScope(this.scopeView,e.clientX-previous.x,e.clientY-previous.y,this.container.clientHeight||window.innerHeight);
      return;
    }
    if(this.canvasTouches.size!==2)return;
    const [a,b]=[...this.canvasTouches.values()];
    const d=Math.hypot(a.x-b.x,a.y-b.y);
    if(this.pinchDistance>0&&d>8)this.adjustZoom((this.pinchDistance-d)*.004);
    this.pinchDistance=d;
  };
  private handlePinchEnd = (e:PointerEvent)=>{this.canvasTouches.delete(e.pointerId);this.pinchDistance=0;};

  private planAI(dt:number, manual:{held:boolean;x:number;z:number}) {
    this.fieldAidCooldown=Math.max(0,this.fieldAidCooldown-dt);
    this.fieldAidStatus=Math.max(0,this.fieldAidStatus-dt);
    if(!this.aiEnabled) return {x:manual.x,z:manual.z,aim:null,fire:false,status:'AI OFF'} as CompanionDecision;
    const pos={x:this.playerX,z:this.playerZ};
    const plan=this.ruinPlan, inRoom=!!plan&&(this.bunkerActive||containsRuin(plan,pos,-.4));
    const sameArea=(q:Point)=>!plan||this.bunkerActive||containsRuin(plan,q,-.4)===inRoom;
    const visible=(q:Point)=>sameArea(q)&&(!plan||clearRuinLane(plan,pos,q,.04));
    const localThreats=this.enemies.filter(visible);
    const indoorWalls=inRoom?[]:(this.ruinAvoid??[]);
    const forbidden=this.waypointBeacons.filter(w=>!w.completed).map(w=>({x:w.x,z:w.z,radius:5.2}))
      .concat(this.nests.filter(n=>n.alive).map(n=>({x:n.x,z:n.z,radius:3.2})));
    this.roamTimer-=dt;
    if(inRoom&&plan){
      const rooms=ruinRoomCenters(plan);
      if(this.roomRoamIndex<0){
        this.roomRoamIndex=rooms.reduce((best,q,i)=>Math.hypot(q.x-pos.x,q.z-pos.z)<Math.hypot(rooms[best].x-pos.x,rooms[best].z-pos.z)?i:best,0);
        this.roam=rooms[this.roomRoamIndex];
      }
      if(Math.hypot(this.roam.x-pos.x,this.roam.z-pos.z)<1.4){
        this.roomRoamIndex=(this.roomRoamIndex+1)%rooms.length;this.roam=rooms[this.roomRoamIndex];
      }
    }else{
      if(this.roomRoamIndex>=0){this.roomRoamIndex=-1;this.roamTimer=0;}
      if(this.roamTimer<=0||Math.hypot(this.roam.x-pos.x,this.roam.z-pos.z)<2.2){
        this.roam=nextRoam(pos,this.arenaRadius,Math.random,forbidden.concat(this.obstacles,indoorWalls));this.roamTimer=7;
      }
    }
    if(this.aiDecision?.aim&&!visible(this.aiDecision.aim))this.aiTick=0;
    this.aiTick-=dt;
    if(this.aiTick<=0) {
      this.aiDecision=decideCompanion({pos,hp:this.playerHp/this.playerMaxHp,shield:this.playerShield/Math.max(1,this.playerMaxShield),
       range:computeWeaponStats(this.save,this.activeWeaponId).range,arenaRadius:this.arenaRadius,
       threats:plan?localThreats:this.enemies,danger:[...this.bullets.filter(b=>b.fromEnemy&&visible(b)),...(this.bossWarning?[{x:this.bossWarning.x,z:this.bossWarning.z,radius:10.5}]:[])],
       supplies:this.pickups.filter(sameArea),crates:this.breakables.filter(b=>b.alive&&b.kind!=='bio_pod'&&visible(b)),
       obstacles:this.obstacles.concat(indoorWalls),forbidden,roam:this.roam,manual,enabled:true,
       walkNext:inRoom&&plan?(goal)=>ruinWalkNext(plan,pos,goal):undefined,
       walkClear:inRoom&&plan?(a,b)=>clearRuinLane(plan,a,b,.719):undefined,
       allowBoss:this.mission.type==='boss'&&!this.missionFinishPending});
      this.aiTick=.10;
    }
    // Two finite field dressings per mission, only when it is safe to recover.
    if(this.fieldAid>0&&this.fieldAidCooldown<=0&&this.playerHp<this.playerMaxHp*.43&&
       !localThreats.some(e=>Math.hypot(e.x-pos.x,e.z-pos.z)<8)){
      this.fieldAid--;this.fieldAidCooldown=15;this.fieldAidStatus=2;
      this.playerHp=Math.min(this.playerMaxHp,this.playerHp+Math.round(this.playerMaxHp*.24));
      this.showBanner('MEDKIT DARURAT · NYAWA PULIH',1.8);this.audio.playPickup();
    }
    if(manual.held) return {...this.aiDecision,x:manual.x,z:manual.z,status:'MANUAL · AI FIRE'};
    return {...this.aiDecision,status:this.fieldAidStatus>0?'HEALING':this.aiDecision.status};
  }

  public playUiSound() {
    this.audio.unlock();
    this.audio.playUiClick();
  }

  public setShowcaseFraming(align: 'right' | 'left') {
    // Shifting camera target left puts the character on the right side (for left menu overlay)
    // Shifting camera target right puts the character on the left side (for right armory overlay)
    this.showcaseOffsetTarget = align === 'right' ? -1.8 : 2.1;

  }

  public returnToShowcase(align: 'right' | 'left' = 'right') {
    this.mode = 'showcase';
    this.expeditionRun=null;
    this.clearInput();
    this.showcaseOffsetTarget = align === 'right' ? -1.8 : 2.1;
    this.audio.setCombatIntensity(false);
    this.buildShowcaseScene();
  }

  public tradeCityMarket(){
    const market=this.citySites.find(s=>s.kind==='market');
    if(this.mode!=='playing'||this.bunkerActive||!market||Math.hypot(this.playerX-market.x,this.playerZ-market.z)>3.4||this.marketTradeTimer>0)return;
    if(this.creditsEarned<25){this.showBanner('BUTUH 25 KR DARI EKSPEDISI INI',2.4);return;}
    this.creditsEarned-=25;this.marketTradeTimer=8;
    this.playerHp=Math.min(this.playerMaxHp,this.playerHp+50);
    this.playerShield=Math.min(this.playerMaxShield,this.playerShield+30);
    this.ammoMap[this.activeWeaponId]=computeWeaponStats(this.save,this.activeWeaponId).magSize;
    this.showBanner('BARTER · PEMULIHAN + AMUNISI',2.4);this.audio.playPickup();
  }

  public togglePause(): boolean {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this.clearInput();
      return true;
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this.lastTimestamp = performance.now();
      return false;
    }
    return false;
  }

  public extractFreeRoam() {
    if (!this.mission || this.mission.type !== 'freeroam' || this.missionFinalized) return;
    this.finishMission(true);
  }

  public selectWeaponBySlot(slotIndex: number) {
    if (this.mode !== 'playing') return;
    const wId = this.save.loadout[slotIndex];
    if (!wId || wId === this.activeWeaponId) return;
    this.switchWeapon(wId);
  }

  public toggleFlashlight() {
    this.flashlightOn = !this.flashlightOn;
    this.flashLight.intensity = this.flashlightOn ? 30 : 0;
    this.audio.playUiClick();
  }

  public triggerGrenade() {
    if (this.mode !== 'playing'||this.towerRide) return;
    this.throwGrenade();
  }

  public startMission(missionId: string) {
    this.audio.unlock();
    this.expeditionRun=isExpedition(missionId)?beginExpedition(Math.floor(Math.random()*0x7fffffff)+1):null;
    if(this.expeditionRun)missionId=EXPEDITION_ENTRY;

    this.mission = getMission(missionId);
    this.arenaRadius = this.expeditionRun?EXPEDITION_WORLD_RADIUS:this.mission.arenaRadius;
    this.terrainHeightAmp = this.mission.terrainHeightAmp;
    this.terrainSeed = this.expeditionRun ? expeditionSeed(this.expeditionRun)%1000/11 : missionId.charCodeAt(1) * 7.3 + 3.1;
    this.missionFinalized = false;
    this.missionFinishPending=false;this.clearInput();
    this.aiTick=0;this.roamTimer=0;this.roomRoamIndex=-1;this.eliteTimer=18+Math.random()*16;
    this.fieldAid=2;this.fieldAidCooldown=0;this.fieldAidStatus=0;
    this.zoomFactor=1;
    this.clearDynamicScene();
    // Leaving a detached bunker snapshot must not restore the previous expedition radius.
    this.arenaRadius = this.expeditionRun?EXPEDITION_WORLD_RADIUS:this.mission.arenaRadius;
    if(this.expeditionRun)this.mode='playing';
    this.buildMissionWorld(this.mission);

    // Setup player stats
    const pStats = computePlayerStats(this.save);
    this.playerMaxHp = pStats.maxHp;
    this.playerHp = pStats.maxHp;
    this.playerMaxShield = pStats.maxShield;
    this.playerShield = pStats.maxShield;
    this.maxGrenades = pStats.maxGrenades;
    this.grenades = pStats.maxGrenades;
    this.grenadeCooldown = 0;
    this.dashCooldown = 0;
    this.dashTimer = 0;
    this.shieldRegenDelay = 0;
    this.reloadTimer = 0;
    this.fireTimer = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.damageFlash = 0;
    this.hitMarkerTimer = 0;
    this.flashlightOn = this.save.flashlightDefault;

    // Initialize mags for all weapons
    for (const wid of ['rifle', 'shotgun', 'smg', 'plasma', 'minigun'] as WeaponId[]) {
      this.ammoMap[wid] = computeWeaponStats(this.save, wid).magSize;
    }

    const startWeapon = this.save.loadout.includes(this.save.selectedWeapon)
      ? this.save.selectedWeapon
      : this.save.loadout[0] ?? 'rifle';
    this.activeWeaponId = startWeapon;

    this.playerX = this.expeditionRun?EXPEDITION_CENTERS[0].x:0;
    this.playerZ = this.expeditionRun?EXPEDITION_CENTERS[0].z:0;
    this.playerYaw = 0;
    this.rebuildPlayerRig(this.save.selectedOperative, this.activeWeaponId);
    this.updateLaserColor(this.activeWeaponId);
    this.laserLine.visible = true;

    // Mission progression init
    this.score = 0;
    this.creditsEarned = 0;
    this.kills = 0;
    this.elapsedTime = 0;
    this.waveIndex = 0;
    this.waveSpawnQueue = [];
    this.bossEntity = null;
    this.betweenWaveTimer = 0;
    this.breakablesBroken = 0;
    this.boostTimer = 0;
    this.clearSupport();this.relicTimer=0;this.eventTimer=18+Math.random()*10;this.previousEvent=null;
    this.currentWaypointIndex = 0;
    this.currentZoneName = this.mission.type === 'boss' ? 'Kawah Inti' : 'Lapangan Utama';

    if (this.mission.type === 'freeroam') {
      this.showBanner(this.expeditionRun?'AFTER THE FALL · DUNIA TERBUKA':'FREE ROAM · Ikuti Lintasan Menyala Antar Zona', 3.0);
      this.spawnFreeRoamNestsFromWaypoints();

      this.freeRoamSpawnTimer = 2.0;
    } else if (this.mission.type === 'boss') {
      this.showBanner('PERINGATAN · '+bossNameForMission(this.mission.id).toUpperCase());
      this.spawnEnemy('boss', 0, -18);
      this.audio.playBossRoar();
      this.queueWave(0);
    } else {
      this.queueWave(0);
      this.showBanner('MISI DIMULAI · Ikuti Tanda Lintasan Menyala', 3.0);
    }

    this.audio.setCombatIntensity(true);
    this.mode = 'playing';
    this.warpPlayer(this.playerX,this.playerZ);
    if(this.expeditionRun)this.updateExpedition(0);
    if(this.playerRig){this.playerRig.weaponMount.visible=true;this.playerRig.flashlightMount.visible=true;}
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  private updateExpedition(dt:number){
    const run=this.expeditionRun;if(!run||this.bunkerActive||this.indoors)return;
    // A region boundary only changes the regional label and difficulty. Never restart the scene.
    if(visitExpeditionPosition(run,this.playerX,this.playerZ)){
      this.showBanner(EXPEDITION_TITLES[run.index].toUpperCase()+' · WILAYAH '+(run.index+1)+'/4',2.4);
    }
    this.expeditionCullTimer-=dt;
    if(this.expeditionCullTimer<=0){
      this.expeditionCullTimer=.25;
      // Keep the entire world state and collision intact, render only local scenery.
      const dist=isSoftwareWebGL?92:120;
      for(const obj of this.expeditionCullObjects)obj.visible=Math.hypot(obj.position.x-this.playerX,obj.position.z-this.playerZ)<dist;

    }
    if(run.index===EXPEDITION_SIZE-1&&expeditionNestsCleared(run)===EXPEDITION_NESTS*EXPEDITION_SIZE&&!run.kingDefeated&&!this.enemies.some(e=>e.elite===EXPEDITION_KING)){
      // Use the authored overlord model and existing animated elite behavior.
      for(let n=0;n<24;n++){
        const a=n*Math.PI/12,r=19+n%3*3,x=EXPEDITION_CENTERS[3].x+Math.cos(a)*r,z=EXPEDITION_CENTERS[3].z+Math.sin(a)*r;
        if(Math.hypot(x-this.playerX,z-this.playerZ)<11||!this.civilianClear({x,z})||this.ruinPlan&&containsRuin(this.ruinPlan,{x,z},5))continue;
        const e=this.spawnEnemy('brute',x,z,EXPEDITION_KING);e.hp=Math.round(e.hp*2.6);e.maxHp=e.hp;e.damage=Math.round(e.damage*1.15);
        this.showBanner('INTI KEHANCURAN · RAJA TERMINUS BANGKIT',4.2);this.audio.playBossRoar();break;
      }
    }
  }
  private showBanner(text: string, duration = 2.6) {
    this.missionBanner = text;
    this.missionBannerTimer = duration;
  }

  private queueWave(index: number) {
    const wave = this.mission.waves[index];
    if (!wave) return;
    this.waveIndex = index;
    this.waveSpawnQueue = [];
    const entries = Object.entries(wave.counts) as Array<[Exclude<EnemyKind, 'boss'>, number]>;
    for (const [kind, count] of entries) {
      for (let i = 0; i < count; i++) {
        this.waveSpawnQueue.push(kind);
      }
    }
    // Shuffle slightly for organic pacing
    for (let i = this.waveSpawnQueue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.waveSpawnQueue[i], this.waveSpawnQueue[j]] = [this.waveSpawnQueue[j], this.waveSpawnQueue[i]];
    }
    this.waveSpawnTimer = 0.5;
  }

  public groundHeightAt(x: number, z: number): number {
    if(this.bunkerActive)return (this.labActive?LAB_Y:BUNKER_Y)+.12;
    if(this.ruinPlan&&containsRuin(this.ruinPlan,{x,z},1))return .12;
    if (this.mode === 'showcase'&&!this.expeditionRun) return 0;
    const dist = Math.hypot(x, z);
    const flatCenter = Math.max(0, Math.min(1, (dist - 5) / 10));
    const n1 = Math.sin(x * 0.08 + this.terrainSeed) * Math.cos(z * 0.08 - this.terrainSeed * 0.6);
    const n2 = Math.sin((x + z) * 0.14 + this.terrainSeed * 1.2) * 0.35;
    const strength=this.expeditionRun?expeditionBlend(x,z).reduce((n,w,i)=>n+w*EXPEDITION_MISSIONS[i].terrainHeightAmp,0):this.terrainHeightAmp;
    let h = (n1 + n2) * strength * flatCenter;

    // Gentle natural cliff rise outside playable arena perimeter
    if (dist > this.arenaRadius + 1.5) {
      const rim = dist - (this.arenaRadius + 1.5);
      const ridgeNoise = 1 + 0.35 * Math.sin(Math.atan2(z, x) * 7 + this.terrainSeed);
      h += Math.min(16, rim * 0.42 * ridgeNoise + Math.pow(rim * 0.14, 1.8));
    }
    return h;
  }

  private clearDynamicScene() {
    this.clearSupport();
    this.clearWatchtowers();
    this.expeditionCullObjects=[];this.expeditionCullTimer=0;this.expeditionSmoke=[];this.buildingSmokeTimer=0;
    this.resetBunkerAreas();
    this.psxPopulation?.dispose();this.psxPopulation=null;this.ruinPopulation?.dispose();this.ruinPopulation=null;this.citizenShotTimer=0;
    this.livingCity?.dispose();this.livingCity=null;this.citySites=[];this.crashGuard=null;this.marketTradeTimer=0;
    this.aftermathHome?.dispose();this.aftermathHome=null;
    for(const x of this.reactiveScenery??[])x.art.dispose();this.reactiveScenery=[];
    this.rainVisual?.dispose();this.rainVisual=null;this.weatherClock=0;this.weatherLabel='SIANG';
    this.clearEncounter();this.clearBossEffects();
    this.ruinVisual?.dispose();this.ruinVisual=null;this.ruinPlan=null;this.ruinAvoid=[];this.ruinEntered=false;this.ruinRewarded=false;this.ruinActors=[];this.indoors=false;
    for(const arrow of this.homeArrows)this.releaseEventArt(arrow);this.homeArrows=[];
    for(const e of this.enemies)e.artist?.dispose();
    const clearGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const obj = grp.children[0];
        grp.remove(obj);
      }
    };
    clearGroup(this.worldGroup);
    clearGroup(this.entityGroup);
    clearGroup(this.fxGroup);
    this.surfaceImpact.clear();
    this.cinematicScatter.clear();this.blastVfx?.clear();
    this.fxGroup.add(this.cinematicScatter.mesh,this.blastVfx.group);

    this.obstacles = [];
    this.barrels = [];
    this.breakables = [];
    this.nests = [];
    this.enemies = [];
    this.bullets = [];
    this.grenadesLive = [];
    this.particles = [];
    this.shockwaves = [];
    this.pickups = [];
    this.decals = [];
    this.towerBeacons = [];
    this.waypointBeacons = [];
    this.pathChevrons = [];
    this.worldLayout = null;
    this.playerRig = null;
    this.playerShadow = null;
    this.bossEntity = null;
    this.dustPoints = null;
  }

  private applyBiomeAtmosphere(mission: MissionDef) {
    const p = mission.palette;
    this.scene.background = createSkyGradientTexture(p.skyTop, p.skyHorizon);
    this.scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
    this.renderer.toneMappingExposure = p.exposure;

    this.sunLight.color.set(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunLight.position.set(p.sunPosition[0], p.sunPosition[1], p.sunPosition[2]);

    this.hemiLight.color.set(p.hemiSky);
    this.hemiLight.groundColor.set(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    this.rimLight.color.set(p.rimColor);
    this.rimLight.intensity = p.rimIntensity;

    // Floating dust / embers atmospheric particle layer
    const count = isSoftwareWebGL ? 140 : 280;
    const positions = new Float32Array(count * 3);
    const spread = Math.min(84, this.arenaRadius * 2.1);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spread;
      positions[i * 3 + 1] = 0.6 + Math.random() * 11;
      positions[i * 3 + 2] = (Math.random() - 0.5) * spread;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: p.ambientDustColor,
      size: mission.biome === 'volcanic' ? 0.28 : 0.22,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.worldGroup.add(this.dustPoints);
  }

  private buildShowcaseScene() {
    this.clearDynamicScene();
    this.vistaSky.mesh.visible=false;
    this.arenaRadius = 28;
    this.terrainHeightAmp = 0.3;
    const showcaseMission = getMission('m1-outpost');
    this.applyBiomeAtmosphere(showcaseMission);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundTex = createTerrainTextures(showcaseMission.palette, maxAniso, 11, false);
    const groundGeo = new THREE.PlaneGeometry(140, 140, 28, 28);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex.map,
      bumpMap: groundTex.bumpMap,
      bumpScale: 0.25,
      roughnessMap: groundTex.roughnessMap,
      roughness: 0.9,
      metalness: 0.08,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    this.worldGroup.add(ground);

    // Helipad stage
    const padTex = createHelipadTexture(maxAniso);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 6.2, 0.28, 32),
      new THREE.MeshStandardMaterial({
        map: padTex,
        roughness: 0.62,
        metalness: 0.35,
      })
    );
    pad.position.set(0, 0.14, 0);
    pad.receiveShadow = true;
    this.worldGroup.add(pad);

    // Tactical stage ring lights
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.12, 0.2),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#f59e0b' : '#e2e8f0' })
      );
      bulb.position.set(Math.cos(a) * 5.8, 0.32, Math.sin(a) * 5.8);
      bulb.rotation.y = -a + Math.PI / 2;
      this.worldGroup.add(bulb);
    }

    // Background outpost props for depth
    const metalTex = createMetalPanelTexture('#3f464f', true, maxAniso);
    const crateLocations = [
      [-8.5, -5.5],
      [-6.8, -7.2],
      [9.2, -4.8],
      [7.4, -8.2],
    ];
    for (const [cx, cz] of crateLocations) {
      const crate = buildCrateProp(metalTex);
      crate.position.set(cx, 0, cz);
      crate.rotation.y = Math.atan2(cz, cx);
      this.worldGroup.add(crate);
    }
    const towerPositions: Array<[number, number]> = [
      [-11, -11],
      [11, -10],
    ];
    for (const [tx, tz] of towerPositions) {
      const tw = buildLightTowerProp('#ef4444');
      tw.group.position.set(tx, 0, tz);
      this.worldGroup.add(tw.group);
      const pt = new THREE.PointLight('#ef4444', 10, 20, 1.8);
      pt.position.set(tx + 0.75, 6.4, tz);
      this.worldGroup.add(pt);
      this.towerBeacons.push({ mat: tw.beaconMat, light: pt, phase: tx, baseIntensity: 10 });
    }

    // Surrounding natural cliffs
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = 20 + (i % 3) * 4;
      const rock = buildRockOutcrop('#32363a', 1.8 + (i % 3) * 0.7);
      rock.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
      rock.rotation.y = a * 2;
      this.worldGroup.add(rock);
    }

    this.playerX = 0;
    this.playerZ = 0;
    this.playerYaw = 0.2;
    this.rebuildPlayerRig(this.save.selectedOperative, this.save.selectedWeapon);
    if (this.playerRig) {
      this.playerRig.root.position.set(0, 0.28, 0);
    }
    if (this.playerShadow) {
      this.playerShadow.position.set(0, 0.3, 0);
    }
    this.laserLine.visible = false;
    this.flashLight.intensity = 22;
    this.flashLight.position.set(5, 8, 6);
    this.flashLightTarget.position.set(0, 1.1, 0);
  }

  private buildMissionWorld(mission: MissionDef) {
    this.applyBiomeAtmosphere(mission);
    void preloadAftermathVehicleArt();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const seed=this.expeditionRun?expeditionSeed(this.expeditionRun):Math.floor(Math.random()*999999)+1;
    const layout=mission.type==='boss'?null:this.expeditionRun?generateSeamlessExpedition(this.expeditionRun):generateInterconnectedWorld(seed,this.arenaRadius,mission.type==='freeroam');
    if(layout&&!this.expeditionRun)styleAftermathWorld(layout,mission.id);
    if(mission.type==='freeroam'&&layout){
      const city=layout.zones.find(z=>z.id==='city')!;
      this.ruinPlan=chooseRuin(city,this.arenaRadius);
      const plan=this.ruinPlan;this.ruinAvoid=wallCircles(plan);
      layout.props=layout.props.filter(p=>!containsRuin(plan,p,p.colliderRadius+2));
      layout.breakables=layout.breakables.filter(b=>!containsRuin(plan,b,3));
      const candidates=Array.from({length:16},(_,i)=>({x:layout.spawnX+Math.cos(i*Math.PI/8)*20,z:layout.spawnZ+Math.sin(i*Math.PI/8)*20}));
      const laneDistance=(v:Point,r:{ax:number;az:number;bx:number;bz:number})=>{
        const dx=r.bx-r.ax,dz=r.bz-r.az,t=THREE.MathUtils.clamp(((v.x-r.ax)*dx+(v.z-r.az)*dz)/(dx*dx+dz*dz||1),0,1);
        return Math.hypot(v.x-r.ax-t*dx,v.z-r.az-t*dz);
      };
      const home=candidates.filter(v=>!containsRuin(plan,v,10)).sort((a,b)=>Math.min(...layout.roads.map(r=>laneDistance(b,r)))-Math.min(...layout.roads.map(r=>laneDistance(a,r))))[0];
      if(home){
        layout.props=layout.props.filter(p=>Math.hypot(p.x-home.x,p.z-home.z)>11+p.colliderRadius);
        layout.breakables=layout.breakables.filter(p=>Math.hypot(p.x-home.x,p.z-home.z)>11);
        this.aftermathHome=new AftermathHome({x:home.x,z:home.z,y:this.groundHeightAt(home.x,home.z),tier:this.save.homeTier??0,lowDetail:isSoftwareWebGL,groundHeightAt:(x,z)=>this.groundHeightAt(x,z)});
        this.worldGroup.add(this.aftermathHome.group);
      }
      this.citySites=planLivingCity(layout,(p,r)=>containsRuin(plan,p,r+3)||
        (!!home&&Math.hypot(p.x-home.x,p.z-home.z)<r+12));
      reserveLivingCity(layout,this.citySites);
      this.livingCity=new LivingCity({sites:this.citySites,groundHeightAt:(x,z)=>this.groundHeightAt(x,z),lowDetail:isSoftwareWebGL});
      this.worldGroup.add(this.livingCity.group);
      const crash=this.citySites.find(s=>s.kind==='crash');
      if(crash){
        const x=crash.x-Math.sin(crash.yaw)*4,z=crash.z-Math.cos(crash.yaw)*4;
        const mesh=new THREE.Group(),artist=readyAftermathVehicle('helicopter',layout.seed,true);
        mesh.position.set(x,this.groundHeightAt(x,z),z);mesh.rotation.y=crash.yaw+Math.PI/2;
        this.worldGroup.add(mesh);
        if(artist)mesh.add(artist);else void upgradeAftermathVehicleWhenReady(mesh,'helicopter',layout.seed,true);
        const visual=decorateAftermathVehicle(mesh,{seed:layout.seed});
        this.registerReactive('vehicle',visual,{x,z,radius:2.8,art:visual.group,surface:'vehicle'},160);
      }
    }

    // Extended undulating outdoor terrain (never a floating box!)
    const size = this.expeditionRun?this.arenaRadius*2.7:Math.max(190, this.arenaRadius * 4.4);
    const segs = this.expeditionRun?176:72;
    const terrainGeo = new THREE.PlaneGeometry(size, size, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i);
      pos.setY(i, this.groundHeightAt(vx, vz));
    }
    terrainGeo.computeVertexNormals();
    if(this.expeditionRun){
      const colors=new Float32Array(pos.count*3),palette=EXPEDITION_COLORS.map(x=>new THREE.Color(x));
      const color=new THREE.Color();
      for(let i=0;i<pos.count;i++){
        color.setRGB(0,0,0);
        expeditionBlend(pos.getX(i),pos.getZ(i)).forEach((w,j)=>{color.r+=palette[j].r*w;color.g+=palette[j].g*w;color.b+=palette[j].b*w;});
        colors.set([color.r,color.g,color.b],i*3);
      }
      terrainGeo.setAttribute('color',new THREE.BufferAttribute(colors,3));
    }
    const hasLava = mission.biome === 'volcanic';
    const terrainTex = createTerrainTextures(mission.palette, maxAniso, this.terrainSeed, hasLava);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: terrainTex.map,
      vertexColors:!!this.expeditionRun,
      bumpMap: terrainTex.bumpMap,
      bumpScale: 0.38,
      roughnessMap: terrainTex.roughnessMap,
      roughness: 0.92,
      metalness: hasLava ? 0.16 : 0.06,
      emissive: hasLava ? new THREE.Color(mission.palette.emissiveFloorColor ?? '#ff3d00') : new THREE.Color('#000000'),
      emissiveMap: terrainTex.emissiveMap ?? null,
      emissiveIntensity: hasLava ? 1.45 : 0,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.worldGroup.add(terrain);

    // Subtle central outpost landing pad for orientation
    if (mission.type !== 'boss') {
      const padTex = createHelipadTexture(maxAniso);
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.9, 0.16, 28),
        new THREE.MeshStandardMaterial({
          map: padTex,
          roughness: 0.68,
          metalness: 0.3,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      pad.position.set(layout?.spawnX??0, this.groundHeightAt(layout?.spawnX??0,layout?.spawnZ??0) + 0.06, layout?.spawnZ??0);
      pad.receiveShadow = true;
      this.worldGroup.add(pad);
    }

    // Perimeter rock outcrops & natural barriers
    const rockCount = mission.type === 'freeroam' ? 42 : 28;
    for (let i = 0; i < rockCount; i++) {
      const a = (i / rockCount) * Math.PI * 2 + (Math.sin(i * 3.1) * 0.08);
      const r = this.arenaRadius + 1.2 + (i % 3) * 2.2;
      const rx = Math.cos(a) * r;
      const rz = Math.sin(a) * r;
      const rock = buildRockOutcrop(mission.palette.rockColor, 1.55 + (i % 4) * 0.55);
      rock.position.set(rx, this.groundHeightAt(rx, rz) - 0.3, rz);
      rock.rotation.y = a + i;
      this.worldGroup.add(rock);
    }

    // Floodlight warning towers along arena border (dynamic atmospheric glow)
    const towerCount = mission.type === 'freeroam' ? 6 : 4;
    for (let i = 0; i < towerCount; i++) {
      const a = (i / towerCount) * Math.PI * 2 + Math.PI / 4;
      const tx = Math.cos(a) * (this.arenaRadius - 3.2);
      const tz = Math.sin(a) * (this.arenaRadius - 3.2);
      const tower = buildLightTowerProp(mission.palette.beaconColor);
      tower.group.position.set(tx, this.groundHeightAt(tx, tz), tz);
      tower.group.lookAt(0, this.groundHeightAt(tx, tz), 0);
      this.worldGroup.add(tower.group);

      const pt = new THREE.PointLight(mission.palette.beaconColor, 18, 28, 1.6);
      pt.position.set(tx, this.groundHeightAt(tx, tz) + 6.4, tz);
      this.worldGroup.add(pt);
      this.towerBeacons.push({ mat: tower.beaconMat, light: pt, phase: i * 1.4, baseIntensity: 18 });
      this.obstacles.push({x:tx,z:tz,radius:1.0,art:tower.group,surface:'generic'});
    }

    // Cover props (barricades, crates, boulders) & explosive fuel barrels
    const metalTex = createMetalPanelTexture(
      mission.biome === 'refinery' ? '#3a4a45' : '#40454d',
      true,
      maxAniso
    );

    // Boss mission uses focused crater arena; Campaign & Free Roam use randomized interconnected 5-zone open world!
    if (mission.type === 'boss') {
      const coverRingCount = 6;
      for (let i = 0; i < coverRingCount; i++) {
        const a = (i / coverRingCount) * Math.PI * 2 + 0.3;
        const dist = 16;
        const px = Math.cos(a) * dist;
        const pz = Math.sin(a) * dist;
        const py = this.groundHeightAt(px, pz);
        if (i % 2 === 0) {
          const crate = buildCrateProp(metalTex);
          crate.position.set(px, py, pz);
          crate.rotation.y = a;
          this.entityGroup.add(crate);
          this.breakables.push({kind:'wood_crate',x:px,z:pz,radius:1.15,hp:40,alive:true,mesh:crate});
        } else {
          const rock = buildRockOutcrop(mission.palette.rockColor, 1.05);
          rock.position.set(px, py - 0.1, pz);
          rock.rotation.y = i * 1.3;
          this.worldGroup.add(rock);
          this.obstacles.push({x:px,z:pz,radius:1.45,art:rock,surface:'generic'});
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.5;
        const dist = 12 + (i % 2) * 7;
        const bx = Math.cos(a) * dist;
        const bz = Math.sin(a) * dist;
        const barrelMesh = new THREE.Group();addDeepProp(barrelMesh,'barrel_03',{x:0,y:0,z:0,width:.95,height:1.35,depth:.95});
        barrelMesh.position.set(bx, this.groundHeightAt(bx, bz), bz);
        this.entityGroup.add(barrelMesh);
        this.barrels.push({
          id: i,
          x: bx,
          z: bz,
          radius: 0.65,
          hp: 40,
          alive: true,
          mesh: barrelMesh,
        });
      }
      const clear=(p:Point)=>p.z>5&&this.civilianClear(p);
      this.psxPopulation=this.createCivilianPopulation(bossCivilianPlans(this.arenaRadius,clear),clear);
      return;
    }

    // Generate randomized interconnected 5-zone world (Lapangan, Gudang, Hutan, Gedung, Lautan Kendaraan)
    if(!layout)return;
    this.worldLayout = layout;

    const roadTex = createRoadTexture(maxAniso);
    const buildingTex = createBuildingWallTexture(maxAniso);

    // Subtle ground zone tint pads so each region reads naturally
    for (const z of layout.zones) {
      const zRing = new THREE.Mesh(
        new THREE.CircleGeometry(z.radius * 0.92, 32),
        new THREE.MeshStandardMaterial({
          color:this.expeditionRun?z.color:
            z.id === 'field'
              ? '#4b593c'
              : z.id === 'forest'
              ? '#243627'
              : z.id === 'city'
              ? '#363b42'
              : z.id === 'warehouse'
              ? '#453e35'
              : '#3d3330',
          roughness: 0.94,
          metalness: 0.05,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      zRing.rotation.x = -Math.PI / 2;
      zRing.position.set(z.x, this.groundHeightAt(z.x, z.z) + 0.04, z.z);
      zRing.receiveShadow = true;
      this.worldGroup.add(zRing);
    }

    // Interconnecting natural ribbon roads linking all zones
    for (const r of layout.roads) {
      const dx = r.bx - r.ax;
      const dz = r.bz - r.az;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dx, dz);
      const segsR = Math.max(8, Math.round(len / 4));
      const roadW = r.isMainRoute ? 5.2 : 3.8;
      const roadGeo = new THREE.PlaneGeometry(roadW, len, 1, segsR);
      roadGeo.rotateX(-Math.PI / 2);

      // Fit road vertices to ground height along the segment
      const rPos = roadGeo.attributes.position as THREE.BufferAttribute;
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);
      const midX = (r.ax + r.bx) * 0.5;
      const midZ = (r.az + r.bz) * 0.5;
      for (let vi = 0; vi < rPos.count; vi++) {
        const lx = rPos.getX(vi);
        const lz = rPos.getZ(vi);
        const wx = midX + lx * cosA + lz * sinA;
        const wz = midZ - lx * sinA + lz * cosA;
        rPos.setXYZ(vi, wx, this.groundHeightAt(wx, wz) + 0.08, wz);
      }
      roadGeo.computeVertexNormals();

      const roadTile = roadTex.clone();
      roadTile.needsUpdate = true;
      roadTile.repeat.set(1, Math.max(2, len / 7));

      const roadMesh = new THREE.Mesh(
        roadGeo,
        new THREE.MeshStandardMaterial({
          map: roadTile,
          roughness: 0.88,
          metalness: 0.08,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      roadMesh.receiveShadow = true;
      this.worldGroup.add(roadMesh);
    }

    // Place all zone props (warehouses, trees, buildings, wrecked cars, streetlamps, cover)
    for (const p of layout.props) {
      let mesh: THREE.Group;
      const heavyArt:AftermathVehicleAsset|null=mission.type==='freeroam'?
        (p.kind==='car_truck'?(p.variant%3===0?'tank':p.variant%3===1?'armored':null):
        (p.kind==='car_bus'&&!this.citySites.some(s=>s.kind==='crash')&&p.variant%2===0?'helicopter':null)):null;
      if (p.kind === 'tree_pine') {
        mesh = buildTreeProp(false, p.variant, p.scale);
      } else if (p.kind === 'tree_dead') {
        mesh = buildTreeProp(true, p.variant, p.scale);
      } else if (p.kind === 'building') {
        mesh = buildBuildingProp(p.variant, p.scale, buildingTex);
      } else if (p.kind === 'warehouse') {
        mesh = buildWarehouseProp(metalTex);
      } else if (p.kind === 'car_sedan' || p.kind === 'car_truck' || p.kind === 'car_bus') {
        if(heavyArt){
          mesh=new THREE.Group();
          const artist=readyAftermathVehicle(heavyArt,p.variant,!!this.expeditionRun||p.variant%2===0);
          if(artist)mesh.add(artist);else{
            mesh.add(buildWreckedVehicleProp(p.kind,p.variant));
            void upgradeAftermathVehicleWhenReady(mesh,heavyArt,p.variant,!!this.expeditionRun||p.variant%2===0);
          }
        }else if(p.kind==='car_sedan'&&p.variant%2===0&&!this.expeditionRun){
          mesh=new THREE.Group();addDeepProp(mesh,'covered_car',{x:0,y:0,z:0,width:2.7,height:1.7,depth:5.1});
        }else mesh = buildWreckedVehicleProp(p.kind, p.variant);
      } else if (p.kind === 'streetlamp') {
        mesh = buildStreetLampProp();
      } else if (p.kind === 'crate') {
        mesh = new THREE.Group();addDeepProp(mesh,'plastic_crate_02',{x:0,y:0,z:0,width:1.8,height:1.1,depth:1.8});
      } else if (p.kind === 'barricade') {
        mesh=new THREE.Group();addDeepProp(mesh,'concrete_road_barrier_02',{x:0,y:0,z:0,width:3.1,height:1.0,depth:.9});
      } else {
        mesh = buildRockOutcrop(mission.palette.rockColor, p.scale);
      }
      mesh.position.set(p.x, this.groundHeightAt(p.x, p.z) - 0.04, p.z);
      mesh.rotation.y = p.rotY;
      if(this.expeditionRun)this.expeditionCullObjects.push(mesh);
      if(this.expeditionRun&&p.kind==='building'){
        const collapse=Math.abs(Math.round(p.x*3+p.z*7))%4;
        if(collapse<2){mesh.scale.y=collapse===0?.58:.78;mesh.position.y-=collapse===0?.65:.32;mesh.rotation.z=(collapse===0?.095:-.05);}
      }
      if(p.kind==='crate'){
        this.entityGroup.add(mesh);
        this.breakables.push({kind:'wood_crate',x:p.x,z:p.z,radius:1.05,hp:40,alive:true,mesh});
      }else{
        this.worldGroup.add(mesh);
        const surface:SurfaceKind=p.kind.startsWith('tree')?'tree':p.kind.startsWith('car')?'vehicle':p.kind==='building'||p.kind==='warehouse'?'building':'generic';
        const collider:ObstacleCollider={x:p.x,z:p.z,radius:p.colliderRadius,art:mesh,surface};
        if(p.kind.startsWith('car')){
          const visual=decorateAftermathVehicle(mesh,{seed:p.variant+13});
          collider.art=visual.group;
          this.registerReactive('vehicle',visual,collider,heavyArt==='tank'?185:heavyArt==='armored'?150:120);
        }else this.obstacles.push(collider);
        if(mission.type==='freeroam'&&surface==='building'){
          mesh.updateMatrixWorld(true);
          const box=new THREE.Box3().setFromObject(mesh);
          this.expeditionSmoke.push({x:p.x,z:p.z,y:Number.isFinite(box.max.y)?box.max.y-.15:mesh.position.y+4,
            permanent:!!this.expeditionRun&&Math.abs(Math.round(p.x*13+p.z*7))%4===0,hits:0,hitAt:-100,smokeUntil:0,fireUntil:0,next:0});
        }
      }
    }

    // Place all breakable props & explosive fuel barrels across every zone!
    layout.breakables.forEach((b, idx) => {
      if (b.kind === 'fuel_barrel') {
        const barrelMesh = new THREE.Group();addDeepProp(barrelMesh,'barrel_03',{x:0,y:0,z:0,width:.95,height:1.35,depth:.95});
        barrelMesh.position.set(b.x, this.groundHeightAt(b.x, b.z), b.z);
        this.entityGroup.add(barrelMesh);
        this.barrels.push({
          id: idx,
          x: b.x,
          z: b.z,
          radius: 0.65,
          hp: 40,
          alive: true,
          mesh: barrelMesh,
        });
      } else {
        const mesh = buildBreakableProp(b.kind);
        mesh.position.set(b.x, this.groundHeightAt(b.x, b.z), b.z);
        mesh.rotation.y = b.rotY;
        this.entityGroup.add(mesh);
        this.breakables.push({
          kind: b.kind,
          x: b.x,
          z: b.z,
          radius: 0.85,
          hp: b.kind === 'wood_crate' ? 28 : b.kind === 'bio_pod' ? 35 : 48,
          alive: true,
          mesh,
        });
      }
    });

    // Fictional destructible roadside scenery, off the traversable centerline.
    const usedReactive:Point[]=[];
    const placeRoadside=(kind:'screen'|'fence',x:number,z:number,yaw:number,seed:number)=>{
      if(Math.hypot(x,z)>this.arenaRadius-5||Math.hypot(x,z)<11||
        (this.ruinPlan&&containsRuin(this.ruinPlan,{x,z},5))||
        (this.aftermathHome&&Math.hypot(x-this.aftermathHome.group.position.x,z-this.aftermathHome.group.position.z)<11)||
        this.obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+2.2)||
        this.citySites.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+2.2)||
        usedReactive.some(o=>Math.hypot(o.x-x,o.z-z)<4))return;
      const art=kind==='fence'?createAftermathFence({width:3.2,height:2.5,seed}):createAftermathScreen({width:2.8,height:1.6,seed});
      art.group.position.set(x,this.groundHeightAt(x,z),z);art.group.rotation.y=yaw;this.worldGroup.add(art.group);
      this.registerReactive(kind,art,{x,z,radius:kind==='fence'?1.5:1.15,art:art.group,surface:'generic'},kind==='fence'?48:60);
      usedReactive.push({x,z});
    };
    layout.roads.slice(0,14).forEach((r,i)=>{
      const dx=r.bx-r.ax,dz=r.bz-r.az,len=Math.hypot(dx,dz)||1,ox=dz/len*5.4,oz=-dx/len*5.4;
      const x=r.ax+dx*.57,z=r.az+dz*.57,yaw=Math.atan2(-dz,dx);
      placeRoadside('screen',x+ox,z+oz,yaw,i*43+11);
      placeRoadside('fence',x-ox,z-oz,yaw,i*41+9);
      if(i%2===0)placeRoadside('fence',x-ox+dx/len*4,z-oz+dz/len*4,yaw,i*47+23);
    });

    // Build glowing checkpoint beacons & animated directional chevrons along the ordered mission route!
    let prevX = layout.spawnX;
    let prevZ = layout.spawnZ;
    layout.waypoints.forEach((wp, idx) => {
      const beacon = buildCheckpointBeacon(idx === 0 ? '#f59e0b' : '#38bdf8');
      beacon.group.position.set(wp.x, this.groundHeightAt(wp.x, wp.z), wp.z);
      this.fxGroup.add(beacon.group);
      if(this.expeditionRun)this.expeditionCullObjects.push(beacon.group);
      this.waypointBeacons.push({
        index: idx,
        name: wp.name,
        x: wp.x,
        z: wp.z,
        completed: false,
        group: beacon.group,
        ring: beacon.ring,
        pillar: beacon.pillar,
        mat: beacon.mat,
      });

      // Place glowing arrow chevrons every ~6.5 units between prev point and this waypoint
      if(this.expeditionRun&&idx%EXPEDITION_NESTS===0){const c=EXPEDITION_CENTERS[Math.floor(idx/EXPEDITION_NESTS)];prevX=c.x;prevZ=c.z;}
      const dx = wp.x - prevX;
      const dz = wp.z - prevZ;
      const dist = Math.hypot(dx, dz);
      const steps = Math.max(2, Math.floor(dist / 6.5));
      const yaw = Math.atan2(dx, dz);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const cx = prevX + dx * t;
        const cz = prevZ + dz * t;
        const chev = buildPathChevron();
        chev.position.set(cx, this.groundHeightAt(cx, cz) + 0.22, cz);
        chev.rotation.y = yaw;
        this.fxGroup.add(chev);
        if(this.expeditionRun)this.expeditionCullObjects.push(chev);
        this.pathChevrons.push({
          group: chev,
          phase: s * 0.55,
          segmentIndex: idx,
        });
      }
      prevX = wp.x;
      prevZ = wp.z;
    });
    if(this.ruinPlan){
      this.ruinVisual=buildRuin(this.ruinPlan,isSoftwareWebGL);this.worldGroup.add(this.ruinVisual.group);
      for(const c of RUIN_CRATES){
        const p=toWorld(this.ruinPlan,c),mesh=buildBreakableProp('supply_crate');
        mesh.position.set(p.x,this.groundHeightAt(p.x,p.z),p.z);
        mesh.rotation.y=this.ruinPlan.yaw;this.entityGroup.add(mesh);
        this.breakables.push({kind:'supply_crate',x:p.x,z:p.z,radius:.85,hp:48,alive:true,mesh});
      }
      // Green chevrons always point towards the home landing pad; only nearby ones render.
      const paths=layout.zones.filter(z=>z.id!=='field'&&(!this.expeditionRun||expeditionRegionAt(z.x,z.z)===0)).map(z=>({x:z.x,z:z.z}));
      const door=toWorld(this.ruinPlan,{x:0,z:19}),city=layout.zones.find(z=>z.id==='city')!;
      const segments=paths.map(p=>({a:p,b:{x:layout.spawnX,z:layout.spawnZ}}));segments.push({a:door,b:city});
      for(const {a,b} of segments){
        const dx=b.x-a.x,dz=b.z-a.z,n=Math.max(2,Math.ceil(Math.hypot(dx,dz)/6));
        for(let i=1;i<n;i++){
          const x=a.x+dx*i/n,z=a.z+dz*i/n,chev=buildPathChevron();
          chev.position.set(x,this.groundHeightAt(x,z)+.30,z);chev.rotation.y=Math.atan2(dx,dz)+Math.PI;
          const m=(chev.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;m.color.set('#34d399');m.opacity=.65;
          this.fxGroup.add(chev);this.homeArrows.push(chev);
        }
      }
    }
    if(layout&&mission.type==='freeroam'){
      const centers=this.expeditionRun?EXPEDITION_CENTERS:[{x:layout.spawnX,z:layout.spawnZ}];
      const sites=planWatchtowers(layout,centers,(p,r)=>!!(this.ruinPlan&&containsRuin(this.ruinPlan,p,r+3))||
        !!(this.aftermathHome&&Math.hypot(p.x-this.aftermathHome.group.position.x,p.z-this.aftermathHome.group.position.z)<r+11)||
        this.citySites.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.radius+r+2)||this.obstacles.some(o=>Math.hypot(o.x-p.x,o.z-p.z)<o.radius+r+1));
      for(const site of sites){
        const art=buildWatchtower(site,this.groundHeightAt(site.x,site.z));
        art.ring.position.y=this.groundHeightAt(site.entry.x,site.entry.z)-art.group.position.y+.12;
        this.worldGroup.add(art.group);this.watchtowers.push({site,art});
        if(this.expeditionRun)this.expeditionCullObjects.push(art.group);
        this.obstacles.push({x:site.x,z:site.z,radius:TOWER_RADIUS,art:art.group,surface:'building',towerId:site.id});
      }
    }
    if(layout){
      const surfacePlan=this.ruinPlan;
      const clear=(p:Point)=>this.civilianClear(p)&&!(surfacePlan&&containsRuin(surfacePlan,p,1.6));
      const h=this.aftermathHome?.group.position??null,market=this.citySites.find(x=>x.kind==='market')??null;
      const plans=mission.type==='freeroam'?planCivilians(layout,h,market,clear):campaignCivilianPlans(layout,clear);
      if(this.expeditionRun)for(let i=1;i<4;i++){
        const center=EXPEDITION_CENTERS[i],zone=layout.zones.find(z=>z.id==='city'&&expeditionRegionAt(z.x,z.z)===i);
        for(let j=0;j<4;j++){for(let k=0;k<12;k++){
          const a=j*Math.PI/2+k*.55,anchor=zone??center,r=8+k*.8;
          const p={x:anchor.x+Math.cos(a)*r,z:anchor.z+Math.sin(a)*r};
          if(clear(p)&&plans.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>2.5)&&layout.waypoints.every(q=>Math.hypot(p.x-q.x,p.z-q.z)>4.5)){
            plans.push({...p,role:j===0?'doctor':j===1?'rescuer':'citizen',kind:j===0?'doctor-b':j===1?'rescuer-b':j===2?'civilian-a':'civilian-d',phase:a});break;
          }
        }}
      }
      const sense=surfacePlan?(from:Point,to:Point)=>!containsRuin(surfacePlan,to,0)&&clearRuinLane(surfacePlan,from,to):undefined;
      this.psxPopulation=this.createCivilianPopulation(plans,clear,sense);
      if(surfacePlan)this.ruinPopulation=this.createInteriorPopulation(surfacePlan);
    }
  }

  private civilianClear(p:Point){
    return Math.hypot(p.x,p.z)<this.arenaRadius-2
      && !this.obstacles.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<o.radius+.55)
      && !this.breakables.some(b=>b.alive&&Math.hypot(p.x-b.x,p.z-b.z)<b.radius+.55)
      && !this.barrels.some(b=>b.alive&&Math.hypot(p.x-b.x,p.z-b.z)<b.radius+.55);
  }
  private createCivilianPopulation(plans:readonly CitizenPlan[],clear:(p:Point)=>boolean,canSense?:(from:Point,to:Point)=>boolean,ground:(x:number,z:number)=>number=(x,z)=>this.groundHeightAt(x,z)){
    const pop=new PsxPopulation({plans,ground,clear,canSense,lowDetail:isSoftwareWebGL});
    this.worldGroup.add(pop.group);return pop;
  }
  private createInteriorPopulation(plan:RuinPlan){
    const clear=(p:Point)=>indoorCivilianClear(plan,p)&&this.civilianClear(p);
    const sense=(from:Point,to:Point)=>containsRuin(plan,to,0)&&clearRuinLane(plan,from,to);
    const y=plan.lab?LAB_Y+.12:plan.bunker?BUNKER_Y+.12:.12;
    return this.createCivilianPopulation(indoorCivilianPlans(plan,clear),clear,sense,()=>y);
  }

  private spawnFreeRoamNestsFromWaypoints() {
    if (!this.worldLayout) return;
    for (const wp of this.worldLayout.waypoints) {
      const run=this.expeditionRun,region=Math.floor(wp.index/EXPEDITION_NESTS),preCleared=!!run&&run.cleared[region].includes(wp.index%EXPEDITION_NESTS);
      const hp=run?Math.round(360*(1+region*.36)):360;
      const mesh = buildAlienNestModel();
      mesh.position.set(wp.x, this.groundHeightAt(wp.x, wp.z), wp.z);
      this.entityGroup.add(mesh);
      const core = mesh.getObjectByName('nestCore') as THREE.Mesh | null;
      if(this.expeditionRun)this.expeditionCullObjects.push(mesh);
      this.nests.push({
        x: wp.x,
        z: wp.z,
        hp: preCleared?0:hp,
        maxHp: hp,
        alive: !preCleared,
        spawnTimer: 4 + Math.random() * 3,
        mesh,
        core,
      });
      if(preCleared){this.entityGroup.remove(mesh);const w=this.waypointBeacons.find(w=>w.index===wp.index);if(w)w.completed=true;}
      else this.obstacles.push({x:wp.x,z:wp.z,radius:1.9,art:mesh,surface:'generic'});
    }
    if(this.expeditionRun)this.advanceActiveWaypoint();
  }

  private spawnFreeRoamNests(count: number) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 28 + Math.random() * (this.arenaRadius - 36);
      const nx = Math.cos(a) * dist;
      const nz = Math.sin(a) * dist;
      const mesh = buildAlienNestModel();
      mesh.position.set(nx, this.groundHeightAt(nx, nz), nz);
      this.entityGroup.add(mesh);
      const core = mesh.getObjectByName('nestCore') as THREE.Mesh | null;
      this.nests.push({
        x: nx,
        z: nz,
        hp: 360,
        maxHp: 360,
        alive: true,
        spawnTimer: 4 + Math.random() * 4,
        mesh,
        core,
      });
      this.obstacles.push({x:nx,z:nz,radius:1.9,art:mesh,surface:'generic'});
    }
  }

  private rebuildPlayerRig(opId: string, weaponId: WeaponId) {
    this.charLoadGen += 1;
    const gen = this.charLoadGen;

    if (this.realisticChar) {
      this.realisticChar.dispose();
      this.realisticChar = null;
    }
    if (this.playerRig) {
      this.entityGroup.remove(this.playerRig.root);
    }
    if (this.playerShadow) {
      this.entityGroup.remove(this.playerShadow);
    }

    const op = getOperative(opId);
    const rig = buildOperativeModel(op, weaponId);
    this.playerRig = rig;
    applyWeaponFinish(rig.gunMesh,this.save.weaponFinishes?.[weaponId]??'original');
    rig.weaponMount.visible=this.mode!=='showcase';
    rig.flashlightMount.visible=this.mode!=='showcase';
    rig.root.position.set(this.playerX, this.groundHeightAt(this.playerX, this.playerZ), this.playerZ);
    rig.root.rotation.y = this.playerYaw;
    this.entityGroup.add(rig.root);

    this.playerShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 2.35),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.62,
      })
    );
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.set(this.playerX, this.groundHeightAt(this.playerX, this.playerZ) + 0.04, this.playerZ);
    this.entityGroup.add(this.playerShadow);

    // Asynchronously load & swap in the realistic rigged 3D GLB character
    this.playerRigPending = createRealisticCharacterRig(op).then((loaded) => {
      if (!loaded) return;
      if (this.disposed || gen !== this.charLoadGen || this.playerRig !== rig) {
        loaded.dispose();
        return;
      }

      this.realisticChar = loaded;
      applyWardrobeFinish(loaded.modelGroup,this.save.heroFinishes?.[this.save.selectedOperative]??'original');
      rig.weaponMount.visible=this.mode!=='showcase';
      rig.flashlightMount.visible=this.mode!=='showcase';
      // Hide procedural body parts but keep weaponMount, muzzlePoint, flashlightMount & shieldShell active!
      const keep = new Set<THREE.Object3D>([rig.weaponMount, rig.flashlightMount, rig.shieldShell]);
      for (const child of rig.body.children) {
        if (!keep.has(child)) {
          child.visible = false;
        }
      }

      // Attach realistic rigged GLB model directly inside rig.body
      rig.body.add(loaded.modelGroup);
      // Adjust weapon & shoulder flashlight cleanly to match the realistic soldier's proportions
      rig.weaponMount.position.set(0.32, 1.32, 0.34);
      rig.flashlightMount.position.set(-0.28, 1.66, 0.28);
    }).catch(() => {
      // Model/texture errors retain the immediate renderable procedural fallback.
    });
  }

  private updateLaserColor(weaponId: WeaponId) {
    const def = getWeapon(weaponId);
    (this.laserLine.material as THREE.LineBasicMaterial).color.set(def.accentColor);
  }

  private switchWeapon(weaponId: WeaponId) {
    if (!this.save.unlockedWeapons.includes(weaponId)) return;
    this.activeWeaponId = weaponId;
    this.reloadTimer = 0;
    this.fireTimer = 0.14;
    this.playerRig?.setWeapon(weaponId);
    if(this.playerRig)applyWeaponFinish(this.playerRig.gunMesh,this.save.weaponFinishes?.[weaponId]??'original');
    this.updateLaserColor(weaponId);
    this.audio.playUiClick();
  }

  private spawnEnemy(kind: EnemyKind, x: number, z: number, elite?:string) {
    const variantRoll=Math.random();
    const isOutdoorExpedition=!!this.expeditionRun&&!this.bunkerActive&&!this.indoors&&!elite;
    const zombieId:DeepActorKind|null=isOutdoorExpedition&&(kind==='crawler'||kind==='stalker'||kind==='brute')&&variantRoll<.34?
      (kind==='brute'?'infected-chubby':(['infected-basic','infected-arm','infected-ribcage'] as const)[Math.floor(Math.random()*3)]):null;
    const psxId=!elite&&!zombieId?choosePsxMutant(kind,isOutdoorExpedition?()=>Math.random()*.72:Math.random):null;
    const initialArtist=psxId?makePsxMutant(kind,psxId):makeArtistAlien(kind,elite);
    let rig:EnemyRig;
    if(initialArtist){
      const root=new THREE.Group(),body=new THREE.Group();
      root.add(body);body.add(initialArtist.group);
      rig={root,body,legs:[],coreMesh:null,flashMaterials:[],baseEmissive:[],hitScale:1};
    }else rig=buildEnemyModel(kind);
    const y = this.groundHeightAt(x, z);
    rig.root.position.set(x, y, z);
    this.entityGroup.add(rig.root);

    let radius = 0.72;
    let hp = 48;
    let speed = 5.4;
    let damage = 12;
    let scoreValue = 100;
    let creditValue = 18;
    let shadowSize = 2.0;

    if (kind === 'stalker') {
      radius = 0.78;
      hp = 88;
      speed = 7.4;
      damage = 18;
      scoreValue = 180;
      creditValue = 30;
      shadowSize = 2.2;
    } else if (kind === 'spitter') {
      radius = 0.88;
      hp = 96;
      speed = 4.2;
      damage = 16;
      scoreValue = 220;
      creditValue = 36;
      shadowSize = 2.6;
    } else if (kind === 'brute') {
      radius = 1.25;
      hp = 290;
      speed = 4.6;
      damage = 30;
      scoreValue = 450;
      creditValue = 75;
      shadowSize = 3.8;
    } else if (kind === 'boss') {
      radius = 2.85;
      hp = 3800;
      speed = 4.1;
      damage = 38;
      scoreValue = 5000;
      creditValue = 800;
      shadowSize = 8.4;
    }

    // Scale gently per mission index for campaign excitement
    if (this.mission.type === 'campaign' && kind !== 'boss') {
      const mNum = Math.max(1, parseInt(this.mission.number, 10) || 1);
      const hpScale = 1 + (mNum - 1) * 0.22;
      hp = Math.round(hp * hpScale);
      damage = Math.round(damage * (1 + (mNum - 1) * 0.12));
    }

    const mutation=this.mission.type==='freeroam'&&!elite?chooseAlienMutation(kind):null;
    if(mutation){hp=Math.round(hp*mutation.hp);speed*=mutation.pace;rig.body.scale.setScalar(mutation.size);}
    const tintMutation=(artist:ArtistAlien)=>{
      if(!mutation)return;
      artist.group.scale.setScalar(mutation.size);
      artist.group.traverse(obj=>{const m=obj as THREE.Mesh;if(!m.isMesh)return;
        for(const mat of Array.isArray(m.material)?m.material:[m.material])if(mat instanceof THREE.MeshStandardMaterial)mat.color.multiply(new THREE.Color(mutation.tint));
      });
    };
    if(initialArtist)tintMutation(initialArtist);
    const level=getHeroLevel(this.save);
    const evolution=enemyEvolution(level,0,elite==='Raja Abyssal');
    const storyScale=afterMathDifficulty(this.save,this.mission.id);
    const pressure=this.expeditionRun?expeditionPressure(this.elapsedTime,this.expeditionRun.index,normalizeExpedition(this.save.expedition).successful):null;
    hp=Math.round(hp*evolution.hp*storyScale*(pressure?.hp??1));damage=Math.round(damage*evolution.damage*Math.min(1.6,storyScale)*(pressure?.damage??1));
    speed*=evolution.pace*(pressure?.pace??1);scoreValue=Math.round(scoreValue*evolution.reward);creditValue=Math.round(creditValue*evolution.reward);
    if(elite){
      radius*=1.45;hp=Math.round(hp*2.8);speed*=.84;damage=Math.round(damage*1.25);
      scoreValue*=4;creditValue*=4;shadowSize*=1.45;
    }
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(shadowSize, shadowSize),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, y + 0.04, z);
    this.entityGroup.add(shadow);

    let hpBarBg: THREE.Mesh | undefined;
    let hpBarFill: THREE.Mesh | undefined;
    if (elite || kind === 'brute' || kind === 'spitter' || kind === 'stalker') {
      hpBarBg = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 0.16),
        new THREE.MeshBasicMaterial({ color: '#111827', side: THREE.DoubleSide })
      );
      hpBarBg.position.set(0, elite ? 4.6 : kind === 'brute' ? 3.2 : 2.55, 0);
      hpBarFill = new THREE.Mesh(
        new THREE.PlaneGeometry(1.32, 0.1),
        new THREE.MeshBasicMaterial({ color: '#ef4444', side: THREE.DoubleSide })
      );
      hpBarFill.position.set(0, 0, 0.01);
      hpBarBg.add(hpBarFill);
      hpBarBg.visible = !!elite;
      rig.root.add(hpBarBg);
    }

    const ent: EnemyEntity = {
      kind,
      x,
      z,
      vx: 0,
      vz: 0,
      radius,
      hp,
      maxHp: hp,
      speed,
      damage,
      scoreValue,
      creditValue,
      attackCooldown: 0.8,
      specialCooldown: 3.2,
      walkPhase: Math.random() * Math.PI * 2,
      flashTimer: 0,
      rig,
      shadow,
      hpBarBg,
      hpBarFill,
      phase: 1,
      elite,
      artist:initialArtist??undefined,
    };
    this.enemies.push(ent);
    const bind=()=> {
      if(this.disposed||ent.hp<=0||!(this.enemies.includes(ent)||this.outdoorArea?.enemies.includes(ent)||this.bunkerArea?.enemies.includes(ent)||this.labArea?.enemies.includes(ent))||ent.artist)return;
      const artist=psxId?makePsxMutant(kind,psxId):makeArtistAlien(kind,elite);
      if(artist){tintMutation(artist);attachArtistAlien(rig,artist);ent.artist=artist;}
    };
    bind();if(!ent.artist)void Promise.allSettled([preloadAlienAssets(),preloadPsxMutants()]).then(()=>{bind();if(!this.disposed&&ent.hp>0&&(this.enemies.includes(ent)||this.outdoorArea?.enemies.includes(ent)||this.bunkerArea?.enemies.includes(ent)||this.labArea?.enemies.includes(ent))&&!ent.artist){const fallback=makeArtistAlien(kind,elite);if(fallback){tintMutation(fallback);attachArtistAlien(rig,fallback);ent.artist=fallback;}}});
    if(zombieId){
      void loadDeepActor(zombieId).then(actor=>{
        if(!actor)return;
        if(this.disposed||ent.hp<=0||!(this.enemies.includes(ent)||this.outdoorArea?.enemies.includes(ent))){actor.dispose();return;}
        if(ent.artist){ent.artist.group.removeFromParent();ent.artist.dispose();}
        actor.group.name='AFTERFALL_ZOMBIE_'+zombieId;
        const adapter:ArtistAlien={group:actor.group,update(dt,pace,attacking,hit){actor.update(dt,pace,hit?'hit':attacking?'eat':kind==='crawler'&&pace>.2?'walk':'auto');},dispose(){actor.dispose();}};
        attachArtistAlien(ent.rig,adapter);ent.artist=adapter;
      });
    }
    if (kind === 'boss') {
      this.bossEntity = ent;
      this.bossAura=this.makeEncounterRing(2.8,bossPhaseColor(1),.72);
      this.bossAura.rotation.x=-Math.PI/2;rig.root.add(this.bossAura);
      this.bossAura.position.y=.18;
    }
    return ent;
  }

  private spawnRandomElite(dt:number) {
    if(this.mission.type==='boss'||this.indoors||this.bunkerActive||this.missionFinishPending||this.enemies.some(e=>e.elite)||this.encounter?.kind==='elite')return;
    this.eliteTimer-=dt;
    if(this.eliteTimer>0||this.enemies.length>=23)return;
    const variants:{name:string;asset:'elite'|'overlord'|'brute';kind:EnemyKind}[]=[{name:'Raja Venom',asset:'elite' as const,kind:'brute' as const},{name:'Ratu Vesper',asset:'overlord' as const,kind:'spitter' as const},{name:'Raja Obsidian',asset:'brute' as const,kind:'brute' as const}].filter(v=>alienAssetReady(v.asset));
    if(!variants.length){this.eliteTimer=2;return;}
    if(getHeroLevel(this.save)>=4&&alienAssetReady('overlord'))variants.push({name:'Raja Abyssal',asset:'overlord',kind:'brute'});
    const v=variants[Math.floor(Math.random()*variants.length)];
    for(let n=0;n<24;n++){
      const a=Math.random()*Math.PI*2,r=17+Math.random()*11;
      const x=this.playerX+Math.cos(a)*r,z=this.playerZ+Math.sin(a)*r;
      if((this.ruinPlan&&containsRuin(this.ruinPlan,{x,z},4))||Math.hypot(x,z)>this.arenaRadius-4||this.obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<o.radius+3))continue;
      this.spawnEnemy(v.kind,x,z,v.name);this.eliteTimer=this.expeditionRun?Math.max(10,32-expeditionPressure(this.elapsedTime,this.expeditionRun.index,normalizeExpedition(this.save.expedition).successful).heat*2.1)+Math.random()*8:32+Math.random()*24;
      this.showBanner('ELITE MUNCUL · '+v.name.toUpperCase(),3.5);this.audio.playBossRoar();return;
    }
    this.eliteTimer=4;
  }

  private makeEncounterRing(radius:number,color:string,opacity:number){
    const mesh=new THREE.Mesh(new THREE.RingGeometry(radius*.87,radius,52),new THREE.MeshBasicMaterial({color,transparent:true,opacity,side:THREE.DoubleSide,depthWrite:false}));
    mesh.rotation.x=-Math.PI/2;
    return mesh;
  }

  private releaseEventArt(root:THREE.Object3D){
    root.removeFromParent();
    root.traverse(obj=>{if(obj instanceof THREE.Mesh){obj.geometry.dispose();const mats=Array.isArray(obj.material)?obj.material:[obj.material];mats.forEach(m=>m.dispose());}});
  }

  private clearEncounter(){
    const e=this.encounter;if(!e)return;
    this.encounter=null;
    if(e.npc){e.npc.modelGroup.removeFromParent();e.npc.dispose();}
    this.releaseEventArt(e.marker);
  }

  private clearBossEffects(){
    if(this.bossWarning){this.releaseEventArt(this.bossWarning.mesh);this.bossWarning=null;}
    if(this.bossAura){this.releaseEventArt(this.bossAura);this.bossAura=null;}
  }

  private updateWorldEvents(dt:number){
    if(this.mission.type!=='freeroam'||this.indoors||this.bunkerActive)return;
    if(!this.encounter){
      this.eventTimer-=dt;
      if(this.eventTimer>0||this.enemies.length>18)return;
      const spot=eventPosition({x:this.playerX,z:this.playerZ},this.arenaRadius,this.obstacles.concat(this.nests.filter(n=>n.alive).map(n=>({x:n.x,z:n.z,radius:4}))));
      if(!spot||(this.ruinPlan&&containsRuin(this.ruinPlan,spot,5))){this.eventTimer=5;return;}
      const kind=nextEventKind(this.previousEvent,this.enemies.some(e=>!!e.elite),Math.random,sectorWeather(this.weatherClock).night>.6);
      const color=EVENT_COLORS[kind],marker=new THREE.Group(),payload=new THREE.Group();
      marker.position.set(spot.x,this.groundHeightAt(spot.x,spot.z)+.18,spot.z);
      marker.add(this.makeEncounterRing(2.7,color,.88),payload);
      const beam=new THREE.Mesh(new THREE.CylinderGeometry(.075,.42,5.8,12),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.32,depthWrite:false}));
      beam.position.y=3;marker.add(beam);this.entityGroup.add(marker);
      const e={kind,...spot,age:0,marker,payload,actors:[] as EnemyEntity[],npc:undefined as LoadedCharacterRig|undefined};
      this.encounter=e;this.previousEvent=kind;
      if(kind==='supply'){
        const metal=new THREE.MeshStandardMaterial({color:'#29384e',metalness:.7,roughness:.28});
        const glow=new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2.2});
        payload.add(new THREE.Mesh(new THREE.CylinderGeometry(.76,.76,1.25,8),metal));
        const ring=new THREE.Mesh(new THREE.TorusGeometry(.78,.07,8,24),glow);ring.rotation.x=Math.PI/2;payload.add(ring);
        payload.position.y=13;
      } else if(kind==='rescue'){
        void createRealisticCharacterRig(getOperative('specter')).then(rig=>{
          if(!rig)return;
          if(this.disposed||this.encounter!==e){rig.dispose();return;}
          e.npc=rig;payload.add(rig.modelGroup);
        }).catch(()=>{});
      }
      if(kind==='elite'){
        const actor=this.spawnEnemy('brute',spot.x,spot.z,'Raja Obsidian');
        actor.hp=Math.round(actor.hp*1.4);actor.maxHp=actor.hp;e.actors.push(actor);
        this.audio.playBossRoar();
      }else if(kind==='swarm'||kind==='rescue'||kind==='blackout'){
        const count=kind==='blackout'?6:kind==='swarm'?5:3;
        for(let i=0;i<count;i++){
          const a=i/count*Math.PI*2;
          const [x,z]=this.resolveObstacles(spot.x+Math.cos(a)*4,spot.z+Math.sin(a)*4,.92);
          e.actors.push(this.spawnEnemy(i%3===0?'stalker':'crawler',x,z));
        }
      }
      this.showBanner('EVENT · '+EVENT_LABELS[kind].toUpperCase(),3.5);return;
    }
    const e=this.encounter;e.age+=dt;
    const near=Math.hypot(e.x-this.playerX,e.z-this.playerZ)<3;
    const remaining=e.actors.filter(a=>this.enemies.includes(a)).length;
    e.marker.children[0].scale.setScalar(1+.07*Math.sin(e.age*5));
    if(e.kind==='supply'){e.payload.position.y=.65+Math.max(0,1-e.age/2.5)*12; e.payload.rotation.y+=dt;}
    if(e.npc){e.npc.updateLocomotion(dt,0);e.payload.rotation.y=Math.atan2(this.playerX-e.x,this.playerZ-e.z);}
    const result=eventStatus(e.kind,e.age,near,remaining);
    if(result==='wait')return;
    if(result==='complete'){
      const x=e.kind==='supply'||e.kind==='rescue'?e.x:this.playerX;
      const z=e.kind==='supply'||e.kind==='rescue'?e.z:this.playerZ;
      this.spawnPickup(x,z,'relic',e.kind==='elite'?180:100);
      this.spawnPickup(x+.8,z,'medkit',35);
      this.showBanner('EVENT SELESAI · RELIK LANGKA',3.2);
      this.spawnShockwave(x,this.groundHeightAt(x,z),z,5,'#d946ef',.75);
      this.audio.playPickup();
    }else this.showBanner('EVENT BERAKHIR · JELAJAHI ZONA LAIN',2);
    this.clearEncounter();this.eventTimer=30+Math.random()*22;
  }

  private spawnEdgeEnemy(kind: EnemyKind) {
    if(this.expeditionRun&&!this.bunkerActive){
      for(let i=0;i<24;i++){
        const a=Math.random()*Math.PI*2,r=23+Math.random()*12,x=this.playerX+Math.cos(a)*r,z=this.playerZ+Math.sin(a)*r;
        if(!this.civilianClear({x,z})||this.ruinPlan&&containsRuin(this.ruinPlan,{x,z},4))continue;
        this.spawnEnemy(kind,x,z);return;
      }
      return;
    }
    const a = Math.random() * Math.PI * 2;
    const r = this.arenaRadius - 2.6;
    const sx = Math.cos(a) * r;
    const sz = Math.sin(a) * r;
    this.spawnEnemy(kind, sx, sz);
  }

  private fireScopeArcade(){
    if(!this.scopeView||!this.scopeWanted()||this.reloadTimer>0||this.fireTimer>0)return;
    const stats=computeWeaponStats(this.save,this.activeWeaponId),def=getWeapon(this.activeWeaponId);
    if(this.ammoMap[this.activeWeaponId]<=0){this.startReload();return;}
    this.ammoMap[this.activeWeaponId]--;this.citizenShotTimer=1.15;
    this.fireTimer=scopeCadence(stats.fireRate);this.scopeFlash=.13;this.audio.playShot(def.id);
    this.camera.updateMatrixWorld(true);
    const ray=new THREE.Ray(this.camera.position.clone(),this.camera.getWorldDirection(new THREE.Vector3()));
    type Target={kind:'enemy';entity:EnemyEntity}|{kind:'nest';entity:NestEntity}|{kind:'crate';entity:BreakableEntity}|{kind:'barrel';entity:BarrelEntity};
    const targets:ArcadeReticleTarget<Target>[]=[];
    for(const e of this.enemies){
      if(e.hp<=0)continue;
      const center=new THREE.Vector3(e.x,this.groundHeightAt(e.x,e.z)+Math.max(.8,e.radius*1.15),e.z);
      targets.push({value:{kind:'enemy',entity:e},center,radius:Math.max(.65,e.radius*1.06)});
    }
    for(const n of this.nests)if(n.alive)targets.push({value:{kind:'nest',entity:n},center:new THREE.Vector3(n.x,this.groundHeightAt(n.x,n.z)+1.4,n.z),radius:1.75});
    for(const br of this.breakables)if(br.alive)targets.push({value:{kind:'crate',entity:br},center:new THREE.Vector3(br.x,this.groundHeightAt(br.x,br.z)+.65,br.z),radius:Math.max(.65,br.radius)});
    for(const bar of this.barrels)if(bar.alive)targets.push({value:{kind:'barrel',entity:bar},center:new THREE.Vector3(bar.x,this.groundHeightAt(bar.x,bar.z)+.65,bar.z),radius:Math.max(.6,bar.radius)});
    const range=stats.range*1.65,hit=pickArcadeReticle(ray,targets,range);
    const targetArt=hit?(hit.target.kind==='enemy'?hit.target.entity.rig.root:hit.target.entity.mesh):null;
    const own=this.towerRide?.site.id,limit=hit?Math.max(.08,hit.distance-.05):range,end=ray.at(limit,new THREE.Vector3());
    const visible=this.obstacles.filter(o=>o.art&&o.towerId!==own&&o.art!==targetArt&&o.art.visible&&nearScopeSegment(o.x,o.z,o.radius,ray.origin.x,ray.origin.z,end.x,end.z));
    const arts=visible.map(o=>o.art!);
    if(this.ruinVisual&&this.ruinPlan&&nearScopeSegment(this.ruinPlan.x,this.ruinPlan.z,22,ray.origin.x,ray.origin.z,end.x,end.z))arts.push(this.ruinVisual.group);
    const rc=new THREE.Raycaster(ray.origin,ray.direction,.08,limit);
    const blocked=rc.intersectObjects(arts,true)[0];
    const damage=Math.round(stats.damage*1.8*Math.sqrt(stats.pellets));
    if(blocked){
      let node:THREE.Object3D|null=blocked.object;
      let obs:ObstacleCollider|undefined;
      while(node&&!obs){obs=visible.find(o=>o.art===node);node=node.parent;}
      if(blocked.face){const normal=blocked.face.normal.clone().transformDirection(blocked.object.matrixWorld);this.surfaceImpact.mark(blocked.point.x,blocked.point.y,blocked.point.z,normal,obs?.surface??'building');}
      if(obs?.reactive)this.damageReactive(obs.reactive,damage);
      if(obs?.surface==='building')this.markBuildingHit(obs);
      this.audio.playImpact('metal',false,blocked.distance,0);
      this.spawnParticles(blocked.point.x,blocked.point.y,blocked.point.z,'#aabec8',4,4,.15);this.hitMarkerTimer=.16;
    }else if(hit){
      switch(hit.target.kind){
        case 'enemy':this.damageEnemy(hit.target.entity,damage,ray.direction.x,ray.direction.z,def.knockback);break;
        case 'nest':this.damageNest(hit.target.entity,damage);break;
        case 'crate':this.damageBreakable(hit.target.entity,damage);break;
        case 'barrel':{
          const b=hit.target.entity;b.hp-=damage;this.audio.playImpact('metal',b.hp<=0,hit.distance,0);
          if(b.hp<=0)this.detonateBarrel(b);break;
        }
      }
      this.hitMarkerTimer=.22;this.spawnParticles(hit.point.x,hit.point.y,hit.point.z,'#67e8f9',6,5,.18);
    }
    if(this.ammoMap[this.activeWeaponId]<=0)this.startReload();
  }

  private fireActiveWeapon() {
    if (!this.playerRig || this.reloadTimer > 0) return;
    const def = getWeapon(this.activeWeaponId);
    const stats = computeWeaponStats(this.save, this.activeWeaponId);
    const ammo = this.ammoMap[this.activeWeaponId];

    if (ammo <= 0) {
      this.startReload();
      return;
    }

    this.ammoMap[this.activeWeaponId] = ammo - 1;
    this.citizenShotTimer=1.15;
    const perched=this.towerRide?.phase==='perched';
    this.fireTimer = perched?Math.max(.65,1/stats.fireRate):1/stats.fireRate;
    this.playerRig.recoilOffset = def.id === 'shotgun' ? 0.3 : def.id === 'plasma' ? 0.24 : 0.14;

    // Spin minigun barrel visual
    const rotary = this.playerRig.gunMesh.userData.rotaryBarrels as THREE.Group | undefined;
    if (rotary) rotary.rotation.z += 0.9;

    // World muzzle position
    this.playerRig.muzzlePoint.getWorldPosition(_v1);
    const mx = _v1.x;
    const my = _v1.y;
    const mz = _v1.z;

    // Muzzle flash light & spark
    this.muzzleLight.color.set(def.muzzleColor);
    this.muzzleLight.position.set(mx, my, mz);
    this.muzzleLight.intensity = def.id === 'shotgun' ? 24 : def.id === 'plasma' ? 20 : 14;
    this.muzzleLightTimer = 0.055;
    this.screenShake = Math.min(0.65, this.screenShake + (def.id === 'shotgun' ? 0.26 : def.id === 'minigun' ? 0.09 : 0.06));
    this.audio.playShot(def.id);
    this.playerRig.gunMesh.getWorldPosition(_v2);
    this.cinematicScatter.emit(_v2.x,_v2.y,_v2.z,def.id==='plasma');

    const pStats = computePlayerStats(this.save);
    const aimAngle = Math.atan2(this.aimWorldX - this.playerX, this.aimWorldZ - this.playerZ);

    for (let p = 0; p < (perched?1:stats.pellets); p++) {
      const spreadAngle = aimAngle + (Math.random() - 0.5) * stats.spread*(perched?.15:1);
      const vx = Math.sin(spreadAngle) * stats.projectileSpeed;
      const vz = Math.cos(spreadAngle) * stats.projectileSpeed;
      const isCrit = Math.random() < pStats.critChance;
      const dmg = Math.round(stats.damage * (isCrit ? 1.75 : 1.0)*(perched?1.8*Math.sqrt(stats.pellets):1));

      const geo = def.id === 'plasma' ? this.sharedPlasmaGeo : this.sharedBulletGeo;
      const mat = new THREE.MeshBasicMaterial({
        color: perched?'#67e8f9':isCrit ? '#ffffff' : def.tracerColor,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(mx, my, mz);
      mesh.rotation.y = spreadAngle;
      this.fxGroup.add(mesh);

      this.bullets.push({
        mesh,
        x: mx,
        y: my,
        z: mz,
        vx,
        vy: 0,
        vz,
        damage: dmg,
        knockback: def.knockback,
        fromEnemy: false,
        life: stats.range / stats.projectileSpeed*(perched?1.65:1),
        towerOrigin:perched?this.towerRide?.site.id:undefined,
        pierceLeft: stats.pierce,
        splashRadius: stats.splashRadius,
        color: def.muzzleColor,
        hitSet: new Set(),
      });
    }

    // Muzzle spark burst
    this.spawnParticles(mx, my, mz, def.muzzleColor, 3, 5, 0.14);

    if (this.ammoMap[this.activeWeaponId] <= 0) {
      this.startReload();
    }
  }

  private startReload() {
    if (this.reloadTimer > 0) return;
    const stats = computeWeaponStats(this.save, this.activeWeaponId);
    if (this.ammoMap[this.activeWeaponId] >= stats.magSize) return;
    this.reloadDuration = stats.reloadTime;
    this.reloadTimer = stats.reloadTime;
    this.audio.playReload();
  }

  private throwGrenade() {
    if (this.grenades <= 0 || this.grenadeCooldown > 0||this.towerRide) return;
    this.grenades -= 1;
    this.grenadeCooldown = 1.1;
    const pStats = computePlayerStats(this.save);

    const dx = this.aimWorldX - this.playerX;
    const dz = this.aimWorldZ - this.playerZ;
    const dist = Math.min(18, Math.hypot(dx, dz));
    const dirX = dist > 0.1 ? dx / Math.hypot(dx, dz) : Math.sin(this.playerYaw);
    const dirZ = dist > 0.1 ? dz / Math.hypot(dx, dz) : Math.cos(this.playerYaw);
    const flightTime = 0.65;

    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#3f6212',
        emissive: '#f59e0b',
        emissiveIntensity: 1.5,
        roughness: 0.3,
      })
    );
    mesh.position.set(this.playerX, this.groundHeightAt(this.playerX, this.playerZ) + 1.5, this.playerZ);
    this.fxGroup.add(mesh);

    this.grenadesLive.push({
      mesh,
      x: this.playerX,
      y: mesh.position.y,
      z: this.playerZ,
      vx: (dirX * dist) / flightTime,
      vy: 6.5,
      vz: (dirZ * dist) / flightTime,
      fuse: flightTime,
      damage: pStats.grenadeDamage,
      radius: pStats.grenadeRadius,
    });
    this.audio.playDash();
  }

  private triggerExplosion(x: number, z: number, radius: number, damage: number, color = '#ff6a2b') {
    const y = this.groundHeightAt(x, z) + 0.5;
    this.audio.playExplosion(Math.hypot(x-this.playerX,z-this.playerZ),THREE.MathUtils.clamp((x-this.playerX)/14,-1,1));
    this.screenShake = Math.min(1.0, this.screenShake + 0.62);

    this.explosionLight.color.set(color);
    this.explosionLight.position.set(x, y + 1.8, z);
    this.explosionLight.intensity = 42;
    this.explosionLightTimer = 0.35;

    this.spawnShockwave(x, y, z, radius, color, 0.42);
    this.blastVfx?.emit(x,y,z,Math.min(1.7,Math.max(.65,radius/6)),color);
    this.addDecal(x, z, radius * 0.42);
    this.surfaceImpact.mark(x,this.groundHeightAt(x,z)+.05,z,{x:0,y:1,z:0},'ground');
    for(const obs of this.obstacles.filter(o=>Math.hypot(o.x-x,o.z-z)<radius+o.radius).slice(0,6)){
      this.surfaceImpact.mark(obs.x,this.groundHeightAt(obs.x,obs.z)+.08,obs.z,{x:0,y:1,z:0},obs.surface??'generic');
    }

    // Damage enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const d = Math.hypot(e.x - x, e.z - z);
      if (d <= radius + e.radius) {
        const falloff = 1 - Math.max(0, (d - e.radius) / (radius * 1.15)) * 0.5;
        this.damageEnemy(e, Math.round(damage * falloff), (e.x - x) / (d || 1), (e.z - z) / (d || 1), 10);
      }
    }

    // Damage nests
    for (const nest of this.nests) {
      if (!nest.alive) continue;
      if (Math.hypot(nest.x - x, nest.z - z) <= radius + 1.8) {
        this.damageNest(nest, damage);
      }
    }

    // Chain-react nearby fuel barrels
    for (const b of this.barrels) {
      if (!b.alive) continue;
      if (Math.hypot(b.x - x, b.z - z) <= radius * 0.9) {
        b.hp -= damage;
        if (b.hp <= 0) {
          this.detonateBarrel(b);
        }
      }
    }

    for(const obj of this.reactiveScenery??[])if(obj.hp>0&&Math.hypot(obj.collider.x-x,obj.collider.z-z)<radius)this.damageReactive(obj,damage);
    // Break nearby destructible crates / bio-pods / scrap boxes
    for (const br of this.breakables) {
      if (!br.alive) continue;
      if (Math.hypot(br.x - x, br.z - z) <= radius * 0.95) {
        this.damageBreakable(br, damage);
      }
    }
  }

  private detonateBarrel(b: BarrelEntity) {
    if (!b.alive) return;
    b.alive = false;

    this.entityGroup.remove(b.mesh);
    this.triggerExplosion(b.x, b.z, 7.2, 220, '#ff5500');
  }

  private registerReactive(kind:ReactiveScenery['kind'],art:AftermathArt,collider:ObstacleCollider,maxHp:number){
    const o:ReactiveScenery={kind,art,collider,hp:maxHp,maxHp};collider.reactive=o;
    this.reactiveScenery.push(o);this.obstacles.push(collider);
  }
  private clearSupport(){
    if(this.droneArt){const authored=this.droneArt.getObjectByName('support-artist-holder');authored?.removeFromParent();this.releaseEventArt(this.droneArt);this.droneArt=null;}
    this.droneTimer=0;this.dronePulse=0;
  }
  private updateSupport(dt:number,elapsedSec:number){
    if(this.droneTimer<=0)return;
    this.droneTimer=remainingSupport(this.droneTimer,dt);
    if(this.droneTimer<=0){this.clearSupport();this.showBanner('DUKUNGAN DRONE SELESAI',1.4);return;}
    if(!this.droneArt){this.droneArt=createSupportHalo();this.scene.add(this.droneArt);
      const holder=new THREE.Group();holder.name='support-artist-holder';holder.position.y=.25;this.droneArt.add(holder);
      const actor=readyAftermathVehicle('companion');if(actor)holder.add(actor);else void upgradeAftermathVehicleWhenReady(holder,'companion');
    }
    const art=this.droneArt;art.position.set(this.playerX+1.6*Math.sin(elapsedSec*.9),this.heroHeight()+3.5+.16*Math.sin(elapsedSec*4),this.playerZ+1.6*Math.cos(elapsedSec*.9));
    art.rotation.y=elapsedSec*1.8;
    this.dronePulse-=dt;
    // Fictional area bonus; no projectile or real-world vehicle control system.
    if(this.dronePulse<=0){this.dronePulse=1.3;
      const p={x:this.playerX,z:this.playerZ};
      const plan=this.ruinPlan;
      const nearby=this.enemies.filter(e=>e.hp>0&&Math.hypot(e.x-p.x,e.z-p.z)<5.4&&(!plan||((this.bunkerActive||containsRuin(plan,p,-.4)===containsRuin(plan,e,-.4))&&clearRuinLane(plan,p,e,.08)))).slice(0,4);
      if(nearby.length){this.spawnShockwave(p.x,this.groundHeightAt(p.x,p.z)+.3,p.z,5.4,SUPPORT_COLOR,.45);
        for(const e of nearby)this.damageEnemy(e,18,0,0,0);}
    }
  }
  private damageReactive(o:ReactiveScenery,amount:number){
    if(o.hp<=0)return;
    o.hp=Math.max(0,o.hp-Math.max(0,amount));
    o.art.update(0,o.hp/o.maxHp,true);
    if(o.hp===0){
      this.breakablesBroken++;this.score+=45;
      if(o.kind==='vehicle'){
        // Cosmetic wreck burst, no additional chain damage.
        const {x,z}=o.collider,y=this.groundHeightAt(x,z)+1.1;
        this.audio.playExplosion(Math.hypot(x-this.playerX,z-this.playerZ),THREE.MathUtils.clamp((x-this.playerX)/14,-1,1));
        this.spawnShockwave(x,y,z,5.0,'#fb923c',.55);
        this.blastVfx?.emit(x,y-.35,z,1.05,'#ff9638');
        this.explosionLight.color.set('#ff9638');this.explosionLight.position.set(x,y+1.5,z);this.explosionLight.intensity=32;this.explosionLightTimer=.4;
        this.addDecal(x,z,2.6);
      }
      if(o.kind!=='vehicle')this.obstacles=this.obstacles.filter(c=>c!==o.collider);
      this.spawnParticles(o.collider.x,this.groundHeightAt(o.collider.x,o.collider.z)+.5,o.collider.z,'#a5adb5',10,5,.38);
    }
  }
  private damageBreakable(br: BreakableEntity, dmg: number) {
    if (!br.alive) return;
    br.hp -= dmg;
    this.surfaceImpact.mark(br.x,this.groundHeightAt(br.x,br.z)+.12,br.z,{x:0,y:1,z:0},'crate');
    const gy = this.groundHeightAt(br.x, br.z) + 0.6;
    const chipColor =
      br.kind === 'wood_crate'
        ? '#b47b4e'
        : br.kind === 'bio_pod'
        ? '#84cc16'
        : br.kind === 'scrap_box'
        ? '#38bdf8'
        : '#fbbf24';
    this.spawnParticles(br.x, gy, br.z, chipColor, 4, 5, 0.22);
    this.audio.playImpact(br.kind === 'wood_crate' ? 'wood' : br.kind === 'bio_pod' ? 'creature' : 'metal', br.hp <= 0, Math.hypot(br.x-this.playerX, br.z-this.playerZ), (br.x-this.playerX)/20);

    if (br.hp <= 0) {
      br.alive = false;

      this.entityGroup.remove(br.mesh);
      this.breakablesBroken += 1;
      this.score += 65;
      this.spawnParticles(br.x, gy, br.z, chipColor, 12, 8, 0.42);

      // Randomized loot drop table!
      const roll = Math.random();
      if(supportCrateRoll(br.kind)){this.spawnPickup(br.x,br.z,'drone',SUPPORT_SECONDS);return;}
      if (br.kind === 'bio_pod') {
        if (roll < 0.25) {
          this.spawnEnemy('crawler', br.x, br.z);
        } else if (roll < 0.65) {
          this.spawnPickup(br.x, br.z, 'credit', 35 + Math.floor(Math.random() * 35));
        } else {
          this.spawnPickup(br.x, br.z, 'medkit', 30);
        }
      } else if (br.kind === 'supply_crate') {
        if (roll < 0.3) this.spawnPickup(br.x, br.z, 'ammo', 1);
        else if (roll < 0.55) this.spawnPickup(br.x, br.z, 'boost', 8);
        else if (roll < 0.8) this.spawnPickup(br.x, br.z, 'shield', 40);
        else this.spawnPickup(br.x, br.z, 'credit', 45 + Math.floor(Math.random() * 35));
      } else if (br.kind === 'scrap_box') {
        if (roll < 0.45) this.spawnPickup(br.x, br.z, 'shield', 42);
        else if (roll < 0.78) this.spawnPickup(br.x, br.z, 'credit', 30 + Math.floor(Math.random() * 25));
        else this.spawnPickup(br.x, br.z, 'ammo', 1);
      } else {
        if (roll < 0.36) this.spawnPickup(br.x, br.z, 'credit', 25 + Math.floor(Math.random() * 25));
        else if (roll < 0.62) this.spawnPickup(br.x, br.z, 'medkit', 26);
        else if (roll < 0.85) this.spawnPickup(br.x, br.z, 'ammo', 1);
        else this.spawnPickup(br.x, br.z, 'boost', 7);
      }
    }
  }

  private damageNest(nest: NestEntity, amount: number) {
    if (!nest.alive) return;
    nest.hp -= amount;
    this.surfaceImpact.mark(nest.x,this.groundHeightAt(nest.x,nest.z)+.1,nest.z,{x:0,y:1,z:0},'generic');
    this.hitMarkerTimer = 0.14;
    this.spawnParticles(nest.x, this.groundHeightAt(nest.x, nest.z) + 1.4, nest.z, '#84cc16', 5, 6, 0.28);
    if (nest.hp <= 0) {
      nest.alive = false;
      if(this.expeditionRun&&!this.bunkerActive)markWorldNest(this.expeditionRun,this.nests.indexOf(nest));
      this.entityGroup.remove(nest.mesh);
      // Remove obstacle collider
      this.obstacles = this.obstacles.filter((o) => Math.hypot(o.x - nest.x, o.z - nest.z) > 0.5);
      this.score += 650;
      this.creditsEarned += 140;
      this.triggerExplosion(nest.x, nest.z, 6.2, 160, '#a3e635');
      this.spawnPickup(nest.x, nest.z, 'credit', 65);
      this.spawnPickup(nest.x + 1.2, nest.z, 'medkit', 35);
      this.showBanner('SARANG ALIEN DIHANCURKAN · +140 KR', 2.2);

      // Complete matching waypoint beacon along the glowing trail
      for (const wb of this.waypointBeacons) {
        if (!wb.completed && Math.hypot(wb.x - nest.x, wb.z - nest.z) < 3.5) {
          wb.completed = true;
          wb.mat.color.set('#22c55e');
          (wb.pillar.material as THREE.MeshBasicMaterial).color.set('#22c55e');
          (wb.pillar.material as THREE.MeshBasicMaterial).opacity = 0.08;
        }
      }
      this.advanceActiveWaypoint();
      if(this.expeditionRun&&sectorCleared(this.expeditionRun,Math.floor(this.nests.indexOf(nest)/EXPEDITION_NESTS))){
        this.showBanner(expeditionNestsCleared(this.expeditionRun)===EXPEDITION_NESTS*EXPEDITION_SIZE?'SEMUA SARANG HANCUR · RAJA TERMINUS MENUNGGU DI HORIZON NOL':'WILAYAH BERSIH · LANJUTKAN PENJELAJAHAN',4);
      }
    }
  }

  private advanceActiveWaypoint() {
    const nextIdx = this.waypointBeacons.findIndex((w) => !w.completed);
    this.currentWaypointIndex = nextIdx === -1 ? this.waypointBeacons.length : nextIdx;
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number, dirX: number, dirZ: number, knockback: number) {
    if (enemy.hp <= 0) return;
    enemy.hp -= dmg;
    enemy.flashTimer = 0.085;
    enemy.rig.hitScale = 1.12;
    this.hitMarkerTimer = 0.14;

    if (enemy.kind !== 'boss') {
      enemy.vx += dirX * knockback;
      enemy.vz += dirZ * knockback;
    }

    if (enemy.hpBarBg && enemy.hpBarFill) {
      enemy.hpBarBg.visible = true;
      const ratio = Math.max(0.01, enemy.hp / enemy.maxHp);
      enemy.hpBarFill.scale.x = ratio;
      enemy.hpBarFill.position.x = -(1 - ratio) * 0.66;
    }

    const bloodColor = enemy.kind === 'boss' ? '#ff477e' : enemy.kind === 'brute' ? '#f97316' : '#84cc16';
    this.spawnParticles(enemy.x, this.groundHeightAt(enemy.x, enemy.z) + 1.0, enemy.z, bloodColor, 4, 6, 0.25);

    if (enemy.hp <= 0) {
      this.audio.playHit(true, Math.hypot(enemy.x-this.playerX,enemy.z-this.playerZ), (enemy.x-this.playerX)/20);
      this.killEnemy(enemy);
    } else {
      this.audio.playHit(false, Math.hypot(enemy.x-this.playerX,enemy.z-this.playerZ), (enemy.x-this.playerX)/20);
    }
  }

  private killEnemy(enemy: EnemyEntity) {
    enemy.artist?.dispose();
    this.entityGroup.remove(enemy.rig.root);
    this.entityGroup.remove(enemy.shadow);
    const idx = this.enemies.indexOf(enemy);
    if (idx !== -1) this.enemies.splice(idx, 1);

    this.kills += 1;
    this.callbacks?.onHeroXp?.(enemy.kind==='boss'?150:enemy.elite?60:enemy.kind==='brute'?20:10);
    this.comboCount += 1;
    this.comboTimer = 3.2;
    const comboBonus = Math.min(2.0, 1 + Math.floor(this.comboCount / 5) * 0.15);
    this.score += Math.round(enemy.scoreValue * comboBonus);
    this.creditsEarned += enemy.creditValue;

    const gy = this.groundHeightAt(enemy.x, enemy.z);
    const burstColor = enemy.kind === 'boss' ? '#ff2e63' : enemy.kind === 'brute' ? '#f97316' : '#84cc16';
    this.spawnParticles(enemy.x, gy + 0.9, enemy.z, burstColor, enemy.kind === 'boss' ? 40 : 12, enemy.kind === 'boss' ? 14 : 8, enemy.kind === 'boss' ? 0.9 : 0.45);
    this.addDecal(enemy.x, enemy.z, enemy.radius * 0.95);

    if (enemy.kind === 'boss') {
      this.bossEntity = null;
      this.clearBossEffects();
      this.triggerExplosion(enemy.x, enemy.z, 12, 0, '#ff1f5a');
      if(this.aiEnabled||this.missionFinishPending){
        this.waveSpawnQueue=[];
        this.missionFinishPending=true;
        this.showBanner('BOS DIKALAHKAN · SELESAIKAN MISI',4);
        this.emitHud();
      }else this.finishMission(true);
      return;
    }

    if(enemy.elite){
      if(this.expeditionRun&&enemy.elite===EXPEDITION_KING){
        this.expeditionRun.kingDefeated=true;
        this.spawnPickup(enemy.x,enemy.z,'relic',180);
        this.showBanner('RAJA TERMINUS TUMBANG · EKSPEDISI TUNTAS',5);
      }
      this.spawnPickup(enemy.x,enemy.z,'shield',48);
      this.spawnPickup(enemy.x+1,enemy.z,'medkit',40);
      this.spawnPickup(enemy.x-1,enemy.z,'credit',80);
      if(!this.encounter?.actors.includes(enemy))this.spawnPickup(enemy.x,enemy.z+1,'relic',95);
      if(enemy.elite!==EXPEDITION_KING)this.showBanner(enemy.elite.toUpperCase()+' DIKALAHKAN · SUPLAI ELITE',3);
      return;
    }
    // Loot drops
    const roll = Math.random();
    if (roll < 0.16) {
      this.spawnPickup(enemy.x, enemy.z, 'medkit', 28);
    } else if (roll < 0.34) {
      this.spawnPickup(enemy.x, enemy.z, 'credit', 20 + Math.floor(enemy.creditValue * 0.5));
    } else if (roll < 0.42) {
      this.spawnPickup(enemy.x, enemy.z, 'ammo', 1);
    }
  }

  private damagePlayer(rawAmount: number) {
    if (this.mode !== 'playing' || this.dashTimer > 0.08) return;
    const pStats = computePlayerStats(this.save);
    let dmg = Math.max(2, Math.round(rawAmount * (1 - pStats.damageReduction)));

    this.shieldRegenDelay = 3.2;
    this.damageFlash = 0.55;
    this.screenShake = Math.min(0.85, this.screenShake + 0.32);
    this.audio.playPlayerHurt();

    if (this.playerShield > 0) {
      const absorbed = Math.min(this.playerShield, dmg);
      this.playerShield -= absorbed;
      dmg -= absorbed;
      this.shieldFlash = 0.7;
    }

    if (dmg > 0) {
      this.playerHp = Math.max(0, this.playerHp - dmg);
    }

    if (this.playerHp <= 0 && !this.missionFinalized) {
      this.finishMission(false);
    }
  }

  private finishMission(victory: boolean) {
    if (this.missionFinalized) return;
    this.missionFinalized = true;
    this.mode = 'ended';
    this.mouseDown = false;
    this.keys.clear();
    this.audio.setCombatIntensity(false);

    if (victory && this.mission.type !== 'freeroam') {
      this.audio.playMissionComplete();
    }

    const expedition=this.expeditionRun?expeditionResult(this.expeditionRun):undefined;
    const nestsDestroyed = this.expeditionRun?expeditionNestsCleared(this.expeditionRun):(this.outdoorArea?.nests??this.nests).filter((n) => !n.alive).length;
    const rewardBonus = victory
      ? this.mission.type === 'freeroam'
        ? nestsDestroyed * 100+(expedition?.completed?3000:0)
        : this.mission.rewardCredits
      : 0;

    this.callbacks.onMissionEnd({
      missionId: expedition?EXPEDITION_ENTRY:this.mission.id,
      missionTitle: expedition?'After the Fall · Ekspedisi':this.mission.title,
      expedition,
      victory,
      kills: this.kills,
      score: this.score,
      creditsEarned: this.creditsEarned,
      rewardBonus,
      elapsedTime: this.elapsedTime,
      isFreeRoam: this.mission.type === 'freeroam',
      nestsDestroyed,
    });
  }

  private spawnPickup(x: number, z: number, type: PickupType, value: number) {
    const group = new THREE.Group();
    if (type === 'medkit') {
      const mat = new THREE.MeshStandardMaterial({
        color: '#22c55e',
        emissive: '#22c55e',
        emissiveIntensity: 1.8,
        roughness: 0.25,
      });
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 0.22), mat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.22), mat);
      group.add(b1, b2);
    } else if (type === 'credit') {
      const mat = new THREE.MeshStandardMaterial({
        color: '#fbbf24',
        emissive: '#f59e0b',
        emissiveIntensity: 2.0,
        metalness: 0.7,
        roughness: 0.2,
      });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), mat);
      group.add(gem);
    } else if (type==='drone') {
      group.add(createSupportHalo());
    } else if (type === 'relic') {
      const mat=new THREE.MeshStandardMaterial({color:'#c084fc',emissive:'#a855f7',emissiveIntensity:2.8,metalness:.3,roughness:.2});
      group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(.46,0),mat));
      const halo=new THREE.Mesh(new THREE.TorusGeometry(.64,.045,8,28),new THREE.MeshBasicMaterial({color:'#f0abfc'}));
      halo.rotation.x=Math.PI/2;group.add(halo);
    } else if (type === 'shield') {
      const mat = new THREE.MeshStandardMaterial({
        color: '#06b6d4',
        emissive: '#22d3ee',
        emissiveIntensity: 2.1,
        roughness: 0.2,
      });
      const hex = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.2, 6), mat);
      hex.rotation.x = Math.PI / 2;
      group.add(hex);
    } else if (type === 'boost') {
      const mat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f97316',
        emissiveIntensity: 2.4,
        roughness: 0.15,
      });
      const core = new THREE.Mesh(new THREE.TorusKnotGeometry(0.24, 0.08, 24, 6), mat);
      group.add(core);
    } else {
      const mat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 1.6,
        roughness: 0.3,
      });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.38), mat);
      group.add(box);
    }
    group.position.set(x, this.groundHeightAt(x, z) + 0.65, z);
    this.entityGroup.add(group);
    this.pickups.push({ type, x, z, value, life: type==='relic'||type==='drone'?45:28, mesh: group });
  }

  private spawnParticles(x: number, y: number, z: number, color: string, count: number, speed: number, life: number) {
    const maxCap = isSoftwareWebGL ? 80 : 180;
    if (this.particles.length > maxCap) return;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.set(x, y, z);
      this.fxGroup.add(mesh);
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 1.8 + Math.random() * speed * 0.65,
        vz: Math.sin(a) * spd,
        life: life * (0.7 + Math.random() * 0.5),
        maxLife: life,
        gravity: 16,
        scaleStart: 0.7 + Math.random() * 0.8,
        scaleEnd: 0.05,
      });
    }
  }

  private spawnShockwave(x: number, y: number, z: number, maxScale: number, color: string, maxLife: number) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.sharedRingGeo, mat);
    mesh.position.set(x, y + 0.12, z);
    mesh.scale.set(0.5, 0.5, 0.5);
    this.fxGroup.add(mesh);
    this.shockwaves.push({ mesh, life: maxLife, maxLife, maxScale });
  }

  private addDecal(x: number, z: number, radius: number) {
    if (this.decals.length > 36) {
      const oldest = this.decals.shift();
      if (oldest) this.fxGroup.remove(oldest);
    }
    const decal = new THREE.Mesh(this.sharedDecalGeo, this.sharedDecalMat);
    decal.scale.set(radius, radius, 1);
    decal.position.set(x, this.groundHeightAt(x, z) + 0.03, z);
    this.fxGroup.add(decal);
    this.decals.push(decal);
  }

  private resolveObstacles(x: number, z: number, entityRadius: number): [number, number] {
    let rx = x;
    let rz = z;
    // Arena boundary clamp
    const dist = Math.hypot(rx, rz);
    const maxR = this.arenaRadius - entityRadius;
    if (dist > maxR && dist > 0.001) {
      rx = (rx / dist) * maxR;
      rz = (rz / dist) * maxR;
    }
    // Obstacle pushout
    for (const obs of this.obstacles) {
      const dx = rx - obs.x;
      const dz = rz - obs.z;
      const d = Math.hypot(dx, dz);
      const minD = obs.radius + entityRadius;
      if (d < minD && d > 0.0001) {
        const push = minD - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }
    return [rx, rz];
  }

  private updateAimFromMouse() {
    _ndc.x = (this.pointerX / (this.container.clientWidth || window.innerWidth)) * 2 - 1;
    _ndc.y = -(this.pointerY / (this.container.clientHeight || window.innerHeight)) * 2 + 1;
    _raycaster.setFromCamera(_ndc, this.camera);
    _groundPlane.constant = -this.groundHeightAt(this.playerX, this.playerZ);
    if (_raycaster.ray.intersectPlane(_groundPlane, _v1)) {
      this.aimWorldX = _v1.x;
      this.aimWorldZ = _v1.z;
    }
  }

  private updateDeepWeather(dt:number){
    if(this.mission.type!=='freeroam'||this.bunkerActive){if(this.rainVisual)this.rainVisual.mesh.visible=false;return;}
    this.weatherClock+=dt;
    const w=sectorWeather(this.weatherClock),p=this.mission.palette;
    const weights=this.expeditionRun&&!this.bunkerActive?expeditionBlend(this.playerX,this.playerZ):null;
    const blendNum=(field:'sunIntensity'|'hemiIntensity'|'fogDensity'|'exposure')=>weights?weights.reduce((n,v,i)=>n+v*EXPEDITION_MISSIONS[i].palette[field],0):p[field];
    const blendColor=(field:'sunColor'|'hemiSky'|'fogColor')=>{
      if(!weights)return new THREE.Color(p[field]);
      const color=new THREE.Color(0,0,0);
      for(let i=0;i<4;i++){const c=new THREE.Color(EXPEDITION_MISSIONS[i].palette[field]);color.r+=c.r*weights[i];color.g+=c.g*weights[i];color.b+=c.b*weights[i];}
      return color;
    };
    this.weatherLabel=w.label;
    this.sunLight.intensity=blendNum('sunIntensity')*(1-.69*w.night-.23*w.rain);
    this.hemiLight.intensity=blendNum('hemiIntensity')*(1-.48*w.night-.12*w.rain);
    this.sunLight.color.copy(blendColor('sunColor')).lerp(new THREE.Color('#ffad63'),w.dusk*.7).lerp(new THREE.Color('#7ea8ee'),w.night*.72);
    this.hemiLight.color.copy(blendColor('hemiSky')).lerp(new THREE.Color('#7799df'),w.night*.53);
    if(this.scene.fog instanceof THREE.FogExp2){
      this.scene.fog.color.copy(blendColor('fogColor')).lerp(new THREE.Color('#243354'),w.night*.75).lerp(new THREE.Color('#a6b8bc'),w.mist*.45);
      this.scene.fog.density=blendNum('fogDensity')+.013*w.rain+.035*w.mist;
    }
    this.renderer.toneMappingExposure=blendNum('exposure')*(1-.14*w.night);
    if(!this.rainVisual){this.rainVisual=new DeepRain(isSoftwareWebGL);this.scene.add(this.rainVisual.mesh);}
    this.rainVisual.update(dt,this.indoors?0:w.rain,this.playerX,this.groundHeightAt(this.playerX,this.playerZ),this.playerZ);
  }

  private stepSimulation(dt: number, elapsedSec: number) {
    // Animate beacon towers in all modes
    for (const tb of this.towerBeacons) {
      const pulse = 0.65 + 0.35 * Math.sin(elapsedSec * 3.8 + tb.phase);
      tb.light.intensity = tb.baseIntensity * pulse;
      tb.mat.emissiveIntensity = 1.6 + pulse * 2.2;
    }

    // Subtle floating dust drift
    if (this.dustPoints) {
      this.dustPoints.rotation.y += dt * 0.018;
      if(this.expeditionRun&&!this.bunkerActive){this.dustPoints.position.x=this.playerX;this.dustPoints.position.z=this.playerZ;}
    }

    if (this.mode === 'showcase') {
      this.showcaseAngle += dt * 0.28;
      this.showcaseOffsetCurrent = THREE.MathUtils.damp(
        this.showcaseOffsetCurrent,
        this.showcaseOffsetTarget,
        5.5,
        dt
      );
      const camR = 7.4;
      const sinA = Math.sin(this.showcaseAngle);
      const cosA = Math.cos(this.showcaseAngle);
      // Camera right vector on XZ plane
      const rightX = cosA;
      const rightZ = -sinA;
      const lookX = rightX * this.showcaseOffsetCurrent;
      const lookZ = rightZ * this.showcaseOffsetCurrent;
      if(this.camera.fov!==46){this.camera.fov=46;this.camera.updateProjectionMatrix();}
      this.camera.position.set(
        sinA * camR + lookX * 0.6,
        3.4 + Math.sin(elapsedSec * 0.6) * 0.16,
        cosA * camR + lookZ * 0.6
      );
      this.camera.lookAt(lookX, 1.32, lookZ);
      if (this.playerRig) {
        if (this.realisticChar) {
          this.realisticChar.updateLocomotion(dt, 0, false);
          this.playerRig.body.position.y = 0;
        } else {
          this.playerRig.body.position.y = Math.sin(elapsedSec * 1.9) * 0.028;
        }
        this.playerRig.root.rotation.y = Math.sin(elapsedSec * 0.4) * 0.12;
      }
      return;
    }

    if (this.mode !== 'playing') return;

    this.elapsedTime += dt;

    // Free roam dynamic daylight/dusk sky cycling
    if (this.mission.type === 'freeroam') {
      const cycle = Math.sin(this.elapsedTime * 0.055) * 0.5 + 0.5;
      this.sunLight.intensity = 1.2 + cycle * 1.6;
      const angle = this.elapsedTime * 0.055;
      this.sunLight.position.set(Math.cos(angle) * 38, 20 + cycle * 24, Math.sin(angle) * 32);
    }

    if (this.missionBannerTimer > 0) {
      this.missionBannerTimer -= dt;
      if (this.missionBannerTimer <= 0) this.missionBanner = null;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 1.6);
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 2.4);

    if (this.muzzleLightTimer > 0) {
      this.muzzleLightTimer -= dt;
      if (this.muzzleLightTimer <= 0) this.muzzleLight.intensity = 0;
    }
    if (this.explosionLightTimer > 0) {
      this.explosionLightTimer -= dt;
      this.explosionLight.intensity = Math.max(0, (this.explosionLightTimer / 0.35) * 42);
    }

    // Player stats & cooldowns
    const pStats = computePlayerStats(this.save);
    const wDef = getWeapon(this.activeWeaponId);
    const wStats = computeWeaponStats(this.save, this.activeWeaponId);

    if (this.fireTimer > 0) this.fireTimer -= dt;
    if (this.grenadeCooldown > 0) this.grenadeCooldown = Math.max(0, this.grenadeCooldown - dt);
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    // Shield regen
    if (this.shieldRegenDelay > 0) {
      this.shieldRegenDelay -= dt;
    } else if (this.playerShield < this.playerMaxShield) {
      this.playerShield = Math.min(this.playerMaxShield, this.playerShield + pStats.shieldRegenRate * dt);
    }
    if (this.shieldFlash > 0) this.shieldFlash = Math.max(0, this.shieldFlash - dt * 2.6);

    // Reload timer
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this.ammoMap[this.activeWeaponId] = wStats.magSize;
      }
    }

    // Player movement input
    let moveX = 0;
    let moveZ = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    const keyboardLen=Math.hypot(moveX,moveZ);
    if(keyboardLen>1){moveX/=keyboardLen;moveZ/=keyboardLen;}
    const manual={held:this.moveTouch.held||keyboardLen>0,x:this.moveTouch.held?this.moveTouch.x:moveX,z:this.moveTouch.held?this.moveTouch.z:moveZ};
    let decision=this.planAI(dt,manual);
    if(this.towerRide){
      const pos={x:this.playerX,z:this.playerZ},top=this.towerRide.phase==='perched';
      const target=top&&this.aiEnabled?this.enemies.filter(e=>e.hp>0&&(!this.ruinPlan||!containsRuin(this.ruinPlan,e,-.4)))
        .sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z))[0]:undefined;
      decision={x:0,z:0,aim:target??null,fire:!!target&&Math.hypot(target.x-pos.x,target.z-pos.z)<wStats.range*1.65,status:top?'SNIPER · MENARA':'MENARA'};
    }
    moveX=decision.x;moveZ=decision.z;
    const moveLen=Math.min(1,Math.hypot(moveX,moveZ));
    if(moveLen>=1){const len=Math.hypot(moveX,moveZ);moveX/=len;moveZ/=len;}

    this.relicTimer=Math.max(0,this.relicTimer-dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    const boostSpdMul = this.boostTimer > 0 ? 1.24 : 1.0;

    const beforeMove={x:this.playerX,z:this.playerZ};
    if(this.towerRide){this.stepWatchtower(dt);}
    else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpd = pStats.moveSpeed * 2.75 * boostSpdMul;
      this.playerX += this.dashDirX * dashSpd * dt;
      this.playerZ += this.dashDirZ * dashSpd * dt;
    } else if (moveLen > 0) {
      const spd = pStats.moveSpeed * wDef.weightFactor * boostSpdMul;
      this.playerX += moveX * spd * dt;
      this.playerZ += moveZ * spd * dt;
      this.playerWalkPhase += dt * spd * 1.15;
    }

    // Update current zone label based on nearest zone
    if (this.worldLayout) {
      let nearest = this.worldLayout.zones[0];
      let bestDist = Infinity;
      for (const z of this.worldLayout.zones) {
        const d = Math.hypot(this.playerX - z.x, this.playerZ - z.z);
        if (d < bestDist) {
          bestDist = d;
          nearest = z;
        }
      }
      this.currentZoneName = nearest.name;
    }

    // Animate glowing waypoint beacons & illuminated trail chevrons!
    for (const wb of this.waypointBeacons) {
      const isActive = wb.index === this.currentWaypointIndex;
      wb.ring.rotation.z += dt * (isActive ? 2.4 : 0.7);
      wb.ring.position.y = 1.35 + Math.sin(elapsedSec * 2.8 + wb.index) * 0.25;
      if (wb.completed) {
        wb.mat.color.set('#22c55e');
        wb.mat.opacity = 0.24;
      } else if (isActive) {
        wb.mat.color.set('#f59e0b');
        wb.mat.opacity = 0.58 + 0.22 * Math.sin(elapsedSec * 4.2);
        (wb.pillar.material as THREE.MeshBasicMaterial).color.set('#f59e0b');
        (wb.pillar.material as THREE.MeshBasicMaterial).opacity = 0.28 + 0.1 * Math.sin(elapsedSec * 4.0);
        // Campaign checkpoint auto-completion when player walks into the glowing ring!
        if (this.mission.type === 'campaign' && (!this.aiEnabled || manual.held) && Math.hypot(this.playerX - wb.x, this.playerZ - wb.z) < 4.5) {
          wb.completed = true;
          this.creditsEarned += 75;
          this.score += 350;
          this.audio.playPickup();
          this.spawnShockwave(wb.x, this.groundHeightAt(wb.x, wb.z), wb.z, 7.5, '#22c55e', 0.45);
          this.showBanner(`POS DIAMANKAN: ${wb.name} · +75 KR`, 2.4);
          this.advanceActiveWaypoint();
        }
      } else {
        wb.mat.color.set('#38bdf8');
        wb.mat.opacity = 0.22;
        (wb.pillar.material as THREE.MeshBasicMaterial).color.set('#38bdf8');
        (wb.pillar.material as THREE.MeshBasicMaterial).opacity = 0.1;
      }
    }

    for (const ch of this.pathChevrons) {
      const arrow = ch.group.children[0] as THREE.Mesh | undefined;
      if (!arrow) continue;
      const mat = arrow.material as THREE.MeshBasicMaterial;
      if (ch.segmentIndex < this.currentWaypointIndex) {
        mat.color.set('#22c55e');
        mat.opacity = 0.18;
      } else if (ch.segmentIndex === this.currentWaypointIndex) {
        // Animated traveling wave lighting up the path to follow!
        const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 5.2 - ch.phase);
        mat.color.set('#f59e0b');
        mat.opacity = 0.28 + wave * 0.68;
      } else {
        mat.color.set('#38bdf8');
        mat.opacity = 0.16;
      }
    }

    if(!this.towerRide)[this.playerX, this.playerZ] = this.resolveObstacles(this.playerX, this.playerZ, 0.72);
    if(this.ruinPlan&&(containsRuin(this.ruinPlan,beforeMove,4)||containsRuin(this.ruinPlan,{x:this.playerX,z:this.playerZ},4))){
      const result=resolveRuinMove(this.ruinPlan,beforeMove,{x:this.playerX,z:this.playerZ},.72);this.playerX=result.x;this.playerZ=result.z;
    }
    if(this.bunkerActive){this.playerX=THREE.MathUtils.clamp(this.playerX,-19.2,19.2);this.playerZ=THREE.MathUtils.clamp(this.playerZ,-25.2,28);}
    this.updateRuin(elapsedSec);
    this.updateBunker(dt);
    this.ruinVisual?.update?.(dt,[{x:this.playerX,z:this.playerZ},...this.enemies.filter(e=>e.hp>0)]);
    const py = this.heroHeight();
    this.syncScopeMode();
    if(this.scopeView){
      const input=this.aimTouch.held?this.aimTouch:manual;
      this.scopeView=stepScope(this.scopeView,input.held?input.x:0,input.held?input.z:0,dt);
      this.scopeFlash=Math.max(0,this.scopeFlash-dt);
    }

    // Update aim point & smooth player facing
    const aimLen=Math.hypot(this.aimTouch.x,this.aimTouch.z);
    if(this.scopeView){
      const dir=scopeDirection(this.scopeView);
      this.aimWorldX=this.playerX+dir.x*24;this.aimWorldZ=this.playerZ+dir.z*24;
    }else if(this.aimTouch.held&&aimLen>.13){
      this.aimWorldX=this.playerX+this.aimTouch.x*18;this.aimWorldZ=this.playerZ+this.aimTouch.z*18;
    }else if(this.aiEnabled&&!this.mouseDown&&decision.aim){
      this.aimWorldX=decision.aim.x;this.aimWorldZ=decision.aim.z;
    }else if((this.moveTouch.held||this.aiEnabled)&&!this.mouseDown){
      if(moveLen>.1){this.aimWorldX=this.playerX+moveX*12;this.aimWorldZ=this.playerZ+moveZ*12;}
      else {this.aimWorldX=this.playerX+Math.sin(this.playerYaw)*6;this.aimWorldZ=this.playerZ+Math.cos(this.playerYaw)*6;}
    }else this.updateAimFromMouse();
    const targetYaw = Math.atan2(this.aimWorldX - this.playerX, this.aimWorldZ - this.playerZ);
    this.playerYaw = targetYaw;

    if (this.playerRig) {
      this.playerRig.root.visible=!this.scopeView;
      this.playerRig.root.position.set(this.playerX, py, this.playerZ);
      this.playerRig.root.rotation.y = this.playerYaw;
      this.playerRig.recoilOffset = THREE.MathUtils.damp(this.playerRig.recoilOffset, 0, 14, dt);
      this.playerRig.gunMesh.position.z = -this.playerRig.recoilOffset;

      const displayingProp=this.dashTimer<=0&&this.reloadTimer<=0&&(this.mouseDown||(this.aimTouch.held&&aimLen>.13)||(this.aiEnabled&&!this.aimTouch.held&&decision.fire));
      if (this.realisticChar) {
        const speedRatio = this.towerRide&&this.towerRide.phase!=='perched'?.5:this.dashTimer > 0 ? 1.6 : moveLen * (this.boostTimer > 0 ? 1.25 : 0.95);
        this.realisticChar.updateLocomotion(dt, speedRatio, displayingProp,this.playerRig.currentWeaponId==='smg');
        this.playerRig.body.position.y = 0;
      } else {
        const stride = moveLen > 0 ? Math.sin(this.playerWalkPhase) * 0.62 : 0;
        this.playerRig.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.leftLeg.rotation.x, stride, 14, dt);
        this.playerRig.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerRig.rightLeg.rotation.x, -stride, 14, dt);
        this.playerRig.body.position.y = moveLen > 0 ? Math.abs(Math.sin(this.playerWalkPhase)) * 0.08 : 0;
      }

      updateHeroPropDisplay(this.playerRig.gunMesh,dt,displayingProp,this.playerRig.recoilOffset);
      applyWeaponFinish(this.playerRig.gunMesh,this.save.weaponFinishes?.[this.activeWeaponId]??'original');
      this.laserLine.visible=displayingProp&&!this.scopeView;
      const sMat = this.playerRig.shieldShell.material as THREE.MeshBasicMaterial;
      sMat.color.set(this.relicTimer>0?'#d946ef':'#38bdf8');
      sMat.opacity = Math.max(this.shieldFlash * 0.42,this.relicTimer>0?.10+.035*Math.sin(elapsedSec*4):0);

      // Update shoulder flashlight spotlight position & target
      this.playerRig.flashlightMount.getWorldPosition(_v2);
      this.flashLight.position.copy(_v2);
      this.flashLight.intensity = this.flashlightOn ? (this.bunkerActive&&!this.bunkerPower?56:32) : 0;
      this.flashLightTarget.position.set(
        this.playerX + Math.sin(this.playerYaw) * 14,
        py + 0.5,
        this.playerZ + Math.cos(this.playerYaw) * 14
      );

      // Update laser sight beam
      this.playerRig.muzzlePoint.getWorldPosition(_v3);
      const laserAttr = this.laserLine.geometry.attributes.position as THREE.BufferAttribute;
      laserAttr.setXYZ(0, _v3.x, _v3.y, _v3.z);
      laserAttr.setXYZ(1, _v3.x + Math.sin(this.playerYaw) * 16, _v3.y, _v3.z + Math.cos(this.playerYaw) * 16);
      laserAttr.needsUpdate = true;
    }

    if (this.playerShadow) {
      this.playerShadow.position.set(this.playerX, py + 0.04, this.playerZ);
    }

    // Firing
    if (!this.scopeView&&(!this.towerRide||this.towerRide.phase==='perched')&&(this.mouseDown || (this.aimTouch.held&&aimLen>.13) || (this.aiEnabled&&!this.aimTouch.held&&decision.fire)) && this.fireTimer <= 0 && this.reloadTimer <= 0) {
      this.fireActiveWeapon();
    }

    // Follow camera with smooth damping + subtle aim lead + shake
    const leadX = Math.max(-3.6, Math.min(3.6, (this.aimWorldX - this.playerX) * 0.16));
    const leadZ = Math.max(-3.6, Math.min(3.6, (this.aimWorldZ - this.playerZ) * 0.16));
    const shakeX = (Math.random() - 0.5) * this.screenShake * 0.9;
    const shakeY = (Math.random() - 0.5) * this.screenShake * 0.6;
    const desiredCamX = this.playerX + leadX + shakeX;
    const indoor=this.indoors||this.bunkerActive||!!(this.ruinPlan&&containsRuin(this.ruinPlan,{x:this.playerX,z:this.playerZ},-.65));
    const blocked=this.cameraView==='vista'&&!indoor&&vistaObstructed({x:this.playerX,z:this.playerZ},this.obstacles,this.zoomFactor,leadX,leadZ);
    const targetBlend=targetVistaBlend(this.cameraView,indoor,blocked);
    this.vistaBlend=THREE.MathUtils.damp(this.vistaBlend,targetBlend,(indoor||blocked)?9:3.6,dt);
    const view=cameraProfile(this.vistaBlend,this.zoomFactor);
    if(this.towerRide){view.height+=3;view.distance+=6;view.focusHeight=-2.1;view.focusAhead+=2;view.fov+=3;}
    if(this.scopeView){
      const dir=scopeDirection(this.scopeView);
      this.camera.position.set(this.playerX,py+1.65,this.playerZ);
      this.camera.lookAt(this.camera.position.clone().addScaledVector(dir,30));
      this.camera.fov=scopeFov(this.scopeView);this.camera.updateProjectionMatrix();
      const current=this.watchtowers.find(t=>t.site.id===this.towerRide?.site.id);
      if(current){current.art.group.visible=false;this.scopeHiddenTower=current.site.id;}
      if((this.scopeFireRequested||this.scopeFireHeld)&&this.fireTimer<=0&&this.reloadTimer<=0){
        this.scopeFireRequested=false;this.fireScopeArcade();
      }else if(this.reloadTimer>0&&!this.scopeFireHeld)this.scopeFireRequested=false;
    }else{
    const desiredCamY = py + view.height + shakeY;
    const desiredCamZ = this.playerZ + view.distance + leadZ;

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredCamX, 6.5, dt);
    // Never sink below the nearby terrain while zoomed in/out on a cliff.
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, Math.max(desiredCamY,this.groundHeightAt(desiredCamX,desiredCamZ)+3), 6.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredCamZ, 6.5, dt);
    if(Math.abs(this.camera.fov-view.fov)>.015){this.camera.fov=view.fov;this.camera.updateProjectionMatrix();}
    this.camera.lookAt(this.playerX + leadX * 0.45, py + view.focusHeight, this.playerZ + leadZ * 0.45-view.focusAhead);
    }

    // Keep sun shadow frustum centered around player for crisp dynamic shadows
    this.sunLight.position.set(
      this.playerX + this.mission.palette.sunPosition[0],
      this.mission.palette.sunPosition[1],
      this.playerZ + this.mission.palette.sunPosition[2]
    );
    this.sunLight.target.position.set(this.playerX, py, this.playerZ);

    this.updateDeepWeather(dt);
    const skyFog=this.scene.fog;
    if(skyFog instanceof THREE.FogExp2)this.vistaSky.update(this.camera,!indoor&&this.vistaBlend>.04,this.mission.palette.skyTop,skyFog.color);
    const blackout=this.encounter?.kind==='blackout'&&!this.bunkerActive&&!this.indoors;
    if(blackout){this.sunLight.intensity*=.3;this.hemiLight.intensity*=.5;this.flashLight.intensity=Math.max(28,this.flashLight.intensity);}
    for(const o of this.reactiveScenery??[])o.art.update(dt,o.hp/o.maxHp,!blackout);
    this.marketTradeTimer=Math.max(0,this.marketTradeTimer-dt);
    if(this.livingCity&&!this.bunkerActive&&!this.indoors){
      if(this.crashGuard&&!this.enemies.includes(this.crashGuard)){
        const crash=this.citySites.find(s=>s.kind==='crash');this.crashGuard=null;
        if(crash){this.spawnPickup(crash.x,crash.z,'relic',180);this.spawnPickup(crash.x+1,crash.z,'drone',SUPPORT_SECONDS);this.showBanner('LOKASI JATUH · SUPLAI LANGKA TERBUKA',3);}
      }
      const found=this.livingCity.update(dt,{x:this.playerX,z:this.playerZ},sectorWeather(this.weatherClock).night>.6);
      if(found){
        if(found.kind==='market'){this.spawnPickup(found.x,found.z,'medkit',40);this.spawnPickup(found.x+.6,found.z,'ammo',1);this.showBanner('PENYINTAS · SUPLAI SELAMAT DATANG',3);}
        else if(found.kind==='crash'){
          const [x,z]=this.resolveObstacles(found.x+3,found.z+2,1.25);
          this.crashGuard=this.spawnEnemy('brute',x,z,'Raja Obsidian');
          this.showBanner('HELIKOPTER JATUH · KALAHKAN PENJAGA',3);
        }
        else{this.spawnPickup(found.x,found.z,'credit',120);this.spawnPickup(found.x+.8,found.z,'relic',80);this.showBanner('RAHASIA DITEMUKAN · '+found.label.toUpperCase(),3);}
      }
    }
    if(!this.bunkerActive&&this.aftermathHome){
      this.aftermathHome.update(dt,{x:this.playerX,z:this.playerZ,y:this.groundHeightAt(this.playerX,this.playerZ)},this.pickups);
      const h=this.aftermathHome.group.position;
      if(Math.hypot(h.x-this.playerX,h.z-this.playerZ)<8)this.currentZoneName=HOME_TIER_LABELS[Math.min(2,this.save.homeTier??0)];
      if(Math.hypot(h.x-this.playerX,h.z-this.playerZ)<5.5&&!this.enemies.some(e=>Math.hypot(e.x-this.playerX,e.z-this.playerZ)<11)){
        this.playerHp=Math.min(this.playerMaxHp,this.playerHp+dt*(3+(this.save.homeTier??0)*2));
      }
    }
    this.citizenShotTimer=Math.max(0,this.citizenShotTimer-dt);
    const activePopulation=this.indoors&&!this.bunkerActive?this.ruinPopulation:this.psxPopulation;
    if(activePopulation){
      const player={x:this.playerX,z:this.playerZ};
      activePopulation.update(dt,player,this.enemies,this.citizenShotTimer>0?player:null);
      if(this.mission.type!=='boss'&&activePopulation.doctorNear(player,this.enemies)&&this.playerHp<this.playerMaxHp){
        this.playerHp=Math.min(this.playerMaxHp,this.playerHp+dt*(this.mission.type==='freeroam'?5:3));
        if(!this.missionBanner)this.showBanner('POS KESEHATAN · PEMULIHAN',1.6);
      }
    }
    this.updateWorldEvents(dt);
    this.updateExpedition(dt);this.updateBuildingSmoke(dt);
    if(this.scopeView){const current=this.watchtowers.find(t=>t.site.id===this.scopeHiddenTower);if(current)current.art.group.visible=false;}
    this.spawnRandomElite(dt);
    // Wave / Free Roam spawner logic
    if (this.mission.type === 'freeroam'&&!this.bunkerActive) {
      this.freeRoamSpawnTimer -= dt;
      const heat=this.expeditionRun?expeditionPressure(this.elapsedTime,this.expeditionRun.index,normalizeExpedition(this.save.expedition).successful):null;
      if (this.freeRoamSpawnTimer <= 0 && this.enemies.length < (heat?.maxEnemies??22)) {
        const pool: EnemyKind[] = ['crawler', 'crawler', 'stalker', 'spitter'];
        if (this.kills > 18) pool.push('brute');
        this.spawnEdgeEnemy(heat&&Math.random()<heat.bruteChance?'brute':pool[Math.floor(Math.random() * pool.length)]);
        this.freeRoamSpawnTimer = heat?.spawnInterval??3.2;
      }
      // Active nests spawn defenders when player is nearby
      for (const nest of this.nests) {
        if (!nest.alive) continue;
        if (nest.core) {
          nest.core.scale.setScalar(1 + Math.sin(elapsedSec * 3.5 + nest.x) * 0.08);
        }
        const d = Math.hypot(nest.x - this.playerX, nest.z - this.playerZ);
        if (d < 34) {
          nest.spawnTimer -= dt;
          if (nest.spawnTimer <= 0 && this.enemies.length < (heat?Math.min(32,heat.maxEnemies+2):26)) {
            const k: EnemyKind = Math.random() < 0.65 ? 'crawler' : Math.random() < 0.85 ? 'stalker' : 'spitter';
            this.spawnEnemy(k, nest.x + (Math.random() - 0.5) * 4, nest.z + (Math.random() - 0.5) * 4);
            nest.spawnTimer = heat?Math.max(2.7,6.5/Math.max(1,heat.heat*.32)):6.5;
          }
        }
      }
    } else if (this.waveSpawnQueue.length > 0) {
      this.waveSpawnTimer -= dt;
      if (this.waveSpawnTimer <= 0) {
        const nextKind = this.waveSpawnQueue.shift()!;
        this.spawnEdgeEnemy(nextKind);
        this.waveSpawnTimer = this.mission.waves[this.waveIndex]?.spawnInterval ?? 0.7;
      }
    } else if (this.mission.type === 'campaign' && this.enemies.length === 0) {
      if (this.waveIndex + 1 < this.mission.waves.length) {
        this.betweenWaveTimer += dt;
        if (this.betweenWaveTimer > 1.8) {
          this.betweenWaveTimer = 0;
          this.queueWave(this.waveIndex + 1);
          this.showBanner(`GELOMBANG ${this.waveIndex + 1} / ${this.mission.waves.length}`);
        }
      } else if (!this.missionFinalized) {
        if(this.aiEnabled||this.missionFinishPending){
          if(!this.missionFinishPending)this.showBanner('AREA AMAN · SELESAIKAN MISI SECARA MANUAL',4);
          this.missionFinishPending=true;
        }else this.finishMission(true);
      }
    }

    // Update enemies
    this.updateEnemies(dt, elapsedSec);
    if(this.bossWarning){
      const w=this.bossWarning;w.remaining-=dt;
      (w.mesh.material as THREE.MeshBasicMaterial).opacity=.35+.45*Math.abs(Math.sin(w.remaining*12));
      if(w.remaining<=0){
        this.releaseEventArt(w.mesh);this.bossWarning=null;
        this.spawnShockwave(w.x,this.groundHeightAt(w.x,w.z),w.z,9.5,'#ff1f5a',.65);
        if(Math.hypot(this.playerX-w.x,this.playerZ-w.z)<9.5)this.damagePlayer(32);
      }
    }

    // Update bullets
    this.updateBullets(dt);

    // Update grenades
    this.updateGrenades(dt);

    // Update pickups
    this.updatePickups(dt, pStats.pickupMagnetRange, elapsedSec);
    this.updateSupport(dt,elapsedSec);

    // Update particles & shockwaves
    this.updateFx(dt);
    this.cinematicScatter.update(dt, (x,z)=>this.groundHeightAt(x,z));
    this.blastVfx?.update(dt,(x,z)=>this.groundHeightAt(x,z));
    this.surfaceImpact.update(dt);

    // Emit HUD snapshot ~15x/sec (decoupled from React render)
    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.066) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private takeArea(){
    // Separate temporary drawables from persistent room, scenery and objective state.
    const transient=[...this.bullets,...this.grenadesLive,...this.particles,...this.shockwaves].map(o=>o.mesh);
    for(const mesh of transient){mesh.removeFromParent();const mat=mesh.material;for(const m of Array.isArray(mat)?mat:[mat])m.dispose();}
    this.bullets=[];this.grenadesLive=[];this.particles=[];this.shockwaves=[];
    this.surfaceImpact.clear();this.cinematicScatter.clear();this.blastVfx?.clear();
    const world=[...this.worldGroup.children],entities=this.entityGroup.children.filter(o=>o!==this.playerRig?.root&&o!==this.playerShadow);
    const fx=this.fxGroup.children.filter(o=>o!==this.cinematicScatter.mesh&&o!==this.blastVfx?.group&&o.name!=='Cosmetic environmental impacts');
    world.forEach(o=>o.removeFromParent());entities.forEach(o=>o.removeFromParent());fx.forEach(o=>o.removeFromParent());
    return {world,entities,fx,obstacles:this.obstacles,reactiveScenery:this.reactiveScenery,barrels:this.barrels,breakables:this.breakables,nests:this.nests,enemies:this.enemies,pickups:this.pickups,decals:this.decals,
      towerBeacons:this.towerBeacons,dustPoints:this.dustPoints,layout:this.worldLayout,waypointBeacons:this.waypointBeacons,pathChevrons:this.pathChevrons,homeArrows:this.homeArrows,
      ruinPlan:this.ruinPlan,ruinVisual:this.ruinVisual,ruinAvoid:this.ruinAvoid,ruinEntered:this.ruinEntered,ruinRewarded:this.ruinRewarded,ruinActors:this.ruinActors,indoors:this.indoors,
      encounter:this.encounter,arenaRadius:this.arenaRadius,psxPopulation:this.psxPopulation};
  }

  private restoreArea(a:NonNullable<SectorZeroEngine['outdoorArea']>){
    if(a.world.length)this.worldGroup.add(...a.world);if(a.entities.length)this.entityGroup.add(...a.entities);if(a.fx.length)this.fxGroup.add(...a.fx);
    this.obstacles=a.obstacles;this.reactiveScenery=a.reactiveScenery??[];this.barrels=a.barrels;this.breakables=a.breakables;this.nests=a.nests;this.enemies=a.enemies;this.pickups=a.pickups;this.decals=a.decals;
    this.towerBeacons=a.towerBeacons;this.dustPoints=a.dustPoints;this.worldLayout=a.layout;this.waypointBeacons=a.waypointBeacons;this.pathChevrons=a.pathChevrons;this.homeArrows=a.homeArrows;
    this.ruinPlan=a.ruinPlan;this.ruinVisual=a.ruinVisual;this.ruinAvoid=a.ruinAvoid;this.ruinEntered=a.ruinEntered;this.ruinRewarded=a.ruinRewarded;this.ruinActors=a.ruinActors;this.indoors=a.indoors;
    this.encounter=a.encounter;this.arenaRadius=a.arenaRadius;this.psxPopulation=a.psxPopulation??null;this.citizenShotTimer=0;
  }

  private setBunkerLighting(on:boolean){
    this.bunkerPower=on;
    this.ruinVisual?.power(on);
    this.sunLight.intensity=on?.85:.025;this.hemiLight.intensity=on?.8:.085;this.rimLight.intensity=on?.65:.16;
    this.renderer.toneMappingExposure=on?1.12:1.0;this.scene.environmentIntensity=on?.55:.035;
    if(!on)this.flashlightOn=true;
  }

  private warpPlayer(x:number,z:number){
    this.playerX=x;this.playerZ=z;this.aimWorldX=x;this.aimWorldZ=z-5;
    this.dashTimer=0;this.aiTick=0;this.roamTimer=0;this.roomRoamIndex=-1;this.transitionCooldown=2;
    const y=this.groundHeightAt(x,z);this.vistaBlend=targetVistaBlend(this.cameraView,this.indoors||this.bunkerActive,false);const view=cameraProfile(this.vistaBlend,this.zoomFactor);
    this.camera.position.set(x,y+view.height,z+view.distance);this.camera.fov=view.fov;this.camera.updateProjectionMatrix();
    this.camera.lookAt(x,y+view.focusHeight,z-view.focusAhead);
    if(this.scene.fog instanceof THREE.FogExp2)this.vistaSky.update(this.camera,!this.indoors&&!this.bunkerActive&&this.vistaBlend>.04,this.mission.palette.skyTop,this.scene.fog.color);
    this.playerRig?.root.position.set(x,y,z);
  }

  private enterBunker(){
    if(this.bunkerActive||!this.ruinPlan||this.mission.type!=='freeroam')return;
    this.outdoorLight={sun:this.sunLight.intensity,hemi:this.hemiLight.intensity,rim:this.rimLight.intensity,exposure:this.renderer.toneMappingExposure,environmentIntensity:this.scene.environmentIntensity,background:this.scene.background,fog:this.scene.fog,flashlight:this.flashlightOn};
    this.outdoorArea=this.takeArea();this.psxPopulation=null;this.bunkerActive=true;this.citizenShotTimer=0;
    if(this.bunkerArea){this.restoreArea(this.bunkerArea);this.bunkerArea=null;}
    else{
      this.obstacles=[];this.reactiveScenery=[];this.barrels=[];this.breakables=[];this.nests=[];this.enemies=[];this.pickups=[];this.decals=[];
      this.towerBeacons=[];this.dustPoints=null;this.worldLayout=null;this.waypointBeacons=[];this.pathChevrons=[];this.homeArrows=[];this.encounter=null;
      this.arenaRadius=45;this.ruinPlan={x:0,z:0,yaw:0,bunker:true};this.ruinAvoid=wallCircles(this.ruinPlan);
      this.ruinEntered=true;this.ruinRewarded=false;this.ruinActors=[];this.indoors=true;
      this.ruinVisual=buildRuin(this.ruinPlan,isSoftwareWebGL);this.worldGroup.add(this.ruinVisual.group);
      for(let i=0;i<BUNKER_ENEMIES.length;i++){const q=BUNKER_ENEMIES[i];this.ruinActors.push(this.spawnEnemy(i%5===3?'spitter':i%3===1?'stalker':i%7===6?'brute':'crawler',q.x,q.z));}
      for(const q of BUNKER_CRATES){
        const mesh=buildBreakableProp('supply_crate');mesh.position.set(q.x,this.groundHeightAt(q.x,q.z),q.z);this.entityGroup.add(mesh);
        this.breakables.push({kind:'supply_crate',x:q.x,z:q.z,radius:.85,hp:48,alive:true,mesh});
      }
      this.psxPopulation=this.createInteriorPopulation(this.ruinPlan);
      this.bunkerClock=0;this.bunkerBlackoutAt=6+Math.random()*5;this.bunkerBlackoutDone=false;this.bunkerPower=true;
    }
    this.scene.background=new THREE.Color('#080d16');this.scene.fog=new THREE.FogExp2('#090f18',.017);
    this.flashlightOn=true;this.setBunkerLighting(this.bunkerPower);this.warpPlayer(BUNKER_ENTRANCE.x,BUNKER_ENTRANCE.z);
    this.currentZoneName='Bunker · B1';this.showBanner('BUNKER B1 · PANAH HIJAU MENUJU TANGGA',3.2);
  }

  private enterLab(){
    if(!this.bunkerActive||this.labActive||!this.bunkerPower||!this.bunkerBlackoutDone)return;
    this.bunkerArea=this.takeArea();this.psxPopulation=null;this.labActive=true;this.citizenShotTimer=0;
    if(this.labArea){this.restoreArea(this.labArea);this.labArea=null;}
    else{
      this.obstacles=[];this.reactiveScenery=[];this.barrels=[];this.breakables=[];this.nests=[];this.enemies=[];this.pickups=[];this.decals=[];
      this.towerBeacons=[];this.dustPoints=null;this.worldLayout=null;this.waypointBeacons=[];this.pathChevrons=[];this.homeArrows=[];this.encounter=null;
      this.arenaRadius=45;this.ruinPlan={x:0,z:0,yaw:0,bunker:true,lab:true};this.ruinAvoid=wallCircles(this.ruinPlan);
      this.ruinEntered=true;this.ruinRewarded=false;this.ruinActors=[];this.indoors=true;
      this.ruinVisual=buildRuin(this.ruinPlan,isSoftwareWebGL);this.worldGroup.add(this.ruinVisual.group);
      // A separate fictional research level; preserve player/area state and use existing game characters.
      for(let i=0;i<BUNKER_ENEMIES.length;i++){
        const q=BUNKER_ENEMIES[i];const kind=i===13?'brute':i%5===0?'brute':i%3===0?'spitter':'stalker';
        const e=this.spawnEnemy(kind,-q.x,q.z,i===13?'Raja Reaktor':undefined);this.ruinActors.push(e);
        if(i>=2&&i<12&&i%2===0){
          const art:DeepActorKind[]=['infected-basic','infected-arm','infected-chubby','infected-ribcage'];
          void loadDeepActor(art[(i/2-1)%4]).then(actor=>{
            if(!actor)return;
            if(this.disposed||(!this.enemies.includes(e)&&!this.labArea?.enemies.includes(e))||e.hp<=0||e.artist?.group.name.startsWith('PSX_MUTANT_')){actor.dispose();return;}
            const prior=e.artist;if(prior){prior.group.removeFromParent();prior.dispose();}
            const adapter:ArtistAlien={group:actor.group,update(dt,pace,_attack,hit){actor.update(dt,pace,hit?'hit':'auto')},dispose(){actor.dispose()}};
            attachArtistAlien(e.rig,adapter);e.artist=adapter;
          });
        }
      }
      for(const q of BUNKER_CRATES){
        const mesh=buildBreakableProp('supply_crate');mesh.position.set(-q.x,this.groundHeightAt(-q.x,q.z),q.z);this.entityGroup.add(mesh);
        this.breakables.push({kind:'supply_crate',x:-q.x,z:q.z,radius:.85,hp:48,alive:true,mesh});
      }
      this.psxPopulation=this.createInteriorPopulation(this.ruinPlan);
      this.labVisited.clear();
    }
    this.scene.background=new THREE.Color('#030d19');this.scene.fog=new THREE.FogExp2('#07111e',.022);
    this.setBunkerLighting(true);this.sunLight.intensity=.84;this.hemiLight.intensity=1.05;this.scene.environmentIntensity=.68;
    this.warpPlayer(BUNKER_ENTRANCE.x,BUNKER_ENTRANCE.z);
    this.currentZoneName='Deep Sector · B2';this.showBanner('DEEP SECTOR B2 · LABORATORIUM',3.5);
  }

  private exitLab(){
    if(!this.labActive||!this.bunkerArea)return;
    this.labArea=this.takeArea();this.labActive=false;
    const upper=this.bunkerArea;this.bunkerArea=null;this.restoreArea(upper);
    this.scene.background=new THREE.Color('#080d16');this.scene.fog=new THREE.FogExp2('#090f18',.017);
    this.setBunkerLighting(true);this.warpPlayer(LAB_RETURN.x,LAB_RETURN.z);
    this.showBanner('KEMBALI KE BUNKER B1 · IKUTI PANAH HIJAU',3);
  }

  private exitBunker(){
    if(!this.bunkerActive||!this.outdoorArea)return;
    if(this.labActive)this.exitLab();
    this.bunkerArea=this.takeArea();this.bunkerActive=false;
    const outside=this.outdoorArea;this.outdoorArea=null;this.restoreArea(outside);
    const light=this.outdoorLight;if(light){this.sunLight.intensity=light.sun;this.hemiLight.intensity=light.hemi;this.rimLight.intensity=light.rim;this.renderer.toneMappingExposure=light.exposure;this.scene.environmentIntensity=light.environmentIntensity;this.scene.background=light.background;this.scene.fog=light.fog;this.flashlightOn=light.flashlight;}this.outdoorLight=null;
    if(this.ruinPlan){const q=toWorld(this.ruinPlan,{x:0,z:-8.7});this.warpPlayer(q.x,q.z);}
    this.showBanner('KEMBALI KE RERUNTUHAN · PANAH HIJAU MENUJU LUAR',3);
  }

  private resetBunkerAreas(){
    if(this.labActive)this.exitLab();
    if(this.bunkerActive)this.exitBunker();
    if(this.bunkerArea){this.bunkerArea.psxPopulation?.dispose();this.bunkerArea.ruinVisual?.dispose();for(const e of this.bunkerArea.enemies)e.artist?.dispose();this.bunkerArea=null;}
    if(this.labArea){this.labArea.psxPopulation?.dispose();this.labArea.ruinVisual?.dispose();for(const e of this.labArea.enemies)e.artist?.dispose();this.labArea=null;}
    this.labActive=false;this.labVisited?.clear();this.bunkerVisited?.clear();
    this.outdoorArea=null;this.outdoorLight=null;this.bunkerActive=false;this.bunkerClock=0;this.bunkerPower=true;this.bunkerBlackoutDone=false;this.transitionCooldown=0;
  }

  private updateBunker(dt:number){
    this.transitionCooldown=Math.max(0,this.transitionCooldown-dt);
    if(!this.ruinPlan)return;
    if(this.bunkerActive){
      const manual=this.moveTouch.held||['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k=>this.keys.has(k));
      const onExit=this.transitionCooldown<=0&&Math.hypot(this.playerX-BUNKER_EXIT.x,this.playerZ-BUNKER_EXIT.z)<1.8&&manual;
      if(this.labActive){
        this.labVisited.add(bunkerRoom(this.playerZ));
        if(onExit)this.exitLab();
        return;
      }
      this.bunkerVisited?.add(bunkerRoom(this.playerZ));
      this.bunkerClock+=dt;
      if(!this.bunkerBlackoutDone&&this.bunkerClock>=this.bunkerBlackoutAt&&this.bunkerPower){
        this.setBunkerLighting(false);this.showBanner('BLACKOUT · IKUTI PANAH KUNING KE GENERATOR',4);
      }
      if(!this.bunkerPower&&Math.hypot(this.playerX-BUNKER_GENERATOR.x,this.playerZ-BUNKER_GENERATOR.z)<2.6){
        this.bunkerBlackoutDone=true;this.setBunkerLighting(true);this.audio.playPickup();
        this.spawnShockwave(BUNKER_GENERATOR.x,this.groundHeightAt(0,0),BUNKER_GENERATOR.z,5,'#38bdf8',.7);
        this.showBanner('DAYA PULIH · BUNKER MENYALA KEMBALI',4);
      }
      if(onExit){this.exitBunker();return;}
      if(this.transitionCooldown<=0&&manual&&Math.hypot(this.playerX-LAB_STAIRS.x,this.playerZ-LAB_STAIRS.z)<2.0){
        if(this.bunkerPower&&this.bunkerBlackoutDone)this.enterLab();
        else if(this.missionBannerTimer<=0)this.showBanner('LAB B2 TERKUNCI · PULIHKAN GENERATOR B1',2.2);
      }
    }else if(this.transitionCooldown<=0&&this.indoors){
      const p=toWorld(this.ruinPlan,RUIN_STAIRS);
      // Manual entry: AI cannot unexpectedly take the stairs.
      const manual=this.moveTouch.held||['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].some(k=>this.keys.has(k));
      if(manual&&Math.hypot(this.playerX-p.x,this.playerZ-p.z)<1.7)this.enterBunker();
    }
  }

  private updateRuin(elapsedSec:number){
    const plan=this.ruinPlan,visual=this.ruinVisual;if(!plan||!visual)return;
    const inside=containsRuin(plan,{x:this.playerX,z:this.playerZ},-.65);
    if(inside&&!this.indoors){
      this.showBanner('RERUNTUHAN · IKUTI PANAH HIJAU UNTUK KELUAR',3);
      if(!this.ruinEntered){
        this.ruinEntered=true;
        for(let i=0;i<RUIN_ENEMIES.length;i++){
          const p=toWorld(plan,RUIN_ENEMIES[i]);
          this.ruinActors.push(this.spawnEnemy(i%4===3?'spitter':i%3===1?'stalker':'crawler',p.x,p.z));
        }
      }
    }else if(!inside&&this.indoors){this.showBanner('KEMBALI KE ZONA TERBUKA',2);}
    this.indoors=inside;
    if(inside||this.bunkerActive)this.currentZoneName=this.labActive?'Lab B2 · '+LAB_ROOM_NAMES[bunkerRoom(this.playerZ)]:this.bunkerActive?'Bunker · B1':'Reruntuhan Stasiun';
    if(this.ruinEntered&&!this.ruinRewarded&&this.ruinActors.every(a=>!this.enemies.includes(a))){
      this.ruinRewarded=true;const p=toWorld(plan,plan.bunker?{x:4,z:-22}:{x:0,z:-10});
      this.spawnPickup(p.x,p.z,'relic',180);this.spawnPickup(p.x+1,p.z,'shield',55);
      this.showBanner('RERUNTUHAN AMAN · RELIK DI RUANG TERAKHIR',4);
    }
    // Cutaway translucency only on walls that obscure the player from the camera.
    const player=toLocal(plan,{x:this.playerX,z:this.playerZ}),cam=toLocal(plan,{x:this.camera.position.x,z:this.camera.position.z});
    for(const wall of visual.walls){
      const mat=wall.material as THREE.MeshStandardMaterial,dx=cam.x-player.x,dz=cam.z-player.z;
      const length2=dx*dx+dz*dz,t=Math.max(0,Math.min(1,((wall.position.x-player.x)*dx+(wall.position.z-player.z)*dz)/(length2||1)));
      const bb=(wall.geometry as THREE.BoxGeometry).parameters;
      const hides=inside&&Math.abs(player.x+dx*t-wall.position.x)<bb.width/2+1.5&&Math.abs(player.z+dz*t-wall.position.z)<bb.depth/2+1.5&&t>.02;
      mat.opacity=hides?.16:1;mat.depthWrite=!hides;
    }
    for(let i=0;i<visual.arrows.length;i++){const arrow=visual.arrows[i];( (arrow.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity=.4+.5*(.5+.5*Math.sin(elapsedSec*4-i*.55));}
    for(const arrow of this.homeArrows){arrow.visible=!inside&&Math.hypot(arrow.position.x-this.playerX,arrow.position.z-this.playerZ)<30;((arrow.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity=.4+.4*(.5+.5*Math.sin(elapsedSec*4-arrow.position.x*.2));}
  }

  private updateEnemies(dt: number, elapsedSec: number) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const dx = this.playerX - e.x;
      const dz = this.playerZ - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      let dirX = dx / dist;
      let dirZ = dz / dist;
      if(this.ruinPlan){
        const p=this.ruinPlan,eLocal=toLocal(p,e),target=toLocal(p,{x:this.playerX,z:this.playerZ});
        const eInside=containsRuin(p,e),pInside=containsRuin(p,{x:this.playerX,z:this.playerZ});
        let node:{x:number;z:number}|null=null;
        if(p.lab){const route=ruinWalkNext(p,e,{x:this.playerX,z:this.playerZ});if(route)node=toLocal(p,route);}
        else if(p.bunker){node=bunkerWaypoint(eLocal,target);}
        else if(eInside&&pInside){
          if(eLocal.z<-5.6&&target.z>-5.0)node={x:-8,z:-3};
          else if(eLocal.z>-4.4&&target.z<-5.0)node={x:-8,z:-7};
          else if(eLocal.z<4.4&&target.z>5.0)node={x:8,z:7};
          else if(eLocal.z>5.6&&target.z<5.0)node={x:8,z:3};
        }else if(eInside&&!pInside){
          node=eLocal.z<-5.6?{x:-8,z:-3}:eLocal.z<4.4?{x:8,z:7}:{x:0,z:18};
        }else if(!eInside&&pInside&&Math.hypot(eLocal.x,eLocal.z)<27)node={x:0,z:14};
        if(node){const q=toWorld(p,node),n=Math.hypot(q.x-e.x,q.z-e.z)||1;dirX=(q.x-e.x)/n;dirZ=(q.z-e.z)/n;}
      }

      // Enemy-specific behavior
      let desiredSpd = e.speed;
      if (e.kind === 'spitter') {
        if (dist < 12) desiredSpd = 0;
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0 && dist < 24) {
          e.attackCooldown = 2.4;
          this.fireEnemyProjectile(e.x, e.z, dirX, dirZ, 18, e.damage, '#4ade80', 0);
        }
      } else if (e.kind === 'boss') {
        const hpRatio = e.hp / e.maxHp;
        const newPhase = hpRatio < 0.35 ? 3 : hpRatio < 0.7 ? 2 : 1;
        if (newPhase !== e.phase) {
          e.phase = newPhase;
          this.audio.playBossRoar();
          this.showBanner(`MATRIARCH LEVIATHAN · FASE ${newPhase}`, 2.5);
          if(this.bossAura)(this.bossAura.material as THREE.MeshBasicMaterial).color.set(bossPhaseColor(newPhase));
          this.spawnShockwave(e.x, this.groundHeightAt(e.x, e.z), e.z, 11, '#ff1f5a', 0.55);
          for (let s = 0; s < (newPhase === 3 ? 6 : 4); s++) {
            const sa = (s / 6) * Math.PI * 2;
            this.spawnEnemy('crawler', e.x + Math.cos(sa) * 5, e.z + Math.sin(sa) * 5);
          }
        }
        desiredSpd = e.speed * (e.phase === 3 ? 1.38 : e.phase === 2 ? 1.18 : 1.0);
        e.attackCooldown -= dt;
        e.specialCooldown -= dt;

        // Fan barrage of bio-plasma orbs
        if (e.attackCooldown <= 0) {
          e.attackCooldown = e.phase === 3 ? 1.5 : e.phase === 2 ? 2.0 : 2.5;
          const count = e.phase === 3 ? 7 : e.phase === 2 ? 5 : 3;
          const baseA = Math.atan2(dirX, dirZ);
          for (let k = 0; k < count; k++) {
            const offset = (k - (count - 1) / 2) * 0.2;
            this.fireEnemyProjectile(
              e.x,
              e.z,
              Math.sin(baseA + offset),
              Math.cos(baseA + offset),
              19,
              22,
              '#ff3377',
              1.6
            );
          }
        }

        // Phase 2/3 shockwave slam & reinforcements
        if (e.specialCooldown <= 0) {
          e.specialCooldown = e.phase === 3 ? 6.5 : 8.5;
          if(!this.bossWarning){
            const mesh=this.makeEncounterRing(9.5,bossPhaseColor(e.phase),.85);
            const baseY=this.groundHeightAt(e.x,e.z)+.22;
            mesh.position.set(e.x,baseY,e.z);
            const pos=mesh.geometry.attributes.position;
            for(let k=0;k<pos.count;k++){
              const x=e.x+pos.getX(k),z=e.z-pos.getY(k);
              pos.setZ(k,this.groundHeightAt(x,z)+.22-baseY);
            }
            pos.needsUpdate=true;mesh.geometry.computeBoundingSphere();
            this.fxGroup.add(mesh);
            this.bossWarning={x:e.x,z:e.z,remaining:1.65,mesh};
            this.showBanner('AWAS · KELUAR DARI LINGKARAN',1.65);
          }
          if (this.enemies.length < 10) {
            this.spawnEdgeEnemy('crawler');
            this.spawnEdgeEnemy('stalker');
          }
        }
      }

      // Soft separation between enemies so swarms look volumetric
      let sepX = 0;
      let sepZ = 0;
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j) continue;
        const o = this.enemies[j];
        const sx = e.x - o.x;
        const sz = e.z - o.z;
        const sd = Math.hypot(sx, sz);
        const minSep = e.radius + o.radius + 0.35;
        if (sd < minSep && sd > 0.001) {
          sepX += (sx / sd) * (minSep - sd) * 3.0;
          sepZ += (sz / sd) * (minSep - sd) * 3.0;
        }
      }

      e.vx = THREE.MathUtils.damp(e.vx, dirX * desiredSpd + sepX, 5.5, dt);
      e.vz = THREE.MathUtils.damp(e.vz, dirZ * desiredSpd + sepZ, 5.5, dt);
      const prev={x:e.x,z:e.z};
      e.x += e.vx * dt;
      e.z += e.vz * dt;
      [e.x, e.z] = this.resolveObstacles(e.x, e.z, e.radius);
      if(this.ruinPlan&&(containsRuin(this.ruinPlan,prev,4)||containsRuin(this.ruinPlan,e,4))){
        const q=resolveRuinMove(this.ruinPlan,prev,e,Math.min(e.radius,1.22));e.x=q.x;e.z=q.z;
      }

      // Melee contact attack
      if (dist < e.radius + 0.82 && e.kind !== 'spitter'&&towerGroundMeleeAllowed(this.towerRide,this.heroHeight(),this.groundHeightAt(this.playerX,this.playerZ))) {
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = e.kind === 'boss' ? 1.15 : 0.85;
          this.damagePlayer(e.damage);
        }
      }

      // Update visuals
      const ey = this.groundHeightAt(e.x, e.z);
      e.rig.root.position.set(e.x, ey, e.z);
      if(e.kind==='boss'&&this.bossAura)this.bossAura.scale.setScalar(1+.12*Math.sin(elapsedSec*(3+e.phase)));
      e.rig.root.rotation.y = Math.atan2(dirX, dirZ);
      e.shadow.position.set(e.x, ey + 0.04, e.z);

      e.walkPhase += dt * (Math.hypot(e.vx, e.vz) * 1.65 + 1.5);
      if(e.artist)e.artist.update(dt,Math.hypot(e.vx,e.vz),dist<e.radius+1.5,e.flashTimer>0);
      else e.rig.legs.forEach((leg, li) => {
        leg.rotation.x = Math.sin(e.walkPhase + li * Math.PI * 0.65) * 0.48;
      });
      if (e.rig.coreMesh) {
        const pulse = 1 + Math.sin(elapsedSec * 5 + i) * 0.09;
        e.rig.coreMesh.scale.setScalar(pulse);
      }

      // Hit flash feedback
      e.rig.hitScale = THREE.MathUtils.damp(e.rig.hitScale, 1, 16, dt);
      e.rig.body.scale.setScalar(e.rig.hitScale);
      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        for (const m of e.rig.flashMaterials) {
          m.emissive.set('#ffffff');
          m.emissiveIntensity = 1.6;
        }
      } else {
        e.rig.flashMaterials.forEach((m, mi) => {
          if (e.kind === 'boss' && mi === 1) {
            m.emissive.set('#ff1f5a');
          } else if (e.kind === 'spitter' && mi === 1) {
            m.emissive.set('#22c55e');
          } else if (e.kind === 'brute' && mi === 1) {
            m.emissive.set('#f97316');
          } else if (e.kind === 'stalker' && mi === 1) {
            m.emissive.set('#f43f5e');
          } else if (e.kind === 'crawler' && mi === 1) {
            m.emissive.set('#84cc16');
          } else {
            m.emissive.set('#000000');
          }
          m.emissiveIntensity = e.rig.baseEmissive[mi];
        });
      }

      // Billboard floating enemy HP bar toward camera
      if (e.hpBarBg && e.hpBarBg.visible) {
        e.hpBarBg.lookAt(this.camera.position);
      }
    }
  }

  private fireEnemyProjectile(
    sx: number,
    sz: number,
    dirX: number,
    dirZ: number,
    speed: number,
    damage: number,
    color: string,
    yBoost: number
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(this.sharedAcidGeo, mat);
    const sy = this.groundHeightAt(sx, sz) + 1.35 + yBoost;
    mesh.position.set(sx + dirX * 1.1, sy, sz + dirZ * 1.1);
    this.fxGroup.add(mesh);

    this.bullets.push({
      mesh,
      x: mesh.position.x,
      y: sy,
      z: mesh.position.z,
      vx: dirX * speed,
      vy: 0,
      vz: dirZ * speed,
      damage,
      knockback: 0,
      fromEnemy: true,
      life: 2.2,
      pierceLeft: 0,
      splashRadius: 0,
      color,
      hitSet: new Set(),
    });
  }

  private updateBullets(dt: number) {
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if(b.towerOrigin!==undefined)b.y=THREE.MathUtils.damp(b.y,this.groundHeightAt(b.x,b.z)+1.4,3.3,dt);
      b.mesh.position.set(b.x, b.y, b.z);

      let remove = b.life <= 0;

      // Cosmetic wall contact from the game's existing fictional effect.
      if(!remove&&this.ruinPlan){
        const wall=wallNear(this.ruinPlan,{x:b.x,z:b.z});
        if(wall){
          const surface=wallSurface(this.ruinPlan,wall,b);this.surfaceImpact.mark(surface.x,b.y,surface.z,wallNormal(this.ruinPlan,wall,b),'building');
          this.spawnParticles(b.x,b.y,b.z,b.color,3,4,.18);remove=true;
        }
      }
      // Obstacle hit
      if (!remove) {
        for (const obs of this.obstacles) {
          if(b.towerOrigin!==undefined&&obs.towerId===b.towerOrigin)continue;
          if (Math.hypot(b.x - obs.x, b.z - obs.z) < obs.radius + 0.15) {
            this.spawnParticles(b.x, b.y, b.z, b.color, 3, 4, 0.18);
            if(obs.art){
              // Only attach decoration to an actually intersected rendered surface.
              const direction=new THREE.Vector3(b.vx,0,b.vz).normalize();
              const ray=new THREE.Raycaster(new THREE.Vector3(b.x,b.y,b.z).addScaledVector(direction,-4),direction,0,8);
              const hit=ray.intersectObject(obs.art,true)[0];
              if(hit?.face){const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);this.surfaceImpact.mark(hit.point.x,hit.point.y,hit.point.z,normal,obs.surface??'generic');}
              else this.surfaceImpact.mark(b.x,this.groundHeightAt(b.x,b.z)+.06,b.z,{x:0,y:1,z:0},obs.surface??'generic');
            }else this.surfaceImpact.mark(b.x,this.groundHeightAt(b.x,b.z)+.06,b.z,{x:0,y:1,z:0},'generic');
            if (!b.fromEnemy) {
              const isNest = this.nests.some(n => n.alive && Math.hypot(n.x-obs.x,n.z-obs.z)<0.4);
              this.audio.playImpact(isNest ? 'creature' : 'metal', false, Math.hypot(b.x-this.playerX,b.z-this.playerZ), (b.x-this.playerX)/20);
              if(obs.reactive)this.damageReactive(obs.reactive,b.damage);
              if(obs.surface==='building')this.markBuildingHit(obs);
              // Check if obstacle is actually an alien nest
              for (const nest of this.nests) {
                if (nest.alive && Math.hypot(nest.x - obs.x, nest.z - obs.z) < 0.4) {
                  this.damageNest(nest, b.damage);
                  break;
                }
              }
            }
            if (b.splashRadius > 0) {
              this.triggerExplosion(b.x, b.z, b.splashRadius, b.damage * 0.7, b.color);
            }
            remove = true;
            break;
          }
        }
      }

      // Enemy projectile hitting player
      if (!remove && b.fromEnemy) {
        if (Math.hypot(b.x - this.playerX, b.z - this.playerZ) < 0.95) {
          this.damagePlayer(b.damage);
          this.spawnParticles(b.x, this.towerRide?this.heroHeight()+1:b.y, b.z, b.color, 5, 5, 0.22);
          remove = true;
        }
      }

      // Player projectile hitting barrels, breakables & enemies
      if (!remove && !b.fromEnemy) {
        for (const bar of this.barrels) {
          if (!bar.alive) continue;
          if (Math.hypot(b.x - bar.x, b.z - bar.z) < bar.radius + 0.3) {
            bar.hp -= b.damage;
            this.audio.playImpact('metal', bar.hp<=0, Math.hypot(b.x-this.playerX,b.z-this.playerZ), (b.x-this.playerX)/20);
            this.spawnParticles(b.x, b.y, b.z, '#ffae42', 4, 5, 0.2);
            this.surfaceImpact.mark(bar.x,this.groundHeightAt(bar.x,bar.z)+.05,bar.z,{x:0,y:1,z:0},'vehicle');
            if (bar.hp <= 0) this.detonateBarrel(bar);
            remove = true;
            break;
          }
        }

        if (!remove) {
          for (const br of this.breakables) {
            if (!br.alive) continue;
            if (Math.hypot(b.x - br.x, b.z - br.z) < br.radius + 0.32) {
              this.damageBreakable(br, b.damage);
              remove = true;
              break;
            }
          }
        }

        if (!remove) {
          for (let j = this.enemies.length - 1; j >= 0; j--) {
            const e = this.enemies[j];
            if (b.hitSet.has(e)) continue;
            if (Math.hypot(b.x - e.x, b.z - e.z) < e.radius + 0.35) {
              b.hitSet.add(e);
              const spd = Math.hypot(b.vx, b.vz) || 1;
              this.damageEnemy(e, b.damage, b.vx / spd, b.vz / spd, b.knockback);
              if (b.splashRadius > 0) {
                this.triggerExplosion(b.x, b.z, b.splashRadius, b.damage * 0.6, b.color);
              }
              if (b.pierceLeft > 0) {
                b.pierceLeft -= 1;
              } else {
                remove = true;
                break;
              }
            }
          }
        }
      }

      if (remove) {
        this.fxGroup.remove(b.mesh);
        (b.mesh.material as THREE.Material).dispose();
        this.bullets.splice(i, 1);
      }
    }
  }

  private updateGrenades(dt: number) {
    for (let i = this.grenadesLive.length - 1; i >= 0; i--) {
      const g = this.grenadesLive[i];
      g.fuse -= dt;
      g.vy -= 19 * dt;
      g.x += g.vx * dt;
      g.y += g.vy * dt;
      g.z += g.vz * dt;
      const gy = this.groundHeightAt(g.x, g.z) + 0.22;
      if (g.y < gy) {
        g.y = gy;
        g.vy *= -0.35;
        g.vx *= 0.6;
        g.vz *= 0.6;
      }
      g.mesh.position.set(g.x, g.y, g.z);
      g.mesh.rotation.x += dt * 9;
      if (g.fuse <= 0) {
        this.fxGroup.remove(g.mesh);
        this.triggerExplosion(g.x, g.z, g.radius, g.damage, '#ff8822');
        this.grenadesLive.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number, magnetRange: number, elapsedSec: number) {
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i];
      p.life -= dt;
      p.mesh.rotation.y += dt * 2.4;
      p.mesh.position.y = this.groundHeightAt(p.x, p.z) + 0.65 + Math.sin(elapsedSec * 4 + i) * 0.16;

      if(this.towerRide){if(p.life<=0){this.entityGroup.remove(p.mesh);this.pickups.splice(i,1);}continue;}
      const dx = this.playerX - p.x;
      const dz = this.playerZ - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < magnetRange && dist > 0.1) {
        const pull = 12 * dt;
        p.x += (dx / dist) * pull;
        p.z += (dz / dist) * pull;
        p.mesh.position.x = p.x;
        p.mesh.position.z = p.z;
      }

      let collected = false;
      if (dist < 1.25) {
        collected = true;
        this.audio.playPickup();
        if (p.type === 'medkit') {
          this.playerHp = Math.min(this.playerMaxHp, this.playerHp + p.value);
        } else if (p.type === 'credit') {
          this.creditsEarned += p.value;
          this.score += p.value * 2;
        } else if(p.type==='drone'){
          this.droneTimer=SUPPORT_SECONDS;this.dronePulse=0;
          this.showBanner('DRONE SUPPORT · 24 DETIK',3);
        } else if (p.type === 'relic') {
          this.relicTimer=24;this.boostTimer=Math.max(this.boostTimer,24);
          this.playerShield=this.playerMaxShield;this.shieldFlash=.9;
          this.creditsEarned+=p.value;this.score+=p.value*2;
          this.showBanner('RELIK LANGKA · PERISAI PENUH + OVERDRIVE 24d',3);
        } else if (p.type === 'shield') {
          this.playerShield = Math.min(this.playerMaxShield, this.playerShield + p.value);
          this.shieldFlash = 0.85;
        } else if (p.type === 'boost') {
          this.boostTimer = Math.max(this.boostTimer, p.value);
          this.showBanner('OVERDRIVE AKTIF · +24% KECEPATAN', 1.8);
        } else {
          this.grenades = Math.min(this.maxGrenades, this.grenades + 1);
          const wStats = computeWeaponStats(this.save, this.activeWeaponId);
          this.ammoMap[this.activeWeaponId] = wStats.magSize;
        }
      }

      if (collected || p.life <= 0) {
        if(p.type==='drone')this.releaseEventArt(p.mesh);else this.entityGroup.remove(p.mesh);
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateFx(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.fxGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.08) {
        p.mesh.position.y = 0.08;
        p.vy *= -0.3;
        p.vx *= 0.65;
        p.vz *= 0.65;
      }
      const t = 1 - p.life / p.maxLife;
      const sc = THREE.MathUtils.lerp(p.scaleStart, p.scaleEnd, t);
      p.mesh.scale.setScalar(sc);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - t;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.fxGroup.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      const sc = THREE.MathUtils.lerp(0.5, s.maxScale, 1 - Math.pow(1 - t, 3));
      s.mesh.scale.set(sc, sc, 1);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
    }
  }

  private emitHud() {
    const wStats = computeWeaponStats(this.save, this.activeWeaponId);
    const totalRemaining = this.enemies.length + this.waveSpawnQueue.length;
    const activeWp = this.waypointBeacons[this.currentWaypointIndex] ?? null;
    const wpDist = activeWp ? Math.round(Math.hypot(activeWp.x - this.playerX, activeWp.z - this.playerZ)) : 0;

    this.callbacks.onHudUpdate({
      expedition:this.expeditionRun?{index:this.expeditionRun.index,total:EXPEDITION_SIZE,heat:expeditionPressure(this.elapsedTime,this.expeditionRun.index,normalizeExpedition(this.save.expedition).successful).heat,
        cleared:expeditionNestsCleared(this.expeditionRun),totalNests:EXPEDITION_SIZE*EXPEDITION_NESTS,kingDefeated:this.expeditionRun.kingDefeated,
        regionName:EXPEDITION_TITLES[this.expeditionRun.index]}:undefined,
      towerScope:this.scopeView&&this.scopeWanted()?{zoom:this.scopeView.zoom,ready:this.fireTimer<=0&&this.reloadTimer<=0,flash:this.scopeFlash}:undefined,
      watchtowers:this.bunkerActive?[]:(this.watchtowers??[]).map(t=>({id:t.site.id,x:t.site.x,z:t.site.z})),
      towerState:this.towerRide?{phase:this.towerRide.phase,nearby:true,name:this.towerRide.site.name}:!this.indoors&&!this.bunkerActive&&(this.watchtowers??[]).some(t=>towerEntryDistance(t.site,{x:this.playerX,z:this.playerZ})<=2.8)?{phase:'ground',nearby:true,name:'Menara Reruntuhan'}:undefined,
      heroLevel:getHeroLevel(this.save),heroXp:getHeroProgress(this.save).xp,homeTier:this.save.homeTier??0,
      homeLocation:!this.bunkerActive&&this.aftermathHome?{x:this.aftermathHome.group.position.x,z:this.aftermathHome.group.position.z}:null,
      cameraView:this.cameraView,cameraInterior:this.indoors||this.bunkerActive,
      aiEnabled:this.aiEnabled,
      aiStatus:this.aiEnabled?(this.moveTouch.held?'MANUAL · AI FIRE':this.fieldAidStatus>0?'HEALING':this.aiDecision.status):'AI OFF',
      fieldAid:this.fieldAid,
      eliteName:this.enemies.find(e=>e.elite)?.elite??null,
      eliteHp:this.enemies.find(e=>e.elite)?.hp??0,
      eliteMaxHp:this.enemies.find(e=>e.elite)?.maxHp??1,
      missionFinishPending:this.missionFinishPending,
      hp: Math.round(this.playerHp),
      maxHp: this.playerMaxHp,
      shield: Math.round(this.playerShield),
      maxShield: this.playerMaxShield,
      weaponId: this.activeWeaponId,
      ammo: this.ammoMap[this.activeWeaponId],
      maxAmmo: wStats.magSize,
      reloading: this.reloadTimer > 0,
      reloadProgress: this.reloadTimer > 0 ? 1 - this.reloadTimer / this.reloadDuration : 1,
      grenades: this.grenades,
      maxGrenades: this.maxGrenades,
      grenadeCooldown: this.grenadeCooldown,
      dashCooldown: this.dashCooldown,
      flashlightOn: this.flashlightOn,
      score: this.score,
      creditsEarned: this.creditsEarned,
      kills: this.kills,
      wave: this.waveIndex + 1,
      totalWaves: Math.max(1, this.mission.waves.length),
      enemiesRemaining: totalRemaining,
      nestsDestroyed: (this.outdoorArea?.nests??this.nests).filter(n=>!n.alive).length,
      totalNests: (this.outdoorArea?.nests??this.nests).length,
      bossName: this.bossEntity ? bossNameForMission(this.mission.id) : null,
      bossHp: this.bossEntity ? Math.max(0, Math.round(this.bossEntity.hp)) : 0,
      bossMaxHp: this.bossEntity ? this.bossEntity.maxHp : 1,
      bossPhase: this.bossEntity ? this.bossEntity.phase : 1,
      elapsedTime: this.elapsedTime,
      hitMarkerTimer: this.hitMarkerTimer,
      damageFlash: this.damageFlash,
      missionBanner: this.missionBanner,
      isFreeRoam: this.mission.type === 'freeroam',
      comboCount: this.comboCount,
      currentZoneName: this.currentZoneName,
      weatherLabel:this.mission.type==='freeroam'&&!this.bunkerActive?this.weatherLabel:undefined,
      activeWaypointName: activeWp ? activeWp.name : null,
      activeWaypointDist: wpDist,
      routeProgress: this.waypointBeacons.filter((w) => w.completed).length,
      routeTotal: this.waypointBeacons.length,
      breakablesBroken: this.breakablesBroken,
      boostTimer: this.boostTimer,
      relicTimer:this.relicTimer,
      droneTimer:this.droneTimer,
      citySites:this.bunkerActive?[]:this.citySites.map(({kind,x,z,label})=>({kind,x,z,label})),
      cityMarketNearby:!this.bunkerActive&&this.marketTradeTimer<=0&&this.citySites.some(s=>s.kind==='market'&&Math.hypot(s.x-this.playerX,s.z-this.playerZ)<3.4),
      bunkerStatus:this.bunkerActive?{inside:true,power:this.bunkerPower,done:this.bunkerBlackoutDone,exit:BUNKER_EXIT,generator:this.labActive?null:BUNKER_GENERATOR,level:this.labActive?2:1,labEntry:this.labActive?null:LAB_STAIRS,visited:[...(this.labActive?this.labVisited:this.bunkerVisited)],safe:[0,1,2,3,4].filter(room=>!(this.enemies??[]).some(e=>e.hp>0&&bunkerRoom(e.z)===room)),distance:Math.round(Math.hypot(this.playerX-BUNKER_GENERATOR.x,this.playerZ-BUNKER_GENERATOR.z))}:this.ruinPlan&&this.indoors?{inside:false,power:true,done:false,exit:toWorld(this.ruinPlan,RUIN_STAIRS),generator:null,distance:Math.round(Math.hypot(this.playerX-toWorld(this.ruinPlan,RUIN_STAIRS).x,this.playerZ-toWorld(this.ruinPlan,RUIN_STAIRS).z))}:null,
      ruinStatus:this.ruinPlan?{inside:this.indoors,remaining:this.ruinActors.filter(a=>this.enemies.includes(a)).length,cleared:this.ruinRewarded,entry:toWorld(this.ruinPlan,{x:0,z:17}),distance:Math.round(Math.hypot(this.playerX,this.playerZ)),entryDistance:Math.round(Math.hypot(this.playerX-toWorld(this.ruinPlan,{x:0,z:17}).x,this.playerZ-toWorld(this.ruinPlan,{x:0,z:17}).z))}:null,
      worldEvent:this.encounter?{label:EVENT_LABELS[this.encounter.kind],color:EVENT_COLORS[this.encounter.kind],x:this.encounter.x,z:this.encounter.z,distance:Math.round(Math.hypot(this.encounter.x-this.playerX,this.encounter.z-this.playerZ)),seconds:Math.max(0,Math.ceil(65-this.encounter.age)),remaining:this.encounter.actors.filter(a=>this.enemies.includes(a)).length}:null,
      minimapPlayer: { x: this.playerX, z: this.playerZ, yaw: this.playerYaw },
      minimapEnemies: this.enemies.slice(0, 40).map((e) => ({ x: e.x, z: e.z, kind: e.kind })),
      minimapNests: this.nests.map((n) => ({ x: n.x, z: n.z, alive: n.alive })),
      minimapPickups: this.pickups.slice(0, 24).map((p) => ({ x: p.x, z: p.z, type: p.type })),
      minimapZones: this.worldLayout ? this.worldLayout.zoneSummaries : [],
      minimapRoads: this.worldLayout ? this.worldLayout.roadSummaries : [],
      minimapActiveTarget: activeWp ? { x: activeWp.x, z: activeWp.z } : null,
      arenaRadius: this.arenaRadius,
    });
  }

  private scheduleNextFrame() {
    if (this.disposed) return;
    if (isSoftwareWebGL) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(() => this.loop(performance.now()), 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  }

  private loop = (timestamp: number) => {
    if (this.disposed) return;
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.stepSimulation(dt, timestamp / 1000);

    if (this.composer && !isSoftwareWebGL) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    for (const ready of this.renderWaiters.splice(0)) ready();
    this.scheduleNextFrame();
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.audio.unlock();
    this.keys.add(e.code);

    if (this.mode !== 'playing') return;

    if(e.code==='KeyV'&&!e.repeat){this.toggleCameraView();}
    else if(e.code==='KeyE'&&!e.repeat){this.toggleWatchtower();}
    else if (e.code === 'KeyR') {
      this.startReload();
    } else if (e.code === 'KeyF') {
      this.toggleFlashlight();
    } else if (e.code === 'KeyG' || e.code === 'KeyQ') {
      this.throwGrenade();
    } else if (e.code === 'Space') {
      e.preventDefault();
      if(this.scopeView){if(!e.repeat)this.setScopeFireHeld(true);return;}
      if (this.dashCooldown <= 0&&!this.towerRide) {
        const pStats = computePlayerStats(this.save);
        let dx = 0;
        let dz = 0;
        if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dz -= 1;
        if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dz += 1;
        if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
        if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
        if (dx === 0 && dz === 0) {
          dx = Math.sin(this.playerYaw);
          dz = Math.cos(this.playerYaw);
        } else {
          const l = Math.hypot(dx, dz);
          dx /= l;
          dz /= l;
        }
        this.dashDirX = dx;
        this.dashDirZ = dz;
        this.dashTimer = 0.18;
        this.dashCooldown = pStats.dashCooldown;
        this.audio.playDash();
        this.spawnParticles(this.playerX, this.groundHeightAt(this.playerX, this.playerZ) + 0.5, this.playerZ, '#e2e8f0', 6, 5, 0.2);
      }
    } else if (e.code === 'Digit1') {
      this.selectWeaponBySlot(0);
    } else if (e.code === 'Digit2') {
      this.selectWeaponBySlot(1);
    } else if (e.code === 'Digit3') {
      this.selectWeaponBySlot(2);
    } else if (e.code === 'Digit4') {
      this.selectWeaponBySlot(3);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if(e.code==='Space'&&this.scopeView)this.setScopeFireHeld(false);
  };

  private handleMouseMove = (e: MouseEvent) => {
    const rect = this.container.getBoundingClientRect();
    this.pointerX = e.clientX - rect.left;
    this.pointerY = e.clientY - rect.top;
    if(this.mode==='playing'&&this.scopeView&&e.target===this.renderer.domElement&&!(e as MouseEvent & {sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents)this.scopeView=moveScopeMouse(this.scopeView,e.movementX,e.movementY);
  };

  private handleMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'playing' || (e as MouseEvent & {sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button')) return;
    this.audio.unlock();
    if (e.button === 0) {
      if(this.scopeView){this.setScopeFireHeld(true);return;}
      this.mouseDown = true;
    } else if (e.button === 2) {
      this.throwGrenade();
    }
  };

  private handleMouseUp = (e: MouseEvent) => {
    if (e.button === 0){this.mouseDown=false;if(this.scopeView)this.setScopeFireHeld(false);}
  };

  private handleWheel = (e: WheelEvent) => {
    if(this.mode==='playing'&&this.scopeView){this.scopeZoom(e.deltaY<0?.2:-.2);return;}
    if (this.mode !== 'playing' || this.save.loadout.length <= 1) return;
    const curIdx = Math.max(0, this.save.loadout.indexOf(this.activeWeaponId));
    const dir = e.deltaY > 0 ? 1 : -1;
    const nextIdx = (curIdx + dir + this.save.loadout.length) % this.save.loadout.length;
    this.switchWeapon(this.save.loadout[nextIdx]);
  };

  private handleContextMenu = (e: MouseEvent) => {
    if (this.mode === 'playing') {
      e.preventDefault();
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost();
  };

  public dispose() {
    this.disposed = true;
    for (const ready of this.renderWaiters.splice(0)) ready();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('blur',this.clearInput);
    this.renderer.domElement.removeEventListener('pointerdown',this.handlePinchDown);
    this.renderer.domElement.removeEventListener('pointermove',this.handlePinchMove);
    this.renderer.domElement.removeEventListener('pointerup',this.handlePinchEnd);
    this.renderer.domElement.removeEventListener('pointercancel',this.handlePinchEnd);
    this.resetBunkerAreas();
    for(const e of this.enemies)e.artist?.dispose();
    window.removeEventListener('contextmenu', this.handleContextMenu);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    if (this.realisticChar) {
      this.realisticChar.dispose();
      this.realisticChar = null;
    }

    this.clearSupport();this.clearWatchtowers();this.expeditionCullObjects=[];this.clearEncounter();this.clearBossEffects();this.ruinVisual?.dispose();
    this.psxPopulation?.dispose();this.psxPopulation=null;this.ruinPopulation?.dispose();this.ruinPopulation=null;this.citizenShotTimer=0;
    this.livingCity?.dispose();this.livingCity=null;this.citySites=[];
    this.aftermathHome?.dispose();this.aftermathHome=null;for(const x of this.reactiveScenery??[])x.art.dispose();this.reactiveScenery=[];
    this.rainVisual?.dispose();this.rainVisual=null;
    this.surfaceImpact.dispose();
    this.cinematicScatter.dispose();this.blastVfx?.dispose();this.vistaSky?.dispose();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
