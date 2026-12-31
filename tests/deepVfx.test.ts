import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {DeepVfx,type DeepVfxPoint} from '../src/game/deepVfx.ts';

test('Deep Sector Quarks batches are bounded, honor power, survive area detach, dispose',()=>{
 const points:DeepVfxPoint[]=Array.from({length:100},(_,i)=>({
  x:i%4,y:1,z:i%3,kind: (['dust','steam','spark','aura'] as const)[i%4],
 }));
 const fx=new DeepVfx(points);
 const scene=new THREE.Scene(),area=new THREE.Group();
 area.position.set(12,-9,22);area.rotation.y=1.3;
 scene.add(area);area.add(fx.group);
 assert.equal(fx.emitterCount,24);
 for(let i=0;i<600;i++)fx.update(.04);
 assert.ok(fx.activeCount>10 && fx.activeCount<400, String(fx.activeCount));
 assert.deepEqual(fx.renderer.matrixWorld.elements,new THREE.Matrix4().elements);
 fx.setPower(false);assert.equal(fx.poweredOn,false);
 for(let i=0;i<600;i++)fx.update(.04);
 assert.ok(fx.activeCount>10 && fx.activeCount<400,String(fx.activeCount));
 assert.equal(fx.renderer.batches.length,2);
 const saved=fx.activeCount;area.removeFromParent();fx.update(.04);
 assert.equal(fx.activeCount,saved);assert.equal(fx.emitterCount,24);
 scene.add(area);fx.update(.04);assert.ok(fx.activeCount>0);
 fx.dispose();fx.dispose();assert.equal(fx.activeCount,0);assert.equal(fx.group.parent,null);
 assert.equal(fx.renderer.systemToBatchIndex.size,0);
 const low=new DeepVfx(points,true);assert.equal(low.emitterCount,12);low.dispose();
});
