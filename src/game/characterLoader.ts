import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { OperativeDef, OperativeId } from './types';
import { createAuthoredUpperPose, createCharacterPropPose } from './characterPose';

export interface LoadedCharacterRig {
  modelGroup: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction | null;
    walk: THREE.AnimationAction | null;
    run: THREE.AnimationAction | null;
    aim?: THREE.AnimationAction | null;
  };
  currentAction: 'idle' | 'walk' | 'run' | 'aim';
  updateLocomotion: (dt: number, speedRatio: number, displayPropPose?: boolean, pairedArt?: boolean) => void;
  supportsPropPose: boolean;
  dispose: () => void;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const gltfCache = new Map<string, Promise<GLTF>>();

function getModelUrlForOperative(id: OperativeId): { url: string; flipY180: boolean; targetHeight: number } {
  if(id.startsWith('survivor-')){
    return {url: ((id==='survivor-lis'||id==='survivor-matt')?'/models/real-heroes/':'/models/deep-actors/')+id+'.glb',flipY180:false,targetHeight:id==='survivor-lis'?2.15:id==='survivor-matt'?2.2:id==='survivor-sam'?2.18:2.25};
  }
  if (id === 'specter') {
    return {
      url: '/models/Xbot.glb',
      flipY180: false,
      targetHeight: 2.12,
    };
  }
  if (id === 'juggernaut') {
    return {
      url: '/models/Soldier.glb',
      flipY180: true,
      targetHeight: 2.38,
    };
  }
  return {
    url: '/models/Soldier.glb',
    flipY180: true,
    targetHeight: 2.2,
  };
}

function loadGltfOnce(url: string): Promise<GLTF> {
  let promise = gltfCache.get(url);
  if (!promise) {
    promise = new Promise<GLTF>((resolve, reject) => {
      loader.load(
        url,
        (gltf) => resolve(gltf),
        undefined,
        (err) => {
          gltfCache.delete(url);
          reject(err);
        }
      );
    });
    gltfCache.set(url, promise);
  }
  return promise;
}

export async function preloadCharacterAssets(): Promise<void> {
  try {
    await Promise.allSettled([
      loadGltfOnce('/models/Soldier.glb'),
      loadGltfOnce('/models/Xbot.glb'),
    ]);
  } catch {
    // Fallback procedural rig remains active if load fails
  }
}

export async function createRealisticCharacterRig(
  op: OperativeDef
): Promise<LoadedCharacterRig | null> {
  const { url, flipY180, targetHeight } = getModelUrlForOperative(op.id);
  let gltf: GLTF;
  try {
    gltf = await loadGltfOnce(url);
  } catch {
    if(url.includes('/real-heroes/')){
      try{gltf=await loadGltfOnce('/models/aftermath-heroes/'+op.id+'.glb');}
      catch{try{gltf=await loadGltfOnce('/models/deep-actors/'+op.id+'.glb');}catch{return null;}}
    }else return null;
  }

  // Deep clone skinned hierarchy properly so bones bind independently
  const cloned = SkeletonUtils.clone(gltf.scene) as THREE.Group;
  if(op.id.startsWith('survivor-'))cloned.traverse(o=>{if(/^(rifle|smg)(?:[._-]\d+)?$/i.test(o.name))o.visible=false;});

  // Apply realistic PBR shadow settings & operative-specific armor/visor tinting
  const clonedMaterials: THREE.Material[] = [];
  cloned.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // prevent skinned-mesh culling flicker

    if (!mesh.material) return;
    const origMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const nextMats = origMats.map((m) => {
      const mat = m.clone() as THREE.MeshStandardMaterial;
      clonedMaterials.push(mat);

      if (op.id === 'vanguard') {
        if (/visor/i.test(mat.name)) {
          mat.color.set('#f59e0b');
          mat.emissive.set('#d97706');
          mat.emissiveIntensity = 1.65;
          mat.roughness = 0.14;
          mat.metalness = 0.85;
        } else {
          mat.roughness = 0.56;
          mat.metalness = 0.34;
        }
      } else if (op.id === 'juggernaut') {
        if (/visor/i.test(mat.name)) {
          mat.color.set('#ef4444');
          mat.emissive.set('#dc2626');
          mat.emissiveIntensity = 2.0;
          mat.roughness = 0.12;
          mat.metalness = 0.88;
        } else {
          // Heavy dark tungsten/crimson armor grade
          mat.color.multiply(new THREE.Color('#9c7870'));
          mat.roughness = 0.42;
          mat.metalness = 0.58;
        }
      } else if (op.id === 'specter') {
        // Xbot exo-suit stealth styling
        if (/joint/i.test(mat.name)) {
          mat.color.set('#0ea5e9');
          mat.emissive.set('#0284c7');
          mat.emissiveIntensity = 0.9;
          mat.roughness = 0.28;
          mat.metalness = 0.72;
        } else {
          mat.color.set('#334155');
          mat.roughness = 0.32;
          mat.metalness = 0.78;
        }
      } else if(op.id.startsWith('survivor-')) {
        mat.roughness=Math.max(.6,mat.roughness);
        mat.metalness=Math.min(.1,mat.metalness);
        mat.emissive.set('#29363b');mat.emissiveIntensity=.16;
        if(mat.map)mat.emissiveMap=mat.map;
        // Stylish survivor wardrobe accents, without changing the model, skin,
        // face, garment shape, or the original fabric texture maps.
        if(op.id==='survivor-lis'&&url.includes('/real-heroes/')){
          if(mat.name==='Techwear jacket')mat.color.setRGB(2.2,.82,1.02);
          if(mat.name==='Techwear pants')mat.color.setRGB(1.15,1.06,1.22);
          if(/^(Straps|Utility belt|Pouches)$/.test(mat.name))mat.color.setRGB(1.72,1.20,.84);
        }
        if(op.id==='survivor-matt'&&url.includes('/real-heroes/')){
          if(mat.name==='Fatigue shirt')mat.color.setRGB(1.25,1.11,.83);
          if(mat.name==='Fatigue pants')mat.color.setRGB(1.09,1.06,.92);
          if(mat.name==='Tactical vest')mat.color.setRGB(1.42,1.18,.76);
        }
        if(/^Buckle|Silver$/.test(mat.name)){mat.metalness=.45;mat.roughness=.42;}
      }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });

  // Normalize height & ground feet flush on y = 0 facing +Z
  const wrapper = new THREE.Group();
  const survivor=op.id.startsWith('survivor-');
  // Artist animation clips can write to the glTF root. Normalize an outer,
  // non-animated parent after sampling the authored idle frame.
  const fitRoot=survivor?new THREE.Group():cloned;
  if(survivor)fitRoot.add(cloned);
  wrapper.add(fitRoot);
  const mixer = new THREE.AnimationMixer(cloned);
  if(survivor){
    const idle=gltf.animations.find(c=>/^idle$/i.test(c.name));
    if(idle){mixer.clipAction(idle).play();mixer.update(.04);}
  }
  if (flipY180) {
    cloned.rotation.y = Math.PI;
  }

  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned,survivor);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scaleFactor = size.y > 0.01 ? targetHeight / size.y : 1;
  fitRoot.scale.setScalar(scaleFactor);
  // Subtle heavy build scaling for Juggernaut
  if (op.id === 'juggernaut') {
    cloned.scale.x *= 1.14;
    cloned.scale.z *= 1.12;
  }

  fitRoot.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(cloned,survivor);
  fitRoot.position.y -= scaledBox.min.y;
  if(survivor){const c=scaledBox.getCenter(new THREE.Vector3());fitRoot.position.x-=c.x;fitRoot.position.z-=c.z;}

  // Bind animations
  const findClip = (regex: RegExp) =>
    gltf.animations.find((c) => regex.test(c.name)) ?? null;

  const idleClip = findClip(/^idle$/i) ?? findClip(/idle/i);
  const walkClip = findClip(/^walk$/i) ?? findClip(/walk/i);
  const runClip = findClip(/^run$/i) ?? findClip(/run/i);

  const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
  const aimClip=survivor?findClip(/^idle_gun$/i):null;
  const aimAction=aimClip?mixer.clipAction(aimClip):null;
  const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
  const runAction = runClip ? mixer.clipAction(runClip) : null;

  if (idleAction) {
    idleAction.play();
  }

  const propPose = createCharacterPropPose(wrapper);
  const authoredUpperPose=createAuthoredUpperPose(wrapper,aimClip);
  const rig: LoadedCharacterRig = {
    modelGroup: wrapper,
    mixer,
    actions: {
      idle: idleAction,
      walk: walkAction,
      run: runAction,
      aim: aimAction,
    },
    currentAction: 'idle',
    supportsPropPose: propPose.available||authoredUpperPose.available||!!aimAction,
    updateLocomotion(dt: number, speedRatio: number, displayPropPose = false, pairedArt=false) {
      propPose.restore();
      authoredUpperPose.restore();
      let desired: 'idle' | 'walk' | 'run' | 'aim' = 'idle';
      if (speedRatio > 0.72 && rig.actions.run) desired = 'run';
      else if (speedRatio > 0.12 && rig.actions.walk) desired = 'walk';
      else if (speedRatio > 0.12 && rig.actions.run) desired = 'run';
      else if(displayPropPose&&rig.actions.aim) desired='aim';

      if (desired !== rig.currentAction) {
        const prev = rig.actions[rig.currentAction];
        const next = rig.actions[desired];
        if (next) {
          next.reset().fadeIn(0.18).play();
          if (prev) prev.fadeOut(0.18);
          rig.currentAction = desired;
        }
      }
      if (rig.actions.run && desired === 'run') {
        rig.actions.run.timeScale = Math.max(0.85, Math.min(1.45, speedRatio * 1.1));
      }
      mixer.update(dt);
      // When moving, overlay only the real clip's arm/hand pose. The real
      // locomotion remains in control of the legs, unlike the stationary aim.
      const moving=desired==='walk'||desired==='run';
      authoredUpperPose.update(dt,displayPropPose&&moving,speedRatio);
      propPose.update(dt, displayPropPose, speedRatio, pairedArt);
    },
    dispose() {
      propPose.restore();
      authoredUpperPose.restore();
      mixer.stopAllAction();
      for (const m of clonedMaterials) {
        m.dispose();
      }
    },
  };

  return rig;
}
