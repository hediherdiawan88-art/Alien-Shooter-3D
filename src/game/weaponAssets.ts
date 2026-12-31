import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { WeaponId } from './types';

// Authored, purely visual sci-fi props. Keep the game's existing marker,
// timing, collision, damage, ammunition and controls completely unchanged.
export const WEAPON_ART = ['rifle','shotgun','smg','plasma','minigun'] as const;
// These are rendering-only profile choices. The existing attachment and effect marker
// are left untouched. New PBR meshes preserve the artist's embedded texture maps.
const layout: Record<WeaponId, {yaw:number; length:number; height:number; file:string}> = {
  rifle: {yaw:Math.PI/2,length:1.48,height:.51,file:'rifle-deep-pbr.glb'},
  shotgun: {yaw:-Math.PI/2,length:1.32,height:.43,file:'scatter-deep.glb'},
  smg: {yaw:Math.PI/2,length:.75,height:.43,file:'compact-deep-pbr.glb'},
  plasma: {yaw:Math.PI/2,length:1.46,height:.48,file:'plasma-deep-pbr.glb'},
  // Keep the existing licensed fictional heavy artwork; darken its finish rather than
  // substitute a real-world model. Decorative LEDs are smaller and less saturated.
  minigun: {yaw:Math.PI,length:1.45,height:.6,file:'minigun.glb'},
};
const loader = new GLTFLoader();
const loaded = new Map<WeaponId,THREE.Group>();
const pending = new Map<WeaponId,Promise<THREE.Group>>();
function load(key:WeaponId) {
  let task=pending.get(key);
  if (!task) {
    task=loader.loadAsync('/models/weapons/'+layout[key].file).then(asset=>{
      loaded.set(key,asset.scene);return asset.scene;
    }).catch(e=>{pending.delete(key);throw e});
    pending.set(key,task);
  }
  return task;
}

export function disposeWeaponVisual(root:THREE.Object3D) {
  const geometries=new Set<THREE.BufferGeometry>(), materials=new Set<THREE.Material>();
  root.traverse(o=>{
    const mesh=o as THREE.Mesh;
    if(!mesh.isMesh)return;
    geometries.add(mesh.geometry);
    (Array.isArray(mesh.material)?mesh.material:[mesh.material]).forEach(mat=>materials.add(mat));
  });
  geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}

// View-only fit to the old attachment in game units. A separate outer pivot
// leaves the author's transforms untouched.
export function fitWeaponArt(model:THREE.Object3D,key:WeaponId,marker:THREE.Vector3):THREE.Group|null {
  const pivot=new THREE.Group();const oriented=new THREE.Group();pivot.add(oriented);oriented.add(model);
  const profile=layout[key];oriented.rotation.y=profile.yaw;
  pivot.updateMatrixWorld(true);
  const box=new THREE.Box3().setFromObject(pivot,true),size=box.getSize(new THREE.Vector3());
  if (![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>1e-6)) return null;
  const scale=Math.min(profile.length/size.z,profile.height/size.y);
  oriented.scale.setScalar(scale);pivot.updateMatrixWorld(true);
  const normalized=new THREE.Box3().setFromObject(pivot,true),center=normalized.getCenter(new THREE.Vector3());
  // Match the existing, unchanged game VFX marker and keep art around the grip.
  oriented.position.set(-center.x+marker.x,marker.y-.04-center.y,marker.z-.035-normalized.max.z);
  pivot.updateMatrixWorld(true);
  return pivot;
}

function artistCopy(source:THREE.Group,key:WeaponId,marker:THREE.Vector3) {
  const model=source.clone(true);
  const mapped=new Map<THREE.Material,THREE.Material>();
  const geometries=new Map<THREE.BufferGeometry,THREE.BufferGeometry>();
  const style=(original:THREE.Material)=>{
    let mat=mapped.get(original);if(mat)return mat;
    mat=original.clone();
    if(mat instanceof THREE.MeshStandardMaterial){
      const name=mat.name.toLowerCase();
      if(mat.map){
        // Authored base colour, normal and roughness/metalness textures already provide
        // the weathered hard-surface finish; never replace them with a flat tint.
        mat.color.set('#ffffff');
        if(key==='plasma'){
          mat.emissive.set('#246777');mat.emissiveIntensity=.065;
        }
      }else if(key==='shotgun'){
        // The original fictional scatter prop has color-separated parts; use a
        // more restrained metallic finish without adding mechanical geometry.
        const bright=mat.color.r+mat.color.g+mat.color.b;
        const base=mat.color.getHexString();
        mat.color.set(bright<.2?'#22292e':name==='metal'?'#596874':'#59626b');
        mat.metalness=name==='metal'?.66:.25;mat.roughness=.58;
        if(name==='l_green'){
          mat.color.set('#416755');mat.emissive.set('#558d6b');mat.emissiveIntensity=.12;
        }else if(name==='red'||name==='yellow'||name==='blue'){
          mat.color.lerp(new THREE.Color('#'+base),.23);
        }
      }else if(key==='minigun'){
        mat.color.set(name==='barrel'?'#2d343a':name==='detail'?'#4a5156':name==='trigger'?'#20252a':'#30383d');
        mat.roughness=.63;mat.metalness=.62;
        mat.emissive.set('#000000');mat.emissiveIntensity=0;
      }
    }
    mapped.set(original,mat);return mat;
  };
  model.traverse(o=>{
    const mesh=o as THREE.Mesh;if(!mesh.isMesh)return;
    let geometry=geometries.get(mesh.geometry);if(!geometry){geometry=mesh.geometry.clone();geometries.set(mesh.geometry,geometry);}
    mesh.geometry=geometry;
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(style):style(mesh.material);
    mesh.castShadow=true;mesh.receiveShadow=true;
  });
  const fitted=fitWeaponArt(model,key,marker);
  if(!fitted){disposeWeaponVisual(model);return null;}
  return fitted;
}

function replace(group:THREE.Group,source:THREE.Group,key:WeaponId,marker:THREE.Vector3) {
  const artist=artistCopy(source,key,marker);
  if(!artist)return false;
  const secondary=key==='smg'?artistCopy(source,key,marker):null;
  disposeWeaponVisual(group);group.clear();delete group.userData.rotaryBarrels;
  group.add(artist);
  // Preserve the existing dual visual profile, not extra gameplay.
  if(secondary){secondary.position.set(-.66,-.02,-.07);secondary.scale.setScalar(.92);group.add(secondary);}
  if(key==='minigun'){
    // Decorative sci-fi status lights orbit the art, driven by the existing
    // presentation animation; they are not functional weapon components.
    const glow=new THREE.Group();glow.position.copy(marker).z-=.09;
    const mat=new THREE.MeshBasicMaterial({color:'#81584d',toneMapped:true});
    const geo=new THREE.SphereGeometry(.012,6,4);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2,light=new THREE.Mesh(geo,mat);
      light.position.set(Math.cos(a)*.10,Math.sin(a)*.10,0);glow.add(light);
    }
    group.add(glow);group.userData.rotaryBarrels=glow;
  }
  group.userData.artistReady=true;group.userData.artistProfile=key;return true;
}

// Synchronous cache hit, async load on first equip. Never remove a visible
// fallback until a valid non-empty artist mesh can be attached.
export function upgradeWeaponVisual(group:THREE.Group,key:WeaponId,marker:THREE.Vector3) {
  const source=loaded.get(key);
  if(source){replace(group,source,key,marker);return;}
  void load(key).then(asset=>{
    if(group.parent)replace(group,asset,key,marker);
  }).catch(()=>{/* old placeholder stays visible */});
}
