import * as THREE from 'three';

/**
 * Cosmetic wear/dust for the fictional game environment. Two pooled drawables,
 * no collision, persistent damage or gameplay logic. Everything ages away.
 */
export type SurfaceKind = 'ground' | 'building' | 'vehicle' | 'tree' | 'crate' | 'generic';
type Vector = { x:number; y:number; z:number };
type Stain = { position:THREE.Vector3; rotation:THREE.Quaternion; size:number; age:number; life:number };
type Puff = { x:number; y:number; z:number; dx:number; dy:number; dz:number; size:number; age:number; life:number; color:number };

const clamp = (n:number, min:number,max:number)=>Math.max(min,Math.min(max,n));
const STAIN_TEX_SIZE=48;
// An irregular, soft charcoal patch, generated locally (no image/network dependency).
function makeStainTexture(){
  const side=STAIN_TEX_SIZE, rgba=new Uint8Array(side*side*4);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const x=(i+.5)/side*2-1,y=(j+.5)/side*2-1;
    const r=Math.hypot(x,y),a=Math.atan2(y,x);
    const edge=.78+.085*Math.sin(a*5+.4)+.068*Math.cos(a*9+.7);
    const grain=.78+.22*Math.sin(i*6.41+j*3.7)*Math.cos(j*1.34-i);
    const alpha=Math.pow(clamp(1-r/edge,0,1),.72)*grain;
    const k=(j*side+i)*4;
    rgba[k]=rgba[k+1]=rgba[k+2]=255;rgba[k+3]=Math.round(alpha*245);
  }
  const tex=new THREE.DataTexture(rgba,side,side,THREE.RGBAFormat);
  tex.minFilter=THREE.LinearFilter;tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  return tex;
}

const palettes:Record<SurfaceKind,{dust:number;size:number;life:number;cloudLife:number;count:number}>={
  ground:{dust:0x897a69,size:.36,life:3.6,cloudLife:.65,count:2},
  building:{dust:0xb8afa3,size:.48,life:5.5,cloudLife:1.15,count:3},
  vehicle:{dust:0x767e84,size:.36,life:5.7,cloudLife:1.05,count:2},
  tree:{dust:0x77736e,size:.43,life:4.0,cloudLife:2.0,count:3},
  crate:{dust:0x977753,size:.40,life:3.5,cloudLife:.85,count:3},
  generic:{dust:0x99958e,size:.38,life:4.2,cloudLife:1.0,count:2},
};

export class SurfaceImpact {
  readonly root=new THREE.Group();
  readonly marks:THREE.InstancedMesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>;
  readonly dust:THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;
  readonly markCapacity:number;
  readonly dustCapacity:number;
  private readonly stains:Stain[]=[];
  private readonly puffs:Puff[]=[];
  private readonly dummy=new THREE.Object3D();
  private readonly tint=new THREE.Color();
  private readonly patch:THREE.DataTexture;
  private readonly pos:Float32Array;
  private readonly size:Float32Array;
  private readonly opacity:Float32Array;
  private readonly colors:Float32Array;
  private dead=false;

  constructor(private parent:THREE.Group, private lowQuality=false, private random:()=>number=Math.random){
    this.markCapacity=lowQuality?28:64;
    this.dustCapacity=lowQuality?42:96;
    this.patch=makeStainTexture();
    this.marks=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1),
      new THREE.MeshBasicMaterial({color:0x211d1a,map:this.patch,transparent:true,opacity:.88,
        depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false}),
      this.markCapacity);
    this.marks.name='Temporary surface wear';
    this.marks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.marks.frustumCulled=false;this.marks.count=0;
    this.pos=new Float32Array(this.dustCapacity*3);this.size=new Float32Array(this.dustCapacity);
    this.opacity=new Float32Array(this.dustCapacity);this.colors=new Float32Array(this.dustCapacity*3);
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('puffSize',new THREE.BufferAttribute(this.size,1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('puffOpacity',new THREE.BufferAttribute(this.opacity,1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('puffColor',new THREE.BufferAttribute(this.colors,3).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0,0);
    this.dust=new THREE.Points(geo,new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
      vertexShader:`
        attribute float puffSize;
        attribute float puffOpacity;
        attribute vec3 puffColor;
        varying float vOpacity;
        varying vec3 vColor;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.0);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(610.0*puffSize/max(1.0,-p.z),2.0,72.0);
          vOpacity=puffOpacity;
          vColor=puffColor;
        }`,
      fragmentShader:`
        varying float vOpacity;
        varying vec3 vColor;
        void main(){
          vec2 q=gl_PointCoord*2.0-1.0;
          float a=atan(q.y,q.x);
          float r=length(q)+0.09*sin(7.0*a)+0.035*cos(12.0*a);
          float f=1.0-smoothstep(0.12,1.02,r);
          gl_FragColor=vec4(vColor,f*f*vOpacity);
          #include <colorspace_fragment>
        }`,
    }));
    this.dust.name='Fading dust and smoke';
    this.dust.frustumCulled=false;
    this.marks.renderOrder=2;this.dust.renderOrder=3;
    this.root.name='Cosmetic environmental impacts';
    this.root.add(this.marks,this.dust);
    this.parent.add(this.root);
  }

  get activeMarkCount(){return this.stains.length;}
  get activeDustCount(){return this.puffs.length;}
  mark(x:number,y:number,z:number,normal:Vector={x:0,y:1,z:0},type:SurfaceKind='generic'){
    if(this.dead||![x,y,z].every(Number.isFinite))return;
    const p=palettes[type]??palettes.generic, n=new THREE.Vector3(normal.x,normal.y,normal.z);
    if(![n.x,n.y,n.z].every(Number.isFinite)||n.lengthSq()<1e-6)n.set(0,1,0);
    n.normalize();
    // Plane faces outward in either horizontal or vertical environments.
    const position=new THREE.Vector3(x,y,z).addScaledVector(n,.022);
    const rotation=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),n);
    rotation.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),this.random()*Math.PI*2));
    if(this.stains.length>=this.markCapacity)this.stains.shift();
    this.stains.push({position,rotation,size:p.size*(.75+this.random()*.6),age:0,life:p.life*(.85+this.random()*.3)});
    const count=this.lowQuality?Math.min(2,p.count):p.count;
    for(let i=0;i<count;i++){
      if(this.puffs.length>=this.dustCapacity)this.puffs.shift();
      const a=this.random()*Math.PI*2, drift=.12+this.random()*.5;
      this.puffs.push({x:x+n.x*.11,y:y+n.y*.11+.04,z:z+n.z*.11,
        dx:Math.cos(a)*drift,dy:.22+this.random()*.45,dz:Math.sin(a)*drift,
        size:.21+this.random()*.21,age:0,life:p.cloudLife*(.8+this.random()*.45),color:p.dust});
    }
  }

  update(dt:number){
    if(this.dead)return;
    const elapsed=Number.isFinite(dt)?Math.max(0,dt):0,step=Math.min(.1,elapsed);
    for(let i=this.stains.length-1;i>=0;i--){
      const p=this.stains[i];p.age+=elapsed;if(p.age>=p.life)this.stains.splice(i,1);
    }
    for(let i=0;i<this.stains.length;i++){
      const p=this.stains[i],t=p.age/p.life;
      // Shrink away rather than changing shared material or allocating per mark.
      const scale=p.size*(1-clamp((t-.6)/.4,0,1));
      this.dummy.position.copy(p.position);this.dummy.quaternion.copy(p.rotation);
      this.dummy.scale.set(scale,scale,1);this.dummy.updateMatrix();
      this.marks.setMatrixAt(i,this.dummy.matrix);
    }
    this.marks.count=this.stains.length;this.marks.instanceMatrix.needsUpdate=true;
    for(let i=this.puffs.length-1;i>=0;i--){
      const p=this.puffs[i];p.age+=elapsed;if(p.age>=p.life){this.puffs.splice(i,1);continue;}
      p.x+=p.dx*step;p.y+=p.dy*step;p.z+=p.dz*step;
    }
    for(let i=0;i<this.puffs.length;i++){
      const p=this.puffs[i],t=p.age/p.life,off=i*3;
      this.pos[off]=p.x;this.pos[off+1]=p.y;this.pos[off+2]=p.z;
      this.size[i]=p.size*(1+t*2.1);
      this.opacity[i]=.7*(1-t)*(1-t);
      this.tint.setHex(p.color);this.colors[off]=this.tint.r;this.colors[off+1]=this.tint.g;this.colors[off+2]=this.tint.b;
    }
    this.dust.geometry.setDrawRange(0,this.puffs.length);
    for(const key of ['position','puffSize','puffOpacity','puffColor'])this.dust.geometry.getAttribute(key).needsUpdate=true;
  }
  clear(){
    if(this.dead)return;
    this.stains.length=0;this.puffs.length=0;
    this.marks.count=0;this.dust.geometry.setDrawRange(0,0);
    // World reload may remove all children of the parent effect group.
    if(this.root.parent!==this.parent)this.parent.add(this.root);
  }
  dispose(){
    if(this.dead)return;
    this.clear();this.dead=true;
    this.root.removeFromParent();
    this.marks.geometry.dispose();this.marks.material.dispose();this.marks.dispose();
    this.patch.dispose();this.dust.geometry.dispose();this.dust.material.dispose();
  }
}
