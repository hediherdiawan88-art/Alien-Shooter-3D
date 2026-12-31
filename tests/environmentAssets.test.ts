import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { chooseEnvironment, fitEnvironmentModel, buildingDimensions } from '../src/game/environmentAssets';

test('eight local self-contained environment GLBs have real mesh data',()=>{
 const keys=new Set<string>(['factory-wall']);
 for(const k of ['pine','dead','building'] as const)
  for(let v=0;v<4;v++)keys.add(chooseEnvironment(k,v));
 assert.equal(keys.size,8);
 for(const key of keys){
  const b=fs.readFileSync('public/models/environment/'+key+'.glb');
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
  const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.ok(j.meshes.length>0);assert.ok(j.meshes.flatMap((m:any)=>m.primitives).some((p:any)=>j.accessors[p.indices]?.count>1000));
  for(const image of j.images??[])assert.ok(image.bufferView!==undefined || image.uri?.startsWith('data:'));
  assert.ok(j.buffers.every((buffer:any)=>!buffer.uri||buffer.uri.startsWith('data:')));
  if(key==='pine-photo'||key.startsWith('factory-'))assert.ok(j.textures.length>=3);
 }
});

test('all building and tree models fit original limits and are grounded',()=>{
 const shape=()=>{const m=new THREE.Mesh(new THREE.BoxGeometry(6,10,4));m.position.set(9,6,-8);return m;};
 for(let v=0;v<4;v++){
  const dims=buildingDimensions(v);
  for(const uniform of [false,true]){
   const fit=fitEnvironmentModel(shape(),dims,uniform);
   const b=new THREE.Box3().setFromObject(fit),size=b.getSize(new THREE.Vector3()),c=b.getCenter(new THREE.Vector3());
   assert.ok(size.x<=dims[0]+1e-5&&size.y<=dims[1]+1e-5&&size.z<=dims[2]+1e-5);
   assert.ok(Math.abs(c.x)<1e-5&&Math.abs(c.z)<1e-5&&Math.abs(b.min.y)<1e-5);
   if(uniform)assert.ok(Math.abs(size.y/size.x-10/6)<1e-5);
  }
 }
});
