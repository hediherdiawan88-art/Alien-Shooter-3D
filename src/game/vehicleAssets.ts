import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type VehicleKind = 'car_sedan' | 'car_truck' | 'car_bus';
export type VehicleAsset = 'sedan' | 'wreck' | 'truck' | 'pickup' | 'bus';

const loader = new GLTFLoader();
const models = new Map<VehicleAsset, THREE.Group>();
const pending = new Map<VehicleAsset, Promise<THREE.Group>>();
const variants = new Map<string, THREE.Group>();
const palette = ['#897464', '#62646b', '#60778b', '#707a65'] as const;
const box = new THREE.Box3();

export function chooseVehicle(kind: VehicleKind, variant: number): VehicleAsset {
  if (kind === 'car_bus') return 'bus';
  if (kind === 'car_truck') return variant % 2 === 0 ? 'truck' : 'pickup';
  return variant % 2 === 0 ? 'wreck' : 'sedan';
}

function load(key: VehicleAsset) {
  let task = pending.get(key);
  if (!task) {
    task = loader.loadAsync('/models/vehicles/' + key + '.glb').then(gltf => {
      models.set(key, gltf.scene);
      return gltf.scene;
    });
    pending.set(key, task);
  }
  return task;
}

// Preserve the artist's aspect ratio while fitting the original prop footprint.
// Collision positions/radii are still owned by worldGen and engine.
export function fitVehicle(model: THREE.Object3D, kind: VehicleKind): THREE.Group {
  const fitted = new THREE.Group();
  const oriented = new THREE.Group();
  fitted.add(oriented);
  oriented.add(model);
  const measure = () => box.setFromObject(oriented);
  const size = measure().getSize(new THREE.Vector3());
  if (size.x > size.z) oriented.rotation.y = Math.PI / 2;
  oriented.updateMatrixWorld(true);
  measure().getSize(size);
  const limit = kind === 'car_bus' ? [2.65, 3.15, 6.8]
    : kind === 'car_truck' ? [2.65, 2.95, 5.7] : [2.15, 1.85, 4.1];
  oriented.scale.setScalar(Math.min(limit[0]/Math.max(.001,size.x),
    limit[1]/Math.max(.001,size.y), limit[2]/Math.max(.001,size.z)));
  oriented.updateMatrixWorld(true);
  const bounds = measure();
  const center = bounds.getCenter(new THREE.Vector3());
  oriented.position.set(-center.x, -bounds.min.y, -center.z);
  return fitted;
}

function template(kind: VehicleKind, variant: number, key: VehicleAsset, original: THREE.Group) {
  const v = ((variant % palette.length) + palette.length) % palette.length;
  const id = kind + ':' + key + ':' + v;
  let group = variants.get(id);
  if (group) return group;
  group = fitVehicle(original.clone(true), kind);
  const mapped = new Map<THREE.Material, THREE.Material>();
  const adjust = (src: THREE.Material) => {
    let mat = mapped.get(src);
    if (mat) return mat;
    mat = src.clone();
    if (mat instanceof THREE.MeshStandardMaterial) {
      const name = mat.name.toLowerCase();
      if (key === 'sedan' && name === 'lightblue') {
        mat.color.set(palette[v]); mat.metalness = .24; mat.roughness = .72;
      } else if (mat.map) {
        // Leave atlas slots intact: darken the old paint/tyres/glass together.
        mat.color.multiply(new THREE.Color(['#ccccbd','#b7b8b8','#b7c3ca','#bbc4ae'][v]));
        mat.roughness = Math.max(.62, mat.roughness);
        mat.metalness = Math.min(.3, mat.metalness);
      } else if (name.startsWith('rust')) {
        mat.roughness = .9; mat.metalness = .12;
      }
    }
    mapped.set(src, mat);
    return mat;
  };
  group.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(adjust) : adjust(mesh.material);
  });
  variants.set(id, group);
  return group;
}

export function readyVehicle(kind: VehicleKind, variant: number): THREE.Group | null {
  const key = chooseVehicle(kind, variant);
  const original = models.get(key);
  return original ? template(kind, variant, key, original).clone(true) : null;
}

// A loading or missing asset never removes the existing world prop.
// All clones share their artist geometry and cached variant materials.
export function upgradeVehicleWhenReady(wrapper: THREE.Group, kind: VehicleKind, variant: number) {
  const key = chooseVehicle(kind, variant);
  void load(key).then(original => {
    if (!wrapper.parent) return; // mission was replaced while loading
    const artist = template(kind, variant, key, original).clone(true);
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    wrapper.traverse(child => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      geometries.add(mesh.geometry);
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(mat);
    });
    wrapper.clear();
    wrapper.add(artist);
    geometries.forEach(g => g.dispose());
    materials.forEach(m => m.dispose());
  }).catch(() => { /* retain primitive fallback when offline asset cannot decode */ });
}
