import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import type { OperativeDef, OperativeId } from './types';
import { createCharacterPropPose } from './characterPose';

export interface LoadedCharacterRig {
  modelGroup: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: {
    idle: THREE.AnimationAction | null;
    walk: THREE.AnimationAction | null;
    run: THREE.AnimationAction | null;
  };
  currentAction: 'idle' | 'walk' | 'run';
  updateLocomotion: (dt: number, speedRatio: number, displayPropPose?: boolean) => void;
  supportsPropPose: boolean;
  dispose: () => void;
}

const loader = new GLTFLoader();
const gltfCache = new Map<string, Promise<GLTF>>();

function getModelUrlForOperative(id: OperativeId): { url: string; flipY180: boolean; targetHeight: number } {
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
    return null;
  }

  // Deep clone skinned hierarchy properly so bones bind independently
  const cloned = SkeletonUtils.clone(gltf.scene) as THREE.Group;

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
      }
      return mat;
    });
    mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
  });

  // Normalize height & ground feet flush on y = 0 facing +Z
  const wrapper = new THREE.Group();
  wrapper.add(cloned);
  if (flipY180) {
    cloned.rotation.y = Math.PI;
  }

  cloned.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(cloned);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scaleFactor = size.y > 0.01 ? targetHeight / size.y : 1;
  cloned.scale.setScalar(scaleFactor);
  // Subtle heavy build scaling for Juggernaut
  if (op.id === 'juggernaut') {
    cloned.scale.x *= 1.14;
    cloned.scale.z *= 1.12;
  }

  cloned.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(cloned);
  cloned.position.y -= scaledBox.min.y;

  // Bind animations
  const mixer = new THREE.AnimationMixer(cloned);
  const findClip = (regex: RegExp) =>
    gltf.animations.find((c) => regex.test(c.name)) ?? null;

  const idleClip = findClip(/^idle$/i) ?? findClip(/idle/i);
  const walkClip = findClip(/^walk$/i) ?? findClip(/walk/i);
  const runClip = findClip(/^run$/i) ?? findClip(/run/i);

  const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
  const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
  const runAction = runClip ? mixer.clipAction(runClip) : null;

  if (idleAction) {
    idleAction.play();
  }

  const propPose = createCharacterPropPose(wrapper);
  const rig: LoadedCharacterRig = {
    modelGroup: wrapper,
    mixer,
    actions: {
      idle: idleAction,
      walk: walkAction,
      run: runAction,
    },
    currentAction: 'idle',
    supportsPropPose: propPose.available,
    updateLocomotion(dt: number, speedRatio: number, displayPropPose = false) {
      propPose.restore();
      let desired: 'idle' | 'walk' | 'run' = 'idle';
      if (speedRatio > 0.72 && rig.actions.run) desired = 'run';
      else if (speedRatio > 0.12 && rig.actions.walk) desired = 'walk';
      else if (speedRatio > 0.12 && rig.actions.run) desired = 'run';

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
      propPose.update(dt, displayPropPose, speedRatio);
    },
    dispose() {
      propPose.restore();
      mixer.stopAllAction();
      for (const m of clonedMaterials) {
        m.dispose();
      }
    },
  };

  return rig;
}
