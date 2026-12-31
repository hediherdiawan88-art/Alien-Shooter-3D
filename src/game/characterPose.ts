import * as THREE from 'three';

/** Cosmetic animation overlay for the game's fictional handheld prop.
 * This is deliberately independent of aim, hit tests, game direction, or effects.
 * The character's authored lower-body locomotion and root motion remain intact.
 */
type Arm = {
  upper: THREE.Bone;
  lower: THREE.Bone;
  hand: THREE.Bone;
  originalUpper: THREE.Quaternion;
  originalLower: THREE.Quaternion;
};
function findBone(root:THREE.Object3D, suffix:string):THREE.Bone|null {
  let found:THREE.Bone|null=null;
  root.traverse(o=>{
    const bone=o as THREE.Bone;
    if(bone.isBone && bone.name.toLowerCase().replace(/[^a-z]/g,'').endsWith(suffix.toLowerCase()))found=bone;
  });
  return found;
}
function getArm(root:THREE.Object3D,side:'Left'|'Right'):Arm|null {
  const letter=side==='Left'?'L':'R';
  // Quaternius' stylized skin has finger-base joints directly below the forearm.
  const upper=findBone(root,side+'Arm')??findBone(root,'UpperArm'+letter);
  const lower=findBone(root,side+'ForeArm')??findBone(root,'LowerArm'+letter);
  const hand=findBone(root,side+'Hand')??(root.getObjectByName('Middle1_'+letter) as THREE.Bone|undefined)??(root.getObjectByName('Middle1.'+letter) as THREE.Bone|undefined);
  if(!upper||!lower||!hand||!upper.parent||!lower.parent)return null;
  if(lower.parent!==upper||hand.parent!==lower)return null;
  return {upper,lower,hand,originalUpper:new THREE.Quaternion(),originalLower:new THREE.Quaternion()};
}

/** Rotate a visual joint so its animated child points toward a decorative
 * prop pose landmark. Only the skin animation hierarchy is affected. */
function swingJoint(joint:THREE.Bone,child:THREE.Bone,destination:THREE.Vector3) {
  const parent=joint.parent;
  if(!parent)return false;
  parent.updateWorldMatrix(true,false);
  joint.updateWorldMatrix(true,true);
  const origin=joint.position.clone();
  const current=parent.worldToLocal(child.getWorldPosition(new THREE.Vector3())).sub(origin);
  const desired=parent.worldToLocal(destination.clone()).sub(origin);
  if(current.lengthSq()<1e-10||desired.lengthSq()<1e-10)return false;
  const delta=new THREE.Quaternion().setFromUnitVectors(current.normalize(),desired.normalize());
  joint.quaternion.premultiply(delta).normalize();
  joint.updateWorldMatrix(true,true);
  return true;
}

// A game-art two-joint display pose with a deliberately soft, outward elbow.
function solveDecorativePose(arm:Arm,goal:THREE.Vector3,bendGuide:THREE.Vector3) {
  const {upper,lower,hand}=arm;
  upper.updateWorldMatrix(true,true);
  const shoulder=upper.getWorldPosition(new THREE.Vector3());
  const elbow=lower.getWorldPosition(new THREE.Vector3());
  const wrist=hand.getWorldPosition(new THREE.Vector3());
  const lengthA=shoulder.distanceTo(elbow),lengthB=elbow.distanceTo(wrist);
  if(!Number.isFinite(lengthA+lengthB)||Math.min(lengthA,lengthB)<.01)return false;
  const axis=goal.clone().sub(shoulder);
  const rawDistance=axis.length();
  if(rawDistance<1e-5)return false;
  axis.divideScalar(rawDistance);
  // Prevent the artwork's arm from stretching or locking completely straight.
  const distance=THREE.MathUtils.clamp(rawDistance,Math.abs(lengthA-lengthB)+.002,(lengthA+lengthB)*.985);
  const projected=(distance*distance+lengthA*lengthA-lengthB*lengthB)/(2*distance);
  const side=bendGuide.clone().sub(shoulder);
  side.addScaledVector(axis,-side.dot(axis));
  if(side.lengthSq()<1e-8)side.copy(elbow).sub(shoulder).addScaledVector(axis,-elbow.clone().sub(shoulder).dot(axis));
  if(side.lengthSq()<1e-8)return false;
  side.normalize();
  const desiredElbow=shoulder.clone().addScaledVector(axis,projected).addScaledVector(side,Math.sqrt(Math.max(0,lengthA*lengthA-projected*projected)));
  const desiredWrist=shoulder.clone().addScaledVector(axis,distance);
  return swingJoint(upper,lower,desiredElbow)&&swingJoint(lower,hand,desiredWrist);
}

export interface CharacterPropPose {
  available: boolean;
  restore:()=>void;
  update:(dt:number,visible:boolean,speedRatio:number,pairedArt?:boolean)=>void;
}
export function createCharacterPropPose(wrapper:THREE.Group):CharacterPropPose {
  const arms=[getArm(wrapper,'Left'),getArm(wrapper,'Right')].filter((a):a is Arm=>a!==null);
  let blended=0, modified=false;
  function restore(){
    if(!modified)return;
    for(const arm of arms){
      arm.upper.quaternion.copy(arm.originalUpper);
      arm.lower.quaternion.copy(arm.originalLower);
    }
    modified=false;
  }
  return {
    available:arms.length===2,
    restore,
    update(dt,visible,speedRatio,pairedArt=false){
      if(arms.length!==2)return;
      // Smooth the cinematic pose on and off; the original run/walk feet never change.
      const amount=visible?(speedRatio>1.1?.78:.96):0;
      blended=THREE.MathUtils.damp(blended,amount,9,Math.max(0,Math.min(.1,dt)));
      if(blended<.001)return;
      wrapper.updateWorldMatrix(true,true);
      const side=arms.map(arm=>({arm,x:wrapper.worldToLocal(arm.upper.getWorldPosition(new THREE.Vector3())).x}));
      side.sort((a,b)=>b.x-a.x);
      // Existing game's display prop lies slightly to the right of the avatar.
      // These are fixed cosmetic scene coordinates, unrelated to shots or controls.
      for(let i=0;i<side.length;i++){
        const {arm,x}=side[i];
        arm.originalUpper.copy(arm.upper.quaternion);
        arm.originalLower.copy(arm.lower.quaternion);
        const shoulder=wrapper.worldToLocal(arm.upper.getWorldPosition(new THREE.Vector3()));
        const goal=wrapper.localToWorld(pairedArt
          ?new THREE.Vector3(i===0?.31:-.31,1.23,.44)
          :i===0?new THREE.Vector3(.31,1.25,.44):new THREE.Vector3(.25,1.31,.68));
        const guide=wrapper.localToWorld(new THREE.Vector3(shoulder.x+(x>=0?.26:-.26),shoulder.y-.42,shoulder.z+.10));
        const ok=solveDecorativePose(arm,goal,guide);
        if(ok){
          const upperPose=arm.upper.quaternion.clone(),lowerPose=arm.lower.quaternion.clone();
          arm.upper.quaternion.copy(arm.originalUpper).slerp(upperPose,blended);
          arm.lower.quaternion.copy(arm.originalLower).slerp(lowerPose,blended);
        }else{
          arm.upper.quaternion.copy(arm.originalUpper);
          arm.lower.quaternion.copy(arm.originalLower);
        }
        arm.upper.updateWorldMatrix(true,true);
      }
      modified=true;
    },
  };
}

/** Reuse only the upper-arm/hand portion of the authored display clip while
 * moving. The underlying walk/run mixer still animates its original torso,
 * pelvis and legs. No game control state is written by this overlay. */
export function createAuthoredUpperPose(root:THREE.Group,clip:THREE.AnimationClip|null):CharacterPropPose{
  const poses:{bone:THREE.Bone;original:THREE.Quaternion;held:THREE.Quaternion}[]=[];
  root.traverse(object=>{
    const bone=object as THREE.Bone;
    if(!bone.isBone||!/(shoulder|arm|hand|pinky|index|middle|thumb|ring)/i.test(bone.name))return;
    const track=clip?.tracks.find(t=>t.name===bone.name+'.quaternion');
    if(!(track instanceof THREE.QuaternionKeyframeTrack)||track.values.length<4)return;
    // Sample an authored frame near the middle of the stationary pose.
    const frame=new THREE.Quaternion().fromArray(track.values,Math.floor(track.times.length/2)*4).normalize();
    poses.push({bone,original:new THREE.Quaternion(),held:frame});
  });
  let blended=0,modified=false;
  function restore(){
    if(!modified)return;
    for(const pose of poses)pose.bone.quaternion.copy(pose.original);
    modified=false;
  }
  return {
    available:poses.length>=4,
    restore,
    update(dt,visible){
      if(poses.length<4)return;
      blended=THREE.MathUtils.damp(blended,visible?1:0,12,Math.max(0,Math.min(.1,dt)));
      if(blended<.001)return;
      for(const pose of poses){
        pose.original.copy(pose.bone.quaternion);
        pose.bone.quaternion.slerp(pose.held,blended);
      }
      modified=true;
    },
  };
}

/** Visual-only sling placement. The existing marker and logical mount are
 * siblings/ancestors and are not touched. Cache the current art center so
 * replacement meshes and the decorative swing remain visually centered. */
const slingStates=new WeakMap<THREE.Group,{amount:number;first:THREE.Object3D|undefined;center:THREE.Vector3}>();
const slateSling=new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,.43,'ZXY'));
const heldOrientation=new THREE.Quaternion();
function getArtworkCenter(visual:THREE.Group){
  visual.updateWorldMatrix(true,true);
  const inverse=visual.matrixWorld.clone().invert(), bounds=new THREE.Box3();
  visual.traverse(o=>{
    const m=o as THREE.Mesh;
    if(!m.isMesh)return;
    if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
    if(m.geometry.boundingBox)bounds.union(m.geometry.boundingBox.clone().applyMatrix4(inverse.clone().multiply(m.matrixWorld)));
  });
  return bounds.isEmpty()?new THREE.Vector3():bounds.getCenter(new THREE.Vector3());
}

export function updateHeroPropDisplay(visual:THREE.Group,dt:number,held:boolean,recoil=0){
  let state=slingStates.get(visual);
  if(!state||state.first!==visual.children[0]){
    state={amount:state?.amount??0,first:visual.children[0],center:getArtworkCenter(visual)};
    slingStates.set(visual,state);
  }
  // A smooth back-to-hand transition is cosmetic and does not modify the
  // player's authored movement animation or any invisible gameplay marker.
  state.amount=THREE.MathUtils.damp(state.amount,held?0:1,held?17:8,Math.max(0,Math.min(.15,dt)));
  if(state.amount<.0005)state.amount=0;
  if(state.amount>.9995)state.amount=1;
  visual.quaternion.copy(heldOrientation).slerp(slateSling,state.amount);
  const slingCenter=new THREE.Vector3(-.32,.06,-.66);
  const center=state.center.clone().lerp(slingCenter,state.amount);
  const adjustedCenter=state.center.clone();
  // Two authored pieces use a narrower paired sling on the back so that the
  // second visual does not appear to float far outside the avatar's silhouette.
  const paired=visual.userData.artistProfile==='smg'||visual.userData.artistProfile==='compact-ember';
  if(paired&&visual.children[1]){
    visual.children[1].position.x=THREE.MathUtils.lerp(-.66,-.22,state.amount);
    visual.children[1].position.z=THREE.MathUtils.lerp(-.07,.08,state.amount);
    adjustedCenter.x+=.22*state.amount;
    adjustedCenter.z+=.075*state.amount;
  }
  visual.position.copy(center).sub(adjustedCenter.applyQuaternion(visual.quaternion));
  visual.position.z-=recoil*(1-state.amount);
}
