import { ArrowLeft, Check, Compass, Play, Skull } from 'lucide-react';
import { MISSIONS } from '../game/data';
import type { MissionDef, SaveData } from '../game/types';

interface MissionSelectPanelProps {
  save: SaveData;
  onStartMission: (missionId: string) => void;
  onBack: () => void;
}

export function MissionSelectPanel({
  save,
  onStartMission,
  onBack,
}: MissionSelectPanelProps) {
  const campaign = MISSIONS.filter((m) => m.type === 'campaign');
  const special = MISSIONS.filter((m) => m.type !== 'campaign');

  const renderCard = (m: MissionDef) => {
    const done = save.completedMissions.includes(m.id);
    const isBoss = m.type === 'boss';
    const isFree = m.type === 'freeroam';

    return (
      <div
        key={m.id}
        className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
          isBoss
            ? 'border-red-500/35 hover:border-red-400/60'
            : isFree
            ? 'border-emerald-500/35 hover:border-emerald-400/60'
            : 'border-white/10 hover:border-amber-400/50'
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
          onClick={() => onStartMission(m.id)}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            isBoss
              ? 'bg-red-600 text-white hover:bg-red-500'
              : isFree
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
          }`}
        >
          {isBoss ? <Skull className="h-4 w-4" /> : isFree ? <Compass className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {isBoss ? 'Hadapi Bos' : isFree ? 'Masuk Free Roam' : 'Mulai Misi'}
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
              4 Misi Kampanye · 1 Pertarungan Bos · 1 Mode Free Roam
            </p>
          </div>
        </div>
        <div className="text-right font-mono-num">
          <div className="text-xs text-zinc-400">Kredit Tersedia</div>
          <div className="text-xl font-semibold text-amber-400">{save.credits} KR</div>
        </div>
      </div>

      <div className="tactical-scroll mx-auto mt-6 w-full max-w-6xl flex-1 overflow-y-auto pb-6">
        <div className="mb-3 text-sm font-medium text-zinc-300">Misi Kampanye</div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {campaign.map(renderCard)}
        </div>

        <div className="mb-3 mt-7 text-sm font-medium text-zinc-300">
          Operasi Khusus &amp; Free Roam
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {special.map(renderCard)}
        </div>
      </div>
    </div>
  );
}
