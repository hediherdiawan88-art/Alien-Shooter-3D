import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {CinematicScatter} from '../src/game/cinematicScatter';

test('decorative flecks cap allocation, have finite visible transforms and expire',()=>{
 const fx=new CinematicScatter(16,()=>.49);
 for(let i=0;i<100;i++) fx.emit(0,1.5,0,i%3===0);
 assert.equal(fx.activeCount,16);
 const floor=()=>.5;
 fx.update(.016,floor);
 assert.equal(fx.mesh.count,16);
 const m=new THREE.Matrix4(),pos=new THREE.Vector3();
 for(let i=0;i<50;i++){
  fx.update(.02,floor);
  for(let j=0;j<fx.mesh.count;j++){
   fx.mesh.getMatrixAt(j,m);pos.setFromMatrixPosition(m);assert.ok(m.elements.every(Number.isFinite));assert.ok(pos.y>=.63);
  }
 }
 for(let i=0;i<150;i++)fx.update(.03,floor);
 assert.equal(fx.activeCount,0);assert.equal(fx.mesh.count,0);
 fx.emit(0,2,0);fx.update(.016,floor);fx.clear();assert.equal(fx.mesh.count,0);fx.dispose();
});
