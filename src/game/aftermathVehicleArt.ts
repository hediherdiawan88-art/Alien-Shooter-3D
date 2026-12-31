import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { fitDeepProp } from './deepProps';

/** Artist-built scenery only. These numbers are fictional scene dimensions. */
export type AftermathVehicleAsset = 'tank' | 'helicopter' | 'armored' | 'companion';
export const AFTERMATH_VEHICLE_ART: Readonly<Record<AftermathVehicleAsset, readonly [number,number,number]>> = {
 tank: [3.2,2.5,6],
 helicopter: [5.5,2.9,7],
 armored: [2.3,2.6,4.7],
 companion: [1.15,.9,1.15],
};

const loader = new GLTFLoader();
const ready = new Map<AftermathVehicleAsset, THREE.Group>();
const pending = new Map<AftermathVehicleAsset, Promise<THREE.Group>>();
const templates = new Map<string,THREE.Group>();
const palettes = ['#aaa99a','#909b9d','#a2a68f','#aaa399'];
const charred = new THREE.Color('#332d2a');

async function load(kind:AftermathVehicleAsset):Promise<THREE.Group> {
 const existing=ready.get(kind);
 if(existing)return existing;
 let p = pending.get(kind);
 if(!p) {
  p = loader.loadAsync('/models/aftermath-vehicles/'+kind+'.glb').then(({scene})=>{
   ready.set(kind,scene);
   return scene;
  }).catch(error => { pending.delete(kind); throw error; });
  pending.set(kind,p);
 }
 return p;
}

/** Starts all local loads in parallel; failure remains harmless to the level. */
export async function preloadAftermathVehicleArt():Promise<void>{
 await Promise.allSettled((Object.keys(AFTERMATH_VEHICLE_ART) as AftermathVehicleAsset[]).map(load));
}

export function fitAftermathVehicleArt(model:THREE.Object3D, kind:AftermathVehicleAsset, wreck=false):THREE.Group {
 const [width,height,depth]=AFTERMATH_VEHICLE_ART[kind];
 if(!wreck||kind==='companion'){
  return fitDeepProp(model,width,height,depth);
 }
 // Generic artist prop has a weathered, stranded visual pose. The renderer
 // owns this representation only, not gameplay or collision.
 const tilt=new THREE.Group();
 tilt.add(model);
 tilt.rotation.z=.08;
 tilt.rotation.x=kind==='helicopter'?.18:.035;
 return fitDeepProp(tilt,width,height,depth);
}

function newTemplate(kind:AftermathVehicleAsset, variant:number,wreck:boolean, original:THREE.Group) {
 const version=((Math.trunc(variant)%palettes.length)+palettes.length)%palettes.length;
 const k=kind+':'+version+':'+wreck;
 let template=templates.get(k);
 if(template)return template;
 template=fitAftermathVehicleArt(cloneRig(original),kind,wreck);
 const mapped=new Map<THREE.Material,THREE.Material>();
 const materialFor=(src:THREE.Material)=>{
  let material=mapped.get(src);
  if(material)return material;
  material=src.clone();
  if(material instanceof THREE.MeshStandardMaterial){
   if(kind==='companion'){
    // Preserve the source artist's palette for the companion.
    material.roughness=Math.max(.4,material.roughness);
   } else {
    material.color.multiply(new THREE.Color(palettes[version]));
    material.roughness=Math.max(.74,material.roughness);
    material.metalness=Math.min(.28,material.metalness);
    if(wreck) {
     material.color.lerp(charred,.58);
     material.roughness=.98;
     material.metalness=.07;
    }
   }
  }
  mapped.set(src,material);return material;
 };
 template.name='aftermath-artist:'+kind+(wreck?':wreck':'');
 template.traverse(o=>{
  o.userData.deepShared=true;
  const mesh=o as THREE.Mesh;
  if(!mesh.isMesh)return;
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(materialFor):materialFor(mesh.material);
  mesh.castShadow=true;mesh.receiveShadow=true;
 });
 templates.set(k,template);
 return template;
}

/** Reuses artist geometry/materials, but keeps transforms and any rig independent. */
export function readyAftermathVehicle(kind:AftermathVehicleAsset,variant=0,wreck=false):THREE.Group|null{
 const cached=ready.get(kind);
 return cached?(cloneRig(newTemplate(kind,variant,wreck,cached)) as THREE.Group):null;
}

/** A dedicated prop wrapper can start empty or contain a temporary silhouette.
 * For async callers, destruction materials are updated by the enclosing art wrapper.
 * A missing file leaves the existing silhouette and never crashes the scene.
 */
export function upgradeAftermathVehicleWhenReady(wrapper:THREE.Group,kind:AftermathVehicleAsset,variant=0,wreck=false):Promise<boolean>{
 const token=(wrapper.userData.aftermathLoadToken??0)+1;
 wrapper.userData.aftermathLoadToken=token;
 return load(kind).then(original=>{
  if(!wrapper.parent||wrapper.userData.deepDisposed||wrapper.userData.aftermathLoadToken!==token)return false;
  const artist=cloneRig(newTemplate(kind,variant,wreck,original));
  const g=new Set<THREE.BufferGeometry>(),m=new Set<THREE.Material>();
  wrapper.traverse(node=>{
   const mesh=node as THREE.Mesh;
   if(!mesh.isMesh||mesh.userData.deepShared)return;
   g.add(mesh.geometry);
   for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])m.add(material);
  });
  wrapper.clear();wrapper.add(artist);
  g.forEach(geometry=>geometry.dispose());m.forEach(material=>material.dispose());
  return true;
 }).catch(()=>false);
}
