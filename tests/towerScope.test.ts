import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createTowerScope,stepScope,moveScopeMouse,zoomScope,scopeFov,scopeDirection,pickArcadeReticle,dragScope,scopeCadence,nearScopeSegment} from '../src/game/towerScope';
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

test('direct drag follows touch movement and slows with camera zoom; cadence follows equipped game weapon',()=>{
 const a=createTowerScope(0),b=dragScope(a,80,-40,400),z=dragScope(zoomScope(a,2),80,-40,400);
 assert.ok(b.yaw<0&&b.pitch>a.pitch);assert.ok(Math.abs(z.yaw)<Math.abs(b.yaw));
 assert.deepEqual(dragScope(a,0,0,400),a);
 assert.equal(scopeCadence(5),.2);assert.equal(scopeCadence(10),.1);
 assert.ok(nearScopeSegment(3,1,1,0,0,8,0));assert.ok(!nearScopeSegment(3,20,1,0,0,8,0));
});
