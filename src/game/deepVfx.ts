import * as THREE from 'three';
import {
  BatchedRenderer, ParticleSystem, RenderMode,
  SphereEmitter, ConeEmitter, ConstantValue, IntervalValue,
  ConstantColor, ColorOverLife, Gradient, Vector3, Vector4,
} from 'three.quarks';

export type DeepVfxKind='dust'|'steam'|'spark'|'aura';
export interface DeepVfxPoint {x:number;y:number;z:number;kind:DeepVfxKind}
interface EffectDesign {
  rate:number; life:[number,number]; speed:[number,number]; size:[number,number];
  radius:number; color:[number,number,number]; opacity:number; rise:boolean; glow:boolean;
}
const DESIGN:Record<DeepVfxKind,EffectDesign>={
  dust:{rate:3,life:[2.5,4.0],speed:[.09,.28],size:[.10,.26],radius:1.45,color:[.80,.66,.45],opacity:.41,rise:false,glow:false},
  steam:{rate:4.5,life:[1.5,2.8],speed:[.40,.75],size:[.32,.83],radius:.22,color:[.64,.78,.83],opacity:.32,rise:true,glow:false},
  spark:{rate:1.1,life:[.18,.62],speed:[.7,1.75],size:[.09,.21],radius:.13,color:[.40,.75,1.0],opacity:.94,rise:false,glow:true},
  aura:{rate:4,life:[.8,1.9],speed:[.16,.52],size:[.15,.37],radius:.72,color:[.71,.22,1.0],opacity:.72,rise:false,glow:true},
};

/** Local transparent round sprite, deliberately small and offline. */
function makeSprite():THREE.DataTexture {
  const n=32, pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const r=Math.hypot(2*(x+.5)/n-1,2*(y+.5)/n-1);
    const alpha=Math.pow(Math.max(0,1-r),1.6);
    const i=4*(x+y*n);pixels[i]=pixels[i+1]=pixels[i+2]=255;pixels[i+3]=Math.round(alpha*255);
  }
  const tex=new THREE.DataTexture(pixels,n,n,THREE.RGBAFormat);
  tex.magFilter=THREE.LinearFilter;
  tex.minFilter=THREE.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

/**
 * Three.Quarks WebGL cosmetic particles in the existing Three game.
 * Coordinates are local to group.parent; the emitter positions are transformed
 * into world-space by Quarks. No collision, AI, item or damage state.
 */
export class DeepVfx {
  readonly group=new THREE.Group();
  readonly renderer=new BatchedRenderer();
  private readonly texture=makeSprite();
  private readonly mist=new THREE.MeshBasicMaterial({
    map:this.texture,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.NormalBlending,
  });
  private readonly glow=new THREE.MeshBasicMaterial({
    map:this.texture,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
  });
  private entries:{system:ParticleSystem;kind:DeepVfxKind;rate:ConstantValue;baseRate:number;phase:number}[]=[];
  private powered=true;
  private age=0;
  private disposed=false;
  readonly capacity:number;
  constructor(points:DeepVfxPoint[],lowDetail=false){
    this.capacity=lowDetail?12:24;
    this.group.name='DEEP_SECTOR_VFX';
    this.renderer.name='DEEP_SECTOR_QUARKS_BATCHES';
    // Quarks writes world-space particle offsets. Keep render batch matrix
    // identity even when attached to a rotated or underground room group.
    this.renderer.matrixAutoUpdate=false;
    this.renderer.matrixWorldAutoUpdate=false;
    this.renderer.matrix.identity();this.renderer.matrixWorld.identity();
    this.group.add(this.renderer);
    const valid=points.filter(p=>p.kind in DESIGN&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&Number.isFinite(p.z));
    for(const p of valid.slice(0,this.capacity)){
      const d=DESIGN[p.kind],baseRate=d.rate*(lowDetail?.55:1);
      const rate=new ConstantValue(baseRate);
      const sys=new ParticleSystem({
        duration:8, looping:true, prewarm:false, autoDestroy:false,
        shape:d.rise?new ConeEmitter({radius:d.radius,angle:.35}):new SphereEmitter({radius:d.radius,thickness:1}),
        startLife:new IntervalValue(...d.life),startSpeed:new IntervalValue(...d.speed),
        startSize:new IntervalValue(...d.size),startRotation:new IntervalValue(0,Math.PI*2),
        startColor:new ConstantColor(new Vector4(...d.color,d.opacity)),
        emissionOverTime:rate,emissionOverDistance:new ConstantValue(0),
        behaviors:[new ColorOverLife(new Gradient(
          [[new Vector3(1,1,1),0],[new Vector3(1,1,1),1]],
          [[0,0],[1,.14],[.64,.66],[0,1]],
        ))],
        material:d.glow?this.glow:this.mist,
        worldSpace:true,renderMode:RenderMode.BillBoard,softParticles:false,
      });
      sys.emitter.position.set(p.x,p.y,p.z);
      if(d.rise)sys.emitter.rotation.x=-Math.PI/2;
      this.group.add(sys.emitter);
      this.renderer.addSystem(sys);
      sys.neededToUpdateRender=false;
      this.entries.push({system:sys,kind:p.kind,rate,baseRate,phase:(this.entries.length*2.39996)%8});
    }
  }
  get activeCount(){return this.entries.reduce((n,e)=>n+e.system.particleNum,0);}
  get emitterCount(){return this.entries.length;}
  get poweredOn(){return this.powered;}
  setPower(on:boolean){this.powered=on;}
  update(dt:number){
    if(this.disposed||!Number.isFinite(dt)||dt<=0)return;
    // Quarks destroys unattached emitters automatically; paused area snapshots
    // must survive without updates until their Scene is restored.
    let top:THREE.Object3D=this.group;while(top.parent)top=top.parent;
    if(top.type!=='Scene'||!this.group.visible)return;
    dt=Math.min(.06,dt);
    this.age+=dt;
    this.group.updateWorldMatrix(true,true);
    this.renderer.matrixWorld.identity();
    for(const e of this.entries){
      const burst=Math.pow(Math.max(0,Math.sin(this.age*2.7+e.phase)),5);
      e.rate.value=e.kind==='spark'
        ?e.baseRate*(this.powered?.25+1.4*burst:.9+5*burst)
        :e.kind==='aura'?e.baseRate*(this.powered?1:.6):e.baseRate;
    }
    this.renderer.update(dt);
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    for(const e of this.entries)e.system.dispose();
    this.entries=[];
    for(const batch of this.renderer.batches){
      batch.dispose();batch.settings.material.dispose();
      const mat=batch.material;for(const m of Array.isArray(mat)?mat:[mat])m.dispose();
      batch.removeFromParent();
    }
    this.renderer.batches.length=0;
    this.texture.dispose();this.mist.dispose();this.glow.dispose();
    this.group.removeFromParent();this.group.clear();
  }
}
