import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Crosshair, Footprints, Minus, Plus, RotateCcw, Zap } from 'lucide-react';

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
   setPosition({x,z});callback.current(x,z,true);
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
   <div className="sector-stick-knob" style={{transform:`translate(${position.x*34}px,${position.z*34}px)`}} />
   <span className="sector-stick-label">{label}</span>
 </div>
}
interface Props {onMove:StickChange;onAim:StickChange;onZoom:(v:number)=>void;onDash:()=>void;onReload:()=>void}
export function MobileControls({onMove,onAim,onZoom,onDash,onReload}:Props){
 return <div className="sector-mobile-controls" aria-label="Kontrol sentuh">
   <Stick label="GERAK" onChange={onMove}/>
   <div className="sector-mobile-actions">
    <button type="button" aria-label="Zoom out" onClick={()=>onZoom(.12)}><Minus size={18}/></button>
    <button type="button" aria-label="Zoom in" onClick={()=>onZoom(-.12)}><Plus size={18}/></button>
    <button type="button" aria-label="Isi ulang" onClick={onReload}><RotateCcw size={18}/></button>
    <button type="button" aria-label="Dash" onClick={onDash}><Zap size={18}/></button>
   </div>
   <Stick label="BIDIK / FIRE" aim onChange={onAim}/>
 </div>
}
