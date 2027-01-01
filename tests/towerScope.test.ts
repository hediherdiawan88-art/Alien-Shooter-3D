import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createTowerScope,stepScope,moveScopeMouse,zoomScope,scopeFov,scopeDirection,pickArcadeReticle} from '../src/game/towerScope';
test('manual view pan, tilt and zoom are bounded and independent from character position',()=>{
 const initial=createTowerScope(0);
 const right=stepScope(initial,1,0,.1);assert.ok(right.yaw<initial.yaw);
 const up=stepScope(initial,0,-1,.1);assert.ok(up.pitch>initial.pitch);
 assert.deepEqual(stepScope(initial,0,0,.1),initial);
 assert.ok(moveScopeMouse(initial,100,-100).pitch>initial.pitch);
 assert.equal(zoomScope(initial,999).zoom,3);assert.equal(zoomScope(initial,-999).zoom,1);
 assert.equal(scopeFov(zoomScope(initial,2)),20);
 assert.ok(Math.abs(scopeDirection(right).length()-1)<1e-9);
});
test('virtual reticle picks only an intersected target, respects distance and never snaps onto an off-center target',()=>{
 const ray=new THREE.Ray(new THREE.Vector3(0,0,0),new THREE.Vector3(0,0,1));
 const a={value:'far',center:new THREE.Vector3(0,0,20),radius:1};
 const b={value:'near',center:new THREE.Vector3(0,0,10),radius:1};
 const c={value:'off',center:new THREE.Vector3(4,0,5),radius:1};
 assert.equal(pickArcadeReticle(ray,[a,b,c],30)?.target,'near');
 assert.equal(pickArcadeReticle(ray,[a,b,c],4),null);
 assert.equal(pickArcadeReticle(ray,[c],30),null);
});
