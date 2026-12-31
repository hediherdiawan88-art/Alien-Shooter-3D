// Authored, licensed character assets from Quaternius' Zombie Apocalypse Kit.
// No gameplay/AI is implemented here: the owning scene positions its actor.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export const DEEP_ACTOR_FILES = {
  'survivor-lis': {height:2.15, category:'survivor'},
  'survivor-matt':{height:2.20, category:'survivor'},
  'survivor-sam':{height:2.18, category:'survivor'},
  'survivor-shaun':{height:2.25, category:'survivor'},
  'shepherd':{height:1.08, category:'dog'},
  'pug':{height:.64, category:'dog'},
  'infected-basic':{height:2.05, category:'infected'},
  'infected-arm':{height:2.16, category:'infected'},
  'infected-chubby':{height:2.24, category:'infected'},
  'infected-ribcage':{height:1.98, category:'infected'},
} as const;
export type DeepActorKind = keyof typeof DEEP_ACTOR_FILES;
export type DeepActorPose = 'auto' | 'idle' | 'walk' | 'run' | 'wave' | 'eat' | 'idleVariant' | 'hit' | 'dead' | 'crawl';
export interface DeepActor {
  readonly group: THREE.Group;
  readonly kind: DeepActorKind;
  readonly animations: readonly string[];
  /** Pace is approximate game-world units/s. Optional pose overrides gait. */
  update(dt:number, pace?:number, pose?:DeepActorPose):void;
  dispose():void;
}

const loader = new GLTFLoader();
const cache = new Map<DeepActorKind, Promise<GLTF>>();
const ready = new Map<DeepActorKind, GLTF>();
const load = (kind:DeepActorKind):Promise<GLTF>=>{
  let pending = cache.get(kind);
  if(!pending){
    pending = loader.loadAsync('/models/deep-actors/'+kind+'.glb')
      .then(g=>{ready.set(kind,g);return g;})
      .catch(e=>{cache.delete(kind);throw e;});
    cache.set(kind,pending);
  }
  return pending;
};
export function preloadDeepActors(kinds:readonly DeepActorKind[]=['survivor-lis','survivor-matt','shepherd','infected-basic']){
  return Promise.allSettled(kinds.map(load));
}

function poseClip(g:GLTF,pose:DeepActorPose,pace:number):THREE.AnimationClip|undefined {
  const requested = pose==='auto' ? pace>2.7?'Run':pace>.15?'Walk':'Idle' :
    ({idle:'Idle',walk:'Walk',run:'Run',wave:'Wave',eat:'Eating',idleVariant:'Idle_2',hit:'HitReact',dead:'Death',crawl:'Crawl'} as const)[pose];
  return g.animations.find(a=>a.name===requested)??g.animations.find(a=>a.name==='Idle')??g.animations[0];
}

/** Clone a cached skeletal rig, sample authored Idle, and fit a non-animated outer pivot. */
export function makeDeepActor(kind:DeepActorKind):DeepActor|null {
  const def = ready.get(kind);
  if(!def)return null;
  const model = clone(def.scene);
  const wrapper = new THREE.Group();
  const pivot = new THREE.Group();
  wrapper.add(pivot);pivot.add(model);
  const mixer = new THREE.AnimationMixer(model);
  let current:THREE.AnimationAction|undefined;
  let disposed=false;
  function select(clip:THREE.AnimationClip|undefined,initial=false) {
    if(!clip)return;
    const next=mixer.clipAction(clip);
    if(current===next)return;
    if(current)current.fadeOut(.16);
    const once=clip.name==='Death'||clip.name==='HitReact';
    next.setLoop(once?THREE.LoopOnce:THREE.LoopRepeat,once?1:Infinity);
    next.clampWhenFinished=once;
    next.reset().setEffectiveWeight(1);
    if(!initial)next.fadeIn(.16);
    next.play();current=next;
  }
  select(poseClip(def,'idle',0),true);mixer.update(.04);
  pivot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model,true);
  const size = box.getSize(new THREE.Vector3());
  if(box.isEmpty() || ![size.x,size.y,size.z,...box.min.toArray(),...box.max.toArray()].every(Number.isFinite)||size.y<.00001) {
    mixer.stopAllAction();mixer.uncacheRoot(model);return null;
  }
  const scale=DEEP_ACTOR_FILES[kind].height/size.y;
  const center=box.getCenter(new THREE.Vector3());
  pivot.scale.setScalar(scale);
  pivot.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);
  const materials:THREE.Material[]=[];
  model.traverse(obj=>{
    const mesh=obj as THREE.Mesh;
    if(!mesh.isMesh)return;
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
    const cloneMat=(m:THREE.Material)=>{
      const copy=m.clone();materials.push(copy);
      if(copy instanceof THREE.MeshStandardMaterial){
        copy.roughness=Math.max(.6,copy.roughness);copy.metalness=Math.min(.1,copy.metalness);
        // Subtle baked-material fill keeps authored characters discernible in dark rooms.
        copy.emissive.set('#29363b');copy.emissiveIntensity=.16;
        if(copy.map)copy.emissiveMap=copy.map;
      }
      return copy;
    };
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(cloneMat):cloneMat(mesh.material);
  });
  wrapper.updateMatrixWorld(true);
  return {
    group:wrapper,kind,animations:def.animations.map(a=>a.name),
    update(dt,pace=0,pose='auto'){
      if(disposed)return;
      select(poseClip(def,pose,pace));
      if(current){
        current.timeScale=pace>.15&&/^(Run|Walk)$/.test(current.getClip().name)?Math.max(.65,Math.min(1.5,pace/(current.getClip().name==='Run'?4.2:1.8))):1;
      }
      mixer.update(Math.max(0,Math.min(.12,dt)));
    },
    dispose(){
      if(disposed)return;disposed=true;
      wrapper.removeFromParent();mixer.stopAllAction();mixer.uncacheRoot(model);
      for(const m of materials)m.dispose();
    },
  };
}

export async function loadDeepActor(kind:DeepActorKind):Promise<DeepActor|null>{
  try{await load(kind);return makeDeepActor(kind);}catch{return null;}
}
