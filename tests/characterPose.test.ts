import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createCharacterPropPose} from '../src/game/characterPose';

function avatar(){
  const wrapper=new THREE.Group();
  const root=new THREE.Bone();wrapper.add(root);
  const bones:THREE.Bone[]=[];
  for(const [side,x] of [['Left',-.28],['Right',.28]] as const){
    const upper=new THREE.Bone(),lower=new THREE.Bone(),hand=new THREE.Bone(),foot=new THREE.Bone();
    upper.name='mixamorig'+side+'Arm';lower.name='mixamorig'+side+'ForeArm';hand.name='mixamorig'+side+'Hand';
    upper.position.set(x,1.6,0);lower.position.set(0,-.34,0);hand.position.set(0,-.35,0);
    root.add(upper,foot);upper.add(lower);lower.add(hand);
    foot.position.set(x,.05,0);bones.push(upper,lower,hand,foot);
  }
  wrapper.updateWorldMatrix(true,true);
  return {wrapper,bones};
}
test('decorative prop layer bends the avatar arms only and restores authored joints',()=>{
  const {wrapper,bones}=avatar();
  const pose=createCharacterPropPose(wrapper);
  assert.equal(pose.available,true);
  const originals=bones.map(b=>b.quaternion.clone());
  const feet=[bones[3],bones[7]].map(b=>b.getWorldPosition(new THREE.Vector3()));
  for(let i=0;i<60;i++){pose.restore();pose.update(1/60,true,0);}
  assert.ok(bones[0].quaternion.angleTo(originals[0])>.05);
  assert.ok(bones[4].quaternion.angleTo(originals[4])>.05);
  for(const [i,b] of [bones[3],bones[7]].entries())assert.ok(b.getWorldPosition(new THREE.Vector3()).distanceTo(feet[i])<1e-8);
  pose.restore();
  bones.forEach((b,i)=>assert.ok(b.quaternion.angleTo(originals[i])<1e-8));
});
test('missing artist rig remains untouched',()=>{
 const wrapper=new THREE.Group();
 assert.equal(createCharacterPropPose(wrapper).available,false);
});
