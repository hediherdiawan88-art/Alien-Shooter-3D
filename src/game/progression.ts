import type { HeroProgress, HeroSkillId, OperativeId, SaveData } from './types';

export const HERO_LEVEL_CAP = 120;
export const HERO_SKILL_CAP = 15;
export const HERO_SKILLS: {id:HeroSkillId;name:string;description:string}[] = [
  {id:'vitality',name:'Vitalitas',description:'+12 HP tiap tingkat'},
  {id:'guard',name:'Pelindung',description:'+9 perisai dan 1,2% ketahanan'},
  {id:'mobility',name:'Kelincahan',description:'+2% kecepatan gerak'},
  {id:'stamina',name:'Stamina',description:'Pemulihan dash 3,5% lebih cepat'},
  {id:'recovery',name:'Pemulihan',description:'+6% regenerasi perisai'},
  {id:'focus',name:'Fokus',description:'+1,2% peluang kritis'},
];
const HERO_IDS: readonly OperativeId[] = ['vanguard','specter','juggernaut','survivor-lis','survivor-matt','survivor-sam','survivor-shaun'];

export function xpForLevel(level:number) {
  const n=Math.max(0,Math.min(HERO_LEVEL_CAP-1,Math.floor(level)-1));
  return 100*n + 24*n*(n-1)/2;
}
export const HERO_XP_CAP = xpForLevel(HERO_LEVEL_CAP);

function boundedInt(v:unknown,max:number) {
  return typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,Math.floor(v))):0;
}
function normalizeHero(raw?:Partial<HeroProgress>):HeroProgress {
  const xp=boundedInt(raw?.xp,HERO_XP_CAP);
  const skills=Object.fromEntries(HERO_SKILLS.map(s=>[s.id,0])) as Record<HeroSkillId,number>;
  let effectivePoints=(levelForXp(xp)-1)*2;
  for(const {id} of HERO_SKILLS){
    const n=Math.min(effectivePoints,boundedInt(raw?.skills?.[id],HERO_SKILL_CAP));
    skills[id]=n;effectivePoints-=n;
  }
  return {xp,skills};
}
export function levelForXp(raw:number) {
  const xp=boundedInt(raw,HERO_XP_CAP);
  let lo=1,hi=HERO_LEVEL_CAP;
  while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(xp>=xpForLevel(mid))lo=mid;else hi=mid-1;}
  return lo;
}

/** Legacy aggregate kills are credited once to the selected veteran, never duplicated. */
export function migrateHeroProgress(save:Pick<SaveData,'heroProgress'|'selectedOperative'|'totalKills'>):NonNullable<SaveData['heroProgress']> {
  const result:NonNullable<SaveData['heroProgress']>={};
  if(save.heroProgress && typeof save.heroProgress==='object'){
    for(const id of HERO_IDS) if(save.heroProgress[id]) result[id]=normalizeHero(save.heroProgress[id]);
  } else {
    const id=HERO_IDS.includes(save.selectedOperative)?save.selectedOperative:'vanguard';
    const xp=boundedInt(boundedInt(save.totalKills,HERO_XP_CAP)*15,HERO_XP_CAP);
    result[id]=normalizeHero({xp});
  }
  return result;
}
export function getHeroProgress(save:SaveData,id:OperativeId=save.selectedOperative):HeroProgress {
  return normalizeHero(migrateHeroProgress(save)[id]);
}
export function getHeroLevel(save:SaveData,id:OperativeId=save.selectedOperative):number {
  return levelForXp(getHeroProgress(save,id).xp);
}
export function heroProgressInfo(save:SaveData,id:OperativeId=save.selectedOperative) {
  const progress=getHeroProgress(save,id),level=levelForXp(progress.xp);
  const points=(level-1)*2-Object.values(progress.skills).reduce((sum,n)=>sum+n,0);
  const from=xpForLevel(level),to=xpForLevel(level+1);
  return { ...progress,level,points,from,to,percent:level>=HERO_LEVEL_CAP?100:100*(progress.xp-from)/Math.max(1,to-from) };
}
export function awardHeroXp(save:SaveData,id:OperativeId,amount:number):SaveData {
  if(!save.unlockedOperatives.includes(id))return save;
  const increment=boundedInt(amount,HERO_XP_CAP);
  if(!increment)return save;
  const progress=getHeroProgress(save,id);
  return {...save,heroProgress:{...migrateHeroProgress(save),[id]:{...progress,xp:Math.min(HERO_XP_CAP,progress.xp+increment)}}};
}
export function upgradeHeroSkill(save:SaveData,id:OperativeId,skill:HeroSkillId):SaveData {
  if(!save.unlockedOperatives.includes(id)||!HERO_SKILLS.some(s=>s.id===skill))return save;
  const p=heroProgressInfo(save,id);
  if(p.points<=0||p.skills[skill]>=HERO_SKILL_CAP)return save;
  return {...save,heroProgress:{...migrateHeroProgress(save),[id]:{xp:p.xp,skills:{...p.skills,[skill]:p.skills[skill]+1}}}};
}
