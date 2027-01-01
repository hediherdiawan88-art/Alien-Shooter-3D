import type {Point} from './survivorAi';
export type CameraView='tactical'|'vista';
export const CAMERA_KEY='sector_zero_camera_view_v1';
export function readCameraView(storage?:Pick<Storage,'getItem'>):CameraView{
 try{return storage?.getItem(CAMERA_KEY)==='tactical'?'tactical':'vista';}catch{return 'vista';}
}
export function storeCameraView(view:CameraView,storage?:Pick<Storage,'setItem'>){try{storage?.setItem(CAMERA_KEY,view);}catch{/* storage may be denied */}}
export interface CameraProfile {height:number;distance:number;focusHeight:number;focusAhead:number;fov:number;}
const tactical:CameraProfile={height:21.5,distance:17.5,focusHeight:1,focusAhead:0,fov:46};
const vista:CameraProfile={height:15.2,distance:26,focusHeight:1.18,focusAhead:3.4,fov:53};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function cameraProfile(blend:number,zoom:number):CameraProfile{
 const t=clamp(blend,0,1),z=clamp(zoom,.68,1.45);
 const mix=(a:number,b:number)=>a+(b-a)*t;
 return {height:mix(tactical.height,vista.height)*z,distance:mix(tactical.distance,vista.distance)*z,
  focusHeight:mix(tactical.focusHeight,vista.focusHeight),focusAhead:mix(tactical.focusAhead,vista.focusAhead)*z,fov:mix(tactical.fov,vista.fov)};
}
export interface CameraObstacle extends Point{radius:number;surface?:string;}
/** Keep the player visible when a building or tree crosses the low camera's
 * sight line. Cosmetic conservative estimate; never changes game collision. */
export function vistaObstructed(player:Point,obstacles:readonly CameraObstacle[],zoom:number,leadX=0,leadZ=0){
 const p=cameraProfile(1,zoom),dx=leadX,dz=p.distance+leadZ,len2=dx*dx+dz*dz;
 return obstacles.some(o=>{
  if(o.surface!=='building'&&o.surface!=='tree')return false;
  const rx=o.x-player.x,rz=o.z-player.z,t=(rx*dx+rz*dz)/len2;
  if(t<.035||t>.95)return false;
  const d=Math.hypot(rx-dx*t,rz-dz*t);
  const estimatedHeight=o.surface==='building'?10:5.3;
  return d<o.radius+.65&&estimatedHeight>1.4+(p.height-1.4)*t;
 });
}
export function targetVistaBlend(view:CameraView,indoors:boolean,obstructed:boolean){
 return view==='vista'&&!indoors?(obstructed?.18:1):0;
}

/** Outdoor sky gradient follows the world-space horizon rather than a stretched
 * screen texture. The scene's original fog colour remains the horizon colour;
 * no change to weather, visibility distance, or indoor art. */
import * as THREE from 'three';
export class VistaSky{
 readonly mesh:THREE.Mesh<THREE.SphereGeometry,THREE.ShaderMaterial>;
 constructor(){
  const geo=new THREE.SphereGeometry(180,24,12);
  const mat=new THREE.ShaderMaterial({
   uniforms:{horizon:{value:new THREE.Color('#a0adb6')},zenith:{value:new THREE.Color('#1d293b')}},
   vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
   fragmentShader:`uniform vec3 horizon;uniform vec3 zenith;varying vec3 dir;void main(){float h=smoothstep(.015,.60,normalize(dir).y);gl_FragColor=vec4(mix(horizon,zenith,h),1.0);
   #include <colorspace_fragment>
   }`,side:THREE.BackSide,depthTest:false,depthWrite:false,toneMapped:false,
  });
  this.mesh=new THREE.Mesh(geo,mat);this.mesh.name='Vista Sky dome';this.mesh.frustumCulled=false;this.mesh.renderOrder=-1000;this.mesh.visible=false;
 }
 update(camera:THREE.Camera,enabled:boolean,sky:THREE.ColorRepresentation,horizon:THREE.Color){
  this.mesh.visible=enabled;if(!enabled)return;
  this.mesh.position.copy(camera.position);this.mesh.material.uniforms.horizon.value.copy(horizon);this.mesh.material.uniforms.zenith.value.set(sky);
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
