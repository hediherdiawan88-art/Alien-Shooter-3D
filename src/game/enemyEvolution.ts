/** Difficulty for fictional Sector Zero creatures, bounded by level and endgame cycle. */
export function enemyEvolution(level:number,replay:number,legendary=false){
 const l=Math.max(1,Math.min(50,Number.isFinite(level)?Math.floor(level):1));
 const c=Math.max(0,Math.min(8,Number.isFinite(replay)?Math.floor(replay):0));
 const n=l-1;
 return {
   hp:Math.min(3.8,1+n*.065+c*.12)*(legendary?1.42:1),
   damage:Math.min(2.25,1+n*.024+c*.045)*(legendary?1.18:1),
   pace:Math.min(1.23,1+n*.006+c*.012),
   reward:Math.min(2.8,1+n*.035+c*.08)*(legendary?1.6:1)
 };
}
