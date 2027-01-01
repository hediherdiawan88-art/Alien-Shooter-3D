import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Crosshair, Footprints, Minus, Plus } from 'lucide-react';
import './mobile-controls.css';

type StickChange=(x:number,z:number,held:boolean)=>void;
function Stick({label,onChange,aim=false}:{label:string;onChange:StickChange;aim?:boolean}) {
 const id=useRef<number|null>(null);
 const [position,setPosition]=useState({x:0,z:0});
 const callback=useRef(onChange); callback.current=onChange;
 useEffect(()=>()=>callback.current(0,0,false),[]);
 function update(e:ReactPointerEvent<HTMLDivElement>){
   const box=e.currentTarget.getBoundingClientRect(),r=Math.max(1,box.width*.32);
   let x=(e.clientX-box.left-box.width/2)/r,z=(e.clientY-box.top-box.height/2)/r;
   const len=Math.hypot(x,z); if(len>1){x/=len;z/=len}
   if(Math.hypot(x,z)<.10){x=0;z=0}
   setPosition({x:x*r,z:z*r});callback.current(x,z,true);
 }
 function end(e:ReactPointerEvent<HTMLDivElement>){
   if(id.current!==e.pointerId)return;
   id.current=null;setPosition({x:0,z:0});callback.current(0,0,false);
 }
 return <div className={'sector-stick '+(aim?'sector-stick-aim':'')} aria-label={label} role="group"
   onPointerDown={e=>{if(id.current!==null)return;e.preventDefault();e.stopPropagation();id.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);update(e)}}
   onPointerMove={e=>{if(id.current===e.pointerId){e.preventDefault();update(e)}}}
   onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
   <div className="sector-stick-guide">{aim?<Crosshair size={18}/>:<Footprints size={18}/>}</div>
   <div className="sector-stick-knob" style={{transform:`translate(${position.x}px,${position.z}px)`}} />
   <span className="sector-stick-label">{label}</span>
 </div>
}
// Original HUD glyphs, drawn as readably small arcade symbols rather than text.
function ReloadGlyph({active}:{active:boolean}) {
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
   <g className={active?'sector-action-reload-orbit':''}>
     <path d="M20 9a8.2 8.2 0 0 0-14-4.6L3.8 7M4 15a8.2 8.2 0 0 0 14 4.6l2.2-2.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
     <path d="M4 2.8V7h4.2M20 21.2V17h-4.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
   </g>
   <rect x="10" y="8" width="4" height="8" rx="1" fill="currentColor" opacity=".92"/>
   <path d="M11 10h2M11 12h2M11 14h2" stroke="#1a2633" strokeWidth=".8"/>
 </svg>
}
function DashGlyph() {
 return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
   <path d="m9 6 6 6-6 6m6-12 6 6-6 6" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
   <path d="M3 8h5M1.5 12h6M3 16h5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity=".65"/>
 </svg>
}

// Keep the pointer captured while cooling/reloading; a disabled DOM button
// would swallow pointer release or subsequent presses.
function ScopeFireButton({ready,onTap,onHeld}:{ready:boolean;onTap?:()=>void;onHeld?:(held:boolean,cancel?:boolean)=>void}){
 const active=useRef<number|null>(null),callback=useRef(onHeld);callback.current=onHeld;
 const [pressed,setPressed]=useState(false);
 function release(e:ReactPointerEvent<HTMLButtonElement>,cancel=false){
   if(active.current!==e.pointerId)return;
   active.current=null;setPressed(false);callback.current?.(false,cancel);
 }
 useEffect(()=>()=>{active.current=null;callback.current?.(false,true);},[]);
 return <button className={'sector-scope-fire '+(pressed?'sector-scope-fire-held ':'')+(ready?'':'sector-scope-fire-cooling')} type="button"
   aria-label="Tembak" aria-pressed={pressed} title="Ketuk atau tahan untuk menembak"
   onPointerDown={e=>{if(e.button!==0||active.current!==null)return;e.preventDefault();e.stopPropagation();active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);setPressed(true);callback.current?.(true);}}
   onPointerUp={e=>release(e)} onPointerCancel={e=>release(e,true)} onLostPointerCapture={e=>release(e,true)}
   onClick={e=>{if(e.detail===0)onTap?.();}}><Crosshair size={28}/><span>FIRE</span></button>;
}
interface Props {onMove:StickChange;onAim:StickChange;onDash:()=>void;onReload:()=>void;dashCooldown:number;reloading:boolean;scope?:{zoom:number;ready:boolean};onScopeFire?:()=>void;onScopeFireHeld?:(held:boolean,cancel?:boolean)=>void;onScopeZoom?:(delta:number)=>void}
export function MobileControls({onMove,onAim,onDash,onReload,dashCooldown,reloading,scope,onScopeFire,onScopeFireHeld,onScopeZoom}:Props){
 if(scope)return <div className="sector-mobile-controls sector-scope-controls" aria-label="Kontrol FPS manual">
   <Stick key="scope" label="BIDIK" aim onChange={onAim}/>
   <div className="sector-scope-action-rail">
     <div className="sector-scope-secondary">
       <button type="button" aria-label="Zoom out" title="Perkecil" disabled={scope.zoom<=1} onClick={()=>onScopeZoom?.(-.25)}><Minus size={17}/></button>
       <button type="button" aria-label="Zoom in" title="Perbesar" disabled={scope.zoom>=3} onClick={()=>onScopeZoom?.(.25)}><Plus size={17}/></button>
       <button type="button" aria-label="Isi ulang" title="Isi ulang" disabled={reloading} onClick={onReload}><ReloadGlyph active={reloading}/></button>
     </div>
     <ScopeFireButton ready={scope.ready} onTap={onScopeFire} onHeld={onScopeFireHeld}/>
   </div>
 </div>;
 return <div className="sector-mobile-controls" aria-label="Kontrol sentuh">
   <Stick label="GERAK" onChange={onMove}/>
   <div className="sector-fire-cluster">
     <div className="sector-mobile-actions" aria-label="Aksi cepat">
       <button type="button" aria-label="Dash" title="Dash" className="sector-action-dash"
         onClick={onDash} disabled={dashCooldown>0.05}>
         <DashGlyph/>{dashCooldown>0.05&&<small className="font-mono-num">{dashCooldown.toFixed(1)}</small>}
       </button>
       <button type="button" aria-label="Isi ulang" title="Isi ulang" className="sector-action-reload"
         onClick={onReload} disabled={reloading}>
         <ReloadGlyph active={reloading}/>
       </button>
     </div>
     <Stick label="BIDIK / FIRE" aim onChange={onAim}/>
   </div>
 </div>
}
