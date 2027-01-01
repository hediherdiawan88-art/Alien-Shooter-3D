import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { EnemyKind } from './types';
import type { EnemyRig } from './models';

const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath('/draco/'); draco.setWorkerLimit(2); loader.setDRACOLoader(draco);
const files = ['crawler','stalker','spitter','brute','elite','overlord','boss'] as const;
type Asset = typeof files[number];
const cache=new Map<Asset,Promise<GLTF>>();
const ready=new Map<Asset,GLTF>();
function load(key:Asset){
 let p=cache.get(key);
 if(!p){
  // New CC0 artist meshes use ordinary self-contained GLB. Use the bundled
  // previous mesh if loading fails (procedural rig is kept until validation).
  p=loader.loadAsync('/models/monsters/'+key+'.glb')
   .catch(()=>loader.loadAsync('/models/alien/'+(key==='boss'?'brute':key)+'.glb'))
   .then(g=>{ready.set(key,g);return g})
   .catch(e=>{cache.delete(key);throw e});
  cache.set(key,p);
 }
 return p;
}
export function preloadAlienAssets(){return Promise.allSettled(files.map(load));}
export function alienAssetReady(key:Asset){return ready.has(key);}
export interface ArtistAlien { group:THREE.Group; update(dt:number,pace:number,attack:boolean,hit:boolean):void; dispose():void }

export function artistAssetKey(kind:EnemyKind, elite?:string):Asset {
 return elite==='Raja Venom'?'elite':elite==='Ratu Vesper'||elite==='Raja Abyssal'||elite==='Raja Terminus'?'overlord':elite==='Raja Obsidian'?'brute':kind;
}
export function targetArtistHeight(kind:EnemyKind,elite?:string) {
 return kind==='boss'?5.7:elite? (elite==='Ratu Vesper'?3.1:3.8):kind==='brute'?2.8:kind==='spitter'?1.9:kind==='stalker'?2.0:1.45;
}
export function finiteBounds(box:THREE.Box3) {
 return !box.isEmpty() && [...box.min.toArray(),...box.max.toArray()].every(Number.isFinite) &&
 box.getSize(new THREE.Vector3()).y>0.00001;
}

// Apply normalization to a non-animated OUTER group, not the glTF root.
// FBX-derived tracks can overwrite a model's scale/offset (e.g. 0.01).
// Sample the actual skinned idle pose before computing bounds; bind-pose
// bounding boxes cannot measure skinned vertex positions reliably.
export function fitAnimatedAlien(model:THREE.Object3D,height:number,lift=0):THREE.Group|null {
 const pivot=new THREE.Group();pivot.add(model);
 pivot.updateMatrixWorld(true);
 const box=new THREE.Box3().setFromObject(model,true);
 if(!finiteBounds(box)){pivot.remove(model);return null;}
 const size=box.getSize(new THREE.Vector3());
 const scale=height/size.y;
 if(!Number.isFinite(scale)||scale<=0||scale>100000){pivot.remove(model);return null;}
 const center=box.getCenter(new THREE.Vector3());
 pivot.scale.setScalar(scale);
 pivot.position.set(-center.x*scale, -box.min.y*scale+lift, -center.z*scale);
 pivot.updateMatrixWorld(true);
 const result=new THREE.Box3().setFromObject(pivot,true);
 if(!finiteBounds(result)||Math.abs(result.getSize(new THREE.Vector3()).y-height)>height*.05){pivot.remove(model);return null;}
 return pivot;
}

export function makeArtistAlien(kind:EnemyKind, elite?:string): ArtistAlien|null {
 const key=artistAssetKey(kind,elite);
 const def=ready.get(key);if(!def)return null;
 const model=SkeletonUtils.clone(def.scene) as THREE.Group;
 const mixer=new THREE.AnimationMixer(model);
 const get=(re:RegExp)=>def.animations.find(a=>re.test(a.name));
 const idle=get(/flying_idle|^idle$/i)??get(/idle/i)??get(/flying/i)??def.animations[0];
 const walk=get(/run|fast_flying/i)??get(/walk|flying/i)??idle;
 const attack=get(/attack|bite|punch|headbutt/i)??walk;
 let current:THREE.AnimationAction|undefined;
 function play(clip:THREE.AnimationClip|undefined,immediate=false){
   if(!clip)return;const next=mixer.clipAction(clip);
   if(next===current)return;
   if(immediate){current?.stop();next.reset().setEffectiveWeight(1).play();}
   else {current?.fadeOut(.12);next.reset().setEffectiveWeight(1).fadeIn(.12).play();}
   current=next;
 }
 play(idle,true);
 mixer.update(0.02);
 model.updateMatrixWorld(true);
 const lift=key==='spitter'||key==='overlord'?0.45:key==='boss'?0.65:0.06;
 const pivot=fitAnimatedAlien(model,targetArtistHeight(kind,elite),lift);
 if(!pivot){mixer.stopAllAction();mixer.uncacheRoot(model);return null;}
 const wrapper=new THREE.Group(); wrapper.add(pivot);
 const materials:THREE.MeshStandardMaterial[]=[];
 let meshCount=0;
 model.traverse(o=>{
  const m=o as THREE.Mesh;if(!m.isMesh)return;
  meshCount++;
  m.visible=true;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;
  const apply=(src:THREE.Material)=>{
   const mat=src.clone() as THREE.MeshStandardMaterial;
   if(mat.isMeshStandardMaterial){
     // Assets have opaque atlas/body surfaces. A faint emissive fill ensures
     // recognizable silhouettes in the darkest biomes without big bloom halos.
     mat.transparent=false;mat.opacity=1;mat.depthWrite=true;
     mat.color.multiply(new THREE.Color(elite?'#e1bec9':'#e1e6e1'));
     mat.roughness=.66;mat.metalness=.05;
     mat.emissive.set(elite?'#634058':'#43564a');
     mat.emissiveIntensity=.30;
     if(mat.map)mat.emissiveMap=mat.map;
     materials.push(mat);
   }
   return mat;
  };
  m.material=Array.isArray(m.material)?m.material.map(apply):apply(m.material);
 });
 if(meshCount===0){mixer.stopAllAction();mixer.uncacheRoot(model);return null;}
 const originals=materials.map(m=>({c:m.emissive.clone(),i:m.emissiveIntensity}));
 return {group:wrapper,update(dt,pace,attacking,hit){
   play(attacking?attack:pace>.35?walk:idle);
   if(current)current.timeScale=attacking?1.05:pace>.35?Math.min(1.6,Math.max(.55,pace/3.5)):1;
   mixer.update(dt);
   materials.forEach((m,i)=>{if(hit){m.emissive.set('#ffb56b');m.emissiveIntensity=.85}else{m.emissive.copy(originals[i].c);m.emissiveIntensity=originals[i].i}});
 },dispose(){mixer.stopAllAction();mixer.uncacheRoot(model);for(const m of materials)m.dispose();}};
}
// Only swap a valid artist model. Keep the original fallback when a GLB
// cannot load or pose bounds are invalid (never a "shadow-only" unit).
export function attachArtistAlien(rig:EnemyRig,artist:ArtistAlien){
 for(const child of rig.body.children)child.visible=false;
 rig.body.add(artist.group);
}
