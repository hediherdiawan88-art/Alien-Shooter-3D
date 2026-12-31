// Optional encounters in the fictional Free Roam world, independent of story goals.
import type { Circle, Point } from './survivorAi';
export type EventKind='supply'|'rescue'|'swarm'|'elite'|'blackout';
export const EVENT_LABELS:Record<EventKind,string>={supply:'Kapsul suplai',rescue:'Sinyal penyintas',swarm:'Invasi alien',elite:'Raja langka',blackout:'Sirene malam · Blackout'};
export const EVENT_COLORS:Record<EventKind,string>={supply:'#38bdf8',rescue:'#34d399',swarm:'#fb923c',elite:'#d946ef',blackout:'#f87171'};
export const EVENT_KINDS:EventKind[]=['supply','rescue','swarm','elite'];
export function eventPosition(player:Point,radius:number,obstacles:Circle[],rng=Math.random):Point|null {
 for(let i=0;i<36;i++){
  const a=rng()*Math.PI*2,r=12+rng()*10;
  const p={x:player.x+Math.cos(a)*r,z:player.z+Math.sin(a)*r};
  if(Math.hypot(p.x,p.z)<radius-7&&!obstacles.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<c.radius+4))return p;
 }
 return null;
}
export function nextEventKind(last:EventKind|null,elitePresent:boolean,rng=Math.random,night=false):EventKind{
 const candidates=(night?[...EVENT_KINDS,'blackout' as const]:EVENT_KINDS).filter(k=>k!==last&&(!elitePresent||k!=='elite'));
 return candidates[Math.min(candidates.length-1,Math.floor(rng()*candidates.length))];
}
export function eventStatus(kind:EventKind,age:number,near:boolean,remaining:number):'wait'|'complete'|'expired'{
 if(age>=65)return 'expired';
 if(kind==='supply')return age>=2.5&&near?'complete':'wait';
 if(kind==='rescue')return near&&remaining===0?'complete':'wait';
 return remaining===0?'complete':'wait';
}
export function bossPhaseColor(phase:number){return phase===3?'#e879f9':phase===2?'#fb923c':'#ff3377'}
