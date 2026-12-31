import {
  Crosshair,
  Flashlight,
  LogOut,
  Pause,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getWeapon } from '../game/data';
import type { HudSnapshot, WeaponId } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  loadout: WeaponId[];
  missionTitle: string;
  soundEnabled: boolean;
  onTogglePause: () => void;
  onToggleFlashlight: () => void;
  onToggleSound: () => void;
  onSelectSlot: (idx: number) => void;
  onThrowGrenade: () => void;
  onExtractFreeRoam: () => void;
  onToggleAI: () => void;
  onConfirmMission: () => void;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  loadout,
  missionTitle,
  soundEnabled,
  onTogglePause,
  onToggleFlashlight,
  onToggleSound,
  onSelectSlot,
  onThrowGrenade,
  onExtractFreeRoam,
  onToggleAI,
  onConfirmMission,
}: GameHudProps) {
  const activeWeapon = getWeapon(hud.weaponId);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxShield)) * 100));
  const bossPct = Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100));

  const radarSize = 136;
  const radarHalf = radarSize / 2;
  const radarScale = (radarHalf - 10) / Math.max(1, hud.arenaRadius);

  return (
    <div className="sector-hud pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 sm:p-5">
      {/* Damage red edge flash */}
      {hud.damageFlash > 0.02 && (
        <div
          className="pointer-events-none fixed inset-0"
          style={{
            background: `radial-gradient(circle at center, transparent 48%, rgba(239,68,68,${hud.damageFlash * 0.65}) 100%)`,
          }}
        />
      )}

      {/* Subtle hit marker ring near center */}
      {hud.hitMarkerTimer > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <Crosshair
            className="h-7 w-7 text-amber-400"
            style={{ opacity: Math.min(1, hud.hitMarkerTimer * 7) }}
          />
        </div>
      )}

      {/* Top Row: Objective (Left), Boss/Banner (Center), Radar + Actions (Right) */}
      <div className="sector-hud-top flex items-start justify-between gap-4">
        {/* Top-Left: Mission Progress & Zone */}
        <div
          className="rounded-lg border border-white/10 px-3.5 py-2.5"
          style={{ backgroundColor: 'rgba(13, 16, 20, 0.84)' }}
        >
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="text-amber-400">{missionTitle}</span>
            <span className="text-zinc-600">·</span>
            <span className="text-zinc-200">{hud.currentZoneName}</span>
          </div>
          <div className="mt-1 flex items-center gap-3 text-sm text-zinc-200 font-mono-num">
            {hud.isFreeRoam ? (
              <span>
                Sarang {hud.nestsDestroyed}/{hud.totalNests}
              </span>
            ) : hud.bossName ? (
              <span>Bos · Fase {hud.bossPhase}</span>
            ) : (
              <span>
                Gel. {hud.wave}/{hud.totalWaves}
              </span>
            )}
            <span className="text-zinc-500">·</span>
            <span>{hud.kills} Eliminasi</span>
            <span className="text-zinc-500">·</span>
            <span className="text-amber-300">+{hud.creditsEarned} KR</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-zinc-400 font-mono-num">
            <span>{formatTime(hud.elapsedTime)}</span>
            {hud.routeTotal > 0 && (
              <>
                <span className="text-zinc-600">·</span>
                <span className="text-zinc-300">
                  Pos {hud.routeProgress}/{hud.routeTotal}
                </span>
              </>
            )}
            {hud.breakablesBroken > 0 && (
              <>
                <span className="text-zinc-600">·</span>
                <span>{hud.breakablesBroken} Peti</span>
              </>
            )}
            {!hud.isFreeRoam && !hud.bossName && (
              <>
                <span className="text-zinc-600">·</span>
                <span>Sisa {hud.enemiesRemaining}</span>
              </>
            )}
            {hud.comboCount >= 3 && (
              <>
                <span className="text-zinc-600">·</span>
                <span className="text-amber-400">Kombo x{hud.comboCount}</span>
              </>
            )}
          </div>
          {hud.activeWaypointName && (
            <div className="mt-1.5 border-t border-white/10 pt-1.5 text-xs text-amber-200 font-mono-num">
              Lintasan: {hud.activeWaypointName} · {hud.activeWaypointDist}m
            </div>
          )}
          {hud.boostTimer > 0.1 && (
            <div className="mt-1 text-xs font-medium text-yellow-300 font-mono-num">
              Overdrive Aktif · {hud.boostTimer.toFixed(1)}d
            </div>
          )}
        </div>

        {/* Top-Center: Boss Bar or Wave Banner */}
        <div className="flex flex-1 flex-col items-center gap-2 pt-0.5">
          {hud.bossName && (
            <div
              className="w-full max-w-md rounded-lg border border-red-500/40 px-4 py-2.5"
              style={{ backgroundColor: 'rgba(18, 10, 14, 0.88)' }}
            >
              <div className="flex items-baseline justify-between gap-4">
                <span className="font-display text-sm font-semibold tracking-wide text-red-100">
                  {hud.bossName}
                </span>
                <span className="font-mono-num text-xs text-red-300">
                  {hud.bossHp} / {hud.bossMaxHp} · Fase {hud.bossPhase}
                </span>
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-sm bg-black/70">
                <div
                  className="h-full bg-gradient-to-r from-red-600 via-rose-500 to-amber-400 transition-[width] duration-100"
                  style={{ width: `${bossPct}%` }}
                />
              </div>
            </div>
          )}

          {hud.missionBanner && (
            <div
              className="rounded-md border border-amber-400/40 px-5 py-1.5 font-display text-sm font-semibold tracking-wide text-amber-200"
              style={{ backgroundColor: 'rgba(13, 16, 20, 0.88)' }}
            >
              {hud.missionBanner}
            </div>
          )}
        </div>

        {/* Top-Right: Tactical Radar + Quick Controls */}
        <div className="flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button type="button" aria-label="AI" aria-pressed={hud.aiEnabled}
              onClick={onToggleAI} className={'sector-ai-button '+(hud.aiEnabled?'sector-ai-on':'')}
              title="AI: berburu, menghindar, cari suplai. Joystick selalu prioritas.">AI</button>
            {hud.missionFinishPending && <button type="button" onClick={onConfirmMission}
              className="sector-ai-button sector-ai-on" aria-label="Selesaikan misi">SELESAI</button>}
            {hud.isFreeRoam && (
              <button
                type="button"
                onClick={onExtractFreeRoam}
                className="flex h-9 items-center gap-1.5 rounded-md border border-emerald-500/40 px-3 text-xs font-medium text-emerald-200 transition-colors hover:bg-emerald-500/20 cursor-pointer whitespace-nowrap shrink-0"
                style={{ backgroundColor: 'rgba(13, 16, 20, 0.85)' }}
                title="Selesaikan Free Roam & simpan kredit"
              >
                <LogOut className="h-3.5 w-3.5" />
                Ekstraksi
              </button>
            )}
            <button
              type="button"
              onClick={onToggleSound}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
              style={{ backgroundColor: 'rgba(13, 16, 20, 0.85)' }}
              aria-label="Suara"
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-zinc-500" />}
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/10 text-zinc-200 transition-colors hover:bg-white/10 cursor-pointer"
              style={{ backgroundColor: 'rgba(13, 16, 20, 0.85)' }}
              aria-label="Jeda"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>

          {hud.aiEnabled && <div className="sector-ai-status" data-testid="ai-status">{hud.aiStatus} · MED {hud.fieldAid}</div>}
          {hud.eliteName && <div className="sector-elite-status" data-testid="elite-status">
            <strong>{hud.eliteName}</strong>
            <span>{Math.max(0,Math.round(hud.eliteHp))}/{hud.eliteMaxHp}</span>
            <div className="sector-elite-bar"><i style={{width:`${Math.max(0,Math.min(1,hud.eliteHp/Math.max(1,hud.eliteMaxHp)))*100}%`}}/></div>
          </div>}
          <div
            className="sector-radar relative overflow-hidden rounded-full border border-white/15"
            style={{
              width: radarSize,
              height: radarSize,
              backgroundColor: 'rgba(10, 14, 18, 0.84)',
            }}
          >
            <svg width={radarSize} height={radarSize} className="block">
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
                  key={`z-${z.id}`}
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

              {hud.minimapPickups.map((p, idx) => (
                <circle
                  key={`p-${idx}`}
                  cx={radarHalf + p.x * radarScale}
                  cy={radarHalf + p.z * radarScale}
                  r="1.9"
                  fill={
                    p.type === 'medkit'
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
          </div>
        </div>
      </div>

      {/* Bottom Row: Vitals (Left), Weapon & Loadout (Right) */}
      <div className="sector-hud-bottom flex items-end justify-between gap-4">
        {/* Bottom-Left: Health, Shield, Tactical Tools */}
        <div
          className="sector-vitals w-72 rounded-lg border border-white/10 p-3"
          style={{ backgroundColor: 'rgba(13, 16, 20, 0.85)' }}
        >
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-zinc-300">Nyawa</span>
            <span className="font-mono-num text-sm font-semibold text-zinc-100">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>
          <div className="mt-1 h-2.5 w-full overflow-hidden rounded-sm bg-black/60">
            <div
              className={`h-full transition-[width] duration-100 ${
                hpPct < 30 ? 'bg-red-500' : hpPct < 60 ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${hpPct}%` }}
            />
          </div>

          <div className="mt-2 flex items-baseline justify-between text-xs">
            <span className="flex items-center gap-1 text-zinc-300">
              <Shield className="h-3 w-3 text-sky-400" />
              Perisai
            </span>
            <span className="font-mono-num text-xs text-sky-300">
              {hud.shield} / {hud.maxShield}
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-black/60">
            <div
              className="h-full bg-sky-400 transition-[width] duration-100"
              style={{ width: `${shieldPct}%` }}
            />
          </div>

          <div className="pointer-events-auto mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5 text-xs">
            <button
              type="button"
              onClick={onThrowGrenade}
              className="flex flex-1 items-center justify-between rounded-md border border-white/10 px-2.5 py-1.5 text-zinc-200 hover:bg-white/10 cursor-pointer"
              title="Lempar Granat (G / Klik Kanan)"
            >
              <span>Granat</span>
              <span className="font-mono-num font-semibold text-amber-300">
                {hud.grenades}/{hud.maxGrenades}
              </span>
            </button>
            <button
              type="button"
              onClick={onToggleFlashlight}
              className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 cursor-pointer transition-colors ${
                hud.flashlightOn
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                  : 'border-white/10 text-zinc-400 hover:bg-white/10'
              }`}
              title="Senter Taktis (F)"
            >
              <Flashlight className="h-3.5 w-3.5" />
              <span className="font-mono-num">F</span>
            </button>
            <div className="rounded-md border border-white/10 px-2.5 py-1.5 font-mono-num text-zinc-300">
              {hud.dashCooldown <= 0.05 ? 'Dash Siap' : `${hud.dashCooldown.toFixed(1)}d`}
            </div>
          </div>
        </div>

        {/* Bottom-Right: Weapon Readout & Loadout Slots */}
        <div
          className="sector-weapon flex flex-col items-end gap-2 rounded-lg border border-white/10 p-3"
          style={{ backgroundColor: 'rgba(13, 16, 20, 0.85)' }}
        >
          <div className="flex items-baseline gap-4">
            <div className="text-right">
              <div className="font-display text-sm font-semibold text-zinc-100">
                {activeWeapon.name}
              </div>
              <div className="text-xs text-zinc-400">{activeWeapon.category}</div>
            </div>
            <div className="font-mono-num text-right">
              <span className="text-3xl font-semibold leading-none text-amber-400">
                {hud.ammo}
              </span>
              <span className="ml-1 text-sm text-zinc-400">/ {hud.maxAmmo}</span>
            </div>
          </div>

          {hud.reloading && (
            <div className="w-full">
              <div className="mb-1 flex justify-between text-[11px] text-amber-300">
                <span>Mengisi ulang...</span>
                <span className="font-mono-num">{Math.round(hud.reloadProgress * 100)}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-sm bg-black/60">
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${Math.round(hud.reloadProgress * 100)}%` }}
                />
              </div>
            </div>
          )}

          {loadout.length > 0 && (
            <div className="pointer-events-auto flex items-center gap-1.5 border-t border-white/10 pt-2">
              {loadout.map((wId, idx) => {
                const w = getWeapon(wId);
                const active = wId === hud.weaponId;
                return (
                  <button
                    key={wId}
                    type="button"
                    onClick={() => onSelectSlot(idx)}
                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-100'
                        : 'border-white/10 bg-white/5 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span className="mr-1 font-mono-num text-[11px] opacity-70">{idx + 1}</span>
                    {w.shortName}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
