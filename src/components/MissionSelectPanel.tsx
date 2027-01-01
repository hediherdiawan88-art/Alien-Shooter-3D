import { EXPEDITION_ENTRY, EXPEDITION_MISSIONS, EXPEDITION_NESTS, EXPEDITION_SIZE, isExpedition, normalizeExpedition } from '../game/expedition';
import { ArrowLeft, Check, Compass, Play, Skull, Lock, CalendarDays, Repeat, Gem, Globe2 } from 'lucide-react';
import { MISSIONS } from '../game/data';
import type { MissionDef, SaveData } from '../game/types';
import { AFTERMATH_STORY_IDS, AFTERMATH_LEGENDARY_IDS, RARE_RELICS, MAX_NG_PLUS, normalizeAftermath, missionLockName, dailyGoalForSave, dailyGoalLabel, canBeginNewGamePlus, isAftermathMission } from '../game/aftermathStory';

interface MissionSelectPanelProps {
  save: SaveData;
  onStartMission: (missionId: string) => void;
  onBack: () => void;
  onBeginNewGamePlus?: () => void;
}

export function MissionSelectPanel({
  save,
  onStartMission,
  onBack,
  onBeginNewGamePlus,
}: MissionSelectPanelProps) {
  const campaign = MISSIONS.filter((m) => m.type === 'campaign' && !isAftermathMission(m.id));
  const special = MISSIONS.filter((m) => m.type !== 'campaign' && !isAftermathMission(m.id) && !isExpedition(m.id));
  const aftermath = MISSIONS.filter((m)=>(AFTERMATH_STORY_IDS as readonly string[]).includes(m.id));
  const legendary = MISSIONS.filter((m)=>(AFTERMATH_LEGENDARY_IDS as readonly string[]).includes(m.id));
  const state = normalizeAftermath(save.aftermath);
  const daily=dailyGoalForSave(save);
  const ngReady=canBeginNewGamePlus(save);
  const expedition=normalizeExpedition(save.expedition);
  const expeditionLock=missionLockName(save,EXPEDITION_ENTRY);

  const renderCard = (m: MissionDef) => {
    const isCycleStory = state.cycle>0 && (AFTERMATH_STORY_IDS as readonly string[]).includes(m.id);
    const done = isCycleStory ? state.cycleWins.includes(m.id) : save.completedMissions.includes(m.id);
    const isBoss = m.type === 'boss';
    const isFree = m.type === 'freeroam';
    const lock = missionLockName(save, m.id);

    return (
      <div
        key={m.id}
        className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
          isBoss
            ? 'border-red-500/35 hover:border-red-400/60'
            : isFree
            ? 'border-emerald-500/35 hover:border-emerald-400/60'
            : isAftermathMission(m.id) ? 'border-violet-500/35 hover:border-violet-300/60' : 'border-white/10 hover:border-amber-400/50'
        }`}
        style={{ backgroundColor: 'rgba(18, 22, 28, 0.92)' }}
      >
        <div>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs text-zinc-400">
                {m.number} · {m.subtitle}
              </div>
              <h3 className="mt-1 font-display text-lg font-semibold text-zinc-100">
                {m.title}
              </h3>
            </div>
            {done && (
              <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Selesai
              </span>
            )}
          </div>

          <p className="mt-2 text-xs leading-relaxed text-zinc-300">
            {m.description}
          </p>

          <div className="mt-3 border-t border-white/10 pt-2.5 text-xs text-zinc-400">
            <div>Tujuan: {m.objective}</div>
            <div className="mt-1 flex items-center gap-2 font-mono-num">
              <span className={isBoss ? 'text-red-300' : isFree ? 'text-emerald-300' : 'text-zinc-300'}>
                {m.difficulty}
              </span>
              <span className="text-zinc-600">·</span>
              <span className="text-amber-300">
                {isFree ? `+100 KR / Sarang` : `+${m.rewardCredits} KR`}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => { if(!lock) onStartMission(m.id); }}
          disabled={Boolean(lock)}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-normal leading-tight ${
            lock ? 'bg-zinc-800 text-zinc-400 cursor-not-allowed opacity-75' : isBoss
              ? 'bg-red-600 text-white hover:bg-red-500'
              : isFree
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
          }`}
        >
          {lock ? <Lock className="h-4 w-4" /> : isBoss ? <Skull className="h-4 w-4" /> : isFree ? <Compass className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {lock ? `Selesaikan ${lock}` : isBoss ? 'Hadapi Bos' : isFree ? 'Masuk Free Roam' : 'Mulai Misi'}
        </button>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col p-5 sm:p-8"
      style={{ backgroundColor: 'rgba(9, 12, 16, 0.86)' }}
    >
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-white/10 pb-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 items-center gap-2 rounded-md border border-white/15 px-3.5 text-sm text-zinc-200 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            Kembali
          </button>
          <div>
            <h2 className="font-display text-2xl font-bold text-zinc-100">
              Pilih Misi Operasi
            </h2>
            <p className="text-xs text-zinc-400">
              {MISSIONS.filter(m=>m.type==='campaign').length} Kampanye · {MISSIONS.filter(m=>m.type==='boss').length} Bos · Free Roam
            </p>
          </div>
        </div>
        <div className="text-right font-mono-num">
          <div className="text-xs text-zinc-400">Kredit Tersedia</div>
          <div className="text-xl font-semibold text-amber-400">{save.credits} KR</div>
        </div>
      </div>

      <div className="tactical-scroll mx-auto mt-6 w-full max-w-6xl flex-1 overflow-y-auto pb-6">
        <div className="mb-5 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-sky-400/25 bg-sky-950/25 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-sky-300"><CalendarDays size={16}/> Kontrak Harian Offline</div>
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-zinc-300">
              <span>{dailyGoalLabel(daily)} · {daily.progress}/{daily.target}</span>
              <span className="font-mono-num text-amber-300">+{daily.reward} KR</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-sky-400" style={{width:`${100*daily.progress/daily.target}%`}}/></div>
            <p className="mt-1 text-[11px] text-zinc-400">{daily.claimed?'✓ Hadiah sudah diterima':'Progress & hadiah dicatat saat hasil misi'} · {daily.date}</p>
          </div>
          <div className="rounded-lg border border-fuchsia-400/25 bg-fuchsia-950/20 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-fuchsia-300"><Gem size={16}/> Arsip Relik · {state.relics.length}/4</div>
            <div className="mt-2 space-y-1 text-xs text-zinc-300">
              {state.relics.length?state.relics.map(id=><p key={id}><b className="text-fuchsia-200">{RARE_RELICS[id].name}</b> · {RARE_RELICS[id].description}</p>):<p>Relik langka dapat diperoleh dari misi Aftermath dan bos legendaris. Bonus berlaku ke semua hero.</p>}
            </div>
          </div>
          <div className="rounded-lg border border-amber-400/25 bg-amber-950/20 p-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-300"><Repeat size={16}/> New Game+ · {state.cycle}/{MAX_NG_PLUS}</div>
            <p className="mt-1 text-xs text-zinc-300">{state.cycle>0?`Selesaikan ulang Aftermath (${state.cycleWins.length}/4) untuk putaran berikutnya.`:'Tamatkan Aftermath untuk memulai putaran lebih sulit.'} Hero, kredit, upgrade dan misi tetap tersimpan.</p>
            {onBeginNewGamePlus&&<button type="button" onClick={onBeginNewGamePlus} disabled={!ngReady} className="mt-2 w-full rounded-md border border-amber-400/30 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">{state.cycle>=MAX_NG_PLUS?'Tingkat maksimum':`Mulai New Game+ ${state.cycle+1}`}</button>}
          </div>
        </div>
        <div className="mb-5 rounded-xl border border-orange-400/40 bg-gradient-to-br from-orange-950/40 via-zinc-950/65 to-rose-950/40 p-4">
          <div className="flex items-center gap-2 text-xs font-bold tracking-widest text-orange-300"><Globe2 size={18}/> EKSPANSI · AFTER THE FALL</div>
          <h3 className="mt-1 text-xl font-display font-bold text-zinc-100">Dunia Setelah Kehancuran</h3>
          <p className="mt-1 text-xs leading-relaxed text-zinc-300">Satu dunia luas dengan empat wilayah yang menyatu. Berjalan langsung ke mana saja, tanpa gerbang, teleport atau loading. Terbuka setelah semua misi kampanye dan bos selesai. Bersihkan 16 sarang untuk membangunkan Raja Terminus di Horizon Nol. Makin lama, makin rusuh.</p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-mono-num text-orange-200"><span>Sektor {expedition.furthest}/{EXPEDITION_SIZE}</span><span>Rekor sarang {expedition.bestNests}/{EXPEDITION_SIZE*EXPEDITION_NESTS}</span><span>Ekspedisi tamat {expedition.successful}</span></div>
          <div className="mt-3 flex flex-wrap gap-1.5">{EXPEDITION_MISSIONS.map((m,i)=><span key={m.id} className="rounded-md bg-white/5 px-2 py-1 text-[11px] text-zinc-300">{i+1}. {m.title}</span>)}</div>
          <button type="button" aria-label="Mulai Ekspedisi Setelah Kehancuran" disabled={Boolean(expeditionLock)} onClick={()=>onStartMission(EXPEDITION_ENTRY)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-orange-500 px-4 py-2.5 text-sm font-bold text-zinc-950 hover:bg-orange-400 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
            {expeditionLock?<Lock size={15}/>:<Compass size={16}/>} {expeditionLock?'Selesaikan '+expeditionLock:'Jelajahi Dunia Terbuka'}
          </button>
        </div>
        <div className="mb-3 text-sm font-medium text-zinc-300">Misi Kampanye · Bab Awal</div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {campaign.map(renderCard)}
        </div>

        <div className="mb-3 mt-7 text-sm font-medium text-zinc-300">
          Operasi Khusus &amp; Free Roam
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {special.map(renderCard)}
        </div>
        <div className="mb-3 mt-7 text-sm font-semibold text-violet-300">Bab Baru · Aftermath</div>
        <p className="mb-3 text-xs text-zinc-400">Cerita lanjutan setelah Matriarch Leviathan. Buka misi berikutnya secara berurutan.</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">{aftermath.map(renderCard)}</div>
        <div className="mb-3 mt-7 text-sm font-semibold text-red-300">Bos Legendaris · Endgame</div>
        <p className="mb-3 text-xs text-zinc-400">Tantangan veteran setelah Apex Warden. Relik dan kredit tambahan menanti.</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{legendary.map(renderCard)}</div>
      </div>
    </div>
  );
}
