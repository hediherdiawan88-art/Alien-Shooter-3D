import * as THREE from 'three';
import type {WeaponFinish} from './types';
const originals=new WeakMap<THREE.Material,THREE.Color>();
const applied=new WeakMap<THREE.Group,WeaponFinish>();
const tints:Record<WeaponFinish,THREE.Color>={
 original:new THREE.Color(1,1,1),ash:new THREE.Color(.85,.88,.92),ocean:new THREE.Color(.66,.98,1.40),ember:new THREE.Color(1.25,.70,.50),
};
/** Only the named, author-supplied clothing surfaces are recolored. No skin,
 * face, hair, geometry, pose, hitbox, or game attribute changes. */
export function applyWardrobeFinish(group:THREE.Group,finish:WeaponFinish){
 if(!Object.hasOwn(tints,finish))finish='original';
 if(applied.get(group)===finish)return;
 const seen=new Set<THREE.Material>();
 group.traverse(o=>{const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
  for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
   if(!(mat instanceof THREE.MeshStandardMaterial)||seen.has(mat)||!/^(Techwear jacket|Techwear pants|Fatigue shirt|Fatigue pants|Tactical vest|Utility belt|Pouches|Straps)$/.test(mat.name))continue;
   seen.add(mat);let original=originals.get(mat);if(!original){original=mat.color.clone();originals.set(mat,original);}
   mat.color.copy(original).multiply(tints[finish]);
  }
 });applied.set(group,finish);
}
