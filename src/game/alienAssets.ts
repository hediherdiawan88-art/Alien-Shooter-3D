import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { EnemyKind } from './types';
import type { EnemyRig } from './models';

const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath('/draco/'); draco.setWorkerLimit(2); loader.setDRACOLoader(draco);
const files = ['crawler','stalker','spitter','brute','elite','overlord'] as const;
type Asset = typeof files[number];
const cache=new Map<Asset,Promise<GLTF>>();
const ready=new Map<Asset,GLTF>();
function load(key:Asset){
 let p=cache.get(key);
 if(!p){p=loader.loadAsync('/models/alien/'+key+'.glb').then(g=>{ready.set(key,g);return g}).catch(e=>{cache.delete(key);throw e});cache.set(key,p)}
 return p;
}
export function preloadAlienAssets(){return Promise.allSettled(files.map(load));}
export function alienAssetReady(key:Asset){return ready.has(key);}
export interface ArtistAlien { group:THREE.Group; update(dt:number,pace:number,attack:boolean,hit:boolean):void; dispose():void }
export function makeArtistAlien(kind:EnemyKind, elite?:string): ArtistAlien|null {
 const key:Asset=elite==='Raja Venom'? 'elite':elite==='Ratu Vesper'? 'overlord':elite==='Raja Obsidian'?'brute':kind==='boss'?'brute':kind;
 const def=ready.get(key);if(!def)return null;
 const model=SkeletonUtils.clone(def.scene) as THREE.Group;
 const wrapper=new THREE.Group(); wrapper.add(model);
 const box=new THREE.Box3().setFromObject(model), size=box.getSize(new THREE.Vector3());
 const height=kind==='boss'?5.7:elite? (key==='overlord'?3.0:3.7):kind==='brute'?2.65:kind==='spitter'?1.65:kind==='stalker'?1.55:1.0;
 model.scale.setScalar(height/Math.max(.05,size.y));
 model.updateMatrixWorld(true);
 const scaled=new THREE.Box3().setFromObject(model); const center=scaled.getCenter(new THREE.Vector3());
 model.position.set(-center.x,-scaled.min.y+(key==='spitter'||key==='overlord' ? .65 : 0),-center.z);
 const materials:THREE.MeshStandardMaterial[]=[];
 model.traverse(o=>{
  const m=o as THREE.Mesh;if(!m.isMesh)return;
  m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;
  const apply=(src:THREE.Material)=>{
   const mat=src.clone() as THREE.MeshStandardMaterial;
   if(mat.isMeshStandardMaterial){
     if(elite)mat.color.multiply(new THREE.Color(key==='overlord'?'#c3a2fa':key==='elite'?'#e8a26e':'#d1b3d8'));
     mat.roughness=.57;mat.metalness=.12;
     materials.push(mat);
   }
   return mat;
  };
  m.material=Array.isArray(m.material)?m.material.map(apply):apply(m.material);
 });
 const mixer=new THREE.AnimationMixer(model);
 const get=(re:RegExp)=>def.animations.find(a=>re.test(a.name));
 const idle=get(/idle/i)??get(/flying/i)??def.animations[0];
 const walk=get(/run|fast_flying/i)??get(/walk|flying/i)??idle;
 const attack=get(/attack|punch|headbutt/i)??walk;
 let current:THREE.AnimationAction|undefined;
 const originals=materials.map(m=>({c:m.emissive.clone(),i:m.emissiveIntensity}));
 function play(clip:THREE.AnimationClip|undefined){
   if(!clip)return;const next=mixer.clipAction(clip);
   if(next===current)return;current?.fadeOut(.12);next.reset().fadeIn(.12).play();current=next;
 }
 play(idle);
 return {group:wrapper,update(dt,pace,attacking,hit){
   play(attacking?attack:pace>.35?walk:idle); if(current)current.timeScale=attacking?1.05:pace>.35?Math.min(1.6,Math.max(.55,pace/3.5)):1;
   mixer.update(dt);
   materials.forEach((m,i)=>{if(hit){m.emissive.set('#ffb56b');m.emissiveIntensity=1.2}else{m.emissive.copy(originals[i].c);m.emissiveIntensity=originals[i].i}});
 },dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);for(const m of materials)m.dispose();}};
}
// Original procedural visual remains a loading fallback, not the normal live asset.
export function attachArtistAlien(rig:EnemyRig,artist:ArtistAlien){
 for(const child of rig.body.children)child.visible=false;
 rig.body.add(artist.group);
}
