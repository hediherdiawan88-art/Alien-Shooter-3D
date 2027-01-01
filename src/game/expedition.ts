// AFTER THE FALL: fictional connected expedition. No internet or new assets required.
import type { BiomePalette, MissionDef, SaveData } from './types';
import type { GeneratedWorld } from './worldGen';

const ash: BiomePalette = {
 skyTop:'#151821',skyHorizon:'#65534c',fogColor:'#4e4b4d',fogDensity:.014,
 groundBase:'#464444',groundSecondary:'#292d33',groundAccent:'#77564b',rockColor:'#383337',
 sunColor:'#ffd4a0',sunIntensity:1.73,sunPosition:[26,32,-18],
 hemiSky:'#8e9eb1',hemiGround:'#353030',hemiIntensity:1.05,rimColor:'#ffad71',
 rimIntensity:1.35,beaconColor:'#f59e0b',ambientDustColor:'#b9a59a',exposure:1.13,
};
export const EXPEDITION_IDS = ['ex-ash-city','ex-burnt-forest','ex-iron-grave','ex-zero-horizon'] as const;
export type ExpeditionId=typeof EXPEDITION_IDS[number];
export const EXPEDITION_ENTRY:ExpeditionId=EXPEDITION_IDS[0];
export const EXPEDITION_SIZE=EXPEDITION_IDS.length;
export const EXPEDITION_NESTS=4;
export const EXPEDITION_KING='Raja Terminus';
export const EXPEDITION_TITLES=['Kota Abu','Hutan Hangus','Kuburan Industri','Horizon Nol'] as const;
const make=(index:number,biome:MissionDef['biome'],palette:BiomePalette,description:string,radius:number):MissionDef=>({
 id:EXPEDITION_IDS[index],number:'X'+(index+1),title:EXPEDITION_TITLES[index],subtitle:'After the Fall · Sektor '+(index+1),
 type:'freeroam',biome,difficulty:index===0?'Bebas':'Ekstrem',description,
 objective:'Jelajahi bebas dan bersihkan sarang'+(index===3?' · Bersihkan semua 16 sarang lalu hadapi Raja Terminus':''),
 rewardCredits:0,arenaRadius:radius,terrainHeightAmp:index===1?1.25:index===3?.85:.46,
 waves:[],nestCount:EXPEDITION_NESTS,palette,
});
export const EXPEDITION_MISSIONS:MissionDef[]=[
 make(0,'wasteland',ash,'Kota setelah kehancuran. Jalan yang patah, kendaraan rusak, penyintas dan gelombang abu.',87),
 make(1,'outpost',{...ash,skyTop:'#171b19',skyHorizon:'#70583f',fogColor:'#423c32',fogDensity:.017,groundBase:'#49483b',groundSecondary:'#292d23',groundAccent:'#816541',rockColor:'#383a31',sunColor:'#ffc37d',hemiSky:'#889b86',rimColor:'#ff873d',ambientDustColor:'#d0a078',beaconColor:'#fb923c'},'Hutan terbakar, pepohonan mati dan makhluk mutan bersembunyi di balik kabut.',91),
 make(2,'refinery',{...ash,skyTop:'#101725',skyHorizon:'#554e46',fogColor:'#313c43',fogDensity:.015,groundBase:'#42464b',groundSecondary:'#242a34',groundAccent:'#74594b',rockColor:'#33323b',sunColor:'#ffdab0',sunIntensity:1.42,hemiSky:'#6f9eba',rimColor:'#75c9ff',beaconColor:'#60a5fa',ambientDustColor:'#9eaeb8'},'Pabrik runtuh, kendaraan tempur terbengkalai dan pemancar asing berkedip di antara baja berkarat.',94),
 make(3,'volcanic',{...ash,skyTop:'#160b18',skyHorizon:'#7a382e',fogColor:'#44242c',fogDensity:.017,groundBase:'#48313b',groundSecondary:'#261c27',groundAccent:'#8f4033',rockColor:'#30222a',sunColor:'#ff9e78',sunIntensity:1.45,hemiSky:'#b87894',rimColor:'#fb7185',rimIntensity:1.8,beaconColor:'#f43f5e',ambientDustColor:'#f2a58b',exposure:1.2,emissiveFloorColor:'#ff532a'},'Pusat kehancuran. Sisa dunia terbakar dalam cahaya merah. Raja Terminus menunggu setelah sarang terakhir jatuh.',96),
];
export const expeditionIndex=(id:string)=>EXPEDITION_IDS.indexOf(id as ExpeditionId);
export const isExpedition=(id:string)=>expeditionIndex(id)>=0;
export function canStartExpedition(save:Pick<SaveData,'completedMissions'>){
 return save.completedMissions.includes('m10-legendary');
}
export type ExpeditionDirection='back'|'forward';
export interface ExpeditionRun{
 seed:number;index:number;visited:number[];cleared:number[][];broken:number[][];barrels:number[][];kingDefeated:boolean;
}
export function beginExpedition(seed:number):ExpeditionRun {
 return {seed:Math.max(1,seed>>>0),index:0,visited:[0],cleared:EXPEDITION_IDS.map(()=>[]),broken:EXPEDITION_IDS.map(()=>[]),barrels:EXPEDITION_IDS.map(()=>[]),kingDefeated:false};
}
export function expeditionSeed(run:ExpeditionRun,index=run.index){
 return (Math.imul(run.seed^((index+1)*0x9e3779b9),1664525)+1013904223)>>>0;
}
export function sectorCleared(run:ExpeditionRun,index=run.index){
 return run.cleared[index].length>=EXPEDITION_NESTS;
}
export function markNest(run:ExpeditionRun,index:number){
 if(Number.isInteger(index)&&index>=0&&index<EXPEDITION_NESTS&&!run.cleared[run.index].includes(index))run.cleared[run.index].push(index);
}
export function markScenery(run:ExpeditionRun,kind:'broken'|'barrels',index:number){
 if(Number.isInteger(index)&&index>=0&&!run[kind][run.index].includes(index))run[kind][run.index].push(index);
}
export function nextExpeditionIndex(run:ExpeditionRun,dir:ExpeditionDirection):number|null{
 if(dir==='back')return run.index>0?run.index-1:null;
 return run.index<EXPEDITION_SIZE-1?run.index+1:null;
}
export function visitExpeditionSector(run:ExpeditionRun,dir:ExpeditionDirection):boolean{
 const next=nextExpeditionIndex(run,dir);if(next===null)return false;run.index=next;if(!run.visited.includes(next))run.visited.push(next);return true;
}
export function expeditionNestsCleared(run:ExpeditionRun){return run.cleared.reduce((n,a)=>n+a.length,0);}
export function expeditionFinished(run:ExpeditionRun){return run.kingDefeated&&expeditionNestsCleared(run)===EXPEDITION_NESTS*EXPEDITION_SIZE;}
export interface ExpeditionProgress{runs:number;successful:number;bestNests:number;furthest:number;bestSurvivalSeconds:number;bestScore:number}
const bounded=(raw:unknown,max:number)=>typeof raw==='number'&&Number.isFinite(raw)?Math.min(max,Math.max(0,Math.floor(raw))):0;
export function normalizeExpedition(raw:unknown):ExpeditionProgress{
 const r=raw&&typeof raw==='object'?raw as Partial<ExpeditionProgress>:{};
 const runs=bounded(r.runs,1e6);
 return {runs,successful:Math.min(runs,bounded(r.successful,1e6)),bestNests:bounded(r.bestNests,EXPEDITION_SIZE*EXPEDITION_NESTS),
 furthest:bounded(r.furthest,EXPEDITION_SIZE),bestSurvivalSeconds:bounded(r.bestSurvivalSeconds,86400*30),bestScore:bounded(r.bestScore,1e9)};
}
export interface ExpeditionResult{visited:number;furthest:number;nests:number;kingDefeated:boolean;completed:boolean}
export function expeditionResult(run:ExpeditionRun):ExpeditionResult{
 return {visited:run.visited.length,furthest:Math.max(...run.visited)+1,nests:expeditionNestsCleared(run),kingDefeated:run.kingDefeated,completed:expeditionFinished(run)};
}
export function applyExpeditionResult(save:SaveData,result:import('./types').MissionResult):SaveData{
 if(!result.expedition)return save;
 const r=result.expedition,p=normalizeExpedition(save.expedition);
 return {...save,expedition:normalizeExpedition({runs:p.runs+1,successful:p.successful+(result.victory&&r.completed?1:0),bestNests:Math.max(p.bestNests,r.nests),furthest:Math.max(p.furthest,r.furthest),bestSurvivalSeconds:Math.max(p.bestSurvivalSeconds,result.elapsedTime),bestScore:Math.max(p.bestScore,result.score)})};
}
// Time and geographic pressure increase for one continuous run, capped to
// preserve mobile performance. New spawns get stronger, but player control stays unchanged.
export function expeditionPressure(elapsed:number,index:number,clears:number){
 const seconds=Math.max(0,Number.isFinite(elapsed)?elapsed:0);
 const minutes=Math.min(120,seconds/60),depth=bounded(index,EXPEDITION_SIZE-1),veteran=bounded(clears,8);
 const heat=Math.min(10,1+Math.floor(minutes/2)+depth+Math.floor(veteran/2));
 return {heat,hp:Math.min(4.5,1+depth*.22+minutes*.045+veteran*.05),damage:Math.min(2.1,1+depth*.12+minutes*.02+veteran*.025),
 pace:Math.min(1.25,1+depth*.035+minutes*.006),spawnInterval:Math.max(.9,3.2-depth*.31-minutes*.065),
 maxEnemies:Math.min(30,22+depth*2+Math.floor(minutes/5)),bruteChance:Math.min(.36,.035+depth*.045+minutes*.009)};
}
export interface ExpeditionGate{direction:ExpeditionDirection;x:number;z:number;name:string}
export function expeditionGates(index:number,radius:number):ExpeditionGate[]{
 const out:ExpeditionGate[]=[];const z=radius-10;
 if(index>0)out.push({direction:'back',x:0,z,name:EXPEDITION_TITLES[index-1]});
 if(index<EXPEDITION_SIZE-1)out.push({direction:'forward',x:0,z:-z,name:EXPEDITION_TITLES[index+1]});
 return out;
}
const segmentDist=(x:number,z:number,ax:number,az:number,bx:number,bz:number)=>{
 const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(x-ax-t*dx,z-az-t*dz);
};
// Actual existing terrain/artist props adapted to a devastated world.
// Extend roads through the gate and reserve a clear arrival corridor, rather than
// adding obstructions. Existing mission objective coordinates never move.
export function styleExpeditionWorld(layout:GeneratedWorld,index:number){
 const region=EXPEDITION_TITLES[index];
 const zoneNames={field:'Pos '+region,warehouse:'Gudang Runtuh',forest:'Pohon Hangus',city:'Distrik Reruntuhan',vehicles:'Bangkai Kendaraan'};
 for(const z of layout.zones)z.name=zoneNames[z.id];
 for(const z of layout.zoneSummaries)z.name=zoneNames[z.id];
 for(const w of layout.waypoints)w.name=zoneNames[w.zoneId];
 for(const [i,p] of layout.props.entries()){
  if(p.kind==='tree_pine'&&(index>0||i%3!==0)){p.kind='tree_dead';p.scale=Math.min(p.scale,1.6);p.colliderRadius=Math.min(p.colliderRadius,1.25);}
  if(p.kind==='building')p.variant=2;
  if(p.kind==='car_sedan')p.variant=0; // existing authored wreck model
 }
 const gates=expeditionGates(index,layout.arenaRadius);
 for(const g of gates){
  const nearest=layout.zones.filter(z=>z.id!=='field').sort((a,b)=>Math.hypot(a.x-g.x,a.z-g.z)-Math.hypot(b.x-g.x,b.z-g.z))[0];
  if(!nearest)continue;
  const road={from:nearest.id,to:nearest.id,ax:nearest.x,az:nearest.z,bx:g.x,bz:g.z,isMainRoute:true};
  layout.roads.push(road);layout.roadSummaries.push({ax:road.ax,az:road.az,bx:road.bx,bz:road.bz,isMainRoute:true});
  layout.props=layout.props.filter(p=>segmentDist(p.x,p.z,road.ax,road.az,road.bx,road.bz)>p.colliderRadius+3.8&&Math.hypot(p.x-g.x,p.z-g.z)>p.colliderRadius+5.3);
  layout.breakables=layout.breakables.filter(p=>segmentDist(p.x,p.z,road.ax,road.az,road.bx,road.bz)>3.2&&Math.hypot(p.x-g.x,p.z-g.z)>5.8);
 }
 return layout;
}
