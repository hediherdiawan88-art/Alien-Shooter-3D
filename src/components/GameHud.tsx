import { useState, type ReactNode, type CSSProperties } from 'react';
import {
  Bomb, Box, Crosshair, Flashlight, HeartPulse, LogOut, MapPin, Pause,
  RotateCcw, Shield, Skull, Volume2, VolumeX, Zap,
} from 'lucide-react';
import { getWeapon } from '../game/data';
import type { HudSnapshot, WeaponId } from '../game/types';

interface GameHudProps {
  touchUi?:boolean;
  hud: HudSnapshot;
  loadout: WeaponId[];
  missionTitle: string;
  soundEnabled: boolean;
  onTogglePause: () => void;
  onToggleFlashlight: () => void;
  onToggleCameraView?:()=>void;
  onToggleSound: () => void;
  onSelectSlot: (idx: number) => void;
  onThrowGrenade: () => void;
  onExtractFreeRoam: () => void;
  onToggleAI: () => void;
  onConfirmMission: () => void;
  onCityTrade?:()=>void;
  onToggleWatchtower?:()=>void;
}

const percent = (value: number, max: number) => Math.max(0, Math.min(100, value / Math.max(1,max) * 100));
function formatTime(sec: number) {
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
}

// Small, deliberately stylized silhouettes of the in-game fictional equipment.
function WeaponSilhouette({weapon}: {weapon:WeaponId}) {
  const body = weapon === 'plasma'
    ? 'M7 21 20 11 66 11 83 16 111 16 117 22 108 28 79 27 68 34 44 34 39 42 30 42 33 28 17 28 7 31Z'
    : weapon === 'shotgun'
    ? 'M5 20 24 14 52 14 52 11 111 11 117 16 68 19 64 25 42 25 38 35 30 35 33 25 17 25 5 30Z'
    : weapon === 'minigun'
    ? 'M7 19 20 10 48 10 48 5 64 5 70 13 117 13 117 28 72 28 64 36 39 36 29 42 20 42 23 31 9 31Z'
    : weapon === 'smg'
    ? 'M7 20 21 14 31 9 79 9 96 14 111 14 111 19 89 20 76 27 60 27 58 41 47 41 43 28 35 28 31 39 23 39 25 27 7 31Z'
    : 'M7 21 22 14 32 14 32 8 73 8 78 13 101 13 101 17 117 17 117 22 89 22 74 28 57 28 55 42 44 42 43 29 34 29 29 38 22 38 24 28 7 32Z';
  return <svg className="sector-weapon-picture" viewBox="0 0 124 47" aria-hidden="true">
    <path d={body} fill="currentColor" opacity=".92" stroke="currentColor" strokeLinejoin="round"/>
    <path d={weapon === 'plasma' ? 'M22 19H65L79 23H107' : 'M24 20H73L83 17H105'}
      stroke={weapon === 'plasma' ? '#7dd3fc' : '#101923'} strokeWidth={weapon === 'plasma'?4:2} strokeLinecap="round" fill="none"/>
    {weapon === 'plasma' && <path d="M40 29H64" stroke="#f0fdff" strokeWidth="2" strokeLinecap="round"/>}
  </svg>;
}

function Vitals({label,value,max,icon,styleName}:{label:string;value:number;max:number;icon:ReactNode;styleName:string}) {
  const p=percent(value,max);
  return <div className={`sector-vital-row ${styleName}`} title={`${label} ${Math.round(value)} / ${max}`}>
    <span className="sector-vital-icon">{icon}</span>
    <div className="sector-vital-track" role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={Math.max(1,max)} aria-valuenow={Math.max(0,Math.min(max,Math.round(value)))}>
      <i style={{width: p+'%'}}/>
    </div>
    <span className="sector-vital-value font-mono-num">{Math.max(0,Math.round(value))}</span>
  </div>;
}

function Magazine({hud}:{hud:HudSnapshot}) {
  const plasma=hud.weaponId==='plasma';
  const cap=Math.max(1,hud.maxAmmo);
  const p=percent(hud.ammo,cap)/100;
  const progress=hud.reloading ? p+(1-p)*Math.max(0,Math.min(1,hud.reloadProgress)) : p;
  const slots=Math.min(cap,24);
  return <div className={`sector-magazine ${plasma?'sector-magazine-plasma':''} ${hud.reloading?'sector-magazine-reload':''}`}
    role="progressbar" aria-label={plasma?'Energi plasma':'Isi magazine'}
    aria-valuemin={0} aria-valuemax={cap} aria-valuenow={Math.max(0,Math.min(cap,hud.ammo))}>
    {plasma ? <div className="sector-energy-track"><i style={{width:progress*100+'%'}}/></div>
      : Array.from({length:slots},(_,i)=>
          <span key={i} className="sector-round"><i style={{height:Math.max(0,Math.min(1,progress*slots-i))*100+'%'}}/></span>)}
  </div>;
}

export function GameHud({
  touchUi=false, hud, loadout, missionTitle, soundEnabled, onTogglePause, onToggleFlashlight,onToggleCameraView,
  onToggleSound, onSelectSlot, onThrowGrenade, onExtractFreeRoam, onToggleAI, onConfirmMission,onCityTrade,onToggleWatchtower,
}: GameHudProps) {
  const activeWeapon = getWeapon(hud.weaponId);
  const [radarExpanded,setRadarExpanded]=useState(false);
  const hpPct = percent(hud.hp,hud.maxHp);
  const radarSize = 136;
  const radarHalf = radarSize / 2;
  const radarScale = (radarHalf - 10) / Math.max(1, hud.arenaRadius);
  const cycleWeapon=()=>{
    if(loadout.length<2) return;
    onSelectSlot((loadout.indexOf(hud.weaponId)+1)%loadout.length);
  };
  const expedition=hud.expedition;
  const objective=hud.ruinStatus?.inside ? (hud.ruinStatus.cleared?'Gedung aman':`Alien ${hud.ruinStatus.remaining}`) : expedition ? `Sektor ${expedition.index+1}/${expedition.total} · ${expedition.cleared}/${expedition.totalNests}` : hud.isFreeRoam ? `Sarang ${hud.nestsDestroyed}/${hud.totalNests}`
    : hud.bossName ? `Bos · Fase ${hud.bossPhase}` : `Gel. ${hud.wave}/${hud.totalWaves}`;
  return (
    <div className={'sector-hud pointer-events-none fixed inset-0 z-20 '+(hud.towerScope?'sector-scope-hud':'')}>
      {hud.towerScope&&<div className={'sector-fps-overlay '+(hud.towerScope.flash>0?'sector-scope-flash':'')} aria-label="Bidikan FPS arcade">
        <div className="sector-scope-reticle">
          <svg viewBox="0 0 200 200" className="sector-scope-crosshair" aria-hidden="true">
            <circle cx="100" cy="100" r="94" fill="none" stroke="rgba(166,230,255,.65)" strokeWidth="1.4"/>
            <circle cx="100" cy="100" r="79" fill="none" stroke="rgba(166,230,255,.28)" strokeWidth=".8" strokeDasharray="3 8"/>
            <path d="M100 6V64 M100 136V194 M6 100H64 M136 100H194" stroke="#d9f7ff" strokeWidth="1.6" fill="none"/>
            <path d="M100 80V94 M100 106V120 M80 100H94 M106 100H120" stroke="#67e8f9" strokeWidth="1.5" fill="none"/>
            <circle cx="100" cy="100" r="2" fill="#f4fbff"/>
            <path d="M25 25L36 25M25 25V36 M175 25H164M175 25V36 M25 175H36M25 175V164 M175 175H164M175 175V164" stroke="#67e8f9" strokeWidth="1.4" fill="none"/>
          </svg>
          <span className="sector-scope-mode">MENARA · FPS</span>
          <span className="sector-scope-zoom">{hud.towerScope.zoom.toFixed(1)}×</span>
          {touchUi&&<span className="sector-scope-swipe">USAP LAYAR · BIDIK</span>}
        </div>
      </div>}
      {hud.damageFlash > 0.02 && <div className="pointer-events-none fixed inset-0" style={{
        background: `radial-gradient(circle at center, transparent 48%, rgba(239,68,68,${hud.damageFlash*0.65}) 100%)`,
      }}/>}
      {hud.hitMarkerTimer > 0 && <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
        <Crosshair className="h-7 w-7 text-amber-400" style={{opacity:Math.min(1,hud.hitMarkerTimer*7)}}/>
      </div>}

      <div className="sector-hud-top">
        <div className="sector-objective" aria-label="Status misi">
          <div className="sector-objective-title" title={missionTitle+' · '+hud.currentZoneName}>{hud.currentZoneName || missionTitle}</div>
          <div className="sector-objective-stats font-mono-num">
            <span title={objective}>{objective}</span>{hud.heroLevel!==undefined&&<span style={{color:'#7dd3fc'}}>Lv {hud.heroLevel}</span>}<span className="sector-dot">·</span>
            <span title={hud.kills+' eliminasi'}><Skull size={10}/>{hud.kills}</span>
            <span className="sector-objective-time">{formatTime(hud.elapsedTime)}{hud.weatherLabel?' · '+hud.weatherLabel:''}</span>
          </div>
          {expedition&&<div className="sector-event" style={{color:expedition.heat>=7?'#fb7185':'#fdba74'}} title="Ancaman meningkat semakin lama waktu ekspedisi"><Zap size={11}/><span>{expedition.regionName} · Ancaman {expedition.heat}/10 {expedition.kingDefeated?'· Terminus tumbang':''}</span></div>}
          {hud.activeWaypointName && <div className="sector-waypoint font-mono-num" title={hud.activeWaypointName}>
            <MapPin size={11}/><span>{hud.activeWaypointName}</span><b>{hud.activeWaypointDist}m</b>
          </div>}
          {hud.boostTimer>0.1 && <div className="sector-bonus font-mono-num"><Zap size={11}/> {hud.boostTimer.toFixed(1)}d</div>}
          {hud.bunkerStatus&&<div className="sector-event" style={{color:hud.bunkerStatus.inside&&!hud.bunkerStatus.power?'#fbbf24':'#7dd3fc'}}><Zap size={11}/><span>{hud.bunkerStatus.inside?(hud.bunkerStatus.power?(hud.bunkerStatus.level===2?'LAB B2':hud.bunkerStatus.done?'DAYA PULIH · LAB B2 TERBUKA':'BUNKER B1'):'BLACKOUT · Gen '+hud.bunkerStatus.distance+'m'):'Tangga B1 · '+hud.bunkerStatus.distance+'m'}</span></div>}
          {hud.ruinStatus&&<div className="sector-event" style={{color:'#34d399'}}><MapPin size={11}/><span>{hud.ruinStatus.inside?'KELUAR · panah hijau':'⌂ '+hud.ruinStatus.distance+'m · Gedung '+hud.ruinStatus.entryDistance+'m'}</span></div>}
          {hud.worldEvent && <div className="sector-event" style={{color:hud.worldEvent.color}}><MapPin size={11}/><span>{hud.worldEvent.label} · {hud.worldEvent.distance}m · {hud.worldEvent.seconds}d{hud.worldEvent.remaining>0?' · '+hud.worldEvent.remaining+' alien':''}</span></div>}
          {(hud.relicTimer??0)>0.1 && <div className="sector-bonus" style={{color:'#e879f9'}}>◆ Relik {Math.ceil(hud.relicTimer??0)}d</div>}
          {(hud.droneTimer??0)>0.1 && <div className="sector-bonus" style={{color:'#7dd3fc'}}>◈ Pendamping {Math.ceil(hud.droneTimer??0)}d</div>}
          {hud.comboCount>=3 && <div className="sector-bonus">x{hud.comboCount} KOMBO</div>}
        </div>

        <div className="sector-hud-center">
          <div className="sector-vitals">
            <Vitals label="Nyawa" value={hud.hp} max={hud.maxHp} icon={<HeartPulse size={14}/>} styleName={hpPct<30?'sector-hp sector-hp-low':'sector-hp'}/>
            <Vitals label="Perisai" value={hud.shield} max={hud.maxShield} icon={<Shield size={13}/>} styleName="sector-shield"/>
          </div>
          {hud.bossName && <div className="sector-boss">
            <div className="sector-encounter-label"><span>{hud.bossName}</span><b>F{hud.bossPhase}</b></div>
            <div className="sector-encounter-bar"><i style={{width:percent(hud.bossHp,hud.bossMaxHp)+'%'}}/></div>
          </div>}
          {hud.eliteName && <div className="sector-elite-status" data-testid="elite-status">
            <div className="sector-encounter-label"><span>{hud.eliteName}</span><b>{Math.max(0,Math.round(hud.eliteHp))}</b></div>
            <div className="sector-encounter-bar"><i style={{width:percent(hud.eliteHp,hud.eliteMaxHp)+'%'}}/></div>
          </div>}
          {hud.missionBanner && <div className="sector-mission-banner">{hud.missionBanner}</div>}
        </div>

        <div className="sector-hud-right">
          <div className="sector-quick-buttons pointer-events-auto">
            <button type="button" aria-label="AI" aria-pressed={hud.aiEnabled}
              onClick={onToggleAI} className={'sector-ai-button '+(hud.aiEnabled?'sector-ai-on':'')}
              title="AI: berburu, menghindar, cari suplai. Joystick selalu prioritas.">AI</button>
            <button type="button" onClick={onToggleSound} className="sector-hud-icon" aria-label="Suara" aria-pressed={soundEnabled}
              title="Suara">{soundEnabled?<Volume2 size={15}/>:<VolumeX size={15}/>}</button>
            <button type="button" onClick={onTogglePause} className="sector-hud-icon" aria-label="Jeda" title="Jeda"><Pause size={15}/></button>
          </div>
          <button type="button" className={`sector-radar pointer-events-auto ${radarExpanded?'sector-radar-expanded':''}`}
            onClick={()=>setRadarExpanded(v=>!v)} aria-label={radarExpanded?'Perkecil peta radar':'Perbesar peta radar'}
            aria-expanded={radarExpanded} title="Ketuk untuk perbesar/perkecil radar">
            <svg viewBox={`0 0 ${radarSize} ${radarSize}`} width="100%" height="100%" className="block" aria-hidden="true">
              <circle cx={radarHalf} cy={radarHalf} r={radarHalf - 4} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="1" />
              <circle cx={radarHalf} cy={radarHalf} r={(radarHalf - 4) * 0.55} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />

              {/* Interconnected roads */}
              {hud.minimapRoads.map((r, idx) => (
                <line
                  key={`rd-${idx}`}
                  x1={radarHalf + r.ax * radarScale}
                  y1={radarHalf + r.az * radarScale}
                  x2={radarHalf + r.bx * radarScale}
                  y2={radarHalf + r.bz * radarScale}
                  stroke={r.isMainRoute ? 'rgba(245, 158, 11, 0.55)' : 'rgba(255,255,255,0.18)'}
                  strokeWidth={r.isMainRoute ? '2.2' : '1.2'}
                />
              ))}

              {/* Zone footprints */}
              {hud.minimapZones.map((z) => (
                <circle
                  key={`z-${z.id}-${z.x}-${z.z}`}
                  cx={radarHalf + z.x * radarScale}
                  cy={radarHalf + z.z * radarScale}
                  r={Math.max(4, z.radius * radarScale * 0.58)}
                  fill={z.color}
                  fillOpacity="0.16"
                  stroke={z.color}
                  strokeOpacity="0.45"
                  strokeWidth="0.8"
                />
              ))}

              {/* Active glowing route target ring */}
              {hud.minimapActiveTarget && (
                <>
                  <line
                    x1={radarHalf + hud.minimapPlayer.x * radarScale}
                    y1={radarHalf + hud.minimapPlayer.z * radarScale}
                    x2={radarHalf + hud.minimapActiveTarget.x * radarScale}
                    y2={radarHalf + hud.minimapActiveTarget.z * radarScale}
                    stroke="rgba(251, 191, 36, 0.65)"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={radarHalf + hud.minimapActiveTarget.x * radarScale}
                    cy={radarHalf + hud.minimapActiveTarget.z * radarScale}
                    r="5.5"
                    fill="none"
                    stroke="#fbbf24"
                    strokeWidth="1.8"
                  />
                </>
              )}

              {hud.minimapNests.filter((n) => n.alive).map((n, idx) => (
                <rect
                  key={`n-${idx}`}
                  x={radarHalf + n.x * radarScale - 3}
                  y={radarHalf + n.z * radarScale - 3}
                  width="6"
                  height="6"
                  fill="#a3e635"
                />
              ))}

              {hud.bunkerStatus?.inside&&hud.bunkerStatus.visited?.map(room=>{
                const zones=[[16,26],[6,16],[-4,6],[-14,-4],[-26,-14]],z=zones[room];
                if(!z)return null;
                return <rect key={'rm'+room} x={radarHalf-20*radarScale} y={radarHalf+z[0]*radarScale} width={40*radarScale} height={(z[1]-z[0])*radarScale} fill={hud.bunkerStatus?.safe?.includes(room)?'#34d399':'#38bdf8'} opacity=".14" stroke="#64748b" strokeWidth=".6"/>;
              })}
              {hud.citySites?.map((site,i)=>{
                const x=radarHalf+site.x*radarScale,z=radarHalf+site.z*radarScale;
                const color=site.kind==='market'?'#6ee7b7':site.kind==='cache'?'#c4b5fd':'#fbbf24';
                return <g key={'city'+i} aria-label={site.label}>
                  <title>{site.label}</title>
                  <rect x={x-3} y={z-3} width="6" height="6" rx={site.kind==='market'?1:0}
                    transform={site.kind==='cache'?`rotate(45 ${x} ${z})`:undefined} fill="#091017" stroke={color} strokeWidth="1.5"/>
                </g>
              })}
              {hud.homeLocation&&<rect x={radarHalf+hud.homeLocation.x*radarScale-4} y={radarHalf+hud.homeLocation.z*radarScale-4} width="8" height="8" rx="2" fill="none" stroke="#34d399" strokeWidth="2"/>}
              {hud.bunkerStatus?.labEntry&&<rect x={radarHalf+hud.bunkerStatus.labEntry.x*radarScale-3.5} y={radarHalf+hud.bunkerStatus.labEntry.z*radarScale-3.5} width="7" height="7" rx="1" fill="none" stroke="#c4b5fd" strokeWidth="1.8"/>}
              {hud.bunkerStatus&&<><rect x={radarHalf+hud.bunkerStatus.exit.x*radarScale-4} y={radarHalf+hud.bunkerStatus.exit.z*radarScale-4} width="8" height="8" rx="2" fill="none" stroke="#7dd3fc" strokeWidth="2"/>{hud.bunkerStatus.generator&&<circle cx={radarHalf+hud.bunkerStatus.generator.x*radarScale} cy={radarHalf+hud.bunkerStatus.generator.z*radarScale} r="4" fill="none" stroke="#fbbf24" strokeWidth="1.8"/>}</>}
              {hud.ruinStatus && !hud.bunkerStatus?.inside && <><circle cx={radarHalf} cy={radarHalf} r="3" fill="#34d399"/><rect x={radarHalf+hud.ruinStatus.entry.x*radarScale-3} y={radarHalf+hud.ruinStatus.entry.z*radarScale-3} width="6" height="6" rx="1" fill="none" stroke="#34d399" strokeWidth="1.7"/></>}
              {hud.watchtowers?.map(t=><path key={'tower'+t.id} d="M0 -4 L4 4 H-4 Z" transform={`translate(${radarHalf+t.x*radarScale},${radarHalf+t.z*radarScale})`} fill="#67e8f9" stroke="#ecfeff" strokeWidth=".8"/> )}
              {hud.worldEvent && <circle cx={radarHalf+hud.worldEvent.x*radarScale} cy={radarHalf+hud.worldEvent.z*radarScale} r="4.5" fill="none" stroke={hud.worldEvent.color} strokeWidth="1.8"/>}
              {hud.minimapPickups.map((p, idx) => (
                <circle
                  key={`p-${idx}`}
                  cx={radarHalf + p.x * radarScale}
                  cy={radarHalf + p.z * radarScale}
                  r="1.9"
                  fill={
                    p.type === 'drone' ? '#7dd3fc' : p.type === 'relic' ? '#e879f9' : p.type === 'medkit'
                      ? '#22c55e'
                      : p.type === 'credit'
                      ? '#fbbf24'
                      : p.type === 'shield'
                      ? '#22d3ee'
                      : p.type === 'boost'
                      ? '#facc15'
                      : '#38bdf8'
                  }
                />
              ))}

              {hud.minimapEnemies.map((e, idx) => (
                <circle
                  key={`e-${idx}`}
                  cx={radarHalf + e.x * radarScale}
                  cy={radarHalf + e.z * radarScale}
                  r={e.kind === 'boss' ? 4.5 : e.kind === 'brute' ? 3 : 2.1}
                  fill={e.kind === 'boss' ? '#ff2e63' : '#ef4444'}
                />
              ))}

              <circle
                cx={radarHalf + hud.minimapPlayer.x * radarScale}
                cy={radarHalf + hud.minimapPlayer.z * radarScale}
                r="3.2"
                fill="#f8fafc"
              />
            </svg>
          </button>
          {hud.aiEnabled && <div className="sector-ai-status" data-testid="ai-status" title={hud.aiStatus+' · Medkit '+hud.fieldAid}>{hud.aiStatus}<span> · ♥{hud.fieldAid}</span></div>}
          {hud.towerState&&onToggleWatchtower&&<button type="button" onClick={onToggleWatchtower} disabled={hud.towerState.phase==='climbing'||hud.towerState.phase==='descending'} className="sector-finish-button pointer-events-auto" style={{background:'#164e63e8',borderColor:'#67e8f9',color:'#ecfeff'}} aria-label={hud.towerState.phase==='perched'?'Turun Menara':'Naik Menara'}><Crosshair size={12}/>{hud.towerState.phase==='perched'?'SNIPER · Turun':hud.towerState.phase==='ground'?'Naik Menara':hud.towerState.phase==='climbing'?'Menaiki…':'Menuruni…'}</button>}
          {hud.missionFinishPending && <button type="button" onClick={onConfirmMission} className="sector-finish-button pointer-events-auto">SELESAI</button>}
          {hud.cityMarketNearby&&onCityTrade&&<button type="button" onClick={onCityTrade}
            disabled={hud.creditsEarned<25} className="sector-finish-button pointer-events-auto disabled:opacity-45"
            title="Barter 25 KR hasil misi untuk pemulihan nyawa dan persediaan" aria-label="Barter 25 KR">✚ Barter · 25 KR</button>}
          {hud.isFreeRoam && <button type="button" onClick={onExtractFreeRoam} className="sector-finish-button pointer-events-auto"
            aria-label="Ekstraksi" title="Selesaikan Free Roam & simpan kredit"><LogOut size={12}/> Ekstraksi</button>}
        </div>
      </div>

      <div className="sector-hud-bottom">
        <div className="sector-tactical-tools pointer-events-auto">
          <button type="button" className="sector-hud-icon sector-grenade" onClick={onThrowGrenade}
            aria-label={`Granat ${hud.grenades}/${hud.maxGrenades}`} title={touchUi?"Granat":"Granat (G / Klik Kanan)"}
            disabled={hud.grenades<=0 || hud.grenadeCooldown>0.05 || !!(hud.towerState&&hud.towerState.phase!=='ground')}>
            <Bomb size={16}/><b className="font-mono-num">{hud.grenades}</b>
          </button>
          <button type="button" className={`sector-hud-icon ${hud.flashlightOn?'sector-tool-on':''}`}
            aria-label="Senter" aria-pressed={hud.flashlightOn} onClick={onToggleFlashlight} title={touchUi?"Senter":"Senter (F)"}><Flashlight size={16}/></button>
          {onToggleCameraView&&<button type="button"
            className={`sector-hud-icon ${hud.cameraView==='vista'?'sector-tool-on':''}`}
            aria-label="Kamera 3D" aria-pressed={hud.cameraView==='vista'}
            title={hud.cameraInterior?'Tampilan aman di ruangan (pilihan tersimpan)':hud.cameraView==='vista'?'Kamera panorama 3D · ketuk untuk taktis':'Kamera taktis · ketuk untuk panorama 3D'}
            onClick={onToggleCameraView}><Box size={16}/></button>}
        </div>
        <button type="button" className={`sector-weapon pointer-events-auto ${hud.weaponId==='plasma'?'sector-weapon-plasma':''}`}
          onClick={cycleWeapon} aria-label={`${activeWeapon.name}, ${hud.ammo} dari ${hud.maxAmmo}. Ketuk untuk ganti senjata`}
          title={loadout.length>1?activeWeapon.name+' — ketuk untuk ganti senjata':activeWeapon.name}
          style={{'--weapon-accent':activeWeapon.accentColor} as CSSProperties}>
          <div className="sector-weapon-head">
            <WeaponSilhouette weapon={hud.weaponId}/>
            <div className="sector-ammo-number font-mono-num">
              {hud.reloading && <RotateCcw size={10} className="sector-reload-spin"/>}
              <b>{hud.ammo}</b><span>/{hud.maxAmmo}</span>
            </div>
          </div>
          <Magazine hud={hud}/>
          {loadout.length>1 && <span className="sector-weapon-slots" aria-hidden="true">
            {loadout.map(w=><i key={w} className={w===hud.weaponId?'active':''}/>)}
          </span>}
        </button>
      </div>
    </div>
  );
}
