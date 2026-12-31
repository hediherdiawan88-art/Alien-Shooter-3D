import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { chooseVehicle, fitVehicle } from '../src/game/vehicleAssets';

test('all three vehicle kinds select genuine local GLB variants', () => {
  const seen = new Set<string>();
  for (const kind of ['car_sedan','car_truck','car_bus'] as const)
    for (let v=0;v<4;v++) seen.add(chooseVehicle(kind,v));
  assert.equal(seen.size,5);
  for (const key of seen) {
    const b=fs.readFileSync('public/models/vehicles/'+key+'.glb');
    assert.equal(b.toString('ascii',0,4),'glTF'); assert.equal(b.readUInt32LE(8),b.length);
    const j=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    assert.ok(j.meshes.length>0);
    assert.ok(j.meshes.flatMap((m:any)=>m.primitives).some((p:any)=>j.accessors[p.indices]?.count>1000 || j.accessors[p.attributes.POSITION]?.count>1000));
    for (const image of j.images ?? []) assert.ok(image.bufferView!==undefined || image.uri?.startsWith('data:'));
    assert.ok(!j.buffers.some((buffer:any)=>buffer.uri&&!buffer.uri.startsWith('data:')));
  }
});

test('fitVehicle preserves aspect within original width/height/length and grounds shifted meshes', () => {
  for (const [kind,limit] of [['car_sedan',[2.15,1.85,4.1]],['car_truck',[2.65,2.95,5.7]],['car_bus',[2.65,3.15,6.8]]] as const) {
    const m=new THREE.Mesh(new THREE.BoxGeometry(11,3,4),new THREE.MeshBasicMaterial());
    m.position.set(13,8,-3);
    const fitted=fitVehicle(m,kind);
    const bounds=new THREE.Box3().setFromObject(fitted);
    const size=bounds.getSize(new THREE.Vector3()), c=bounds.getCenter(new THREE.Vector3());
    assert.ok(size.x<=limit[0]+1e-5 && size.y<=limit[1]+1e-5 && size.z<=limit[2]+1e-5);
    assert.ok(Math.abs(c.x)<1e-5 && Math.abs(c.z)<1e-5 && Math.abs(bounds.min.y)<1e-5);
    assert.ok(Math.abs(size.z/size.x-11/4)<1e-5);
    m.geometry.dispose();(m.material as THREE.Material).dispose();
  }
});
