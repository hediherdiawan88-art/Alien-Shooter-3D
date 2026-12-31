import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SurfaceImpact,type SurfaceKind} from '../src/game/surfaceImpact';

test('temporary game surface marks align on walls and floors with outward offset',()=>{
 const parent=new THREE.Group(),fx=new SurfaceImpact(parent,false,()=>.5);
 fx.mark(1,2,3,{x:1,y:0,z:0},'building');
 fx.mark(2,0,4,{x:0,y:1,z:0},'ground');
 fx.update(.016);
 assert.equal(parent.children.length,1);
 assert.equal(fx.marks.count,2);
 const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3(),normal=new THREE.Vector3();
 fx.marks.getMatrixAt(0,m);m.decompose(p,q,s);normal.set(0,0,1).applyQuaternion(q);
 assert.ok(Math.abs(p.x-1.022)<1e-5);assert.ok(Math.abs(p.y-2)<1e-5);assert.ok(normal.distanceTo(new THREE.Vector3(1,0,0))<1e-5);
 fx.marks.getMatrixAt(1,m);m.decompose(p,q,s);normal.set(0,0,1).applyQuaternion(q);
 assert.ok(Math.abs(p.y-.022)<1e-5);assert.ok(normal.distanceTo(new THREE.Vector3(0,1,0))<1e-5);
 fx.dispose();assert.equal(parent.children.length,0);
});

test('mark and dust counts are bounded, fade, expire, and reset after parent clears',()=>{
 for(const low of [false,true]){
  const p=new THREE.Group(),fx=new SurfaceImpact(p,low,()=>.4);
  const kinds:SurfaceKind[]=['ground','vehicle','tree','building','crate','generic'];
  for(let i=0;i<200;i++)fx.mark(i*.02,1,i*.03,{x:0,y:0,z:1},kinds[i%kinds.length]);
  assert.equal(fx.activeMarkCount,fx.markCapacity);assert.equal(fx.activeDustCount,fx.dustCapacity);
  fx.update(.016);assert.equal(fx.marks.count,fx.markCapacity);assert.equal(fx.dust.geometry.drawRange.count,fx.dustCapacity);
  const a=fx.dust.geometry.getAttribute('puffOpacity');const initial=a.getX(0);
  fx.update(.1);assert.ok(a.getX(0)<initial);
  const m=new THREE.Matrix4();for(let i=0;i<fx.marks.count;i++){fx.marks.getMatrixAt(i,m);assert.ok(m.elements.every(Number.isFinite));}
  fx.update(20);assert.equal(fx.activeMarkCount,0);assert.equal(fx.activeDustCount,0);
  assert.equal(fx.marks.count,0);assert.equal(fx.dust.geometry.drawRange.count,0);
  p.clear();assert.equal(p.children.length,0);fx.clear();assert.equal(p.children[0],fx.root);
  fx.mark(NaN,0,0);assert.equal(fx.activeMarkCount,0);
  fx.mark(0,0,0,{x:0,y:0,z:0});fx.update(NaN);assert.equal(fx.activeMarkCount,1);assert.equal(fx.activeDustCount,2);
  fx.dispose();fx.dispose();fx.mark(1,1,1);assert.equal(fx.activeMarkCount,0);assert.equal(p.children.length,0);
 }
});
