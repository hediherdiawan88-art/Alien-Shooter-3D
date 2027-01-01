import { isExpedition, EXPEDITION_ENTRY, canStartExpedition } from './expedition';
import type { BiomePalette, MissionDef, MissionResult, SaveData } from './types';

// Chapter two uses the existing authored connected-world engine and three
// phase alien boss. Maps and rewards are fictional and fully offline.
const industrial: BiomePalette = {
  skyTop:'#101827',skyHorizon:'#554c47',fogColor:'#383f48',fogDensity:.012,
  groundBase:'#43494c',groundSecondary:'#272e36',groundAccent:'#84633c',rockColor:'#383736',
  sunColor:'#ffe0ab',sunIntensity:1.95,sunPosition:[28,32,-18],hemiSky:'#759cbb',
  hemiGround:'#383633',hemiIntensity:1.1,rimColor:'#ffce63',rimIntensity:1.15,
  beaconColor:'#fbbf24',ambientDustColor:'#b4aaa2',exposure:1.16,
};
const woods: BiomePalette = {
  skyTop:'#081d17',skyHorizon:'#395851',fogColor:'#233f35',fogDensity:.017,
  groundBase:'#3f5040',groundSecondary:'#28362d',groundAccent:'#637c46',rockColor:'#25362e',
  sunColor:'#dce9b4',sunIntensity:1.9,sunPosition:[-26,32,20],hemiSky:'#5f9e82',hemiGround:'#2a342a',
  hemiIntensity:1.08,rimColor:'#89f0b0',rimIntensity:1.2,beaconColor:'#4ade80',
  ambientDustColor:'#85caa2',exposure:1.18,
};
const station: BiomePalette = {
  skyTop:'#111323',skyHorizon:'#464659',fogColor:'#303949',fogDensity:.014,
  groundBase:'#454a51',groundSecondary:'#252b35',groundAccent:'#5b6981',rockColor:'#343b47',
  sunColor:'#d2e5ff',sunIntensity:1.58,sunPosition:[22,30,-25],hemiSky:'#8ba5c7',hemiGround:'#313442',
  hemiIntensity:1.03,rimColor:'#72d8ff',rimIntensity:1.35,beaconColor:'#60a5fa',
  ambientDustColor:'#bacde0',exposure:1.2,
};
const hive: BiomePalette = {
  skyTop:'#130d25',skyHorizon:'#583150',fogColor:'#332344',fogDensity:.013,
  groundBase:'#342d40',groundSecondary:'#231c30',groundAccent:'#874983',rockColor:'#272132',
  sunColor:'#f4c8ff',sunIntensity:1.94,sunPosition:[24,34,18],hemiSky:'#936bd6',hemiGround:'#342540',
  hemiIntensity:1.08,rimColor:'#ff79c6',rimIntensity:1.4,beaconColor:'#f472b6',
  ambientDustColor:'#d5b6f1',exposure:1.19,emissiveFloorColor:'#d946ef',
};
export const AFTERMATH_MISSIONS: MissionDef[] = [
  {id:'m7-industrial',number:'06',title:'Kota Industri Nox',subtitle:'Aftermath I · Sinyal Darurat',
   type:'campaign',biome:'refinery',difficulty:'Berat',
   description:'Sesudah Matriarch tumbang, sinyal korban selamat muncul dari distrik pabrik. Jejak energi asing mengarah ke hutan di pinggir kota.',
   objective:'Amankan 4 pos distrik & 3 gelombang alien mutasi',rewardCredits:1350,arenaRadius:83,terrainHeightAmp:.48,
   waves:[{counts:{crawler:10,stalker:6,spitter:3},spawnInterval:.78},
    {counts:{crawler:14,stalker:7,spitter:4,brute:1},spawnInterval:.68},
    {counts:{crawler:12,stalker:10,spitter:6,brute:2},spawnInterval:.59}],palette:industrial},
  {id:'m8-infected-woods',number:'07',title:'Hutan Mutasi Vertigreen',subtitle:'Aftermath II · Jejak Infeksi',
   type:'campaign',biome:'outpost',difficulty:'Ekstrem',
   description:'Kabut hijau menelan pohon-pohon di sekitar pusat anomali. Temukan empat pemancar penyintas dan sumber denyut yang memanggil kawanan baru.',
   objective:'Temukan 4 pos hutan & tuntaskan 4 gelombang',rewardCredits:1550,arenaRadius:88,terrainHeightAmp:1.25,
   waves:[{counts:{crawler:12,stalker:7,spitter:3,brute:1},spawnInterval:.76},
    {counts:{stalker:10,spitter:5,crawler:10,brute:2},spawnInterval:.65},
    {counts:{crawler:14,stalker:8,spitter:6,brute:2},spawnInterval:.61},
    {counts:{crawler:12,stalker:10,spitter:8,brute:3},spawnInterval:.57}],palette:woods},
  {id:'m9-abandoned-station',number:'08',title:'Stasiun Hantu E-17',subtitle:'Aftermath III · Arsip Hilang',
   type:'campaign',biome:'wasteland',difficulty:'Ekstrem',
   description:'Peta dari hutan membawa tim ke stasiun transportasi terbengkalai. Sebuah fasilitas penelitian masih mengirimkan kode pemeriksaan, seakan menunggu seseorang.',
   objective:'Aktifkan 4 pos transit & bertahan menghadapi 4 gelombang',rewardCredits:1850,arenaRadius:82,terrainHeightAmp:.24,
   waves:[{counts:{crawler:10,stalker:10,spitter:4,brute:1},spawnInterval:.74},
    {counts:{crawler:12,stalker:10,spitter:6,brute:2},spawnInterval:.65},
    {counts:{crawler:14,stalker:9,spitter:8,brute:3},spawnInterval:.58},
    {counts:{crawler:15,stalker:10,spitter:9,brute:4},spawnInterval:.53}],palette:station},
  {id:'m10-legendary',number:'BOS',title:'Apex Warden',subtitle:'Aftermath Final · Sarang Resonansi',
   type:'boss',biome:'volcanic',difficulty:'Ekstrem',
   description:'Matriarch bukan yang terakhir. Warden menjaga inti resonansi yang membangunkan mutasi baru. Putuskan koneksinya dan pulangkan tim.',
   objective:'Kalahkan Apex Warden dan tuntaskan Bab Aftermath',rewardCredits:2800,arenaRadius:38,terrainHeightAmp:.38,
   waves:[{counts:{crawler:5,stalker:3},spawnInterval:.95,hasBoss:true}],palette:hive},
  {id:'m11-glass-wraith',number:'L1',title:'Glass Wraith',subtitle:'Legendaris · Anomali Kristal',
   type:'boss',biome:'canyon',difficulty:'Ekstrem',
   description:'Anomali kristal menjelma menjadi sumber energi bergerak. Tantangan legendaris opsional setelah cerita utama selesai.',
   objective:'Tuntaskan tantangan Glass Wraith',rewardCredits:3400,arenaRadius:39,terrainHeightAmp:.22,
   waves:[{counts:{crawler:4,spitter:4},spawnInterval:.9,hasBoss:true}],
   palette:{...hive,skyTop:'#07162e',skyHorizon:'#1d486a',fogColor:'#143251',groundBase:'#253d55',groundSecondary:'#162a41',groundAccent:'#4387a1',rockColor:'#1f3447',rimColor:'#74d6ff',beaconColor:'#38bdf8',emissiveFloorColor:'#22d3ee'}},
  {id:'m12-null-behemoth',number:'L2',title:'Null Behemoth',subtitle:'Legendaris · Gerbang Kosong',
   type:'boss',biome:'volcanic',difficulty:'Ekstrem',
   description:'Di bawah debu suram, raja anomali terakhir bangkit. Hanya tim veteran berani menantang arena legendaris ini.',
   objective:'Kalahkan Null Behemoth dan raih relik langka',rewardCredits:4200,arenaRadius:42,terrainHeightAmp:.38,
   waves:[{counts:{stalker:5,brute:2,crawler:4},spawnInterval:1.05,hasBoss:true}],
   palette:{...hive,skyTop:'#140e0a',skyHorizon:'#774b29',fogColor:'#412b1e',groundBase:'#54413b',groundSecondary:'#34231f',groundAccent:'#9c6b39',rockColor:'#342727',rimColor:'#ff9f59',beaconColor:'#fb923c',emissiveFloorColor:'#ff7900'}},
];

export const AFTERMATH_STORY_IDS=['m7-industrial','m8-infected-woods','m9-abandoned-station','m10-legendary'] as const;
export const AFTERMATH_LEGENDARY_IDS=['m11-glass-wraith','m12-null-behemoth'] as const;
const allAftermath = new Set(AFTERMATH_MISSIONS.map(m=>m.id));
export const isAftermathMission = (id:string)=>allAftermath.has(id);
export const MAX_NG_PLUS=8;
export type RareRelicId='ember-core'|'field-prism'|'swift-coil'|'reactor-heart';
export const RARE_RELICS:Record<RareRelicId,{name:string;description:string;hp:number;shield:number;speed:number}>={
 'ember-core':{name:'Ember Core',description:'+8 HP permanen',hp:8,shield:0,speed:0},
 'field-prism':{name:'Field Prism',description:'+8 Perisai permanen',hp:0,shield:8,speed:0},
 'swift-coil':{name:'Swift Coil',description:'+3% Kecepatan gerak',hp:0,shield:0,speed:.03},
 'reactor-heart':{name:'Reactor Heart',description:'+10 HP & +10 Perisai',hp:10,shield:10,speed:0},
};
const relicIds=Object.keys(RARE_RELICS) as RareRelicId[];
const dailyKinds=['kills','score','nests','wins'] as const;
type DailyKind=typeof dailyKinds[number];
export interface DailyGoal {date:string;kind:DailyKind;target:number;reward:number;progress:number;claimed:boolean}
export interface AftermathState {cycle:number;cycleWins:string[];relics:RareRelicId[];daily:DailyGoal|null;wins:number}
export const DEFAULT_AFTER_MATH:AftermathState={cycle:0,cycleWins:[],relics:[],daily:null,wins:0};
type StorySave=SaveData & {aftermath?:AftermathState};
const finiteInt=(n:unknown,max=100000000)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(max,Math.floor(n))):0;
function hash(s:string){let x=2166136261;for(let i=0;i<s.length;i++)x=Math.imul(x^s.charCodeAt(i),16777619);return x>>>0}
export function localDateKey(d=new Date()){
 const y=d.getFullYear(),m=d.getMonth()+1,day=d.getDate();
 if(!Number.isFinite(y)||y<1970||y>9999)return '1970-01-01';
 return [y,String(m).padStart(2,'0'),String(day).padStart(2,'0')].join('-');
}
const isDateKey=(key:unknown):key is string=>typeof key==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(key)&&Number.isFinite(Date.parse(key))&&new Date(Date.parse(key)).toISOString().slice(0,10)===key;
export function makeDailyGoal(date:string):DailyGoal{
 const h=hash(date);
 const kind=dailyKinds[h%dailyKinds.length],variant=(h>>>4)%3;
 const targets:Record<DailyKind,number[]>={kills:[45,60,75],score:[3500,4500,5500],nests:[3,4,5],wins:[1,2,3]};
 const target=targets[kind][variant];
 return {date,kind,target,reward:450+variant*150,progress:0,claimed:false};
}
export function normalizeAftermath(raw:unknown):AftermathState{
 const o=raw&&typeof raw==='object'?raw as Partial<AftermathState>:{};
 let daily:DailyGoal|null=null;
 if(o.daily&&isDateKey(o.daily.date)){const expected=makeDailyGoal(o.daily.date);daily={...expected,progress:finiteInt(o.daily.progress,expected.target),claimed:o.daily.claimed===true&&finiteInt(o.daily.progress,expected.target)>=expected.target};}
 return {cycle:finiteInt(o.cycle,MAX_NG_PLUS),wins:finiteInt(o.wins),
  cycleWins:Array.isArray(o.cycleWins)?[...new Set(o.cycleWins.filter(id=>typeof id==='string'&&(AFTERMATH_STORY_IDS as readonly string[]).includes(id)))]:[],
  relics:Array.isArray(o.relics)?[...new Set(o.relics.filter(id=>relicIds.includes(id)))]:[],daily};
}
export function dailyGoalForSave(save:StorySave,now=new Date()):DailyGoal{
 const state=normalizeAftermath(save.aftermath),date=localDateKey(now);
 // Do not create a new claim when a device clock is rolled backward.
 return state.daily&&state.daily.date>=date?{...state.daily}:makeDailyGoal(date);
}
export function dailyGoalLabel(goal:DailyGoal){
 return {kills:'Eliminasi alien',score:'Kumpulkan skor',nests:'Bersihkan sarang Free Roam',wins:'Menangkan misi'}[goal.kind];
}
export function canStartMission(save:Pick<SaveData,'completedMissions'>,id:string):boolean{
 if(isExpedition(id))return id===EXPEDITION_ENTRY&&canStartExpedition(save);
 const idx=(AFTERMATH_STORY_IDS as readonly string[]).indexOf(id);
 if(idx===0)return save.completedMissions.includes('m5-boss');
 if(idx>0)return save.completedMissions.includes(AFTERMATH_STORY_IDS[idx-1]);
 if((AFTERMATH_LEGENDARY_IDS as readonly string[]).includes(id))return save.completedMissions.includes('m10-legendary');
 return true; // old missions and Free Roam stay accessible exactly as before.
}
export function missionLockName(save:Pick<SaveData,'completedMissions'>,id:string):string|null{
 if(canStartMission(save,id))return null;
 if(isExpedition(id))return id===EXPEDITION_ENTRY?'semua misi kampanye dan bos':'Ekspedisi';
 const idx=(AFTERMATH_STORY_IDS as readonly string[]).indexOf(id);
 return idx===0?'Matriarch Leviathan':idx>0?AFTERMATH_MISSIONS[idx-1].title:'Apex Warden';
}
export function canBeginNewGamePlus(save:StorySave){
 const s=normalizeAftermath(save.aftermath);
 if(s.cycle>=MAX_NG_PLUS||!save.completedMissions.includes('m10-legendary'))return false;
 return s.cycle===0||AFTERMATH_STORY_IDS.every(id=>s.cycleWins.includes(id));
}
export function beginNewGamePlus<T extends StorySave>(save:T):T{
 if(!canBeginNewGamePlus(save))return save;
 const s=normalizeAftermath(save.aftermath);
 return {...save,aftermath:{...s,cycle:s.cycle+1,cycleWins:[]}};
}
export function relicBonuses(raw:unknown){
 return normalizeAftermath(raw).relics.reduce((sum,id)=>({hp:sum.hp+RARE_RELICS[id].hp,shield:sum.shield+RARE_RELICS[id].shield,speed:sum.speed+RARE_RELICS[id].speed}),{hp:0,shield:0,speed:0});
}
export function afterMathDifficulty(save:StorySave,missionId:string):number{
 const cycle=normalizeAftermath(save.aftermath).cycle;
 const bossMultiplier:Record<string,number>={'m10-legendary':1.38,'m11-glass-wraith':1.66,'m12-null-behemoth':2.05};
 const base=bossMultiplier[missionId]??1;
 return base*(1+cycle*.18);
}
export function bossNameForMission(id:string):string {
 return AFTERMATH_MISSIONS.find(m=>m.id===id&&m.type==='boss')?.title??'Matriarch Leviathan';
}
export function applyAftermathResult<T extends StorySave>(save:T,result:MissionResult,now=new Date()):T{
 const state=normalizeAftermath(save.aftermath);
 let extraCredit=0;
 const daily=dailyGoalForSave(save,now);
 if(!daily.claimed){
  const earned=daily.kind==='kills'?finiteInt(result.kills):daily.kind==='score'?finiteInt(result.score):
    daily.kind==='nests'?(result.isFreeRoam?finiteInt(result.nestsDestroyed):0):result.victory?1:0;
  daily.progress=Math.min(daily.target,daily.progress+earned);
  if(daily.progress>=daily.target){daily.claimed=true;extraCredit+=daily.reward;}
 }
 if(result.victory&&!result.isFreeRoam&&isAftermathMission(result.missionId)){
  state.wins=Math.min(100000000,state.wins+1);
  if((AFTERMATH_STORY_IDS as readonly string[]).includes(result.missionId)&&!state.cycleWins.includes(result.missionId))state.cycleWins.push(result.missionId);
  const preferred:Partial<Record<string,RareRelicId>>={'m10-legendary':'reactor-heart','m11-glass-wraith':'field-prism','m12-null-behemoth':'ember-core'};
  const guaranteed=preferred[result.missionId];
  if(guaranteed&&!state.relics.includes(guaranteed))state.relics.push(guaranteed);
  else if(hash(result.missionId+':'+state.wins)%4===0){
    const available=relicIds.filter(id=>id!=='reactor-heart'&&!state.relics.includes(id));
    if(available.length)state.relics.push(available[hash(result.missionId+' loot '+state.wins)%available.length]);
  }
 }
 return {...save,credits:save.credits+extraCredit,aftermath:{...state,daily}};
}

// Theme the shared connected map without moving its mission gates or roads.
// Use smaller/similarly sized existing authored props, then add a small
// deterministic set of roadside props after checking all clearance constraints.
import type { GeneratedWorld, PropPlacement } from './worldGen';
import type { ZoneId } from './types';
const THEME_ZONES:Record<string,Record<ZoneId,string>>={
 'm7-industrial':{field:'Pelataran Nox',warehouse:'Pabrik Baja',forest:'Sabuk Hijau Terbengkalai',city:'Blok Industri Nox',vehicles:'Depo Pengangkutan'},
 'm8-infected-woods':{field:'Pos Peneliti Hutan',warehouse:'Gudang Terinfeksi',forest:'Kanopi Vertigreen',city:'Permukiman Kosong',vehicles:'Kendaraan Terlantar'},
 'm9-abandoned-station':{field:'Plaza Transit E-17',warehouse:'Gudang Peron',forest:'Jalur Rel Terbengkalai',city:'Terminal E-17',vehicles:'Parkir & Depo'},
};
export function styleAftermathWorld(layout:GeneratedWorld,missionId:string):GeneratedWorld{
 const theme=THEME_ZONES[missionId]; if(!theme)return layout;
 for(const z of layout.zones)z.name=theme[z.id];
 for(const w of layout.waypoints)w.name=theme[w.zoneId];
 for(const z of layout.zoneSummaries)z.name=theme[z.id];
 const forest=layout.zones.find(z=>z.id==='forest')!,city=layout.zones.find(z=>z.id==='city')!,warehouse=layout.zones.find(z=>z.id==='warehouse')!;
 const near=(p:{x:number;z:number},z:{x:number;z:number;radius:number})=>Math.hypot(p.x-z.x,p.z-z.z)<z.radius+4;
 for(const [i,p] of layout.props.entries()){
  if(missionId==='m7-industrial'&&near(p,city)&&p.kind==='car_sedan'&&i%2===0){p.kind='barricade';p.scale=1;p.colliderRadius=Math.min(p.colliderRadius,1.5);}
  if(missionId==='m8-infected-woods'&&near(p,forest)&&(p.kind==='rock'||p.kind==='tree_pine'||p.kind==='car_sedan')&&i%3!==0){p.kind='tree_dead';p.scale=Math.min(1.35,p.scale);p.colliderRadius=Math.min(p.colliderRadius,1.1);}
  if(missionId==='m9-abandoned-station'&&near(p,city)&&p.kind==='building'){p.variant=2;}
 }
 if(missionId==='m8-infected-woods')for(const [i,b] of layout.breakables.entries())if(near(b,forest)&&i%3===0)b.kind='bio_pod';
 let rngState=(layout.seed^hash(missionId))>>>0;
 const rand=()=>{rngState=(Math.imul(rngState,1664525)+1013904223)>>>0;return rngState/4294967296};
 const distSegment=(x:number,z:number,a:number,b:number,c:number,d:number)=>{
  const dx=c-a,dz=d-b,k=Math.max(.001,dx*dx+dz*dz);
  const f=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/k));return Math.hypot(x-a-f*dx,z-b-f*dz);
 };
 const origin=missionId==='m8-infected-woods'?forest:missionId==='m7-industrial'?warehouse:city;
 const budget=missionId==='m8-infected-woods'?14:10;
 let added=0;
 for(let i=0;i<100&&added<budget;i++){
  const a=rand()*Math.PI*2,d=9+rand()*14,x=origin.x+Math.cos(a)*d,z=origin.z+Math.sin(a)*d;
  const kind:PropPlacement['kind']=missionId==='m8-infected-woods'?'tree_dead':missionId==='m7-industrial'?(i%2===0?'crate':'barricade'):'streetlamp';
  const r=kind==='tree_dead'?1.1:kind==='streetlamp'?.65:1.5;
  if(Math.hypot(x,z)>layout.arenaRadius-5||Math.hypot(x,z)<9)continue;
  if(layout.waypoints.some(w=>Math.hypot(x-w.x,z-w.z)<Math.max(7,r+5)))continue;
  if(layout.roads.some(road=>distSegment(x,z,road.ax,road.az,road.bx,road.bz)<4.4))continue;
  if(layout.props.some(p=>Math.hypot(x-p.x,z-p.z)<p.colliderRadius+r+1.2))continue;
  if(layout.breakables.some(b=>Math.hypot(x-b.x,z-b.z)<r+2))continue;
  layout.props.push({x,z,rotY:a,scale:1,kind,variant:i%3,colliderRadius:r});added++;
 }
 return layout;
}
