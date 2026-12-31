import * as THREE from 'three';
/** Pure cosmetic Free Roam ambience. Campaign and underground lighting stay independent. */
export function sectorWeather(time:number){
 const day=(Math.max(0,time)%240)/240;
 const dusk=Math.max(0,1-Math.abs(day-.33)/.18);
 const night=Math.max(0,Math.min(1,(day-.48)/.10,(1-day)/.13));
 const rain=Math.max(0,Math.min(1,(day-.1)/.04,(.25-day)/.04));
 const mist=Math.max(0,Math.min(1,(day-.67)/.08,(.87-day)/.06));
 return {dusk,night,rain,mist,label:rain>.35?'HUJAN':mist>.4?'KABUT':night>.6?'MALAM':dusk>.45?'SENJA':'SIANG'};
}
export class DeepRain{
 readonly mesh:THREE.LineSegments<THREE.BufferGeometry,THREE.LineBasicMaterial>;
 private drops:Float32Array;
 private points:Float32Array;
 private count:number;
 constructor(low=false){
  this.count=low?100:260;
  this.drops=new Float32Array(this.count*3);this.points=new Float32Array(this.count*6);
  for(let i=0;i<this.count;i++){this.drops[i*3]=(Math.random()-.5)*32;this.drops[i*3+1]=Math.random()*16;this.drops[i*3+2]=(Math.random()-.5)*32;}
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(this.points,3));this.mesh=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:'#b7ddff',opacity:0,transparent:true,depthWrite:false}));this.mesh.frustumCulled=false;this.mesh.visible=false;
 }
 update(dt:number,weight:number,x:number,y:number,z:number){
  this.mesh.visible=weight>.025;this.mesh.material.opacity=.28*weight;
  if(!this.mesh.visible)return;
  this.mesh.position.set(x,y,z);
  for(let i=0;i<this.count;i++){
   let j=i*3,k=i*6;this.drops[j+1]-=Math.min(dt,.08)*14;
   if(this.drops[j+1]<.1){this.drops[j+1]=16;this.drops[j]=(Math.random()-.5)*32;this.drops[j+2]=(Math.random()-.5)*32}
   const a=this.drops[j],b=this.drops[j+1],c=this.drops[j+2];
   this.points.set([a,b,c,a+.11,b+.62,c+.04],k);
  }
  this.mesh.geometry.attributes.position.needsUpdate=true;
 }
 dispose(){this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
