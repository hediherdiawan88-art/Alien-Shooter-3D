import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as THREE from 'three';
import {AFTERMATH_VEHICLE_ART,fitAftermathVehicleArt,readyAftermathVehicle} from '../src/game/aftermathVehicleArt';
const hashes={
 tank:'54362a8834bf2920a1de44fc9cdbd258730c6498bbe223f3a0d49001b1474a4f',
 helicopter:'1eff0579e18e5a8585b4f2cdc4d234772a4285b2f93a435da545a41f42a76819',
 armored:'38f1cae38a5302cf702edd2c7459bdf104b17ec2fdbc8465330c1a6b99b4375b',
 companion:'7e3a27532b43807b375e3d3ad9cbe1f7e20d8bb723f2dcc2a3c9efb38da73a5b'
};
test('local artist assets match independently fetched CC0 source GLBs, no external resource URLs',()=>{
 for(const [kind,hash] of Object.entries(hashes)){
  const bytes=readFileSync(new URL('../public/models/aftermath-vehicles/'+kind+'.glb',import.meta.url));
  assert.equal(bytes.subarray(0,4).toString(),'glTF');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),hash);
  const json=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.ok(json.meshes.length>0);
  assert.ok(json.materials.length>0);
  assert.ok(!(json.images??[]).some((image:{uri?:string})=>image.uri));
  assert.ok(!(json.buffers??[]).some((buffer:{uri?:string})=>buffer.uri));
 }
});
test('scene-only artist fit keeps proportions, grounds prop and confines each cosmetic variant',()=>{
 for(const [asset,[w,h,d]] of Object.entries(AFTERMATH_VEHICLE_ART)){
  for(const wreck of [true,false]){
   const model=new THREE.Mesh(new THREE.BoxGeometry(8,4,3),new THREE.MeshStandardMaterial());
   const root=fitAftermathVehicleArt(model,asset as keyof typeof AFTERMATH_VEHICLE_ART,wreck);
   const bounds=new THREE.Box3().setFromObject(root);
   const size=bounds.getSize(new THREE.Vector3());
   assert.ok(Math.abs(bounds.min.y)<1e-6);
   assert.ok(size.x<=w+1e-6&&size.y<=h+1e-6&&size.z<=d+1e-6);
  }
 }
});
test('missing cache is safely represented by null until an artist prop is loaded',()=>{
 assert.equal(readyAftermathVehicle('helicopter'),null);
});
