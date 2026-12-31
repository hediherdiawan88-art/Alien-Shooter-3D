import { MobileControls } from './components/MobileControls';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ArmoryPanel } from './components/ArmoryPanel';
import { GameHud } from './components/GameHud';
import { MissionSelectPanel } from './components/MissionSelectPanel';
import { getMission, getOperative, getWeapon, MISSIONS } from './game/data';
import { awardHeroXp, getHeroLevel, upgradeHeroSkill } from './game/progression';
import { canStartMission, applyAftermathResult, beginNewGamePlus } from './game/aftermathStory';
import { SectorZeroEngine } from './game/engine';
import {
  getArmorUpgradeCost,
  getWeaponUpgradeCost,
  loadSaveData,
  persistSaveData,
} from './game/storage';
import type {
  ArmorUpgradeId,
  ArmoryTab,
  GameScreen,
  HudSnapshot,
  HeroSkillId,
  MissionResult,
  OperativeId,
  SaveData,
  WeaponId,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SectorZeroEngine | null>(null);

  const [save, setSave] = useState<SaveData>(() => loadSaveData());
  const [screen, setScreen] = useState<GameScreen>('menu');
  const [armoryTab, setArmoryTab] = useState<ArmoryTab>('operative');
  const [activeMissionId, setActiveMissionId] = useState<string>('m1-outpost');
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [lastResult, setLastResult] = useState<MissionResult | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const saveRef = useRef(save);
  saveRef.current = save;

  const updateSave = useCallback((updater: (prev: SaveData) => SaveData) => {
    // Do not persist inside a React state updater (which may be replayed).
    // The ref also holds XP awarded for several eliminations in one frame.
    const next=updater(saveRef.current);
    if(next===saveRef.current)return;
    saveRef.current=next;
    persistSaveData(next);
    engineRef.current?.updateSave(next);
    setSave(next);
  }, []);

  const handleMissionEnd = useCallback(
    (result: MissionResult) => {
      setLastResult(result);
      updateSave((prev) => {
        const totalCredits = prev.credits + result.creditsEarned + result.rewardBonus;
        const completed =
          result.victory && !result.isFreeRoam && !prev.completedMissions.includes(result.missionId)
            ? [...prev.completedMissions, result.missionId]
            : prev.completedMissions;
        const next:SaveData={
          ...prev,
          credits: totalCredits,
          totalKills: prev.totalKills + result.kills,
          bestScore: Math.max(prev.bestScore, result.score),
          completedMissions: completed,
        };
        return applyAftermathResult(result.victory?awardHeroXp(next,next.selectedOperative,result.isFreeRoam?70:120):next,result);
      });
      setScreen(result.victory ? 'victory' : 'defeat');
    },
    [updateSave]
  );

  // Initialize Three.js engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new SectorZeroEngine(el, saveRef.current, {
      onHudUpdate: (snap) => setHud(snap),
      onHeroXp: (amount:number)=>updateSave(prev=>awardHeroXp(prev,prev.selectedOperative,amount)),
      onMissionEnd: handleMissionEnd,
      onContextLost: () => setContextLost(true),
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleMissionEnd,updateSave]);

  // Sync 3D showcase framing when switching between Menu and Armory
  useEffect(() => {
    if (screen === 'menu') {
      engineRef.current?.setShowcaseFraming('right');
    } else if (screen === 'armory') {
      engineRef.current?.setShowcaseFraming('left');
    }
  }, [screen]);

  // Keyboard pause & fullscreen listener
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (screen === 'playing') {
          engineRef.current?.togglePause();
          setScreen('paused');
        } else if (screen === 'paused') {
          engineRef.current?.togglePause();
          setScreen('playing');
        } else if (screen === 'missions' || screen === 'armory') {
          setScreen('menu');
        }
      }
    };
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFs);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFs);
    };
  }, [screen]);

  const startMission = useCallback((missionId: string) => {
    if(!canStartMission(saveRef.current,missionId)) return;
    setActiveMissionId(missionId);
    setLastResult(null);
    engineRef.current?.startMission(missionId);
    setScreen('playing');
  }, []);

  const returnToMenu = useCallback(() => {
    engineRef.current?.playUiSound();
    engineRef.current?.returnToShowcase();
    setScreen('menu');
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const toggleSound = useCallback(() => {
    updateSave((prev) => ({
      ...prev,
      soundEnabled: !prev.soundEnabled,
      musicEnabled: !prev.soundEnabled,
    }));
  }, [updateSave]);

  const handleBuyOperative = useCallback(
    (id: OperativeId) => {
      const op = getOperative(id);
      engineRef.current?.playUiSound();
      updateSave((prev) => {
        if (prev.unlockedOperatives.includes(id) || prev.credits < op.unlockCost) return prev;
        return {
          ...prev,
          credits: prev.credits - op.unlockCost,
          unlockedOperatives: [...prev.unlockedOperatives, id],
          selectedOperative: id,
        };
      });
    },
    [updateSave]
  );

  const handleSelectOperative = useCallback(
    (id: OperativeId) => {
      engineRef.current?.playUiSound();
      updateSave((prev) => prev.unlockedOperatives.includes(id)?{ ...prev, selectedOperative: id }:prev);
    },
    [updateSave]
  );

  const handleBuyWeapon = useCallback(
    (id: WeaponId) => {
      const w = getWeapon(id);
      engineRef.current?.playUiSound();
      updateSave((prev) => {
        if (prev.unlockedWeapons.includes(id) || prev.credits < w.unlockCost) return prev;
        const nextLoadout = prev.loadout.length < 4 ? [...prev.loadout, id] : prev.loadout;
        return {
          ...prev,
          credits: prev.credits - w.unlockCost,
          unlockedWeapons: [...prev.unlockedWeapons, id],
          selectedWeapon: id,
          loadout: nextLoadout,
        };
      });
    },
    [updateSave]
  );

  const handleSelectWeapon = useCallback(
    (id: WeaponId) => {
      engineRef.current?.playUiSound();
      updateSave((prev) => ({ ...prev, selectedWeapon: id }));
    },
    [updateSave]
  );

  const handleToggleLoadout = useCallback(
    (id: WeaponId) => {
      engineRef.current?.playUiSound();
      updateSave((prev) => {
        if (!prev.unlockedWeapons.includes(id)) return prev;
        const exists = prev.loadout.includes(id);
        if (exists) {
          if (prev.loadout.length <= 1) return prev;
          return { ...prev, loadout: prev.loadout.filter((x) => x !== id) };
        }
        if (prev.loadout.length >= 4) {
          return { ...prev, loadout: [...prev.loadout.slice(1), id] };
        }
        return { ...prev, loadout: [...prev.loadout, id] };
      });
    },
    [updateSave]
  );

  const handleUpgradeWeapon = useCallback(
    (id: WeaponId, stat: 'damage' | 'fireRate' | 'mag') => {
      engineRef.current?.playUiSound();
      updateSave((prev) => {
        const cur = prev.weaponUpgrades[id]?.[stat] ?? 1;
        if (cur >= 5) return prev;
        const cost = getWeaponUpgradeCost(id, cur);
        if (prev.credits < cost) return prev;
        return {
          ...prev,
          credits: prev.credits - cost,
          weaponUpgrades: {
            ...prev.weaponUpgrades,
            [id]: {
              ...prev.weaponUpgrades[id],
              [stat]: cur + 1,
            },
          },
        };
      });
    },
    [updateSave]
  );

  const handleUpgradeArmor = useCallback(
    (id: ArmorUpgradeId) => {
      engineRef.current?.playUiSound();
      updateSave((prev) => {
        const cur = prev.armorUpgrades[id] ?? 1;
        if (cur >= 5) return prev;
        const cost = getArmorUpgradeCost(id, cur);
        if (prev.credits < cost) return prev;
        return {
          ...prev,
          credits: prev.credits - cost,
          armorUpgrades: {
            ...prev.armorUpgrades,
            [id]: cur + 1,
          },
        };
      });
    },
    [updateSave]
  );

  const handleHeroSkill=useCallback((id:OperativeId,skill:HeroSkillId)=>{
    engineRef.current?.playUiSound();updateSave(prev=>upgradeHeroSkill(prev,id,skill));
  },[updateSave]);
  const handleUpgradeHome=useCallback(()=>{
    engineRef.current?.playUiSound();updateSave(prev=>{
      const tier=prev.homeTier??0,cost=tier===0?350:700;
      return tier>=2||prev.credits<cost?prev:{...prev,credits:prev.credits-cost,homeTier:tier+1};
    });
  },[updateSave]);
  const currentOp = getOperative(save.selectedOperative);
  const currentWeapon = getWeapon(save.selectedWeapon);
  const activeMission = getMission(activeMissionId);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0e12] text-[#e6edf3]">
      {/* Isolated WebGL Canvas Container */}
      <div
        ref={mountRef}
        className={`fixed inset-0 z-0 ${screen === 'playing' ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      {/* WebGL context lost graceful fallback */}
      {contextLost && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center"
          style={{ backgroundColor: 'rgba(11, 14, 18, 0.96)' }}
        >
          <h1 className="font-display text-2xl font-bold text-zinc-100">
            Konteks Grafis 3D Terhenti
          </h1>
          <p className="mt-2 max-w-md text-sm text-zinc-400">
            Muat ulang halaman untuk memulihkan mesin grafis WebGL dan melanjutkan misi Anda.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-md bg-amber-500 px-5 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-amber-400 cursor-pointer"
          >
            Muat Ulang Game
          </button>
        </div>
      )}

      {/* MAIN MENU (Live 3D Rotating Showcase behind!) */}
      {screen === 'menu' && (
        <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10">
          {/* Contrast scrim on left edge for sharp typography */}
          <div
            className="pointer-events-none fixed inset-y-0 left-0 w-full max-w-2xl"
            style={{
              background:
                'linear-gradient(90deg, rgba(10,13,18,0.88) 0%, rgba(10,13,18,0.52) 55%, rgba(10,13,18,0) 100%)',
            }}
          />

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between">
            <div className="text-sm font-medium text-zinc-300">
              <span className="font-mono-num text-amber-400">{save.credits} KR</span>
              <span className="mx-2 text-zinc-600">·</span>
              <span className="font-mono-num">{save.totalKills} Eliminasi</span>
              <span className="mx-2 text-zinc-600">·</span>
              <span className="font-mono-num">{save.completedMissions.length}/{MISSIONS.filter(m=>m.type!=='freeroam').length} Misi</span>
            </div>

            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 text-zinc-200 hover:bg-white/10 cursor-pointer"
                style={{ backgroundColor: 'rgba(13, 16, 20, 0.78)' }}
                aria-label="Toggle suara"
                title="Suara"
              >
                {save.soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4 text-zinc-500" />}
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                className="flex h-9 items-center gap-1.5 rounded-md border border-white/15 px-3 text-xs font-medium text-zinc-200 hover:bg-white/10 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(13, 16, 20, 0.78)' }}
              >
                {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
              </button>
            </div>
          </div>

          {/* Left Hero & Primary Actions */}
          <div className="relative z-10 max-w-lg py-6">
            <div className="text-xs font-medium tracking-wider text-amber-400">
              {currentOp.name} · Lv {getHeroLevel(save)} · {currentWeapon.shortName}
            </div>
            <h1 className="mt-2 font-display text-5xl font-bold leading-none tracking-tight text-zinc-50 sm:text-6xl">
              SECTOR ZERO
            </h1>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-300">
              Aftermath · Jelajahi kampanye lanjutan, kembangkan hero dan markas, dan hadapi invasi yang terus berkembang.
            </p>

            <div className="pointer-events-auto mt-7 flex flex-col items-start gap-2.5 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                onClick={() => startMission(MISSIONS.find(m=>m.type!=='freeroam'&&!save.completedMissions.includes(m.id)&&canStartMission(save,m.id))?.id??'m6-freeroam')}
                className="flex h-12 items-center gap-2.5 rounded-md bg-amber-500 px-6 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                Main Sekarang
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.playUiSound();
                  setScreen('missions');
                }}
                className="flex h-12 items-center gap-2 rounded-md border border-white/20 px-5 text-sm font-semibold text-zinc-100 transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(18, 22, 28, 0.8)' }}
              >
                <Compass className="h-4 w-4 text-amber-400" />
                Pilih Misi
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.playUiSound();
                  setScreen('armory');
                }}
                className="flex h-12 items-center gap-2 rounded-md border border-white/20 px-5 text-sm font-semibold text-zinc-100 transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: 'rgba(18, 22, 28, 0.8)' }}
              >
                <Shield className="h-4 w-4 text-sky-400" />
                Gudang &amp; Upgrade
              </button>
            </div>
          </div>

          {/* Bottom Controls Guide */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-400">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span><strong className="text-zinc-200">WASD</strong> Gerak</span>
              <span><strong className="text-zinc-200">Mouse / Klik Kiri</strong> Bidik &amp; Tembak</span>
              <span><strong className="text-zinc-200">Klik Kanan / G</strong> Granat</span>
              <span><strong className="text-zinc-200">Spasi</strong> Dash</span>
              <span><strong className="text-zinc-200">R</strong> Isi Ulang</span>
              <span><strong className="text-zinc-200">F</strong> Senter</span>
              <span><strong className="text-zinc-200">1–4</strong> Ganti Senjata</span>
            </div>
            <div className="flex items-center gap-3">
              <details className="pointer-events-auto relative">
                <summary className="cursor-pointer text-zinc-400 hover:text-zinc-200">Kredit aset</summary>
                <div className="absolute bottom-6 right-0 z-20 w-72 rounded-md border border-white/15 bg-zinc-950 p-3 leading-relaxed text-zinc-200 shadow-xl sm:w-80">
                  <strong>Kendaraan 3D</strong>
                  <p className="mt-1">Car, Broken Car, Pickup Truck, Truck oleh Quaternius: CC0 1.0.</p>
                  <p className="mt-1">Bus oleh Poly by Google, CC BY 3.0, via Poly Pizza. Model diskalakan dan warna/material diredupkan untuk game.</p>
                  <p className="mt-2 break-all text-amber-300">https://poly.pizza/m/4CPpvEmrMoF</p>
                  <p className="break-all text-amber-300">https://creativecommons.org/licenses/by/3.0/</p>
                </div>
              </details>
              <span className="font-mono-num text-zinc-500">Rekor Skor {save.bestScore.toLocaleString('id-ID')}</span>
            </div>
          </div>
        </div>
      )}

      {/* MISSION SELECT */}
      {screen === 'missions' && (
        <MissionSelectPanel
          save={save}
          onStartMission={startMission}
          onBeginNewGamePlus={()=>updateSave(beginNewGamePlus)}
          onBack={returnToMenu}
        />
      )}

      {/* ARMORY (Live 3D Preview on Left) */}
      {screen === 'armory' && (
        <ArmoryPanel
          save={save}
          activeTab={armoryTab}
          onChangeTab={(t) => {
            engineRef.current?.playUiSound();
            setArmoryTab(t);
          }}
          onSelectOperative={handleSelectOperative}
          onBuyOperative={handleBuyOperative}
          onSelectWeapon={handleSelectWeapon}
          onBuyWeapon={handleBuyWeapon}
          onToggleLoadout={handleToggleLoadout}
          onUpgradeWeapon={handleUpgradeWeapon}
          onUpgradeArmor={handleUpgradeArmor}
          onUpgradeHeroSkill={handleHeroSkill}
          onUpgradeHome={handleUpgradeHome}
          onBack={returnToMenu}
        />
      )}

      {/* IN-GAME HUD */}
      {screen === 'playing' && hud && (
        <>
        <GameHud
          hud={hud}
          loadout={save.loadout}
          missionTitle={activeMission.title}
          soundEnabled={save.soundEnabled}
          onTogglePause={() => {
            engineRef.current?.togglePause();
            setScreen('paused');
          }}
          onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
          onToggleSound={toggleSound}
          onSelectSlot={(idx) => engineRef.current?.selectWeaponBySlot(idx)}
          onThrowGrenade={() => engineRef.current?.triggerGrenade()}
          onExtractFreeRoam={() => engineRef.current?.extractFreeRoam()}
          onToggleAI={() => engineRef.current?.toggleAI()}
          onConfirmMission={() => engineRef.current?.confirmMission()}
        />
        <MobileControls onMove={(x,z,held)=>engineRef.current?.setMovementStick(x,z,held)}
          onAim={(x,z,held)=>engineRef.current?.setAimStick(x,z,held)}
          dashCooldown={hud.dashCooldown} reloading={hud.reloading} onDash={()=>engineRef.current?.triggerDash()}
          onReload={()=>engineRef.current?.triggerReload()}/>
        </>
      )}

      {/* PAUSE OVERLAY */}
      {screen === 'paused' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8, 10, 14, 0.78)' }}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-white/15 p-6 text-center"
            style={{ backgroundColor: '#12161c' }}
          >
            <h2 className="font-display text-2xl font-bold text-zinc-100">
              Permainan Dijeda
            </h2>
            <p className="mt-1 text-xs text-zinc-400">{activeMission.title}</p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.togglePause();
                  setScreen('playing');
                }}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-amber-500 text-sm font-bold text-zinc-950 hover:bg-amber-400 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Lanjutkan
              </button>
              <button
                type="button"
                onClick={() => startMission(activeMissionId)}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-white/15 bg-white/5 text-sm font-medium text-zinc-200 hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Ulangi Misi
              </button>
              <button
                type="button"
                onClick={returnToMenu}
                className="flex h-11 w-full items-center justify-center rounded-md border border-white/10 text-sm font-medium text-zinc-400 hover:text-zinc-100 cursor-pointer"
              >
                Kembali ke Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT RESULT */}
      {(screen === 'victory' || screen === 'defeat') && lastResult && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(8, 10, 14, 0.85)' }}
        >
          <div
            className="w-full max-w-md rounded-xl border border-white/15 p-6"
            style={{ backgroundColor: '#12161c' }}
          >
            <div
              className={`text-xs font-semibold ${
                lastResult.victory ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {lastResult.isFreeRoam
                ? 'Ekstraksi Berhasil'
                : lastResult.victory
                ? 'Misi Selesai'
                : 'Prajurit Gugur'}
            </div>
            <h2 className="mt-1 font-display text-3xl font-bold text-zinc-50">
              {lastResult.missionTitle}
            </h2>

            <div className="mt-5 grid grid-cols-2 gap-3 border-y border-white/10 py-4 font-mono-num">
              <div>
                <div className="text-xs text-zinc-400">Eliminasi</div>
                <div className="text-xl font-semibold text-zinc-100">{lastResult.kills}</div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Skor</div>
                <div className="text-xl font-semibold text-zinc-100">
                  {lastResult.score.toLocaleString('id-ID')}
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Kredit Pertempuran</div>
                <div className="text-xl font-semibold text-amber-400">
                  +{lastResult.creditsEarned} KR
                </div>
              </div>
              <div>
                <div className="text-xs text-zinc-400">Bonus Misi</div>
                <div className="text-xl font-semibold text-emerald-400">
                  +{lastResult.rewardBonus} KR
                </div>
              </div>
            </div>

            {lastResult.isFreeRoam && (
              <div className="mt-3 text-xs text-zinc-300 font-mono-num">
                Sarang alien dihancurkan: {lastResult.nestsDestroyed}
              </div>
            )}

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={() => startMission(lastResult.missionId)}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-md bg-amber-500 text-sm font-bold text-zinc-950 hover:bg-amber-400 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Main Lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.returnToShowcase();
                  setScreen('armory');
                }}
                className="flex h-11 flex-1 items-center justify-center rounded-md border border-white/15 bg-white/5 text-sm font-semibold text-zinc-100 hover:bg-white/10 cursor-pointer"
              >
                Upgrade
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.returnToShowcase();
                  setScreen('missions');
                }}
                className="flex h-11 flex-1 items-center justify-center rounded-md border border-white/15 bg-white/5 text-sm font-semibold text-zinc-100 hover:bg-white/10 cursor-pointer"
              >
                Misi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
