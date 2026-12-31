import * as THREE from 'three';

/** Temporary fantasy game bonus. It is only an abstract area-effect and visual companion. */
export const SUPPORT_SECONDS=24;
export const SUPPORT_COLOR='#67e8f9';
export function supportCrateRoll(kind:string,rng=Math.random):boolean{
  return (kind==='supply_crate'||kind==='wood_crate'||kind==='scrap_box')&&rng()<(kind==='supply_crate'?.16:.065);
}
export function remainingSupport(value:number,dt:number):number{
  return Math.max(0,Math.min(SUPPORT_SECONDS,Number.isFinite(value)?value:0)-Math.max(0,Math.min(.2,Number.isFinite(dt)?dt:0)));
}
/** A holographic fantasy badge is used until an authored cosmetic asset is ready. */
export function createSupportHalo(){
  const group=new THREE.Group();group.name='fantasy-support-companion';
  const mat=new THREE.MeshBasicMaterial({color:SUPPORT_COLOR,transparent:true,opacity:.72,depthWrite:false});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.63,.045,8,36),mat);
  ring.rotation.x=Math.PI/2;group.add(ring);
  const secondary=ring.clone();secondary.rotation.x=0;secondary.scale.setScalar(.86);group.add(secondary);
  const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.23,1),new THREE.MeshStandardMaterial({color:'#93c5fd',emissive:SUPPORT_COLOR,emissiveIntensity:1.8,metalness:.4,roughness:.3}));
  group.add(core);
  return group;
}
