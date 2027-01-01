import * as THREE from 'three';

/** Camera and virtual reticle for the fictional tower arcade mode.
 * This module only operates on the rendered game world and game entities. */
export interface TowerScope {yaw:number;pitch:number;zoom:number}
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));
export const createTowerScope=(yaw:number):TowerScope=>({yaw,pitch:-.30,zoom:1});
export const scopeFov=(scope:TowerScope)=>60/clamp(scope.zoom,1,3);
export function stepScope(scope:TowerScope,x:number,z:number,dt:number):TowerScope{
 if(![x,z,dt].every(Number.isFinite))return scope;
 const rate=1.7/Math.sqrt(scope.zoom),t=clamp(dt,0,.1);
 return {...scope,yaw:Math.atan2(Math.sin(scope.yaw-x*rate*t),Math.cos(scope.yaw-x*rate*t)),pitch:clamp(scope.pitch-z*rate*t,-1.03,.24)};
}
export function moveScopeMouse(scope:TowerScope,dx:number,dy:number):TowerScope{
 if(![dx,dy].every(Number.isFinite))return scope;
 const sensitivity=.0035/Math.sqrt(scope.zoom);
 return {...scope,yaw:Math.atan2(Math.sin(scope.yaw-dx*sensitivity),Math.cos(scope.yaw-dx*sensitivity)),pitch:clamp(scope.pitch-dy*sensitivity,-1.03,.24)};
}
export function zoomScope(scope:TowerScope,delta:number):TowerScope{
 return {...scope,zoom:clamp(scope.zoom+(Number.isFinite(delta)?delta:0),1,3)};
}
export function scopeDirection(scope:TowerScope){
 return new THREE.Vector3(Math.sin(scope.yaw)*Math.cos(scope.pitch),Math.sin(scope.pitch),Math.cos(scope.yaw)*Math.cos(scope.pitch));
}
export interface ArcadeReticleTarget<T>{value:T;center:THREE.Vector3;radius:number}
/** Pick only a virtual target intersecting the manually aligned screen-center
 * ray. No snapping, tracking, external input, or real-world functionality. */
export function pickArcadeReticle<T>(ray:THREE.Ray,targets:readonly ArcadeReticleTarget<T>[],range:number){
 let result:{target:T;point:THREE.Vector3;distance:number}|null=null;
 for(const t of targets){
  const point=ray.intersectSphere(new THREE.Sphere(t.center,t.radius),new THREE.Vector3());
  if(!point)continue;
  const distance=point.distanceTo(ray.origin);
  if(distance>range||result&&distance>=result.distance)continue;
  result={target:t.value,point,distance};
 }
 return result;
}
