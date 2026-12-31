import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {artistAssetKey,fitAnimatedAlien,finiteBounds,targetArtistHeight} from '../src/game/alienAssets';
import {readFileSync} from 'node:fs';

test('animated root is not overwritten by fit; external pivot preserves correct height',()=>{
 const model=new THREE.Group();model.scale.setScalar(.01);
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(2,4,2),new THREE.MeshStandardMaterial());mesh.position.y=2;model.add(mesh);
 const fit=fitAnimatedAlien(model,2,.06);
 assert.ok(fit);assert.equal(model.scale.x,.01);
 model.scale.setScalar(.01);fit.updateMatrixWorld(true);
 const b=new THREE.Box3().setFromObject(fit,true);
 assert.ok(finiteBounds(b));assert.ok(Math.abs(b.getSize(new THREE.Vector3()).y-2)<1e-6);
 assert.ok(Math.abs(b.min.y-.06)<1e-6);
 assert.equal(fitAnimatedAlien(new THREE.Group(),2),null);
});
test('seven distinct artist GLBs are local and boss has dedicated animated art',()=>{
 const specs=[['crawler'],['stalker'],['spitter'],['brute'],['brute','Raja Venom'],['spitter','Ratu Vesper'],['boss']] as const;
 const keys=new Set<string>();
 for(const spec of specs){
  const key=artistAssetKey(spec[0],spec[1]);keys.add(key);
  const b=readFileSync(new URL('../public/models/monsters/'+key+'.glb',import.meta.url));
  assert.equal(b.subarray(0,4).toString(),'glTF');
  const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  assert.ok(j.skins?.length>0);assert.ok(j.animations?.length>=8);
  assert.ok(targetArtistHeight(spec[0],spec[1])>=1.45);
 }
 assert.equal(keys.size,7);
});
