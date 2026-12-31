import * as THREE from 'three';

/**
 * Decorative game-only golden fragments and cyan energy flecks.
 * Fixed-size instance pool: visual animation only, no collision/damage,
 * no changes to gameplay, and no individual light/material allocation.
 */
type Fleck = {
  x:number;y:number;z:number; dx:number;dy:number;dz:number;
  spin:number; angle:number; tilt:number; size:number; age:number; life:number; blue:boolean;
};
export class CinematicScatter {
  readonly mesh:THREE.InstancedMesh;
  private readonly items:Fleck[]=[];
  private readonly dummy=new THREE.Object3D();
  private readonly color=new THREE.Color();
  readonly capacity:number;
  constructor(capacity=64,private random:()=>number=Math.random) {
    this.capacity=Math.max(1,Math.floor(capacity));
    this.mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.09,.27,8,1),new THREE.MeshBasicMaterial({toneMapped:false}),this.capacity);
    this.mesh.count=0;this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for(let i=0;i<this.capacity;i++)this.mesh.setColorAt(i,new THREE.Color('#ffbe65'));
    this.mesh.instanceColor?.setUsage(THREE.DynamicDrawUsage);
  }
  get activeCount(){return this.items.length;}
  /** Fan of short-lived confetti near the hero's visual prop. */
  emit(x:number,y:number,z:number,blue=false) {
    const count=blue?2:3;
    for(let i=0;i<count;i++){
      if(this.items.length>=this.capacity)this.items.shift();
      const a=this.random()*Math.PI*2, drift=1.35+this.random()*2.5;
      this.items.push({x:x+Math.cos(a)*.28,y:y+.12,z:z+Math.sin(a)*.28,
        dx:Math.cos(a)*drift,dy:1.5+this.random()*1.8,dz:Math.sin(a)*drift,
        spin:(this.random()-.5)*10,angle:this.random()*Math.PI*2,tilt:this.random()*Math.PI,
        size:.8+this.random()*.45,age:0,life:blue?.75+this.random()*.4:1.5+this.random()*.85,blue});
    }
  }
  update(dt:number, ground:(x:number,z:number)=>number) {
    const step=Math.max(0,Math.min(.06,dt));
    for(let i=this.items.length-1;i>=0;i--){
      const p=this.items[i];p.age+=step;
      if(p.age>=p.life){this.items.splice(i,1);continue;}
      p.dy-=step*5.5;
      p.x+=p.dx*step;p.y+=p.dy*step;p.z+=p.dz*step;
      const floor=ground(p.x,p.z)+.14;
      if(p.y<floor){p.y=floor;p.dy=Math.abs(p.dy)*.24;p.dx*=.55;p.dz*=.55;p.spin*=.65;}
      p.angle+=p.spin*step;
    }
    for(let i=0;i<this.items.length;i++){
      const p=this.items[i],t=p.age/p.life;
      this.dummy.position.set(p.x,p.y,p.z);
      this.dummy.rotation.set(p.tilt+p.angle*.55,p.angle,p.angle*.8);
      this.dummy.scale.setScalar(p.size*(1-Math.max(0,t-.7)/.3));
      this.dummy.updateMatrix();this.mesh.setMatrixAt(i,this.dummy.matrix);
      const glow=Math.pow(Math.max(0,1-t),1.6);
      if(p.blue)this.color.setRGB(.16+.22*glow,.62+.9*glow,.8+1.1*glow);
      else this.color.setRGB(.71+1.4*glow,.32+.85*glow,.08+.22*glow);
      this.mesh.setColorAt(i,this.color);
    }
    this.mesh.count=this.items.length;
    if(this.items.length){this.mesh.instanceMatrix.needsUpdate=true;if(this.mesh.instanceColor)this.mesh.instanceColor.needsUpdate=true;}
  }
  clear(){this.items.length=0;this.mesh.count=0;}
  dispose(){this.clear();this.mesh.removeFromParent();this.mesh.geometry.dispose();(this.mesh.material as THREE.Material).dispose();this.mesh.dispose();}
}
