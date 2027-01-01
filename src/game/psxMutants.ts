import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { fitAnimatedAlien, targetArtistHeight, type ArtistAlien } from './alienAssets';
import type { EnemyKind } from './types';

export const PSX_MUTANTS=['rotwalker','bonewraith','shade','maw'] as const;
export type PsxMutantId=typeof PSX_MUTANTS[number];
const loader=new GLTFLoader();
const pending=new Map<PsxMutantId,Promise<GLTF>>();
const ready=new Map<PsxMutantId,GLTF>();

function load(key:PsxMutantId):Promise<GLTF>{
 let p=pending.get(key);
 if(!p){
  p=loader.loadAsync('/models/psx-mutants/'+key+'.glb').then(g=>{
   if(!g.scene.children.length)throw new Error('Empty PSX model');
   ready.set(key,g);return g;
  }).catch(e=>{pending.delete(key);throw e;});
  pending.set(key,p);
 }
 return p;
}
export function preloadPsxMutants(){return Promise.allSettled(PSX_MUTANTS.map(load));}

/** Choose artist variants without altering hitboxes, stats, or boss identity. */
export function choosePsxMutant(kind:EnemyKind,rng=Math.random):PsxMutantId|null{
 if(kind==='boss'||rng()>=.42)return null;
 const variants:Record<Exclude<EnemyKind,'boss'>,readonly PsxMutantId[]>={
  crawler:['rotwalker','bonewraith'],
  stalker:['shade','bonewraith'],
  spitter:['rotwalker','shade'],
  brute:['maw','maw','rotwalker']
 };
 const list=variants[kind];
 return list[Math.min(list.length-1,Math.floor(Math.max(0,rng())*list.length))];
}

export interface MutantPose{left:number;right:number;lunge:number;bob:number;lean:number;sway:number}
/** Opposing leg-and-arm morph endpoints and subtle lunge; visual only. */
export function mutantPose(phase:number,stride:number,attack:number):MutantPose{
 const s=THREE.MathUtils.clamp(stride,0,1),a=THREE.MathUtils.clamp(attack,0,1);
 const wave=Math.sin(phase)*s*(1-a*.65);
 return {left:Math.max(0,wave),right:Math.max(0,-wave),lunge:a,
  bob:-.017*Math.abs(wave)+.005*(1-s)*Math.sin(phase*.6),
  lean:.035*s+.05*a,sway:Math.sin(phase)*s*.025};
}

/** Static source art has no authored skeleton. We add actual baked cosmetic
 * limb morphs on extracted meshes and drive them by existing movement speed. */
export function makePsxMutant(kind:EnemyKind,key:PsxMutantId):ArtistAlien|null{
 const asset=ready.get(key);if(!asset)return null;
 const model=asset.scene.clone(true);
 const height=targetArtistHeight(kind);
 const pivot=fitAnimatedAlien(model,height,.02);
 if(!pivot)return null;
 const motion=new THREE.Group();motion.add(pivot);
 const group=new THREE.Group();group.name='PSX_MUTANT_'+key;group.add(motion);
 const meshes:THREE.Mesh[]=[];
 const materials:THREE.MeshStandardMaterial[]=[];
 model.traverse(obj=>{
  const mesh=obj as THREE.Mesh;if(!mesh.isMesh)return;
  meshes.push(mesh);
  mesh.castShadow=true;mesh.receiveShadow=true;
  // Morph targets use shared asset geometry, but every actor gets independent
  // influences and cloned material state for hit flashes and mutation colors.
  mesh.frustumCulled=false;
  const prepare=(src:THREE.Material)=>{
   const m=src.clone();
   if(m instanceof THREE.MeshStandardMaterial){
    m.roughness=.86;m.metalness=0;m.emissive.set('#87908f');
    m.emissiveIntensity=.17;
    if(m.map)m.emissiveMap=m.map;
    materials.push(m);
   }
   return m;
  };
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(prepare):prepare(mesh.material);
 });
 if(!meshes.length||meshes.some(m=>!m.morphTargetInfluences||m.morphTargetInfluences.length!==3)){
  for(const m of materials)m.dispose();return null;
 }
 let phase=Math.random()*Math.PI*2,stride=0,attack=0,wasAttacking=false;
 let attackAge=0;
 return {group,update(dt,pace,attacking,hit){
  dt=Math.max(0,Math.min(.1,Number.isFinite(dt)?dt:0));
  const desired=pace>.35?Math.min(1,pace/2.7):0;
  stride=THREE.MathUtils.damp(stride,desired,10,dt);
  phase=(phase+dt*(desired>.01?Math.min(16,2.5+pace*1.8):1.8))%(Math.PI*2);
  if(attacking&&!wasAttacking)attackAge=0;
  attackAge+=dt;wasAttacking=attacking;
  // Reaching pulse repeats while close; no new gameplay mechanic.
  attack=THREE.MathUtils.damp(attack,attacking?Math.max(0,Math.sin(attackAge*Math.PI*2.25))*.8:0,12,dt);
  const pose=mutantPose(phase,stride,attack);
  for(const mesh of meshes){
   const weights=mesh.morphTargetInfluences!;
   weights[0]=pose.left;weights[1]=pose.right;weights[2]=pose.lunge;
  }
  motion.position.y=pose.bob*height;
  motion.rotation.x=pose.lean;
  motion.rotation.z=pose.sway;
  for(const m of materials){
   m.emissive.set(hit?'#ffb56b':'#87908f');
   m.emissiveIntensity=hit?.75:.17;
  }
 },dispose(){group.removeFromParent();for(const m of materials)m.dispose();}};
}
