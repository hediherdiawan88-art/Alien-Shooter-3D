// Single source for the expanded ranks. Ranks 1–5 retain their original
// effects/costs; more gradual veteran gains balance the long expedition.
export const WEAPON_UPGRADE_CAP = 12;
export const ARMOR_UPGRADE_CAP = 12;
export function upgradeRank(value:unknown,cap:number){
  return typeof value==='number'&&Number.isFinite(value)?Math.max(1,Math.min(cap,Math.floor(value))):1;
}
export function rankGain(level:number,baseGain:number,veteranGain:number){
  const rank=upgradeRank(level,12);
  return Math.min(4,rank-1)*baseGain+Math.max(0,rank-5)*veteranGain;
}
export function veteranCost(base:number,legacyMultiplier:number,currentLevel:number){
  const rank=upgradeRank(currentLevel,12);
  return Math.round(base*Math.pow(legacyMultiplier,Math.min(4,rank-1))*Math.pow(1.24,Math.max(0,rank-5)));
}
export const armorEffects = {
  plating: (rank:number)=>({hp:rankGain(rank,25,18),reduction:rankGain(rank,.04,.025)}),
  shield: (rank:number)=>({shield:rankGain(rank,22,17),regen:rankGain(rank,.2,.12)}),
  servos: (rank:number)=>({speed:rankGain(rank,.06,.03),dash:rankGain(rank,.1,.035)}),
  ordnance: (rank:number)=>({capacity:2+Math.floor((upgradeRank(rank,ARMOR_UPGRADE_CAP)-1)/2),damage:rankGain(rank,.25,.12),radius:rankGain(rank,.5,.2),magnet:rankGain(rank,1.1,.45)}),
};
