import { ArrowLeft, Check, Lock, Shield, User, Wrench } from 'lucide-react';
import { ARMOR_UPGRADES, OPERATIVES, WEAPONS } from '../game/data';
import {
  computeWeaponStats,
  computePlayerStats,
  getArmorUpgradeCost,
  getWeaponUpgradeCost,
} from '../game/storage';
import { HERO_SKILLS, HERO_SKILL_CAP, HERO_LEVEL_CAP, heroProgressInfo } from '../game/progression';
import { WEAPON_UPGRADE_CAP } from '../game/veteranUpgrades';
import type {
  HeroSkillId,
  ArmorUpgradeId,
  ArmoryTab,
  OperativeId,
  SaveData,
  WeaponId,
  WeaponFinish,
} from '../game/types';

interface ArmoryPanelProps {
  touchUi?:boolean;
  save: SaveData;
  activeTab: ArmoryTab;
  onChangeTab: (tab: ArmoryTab) => void;
  onSelectOperative: (id: OperativeId) => void;
  onBuyOperative: (id: OperativeId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onChangeWeaponFinish?:(id:WeaponId,finish:WeaponFinish)=>void;
  onHeroFinish?:(id:OperativeId,finish:WeaponFinish)=>void;
  onBuyWeapon: (id: WeaponId) => void;
  onToggleLoadout: (id: WeaponId) => void;
  onUpgradeWeapon: (id: WeaponId, stat: 'damage' | 'fireRate' | 'mag') => void;
  onUpgradeArmor: (id: ArmorUpgradeId) => void;
  onUpgradeHeroSkill: (id:OperativeId,skill:HeroSkillId)=>void;
  onUpgradeHome:()=>void;
  onBack: () => void;
}

const FINISHES:ReadonlyArray<{id:WeaponFinish;label:string;color:string}>= [
  {id:'original',label:'Asli',color:'#a2aebd'},
  {id:'ash',label:'Abu',color:'#475569'},
  {id:'ocean',label:'Samudra',color:'#2382a1'},
  {id:'ember',label:'Bara',color:'#b96c3d'},
];

export function ArmoryPanel({
  touchUi=false,
  save,
  activeTab,
  onChangeTab,
  onSelectOperative,
  onBuyOperative,
  onSelectWeapon,
  onChangeWeaponFinish,
  onHeroFinish,
  onBuyWeapon,
  onToggleLoadout,
  onUpgradeWeapon,
  onUpgradeArmor,
  onUpgradeHeroSkill,
  onUpgradeHome,
  onBack,
}: ArmoryPanelProps) {
  const hero=heroProgressInfo(save), player=computePlayerStats(save), tier=save.homeTier??0;
  const renderStatBar = (label: string, value: number, accent = 'bg-amber-400') => (
    <div>
      <div className="flex justify-between text-xs text-zinc-400">
        <span>{label}</span>
        <span className="font-mono-num text-zinc-200">{value}</span>
      </div>
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-sm bg-black/50">
        <div className={`h-full ${accent}`} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex items-stretch justify-end p-4 sm:p-6">
      {/* Left side stays open so user sees live 3D operative & weapon rotating */}
      <div className="pointer-events-auto flex w-full max-w-xl flex-col overflow-hidden rounded-xl border border-white/15" style={{ backgroundColor: 'rgba(13, 16, 20, 0.94)' }}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 items-center justify-center rounded-md border border-white/15 text-zinc-200 hover:bg-white/10 cursor-pointer"
              aria-label="Kembali"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="font-display text-xl font-bold text-zinc-100">
                Gudang Senjata &amp; Armor
              </h2>
              <p className="text-xs text-zinc-400">Pratinjau 3D langsung di sisi kiri</p>
            </div>
          </div>
          <div className="text-right font-mono-num">
            <div className="text-[11px] text-zinc-400">Kredit</div>
            <div className="text-lg font-semibold text-amber-400">{save.credits} KR</div>
          </div>
        </div>

        {/* Segmented tabs */}
        <div className="flex items-center gap-1 border-b border-white/10 px-5 py-2.5">
          {(
            [
              { id: 'operative', label: 'Karakter', Icon: User },
              { id: 'weapons', label: 'Senjata', Icon: Wrench },
              { id: 'armor', label: 'Upgrade Armor', Icon: Shield },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTab(id)}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        {/* Scrollable body */}
        <div className="tactical-scroll flex-1 overflow-y-auto p-5">
          {activeTab === 'operative' && (
            <div className="flex flex-col gap-3">
              <section className="rounded-lg border border-emerald-400/30 bg-emerald-950/30 p-3">
                <div className="flex justify-between items-center"><div><div className="text-[11px] text-emerald-300 font-semibold">PROGRES HERO</div><h3 className="font-display text-xl text-zinc-100">Level {hero.level}</h3></div><div className="text-right"><b className="text-lg text-amber-400">{hero.points}</b><div className="text-[10px] text-zinc-400">Poin skill</div></div></div>
                <div className="mt-2 text-xs text-zinc-300 flex justify-between"><span>XP {hero.xp.toLocaleString('id-ID')} · Maks Lv {HERO_LEVEL_CAP}</span><span>{hero.level>=HERO_LEVEL_CAP?'MAKS':hero.to-hero.xp+' XP lagi'}</span></div>
                <div className="h-2 rounded-full bg-black/50 overflow-hidden mt-1"><div className="h-full bg-emerald-400 rounded-full" style={{width:hero.percent+'%'}}/></div>
                <div className="mt-2 grid grid-cols-3 gap-1 text-xs text-zinc-300 text-center"><span>♥ {player.maxHp} HP</span><span>◆ {player.maxShield} Shield</span><span>⚡ {player.dashCooldown.toFixed(1)} dtk</span></div>
                <div className="grid grid-cols-2 gap-1.5 mt-3">
                  {HERO_SKILLS.map(skill=><button key={skill.id} type="button" disabled={hero.points===0||hero.skills[skill.id]>=HERO_SKILL_CAP} onClick={()=>onUpgradeHeroSkill(save.selectedOperative,skill.id)} className="rounded-md p-2 text-left border border-white/10 bg-white/5 disabled:opacity-50 enabled:hover:border-emerald-400 cursor-pointer">
                    <div className="flex items-center justify-between gap-1 text-xs font-semibold text-zinc-100"><span>{skill.name}</span><span className="text-emerald-400">{hero.skills[skill.id]}/{HERO_SKILL_CAP} +</span></div><div className="text-[10px] mt-1 text-zinc-400">{skill.description}</div>
                  </button>)}
                </div>
                <p className="mt-2 text-[10px] text-zinc-400">XP disimpan setiap eliminasi. Setiap level memberi 2 poin, khusus hero yang digunakan.</p>
              </section>
              <section className="rounded-lg border border-sky-400/25 bg-sky-950/30 p-3 flex items-center justify-between">
                <div><div className="text-xs font-semibold text-sky-300">MARKAS PENYINTAS</div><div className="text-sm text-zinc-100">{['Tempat singgah','Pos darurat','Markas diperkuat'][Math.max(0,Math.min(2,tier))]}</div><div className="text-[10px] text-zinc-400">Tier {tier+1}/3 · permanen</div></div>
                <button type="button" disabled={tier>=2||save.credits<(tier===0?350:700)} onClick={onUpgradeHome} className="rounded-md bg-sky-400 text-zinc-950 text-xs font-bold px-3 py-2 disabled:opacity-50">{tier>=2?'MAKS':tier===0?'Upgrade · 350 KR':'Upgrade · 700 KR'}</button>
              </section>
              {OPERATIVES.map((op) => {
                const unlocked = save.unlockedOperatives.includes(op.id);
                const selected = save.selectedOperative === op.id;
                const canBuy = save.credits >= op.unlockCost;
                return (
                  <div
                    key={op.id}
                    className={`rounded-lg border p-4 ${
                      selected
                        ? 'border-amber-400/70 bg-amber-500/10'
                        : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs text-zinc-400">
                          {op.callsign} · {op.role} · Lv {heroProgressInfo(save,op.id).level}
                        </div>
                        <h3 className="mt-0.5 font-display text-lg font-semibold text-zinc-100">
                          {op.name}
                        </h3>
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectOperative(op.id)}
                          className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                            selected
                              ? 'bg-amber-500 text-zinc-950'
                              : 'border border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10'
                          }`}
                        >
                          {selected ? 'Dipakai' : 'Pilih'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuyOperative(op.id)}
                          className={`flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                            canBuy
                              ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer'
                              : 'bg-white/10 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          <span className="font-mono-num">{op.unlockCost} KR</span>
                        </button>
                      )}
                    </div>

                    <p className="mt-2 text-xs text-zinc-300">{op.description}</p>
                    {selected&&unlocked&&onHeroFinish&&['survivor-lis','survivor-matt'].includes(op.id)&&<div className="mt-3 pt-2 border-t border-white/10">
                      <div className="text-[11px] text-zinc-400 mb-1">Warna perlengkapan · kosmetik</div>
                      <div className="flex flex-wrap gap-2">{FINISHES.map(f=><button key={f.id} type="button" aria-label={'Perlengkapan '+f.label} aria-pressed={(save.heroFinishes?.[op.id]??'original')===f.id} onClick={()=>onHeroFinish(op.id,f.id)} className="rounded-md border border-white/20 px-2 py-1.5 text-xs flex items-center gap-1.5">
                        <i className="h-3 w-3 rounded-full" style={{background:f.color}}/>{f.label}{(save.heroFinishes?.[op.id]??'original')===f.id&&<Check className="h-3 w-3 text-amber-300"/>}
                      </button>)}</div>
                    </div>}

                    <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                      {renderStatBar('Nyawa', op.stats.hpLabel, 'bg-emerald-400')}
                      {renderStatBar('Kecepatan', op.stats.speedLabel, 'bg-amber-400')}
                      {renderStatBar('Perisai', op.stats.shieldLabel, 'bg-sky-400')}
                      {renderStatBar('Kritis', op.stats.critLabel, 'bg-rose-400')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'weapons' && (
            <div className="flex flex-col gap-3">
              <div className="mb-1 text-xs text-zinc-400">
                Loadout aktif ({save.loadout.length}/4): {touchUi?'ketuk gambar senjata saat bertempur.':'tekan 1–4 atau scroll mouse saat bertempur.'}
              </div>
              {WEAPONS.map((w) => {
                const unlocked = save.unlockedWeapons.includes(w.id);
                const selected = save.selectedWeapon === w.id;
                const inLoadout = save.loadout.includes(w.id);
                const stats = computeWeaponStats(save, w.id);
                const up = save.weaponUpgrades[w.id] ?? { damage: 1, fireRate: 1, mag: 1 };
                const canBuy = save.credits >= w.unlockCost;

                return (
                  <div
                    key={w.id}
                    className={`rounded-lg border p-4 ${
                      selected
                        ? 'border-amber-400/70 bg-amber-500/10'
                        : 'border-white/10 bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-zinc-400">{w.category}</div>
                        <h3 className="mt-0.5 font-display text-base font-semibold text-zinc-100">
                          {w.name}
                        </h3>
                      </div>

                      {unlocked ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onToggleLoadout(w.id)}
                            className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                              inLoadout
                                ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                                : 'border-white/15 bg-white/5 text-zinc-300 hover:bg-white/10'
                            }`}
                          >
                            {inLoadout && <Check className="h-3 w-3" />}
                            {inLoadout ? 'Slot' : '+ Slot'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectWeapon(w.id)}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                              selected
                                ? 'bg-amber-500 text-zinc-950'
                                : 'border border-white/15 bg-white/5 text-zinc-100 hover:bg-white/10'
                            }`}
                          >
                            {selected ? 'Utama' : 'Lihat'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => onBuyWeapon(w.id)}
                          className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap ${
                            canBuy
                              ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer'
                              : 'bg-white/10 text-zinc-500 cursor-not-allowed'
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          <span className="font-mono-num">{w.unlockCost} KR</span>
                        </button>
                      )}
                    </div>

                    <p className="mt-1.5 text-xs text-zinc-300">{w.description}</p>

                    <div className="mt-2.5 flex items-center gap-3 font-mono-num text-xs text-zinc-400">
                      <span>DMG {stats.damage}{stats.pellets > 1 ? `×${stats.pellets}` : ''}</span>
                      <span className="text-zinc-600">·</span>
                      <span>ROF {stats.fireRate}/d</span>
                      <span className="text-zinc-600">·</span>
                      <span>MAG {stats.magSize}</span>
                    </div>

                    {unlocked&&onChangeWeaponFinish&&<div className="mt-3 border-t border-white/10 pt-2.5">
                      <div className="mb-1.5 text-[11px] text-zinc-400">Finishing visual · tanpa perubahan statistik</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {FINISHES.map(f=>{
                          const active=(save.weaponFinishes?.[w.id]??'original')===f.id;
                          return <button key={f.id} type="button" aria-label={'Warna '+w.name+' '+f.label} aria-pressed={active}
                            onClick={()=>onChangeWeaponFinish(w.id,f.id)}
                            className={'flex flex-col items-center justify-center gap-1 rounded-md border px-1 py-1.5 text-[10px] cursor-pointer '+(active?'border-amber-400/80 bg-amber-500/15 text-amber-100':'border-white/10 bg-white/5 text-zinc-300 hover:border-white/40')}>
                            <i className="h-3.5 w-5 rounded-full border border-white/30" aria-hidden="true" style={{background:f.color}}/>{f.label}
                          </button>
                        })}
                      </div>
                    </div>}

                    {unlocked && (
                      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/10 pt-3">
                        {(
                          [
                            { key: 'damage', label: 'Kerusakan', lvl: up.damage },
                            { key: 'fireRate', label: 'Laju Tembak', lvl: up.fireRate },
                            { key: 'mag', label: 'Magasin', lvl: up.mag },
                          ] as const
                        ).map((item) => {
                          const cost = getWeaponUpgradeCost(w.id, item.lvl);
                          const maxed = item.lvl >= WEAPON_UPGRADE_CAP;
                          const affordable = save.credits >= cost && !maxed;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              disabled={!affordable}
                              onClick={() => onUpgradeWeapon(w.id, item.key)}
                              className={`flex flex-col items-start rounded-md border px-2.5 py-2 text-left transition-colors ${
                                maxed
                                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 cursor-default'
                                  : affordable
                                  ? 'border-amber-400/40 bg-amber-500/10 text-zinc-100 hover:bg-amber-500/20 cursor-pointer'
                                  : 'border-white/10 bg-white/[0.02] text-zinc-500 cursor-not-allowed'
                              }`}
                            >
                              <span className="text-[11px]">{item.label}{item.lvl>=5&&!maxed?<small className="ml-1 text-amber-300">◆</small>:null}</span>
                              <span className="mt-0.5 font-mono-num text-xs font-semibold">
                                Lv {item.lvl}/{WEAPON_UPGRADE_CAP}
                              </span>
                              <span className="font-mono-num text-[11px] text-amber-300">
                                {maxed ? 'Maks' : `${cost.toLocaleString('id-ID')} KR`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {activeTab === 'armor' && (
            <div className="flex flex-col gap-3">
              {ARMOR_UPGRADES.map((up) => {
                const lvl = save.armorUpgrades[up.id] ?? 1;
                const maxed = lvl >= up.maxLevel;
                const cost = getArmorUpgradeCost(up.id, lvl);
                const affordable = save.credits >= cost && !maxed;
                return (
                  <div
                    key={up.id}
                    className="rounded-lg border border-white/10 bg-white/[0.03] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-base font-semibold text-zinc-100">
                          {up.name}
                        </h3>
                        <p className="mt-1 text-xs text-zinc-300">{up.description}</p>
                        <div className="mt-2 font-mono-num text-xs text-amber-300">
                          Lv {lvl}/{up.maxLevel} · {up.effectLabel(lvl)}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => onUpgradeArmor(up.id)}
                        className={`rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 ${
                          maxed
                            ? 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 cursor-default'
                            : affordable
                            ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400 cursor-pointer'
                            : 'bg-white/10 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        <span className="font-mono-num">{maxed ? 'Maks' : `${cost.toLocaleString('id-ID')} KR`}</span>
                      </button>
                    </div>
                    <div className="mt-3 flex gap-1.5">
                      {Array.from({ length: up.maxLevel }).map((_, idx) => (
                        <div
                          key={idx}
                          className={`h-1.5 flex-1 rounded-sm ${
                            idx < lvl ? 'bg-amber-400' : 'bg-white/10'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
