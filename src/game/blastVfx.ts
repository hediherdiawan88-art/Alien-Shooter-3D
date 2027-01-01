import * as THREE from 'three';

/** Fictional, art-directed effects only: no collisions, hitboxes, gameplay or
 * modification to global fog. Four bounded GPU-instanced billboard batches. */
export type BlastLayer='flame'|'smoke'|'dust'|'ember';
interface Puff {x:number;y:number;z:number;vx:number;vy:number;vz:number;size:number;growth:number;angle:number;spin:number;age:number;life:number;seed:number;opacity:number;}
const layers=['flame','smoke','dust','ember'] as const;
const vertexShader=`
attribute vec3 puffCenter;
attribute vec3 puffShape;
attribute vec3 puffTint;
varying vec2 vUv;
varying vec3 vPuff;
#include <fog_pars_vertex>
void main(){
 vUv=uv;vPuff=puffTint;
 float c=cos(puffShape.z),s=sin(puffShape.z);
 vec2 xy=mat2(c,-s,s,c)*position.xy;
 vec4 mvPosition=modelViewMatrix*vec4(puffCenter,1.0);
 mvPosition.xy+=xy*puffShape.xy;
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}`;
const fragmentShader=`
uniform float kind;
uniform vec3 accent;
varying vec2 vUv;
varying vec3 vPuff;
#include <fog_pars_fragment>
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float field(vec2 p){return .55*noise(p)+.3*noise(p*2.13+5.)+.15*noise(p*4.17-7.);}
void main(){
 vec2 uv=vUv*2.-1.;float r=length(uv);
 float age=vPuff.x,alpha=vPuff.y,seed=vPuff.z;
 float n=field(uv*3.4+vec2(seed*12.,-age*2.1));
 float contour=r+(n-.5)*.45;
 float edge=1.-smoothstep(.45,1.,contour);
 float border=1.-smoothstep(.70,1.0,r);
 vec3 color;
 if(kind<.5){
  float core=1.-smoothstep(.10,.70,contour+age*.15);
  float flicker=clamp(n*1.6+.15,0.,1.);
  color=mix(vec3(1.15,.035,.006),vec3(2.4,.62,.045),flicker);
  color=mix(color,vec3(3.4,2.0,.55),pow(core,2.7)*(1.-age*.65));
  color=mix(color,accent*1.5,.12);
  alpha*=edge*border*mix(.55,1.,n);
 }else if(kind<1.5){
  float lobe=smoothstep(.15,.78,n);
  color=mix(vec3(.022,.026,.029),vec3(.22,.20,.18),lobe);
  color=mix(color,vec3(.54,.18,.045),max(0.,1.-age*4.)*.22);
  alpha*=edge*border*mix(.6,1.,lobe);
 }else if(kind<2.5){
  color=mix(vec3(.17,.13,.10),vec3(.58,.48,.35),n);
  alpha*=edge*border*mix(.4,.95,n);
 }else{
  color=mix(vec3(1.8,.24,.025),vec3(4.,2.9,1.1),1.-smoothstep(.05,.95,r));
  alpha*=pow(max(0.,1.-r),.75);
 }
 if(alpha<.012)discard;
 gl_FragColor=vec4(color,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 #include <fog_fragment>
}`;
class Batch{
 readonly mesh:THREE.Mesh<THREE.InstancedBufferGeometry,THREE.ShaderMaterial>;
 readonly puffs:Puff[]=[];
 private center:THREE.InstancedBufferAttribute;
 private shape:THREE.InstancedBufferAttribute;
 private tint:THREE.InstancedBufferAttribute;
 constructor(readonly kind:BlastLayer,readonly capacity:number){
  const plane=new THREE.PlaneGeometry(1,1),geo=new THREE.InstancedBufferGeometry();
  geo.copy(plane as any);plane.dispose();
  this.center=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
  this.shape=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
  this.tint=new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('puffCenter',this.center);geo.setAttribute('puffShape',this.shape);geo.setAttribute('puffTint',this.tint);
  geo.instanceCount=0;
  const mat=new THREE.ShaderMaterial({vertexShader,fragmentShader,uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{kind:{value:layers.indexOf(kind)},accent:{value:new THREE.Color('#ff8630')}}]),transparent:true,depthWrite:false,depthTest:true,fog:true,
   blending:kind==='ember'?THREE.AdditiveBlending:THREE.NormalBlending,toneMapped:kind!=='ember'});
  this.mesh=new THREE.Mesh(geo,mat);this.mesh.name='Blast '+kind;this.mesh.frustumCulled=false;this.mesh.visible=false;
  // Flame before smoke, dust near floor and embers in front. Layering is
  // intentionally local; standard environmental fog still applies.
  this.mesh.renderOrder=kind==='dust'?11:kind==='smoke'?12:kind==='flame'?13:14;
 }
 push(p:Puff){if(this.puffs.length>=this.capacity)this.puffs.shift();this.puffs.push(p);}
 sync(){
  // Sort only smoke/dust by age for stable layers, with no mesh allocation.
  for(let i=0;i<this.puffs.length;i++){
   const p=this.puffs[i],a=Math.max(0,Math.min(1,p.age/p.life));
   const rise=this.kind==='flame'?Math.max(0,Math.min(1,p.age/.065)):Math.max(0,Math.min(1,p.age/.18));
   const fade=this.kind==='flame'?Math.pow(1-a,.85):this.kind==='ember'?Math.pow(1-a,.9):Math.min(1,(1-a)/.37);
   const size=p.size*(.78+p.growth*Math.pow(a,.65));
   this.center.setXYZ(i,p.x,p.y,p.z);
   this.shape.setXYZ(i,size*(this.kind==='dust'?1.45:this.kind==='ember'?.42:1),size*(this.kind==='dust'?.52:this.kind==='ember'?1.8:1.1),p.angle);
   this.tint.setXYZ(i,a,p.opacity*rise*fade,p.seed);
  }
  this.mesh.geometry.instanceCount=this.puffs.length;this.mesh.visible=this.puffs.length>0;
  this.center.needsUpdate=this.shape.needsUpdate=this.tint.needsUpdate=true;
 }
 clear(){this.puffs.length=0;this.mesh.geometry.instanceCount=0;this.mesh.visible=false;}
 dispose(){this.clear();this.mesh.removeFromParent();this.mesh.geometry.dispose();this.mesh.material.dispose();}
}
export class BlastVfx {
 readonly group=new THREE.Group();
 private readonly batches:Record<BlastLayer,Batch>;
 readonly capacity:number;
 constructor(low=false,private rng:()=>number=Math.random){
  this.group.name='Cinematic blast VFX';
  this.batches={flame:new Batch('flame',low?24:48),smoke:new Batch('smoke',low?42:76),dust:new Batch('dust',low?24:45),ember:new Batch('ember',low?32:64)};
  this.capacity=Object.values(this.batches).reduce((n,b)=>n+b.capacity,0);
  Object.values(this.batches).forEach(b=>this.group.add(b.mesh));
 }
 get counts(){return Object.fromEntries(layers.map(k=>[k,this.batches[k].puffs.length])) as Record<BlastLayer,number>;}
 emit(x:number,y:number,z:number,scale=1,color='#ff8630'){
  if(![x,y,z,scale].every(Number.isFinite))return;
  const s=THREE.MathUtils.clamp(scale,.55,1.7),low=this.capacity<150;
  this.batches.flame.mesh.material.uniforms.accent.value.set(color);
  const spawn=(kind:BlastLayer,num:number)=>{
   for(let i=0;i<num;i++){
    const a=i/num*Math.PI*2+this.rng()*.8,r=this.rng(),v=this.rng(),j=this.rng();
    const burst=kind==='ember'?2.0+4.6*v:kind==='dust'?1.2+1.5*v:kind==='flame'?1.0+1.5*v:.25+.65*v;
    const size=kind==='ember'?.075+.12*r:kind==='dust'?.7+.6*r:kind==='flame'?.9+.9*r:1.1+.6*r;
    const life=kind==='flame'?.30+.45*j:kind==='ember'?.65+.55*j:kind==='dust'?1.25+.80*j:2.4+1.4*j;
    const radius=(kind==='dust'?.65:kind==='smoke'?.32:.20)*s;
    this.batches[kind].push({x:x+Math.cos(a)*radius,y:y+(kind==='dust'?-.22:kind==='smoke'?.35:kind==='flame'?.1:0)*s,z:z+Math.sin(a)*radius,
     vx:Math.cos(a)*burst*s,vy:(kind==='ember'?1.4+v*2.2:kind==='flame'?1.6+v*1.4:kind==='smoke'?.65+v*.4:.06+v*.14)*s,
     vz:Math.sin(a)*burst*s,size:size*s,growth:kind==='flame'?1.6:kind==='smoke'?2.15:kind==='dust'?2.6:.15,angle:this.rng()*Math.PI*2,spin:(this.rng()-.5)*(kind==='ember'?7:.75),age:kind==='smoke'?-.16-.14*r:kind==='dust'?-.035:.024,life,seed:this.rng(),
     opacity:kind==='flame'?.78:kind==='smoke'?.39:kind==='dust'?.38:.92});
   }
   this.batches[kind].sync();
  };
  spawn('flame',low?9:15);spawn('smoke',low?11:18);spawn('dust',low?9:15);spawn('ember',low?12:22);
 }
 /** Bounded continuous smoke from fictional ruined scenery, with no damage. */
 emitSmoke(x:number,y:number,z:number,scale=1){
  if(![x,y,z,scale].every(Number.isFinite))return;
  const s=THREE.MathUtils.clamp(scale,.55,1.7),b=this.batches.smoke;
  for(let i=0;i<2;i++)b.push({x:x+(this.rng()-.5)*.6,y:y+.25,z:z+(this.rng()-.5)*.6,
   vx:.16+this.rng()*.24,vy:.85+this.rng()*.45,vz:.1+this.rng()*.18,size:(1.15+this.rng()*.55)*s,growth:2.0,angle:this.rng()*6.28,spin:(this.rng()-.5)*.35,age:0,life:3.8+this.rng()*1.2,seed:this.rng(),opacity:.48});
  b.sync();
 }
 /** Temporary arcade scenery flames; pooled visual effect, no damage. */
 emitSceneryFlame(x:number,y:number,z:number){
  if(![x,y,z].every(Number.isFinite))return;
  const b=this.batches.flame;
  b.mesh.material.uniforms.accent.value.set('#ff8630');
  for(let i=0;i<3;i++)b.push({x:x+(this.rng()-.5)*1.5,y:y+.25,z:z+(this.rng()-.5)*1.5,
   vx:(this.rng()-.5)*.22,vy:.9+this.rng()*.7,vz:(this.rng()-.5)*.22,size:1.05+this.rng()*.55,growth:1.35,
   angle:this.rng()*6.28,spin:(this.rng()-.5)*.2,age:0,life:.65+this.rng()*.45,seed:this.rng(),opacity:.77});
  b.sync();
 }
 update(dt:number,ground:(x:number,z:number)=>number){
  const t=Math.max(0,Math.min(.12,Number.isFinite(dt)?dt:0));if(t===0)return;
  for(const b of Object.values(this.batches)){
   const ps=b.puffs;if(!ps.length)continue;
   for(let i=ps.length-1;i>=0;i--){
    const p=ps[i];p.age+=t;if(p.age>=p.life){ps.splice(i,1);continue;}if(p.age<0)continue;
    if(b.kind==='ember')p.vy-=t*4.4;
    else if(b.kind==='smoke'){p.vx+=.12*t;p.vz+=.06*t;}
    const drag=Math.exp(-t*(b.kind==='dust'?1.7:b.kind==='flame'?2.1:b.kind==='smoke'?.3:.7));
    p.vx*=drag;p.vz*=drag;p.x+=p.vx*t;p.y+=p.vy*t;p.z+=p.vz*t;p.angle+=p.spin*t;
    const floor=ground(p.x,p.z)+.12;
    if(p.y<floor){p.y=floor;if(b.kind==='ember')p.vy=Math.abs(p.vy)*.18;}
   }
   b.sync();
  }
 }
 clear(){Object.values(this.batches).forEach(b=>b.clear());}
 dispose(){Object.values(this.batches).forEach(b=>b.dispose());this.group.removeFromParent();this.group.clear();}
}
