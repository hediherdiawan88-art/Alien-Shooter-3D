import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {createAuthoredUpperPose, updateHeroPropDisplay} from '../src/game/characterPose';
import {applyWeaponFinish} from '../src/game/weaponAssets';

test('authored moving display pose preserves the underlying legs and restores every arm joint',()=>{
 const root=new THREE.Group(),bones=['LeftArm','LeftForeArm','RightArm','RightForeArm','LeftLeg'].map(name=>{
  const b=new THREE.Bone();b.name=name;root.add(b);return b;
 });
 const sample=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),1.2);
 const clip=new THREE.AnimationClip('Idle_Gun',1,bones.map(b=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',[0,1],[...sample.toArray(),...sample.toArray()])));
 const pose=createAuthoredUpperPose(root,clip);
 assert.equal(pose.available,true);
 const initial=bones.map(b=>b.quaternion.clone());
 for(let i=0;i<60;i++){pose.restore();pose.update(1/60,true,1);}
 for(const b of bones.slice(0,4))assert.ok(b.quaternion.angleTo(sample)<.001);
 assert.equal(bones[4].quaternion.angleTo(initial[4]),0);
 pose.restore();
 bones.forEach((b,index)=>assert.ok(b.quaternion.angleTo(initial[index])<1e-8));
});
test('cosmetic sling transitions do not change the separate marker or logical mount',()=>{
 const mount=new THREE.Group();mount.position.set(.32,1.32,.34);
 const marker=new THREE.Object3D();marker.position.set(0,.05,1);mount.add(marker);
 const visual=new THREE.Group(),model=new THREE.Mesh(new THREE.BoxGeometry(.2,.3,1.2),new THREE.MeshStandardMaterial());
 model.position.set(0,0,.35);visual.add(model);mount.add(visual);
 const origMarker=marker.getWorldPosition(new THREE.Vector3());
 for(let i=0;i<60;i++)updateHeroPropDisplay(visual,1/60,false);
 assert.ok(model.getWorldPosition(new THREE.Vector3()).z<-.25);
 assert.ok(Math.abs(model.getWorldPosition(new THREE.Vector3()).y-1.38)<.04);
 assert.ok(visual.quaternion.angleTo(new THREE.Quaternion())>1);
 assert.ok(origMarker.distanceTo(marker.getWorldPosition(new THREE.Vector3()))<1e-9);
 for(let i=0;i<60;i++)updateHeroPropDisplay(visual,1/60,true,.025);
 assert.ok(visual.quaternion.angleTo(new THREE.Quaternion())<.001);
 assert.ok(visual.position.distanceTo(new THREE.Vector3(0,0,-.025))<.001);
 assert.ok(origMarker.distanceTo(marker.getWorldPosition(new THREE.Vector3()))<1e-9);
});
test('cosmetic finishes reset authored colors, do not stack, and apply to async replacements',()=>{
 const group=new THREE.Group(),mat=new THREE.MeshStandardMaterial({color:'#606970'});
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mat);group.add(mesh);
 const orig=mat.color.clone();applyWeaponFinish(group,'ember');const tinted=mat.color.clone();
 assert.notDeepEqual(tinted.toArray(),orig.toArray());
 for(let i=0;i<20;i++)applyWeaponFinish(group,'ember');
 assert.deepEqual(tinted.toArray(),mat.color.toArray());
 applyWeaponFinish(group,'ocean');applyWeaponFinish(group,'original');
 assert.deepEqual(orig.toArray(),mat.color.toArray());
 const newer=mat.clone();group.clear();group.add(new THREE.Mesh(mesh.geometry,newer));
 applyWeaponFinish(group,'ocean');assert.notDeepEqual(newer.color.toArray(),orig.toArray());
 assert.deepEqual(mat.color.toArray(),orig.toArray());
 applyWeaponFinish(group,'original');assert.deepEqual(newer.color.toArray(),orig.toArray());
});
test('Ember compact visual is the intact embedded CC0 artist mesh',()=>{
 const b=readFileSync('public/models/weapons/compact-ember-pbr.glb');
 assert.equal(createHash('sha256').update(b).digest('hex'),'e062b838c83d81bd336395b7f541bd590dfb11ac77cfed170aea9f475e6e798f');
 const doc=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
 assert.ok(doc.images.every((image:any)=>Number.isInteger(image.bufferView)&&!image.uri));
 assert.ok(doc.materials.every((m:any)=>m.pbrMetallicRoughness.baseColorTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture&&m.normalTexture));
});
