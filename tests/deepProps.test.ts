import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {fitDeepProp,makeScreenClock,makeDeepScreen} from '../src/game/deepProps';
test('deep prop fitting keeps proportions and stable floor anchor',()=>{
 const model=new THREE.Mesh(new THREE.BoxGeometry(4,1,2));
 model.position.set(3,4,5);
 const group=fitDeepProp(model,2,2,5);
 const bounds=new THREE.Box3().setFromObject(group),s=bounds.getSize(new THREE.Vector3()),c=bounds.getCenter(new THREE.Vector3());
 assert.ok(s.x<=2.000001 && s.y<=2.000001 && s.z<=5.000001);
 assert.ok(Math.abs(bounds.min.y)<.000001 && Math.abs(c.x)<.000001 && Math.abs(c.z)<.000001);
 assert.ok(Math.abs(s.z/s.x-2)<.000001);
});
test('screen palette changes and light smoothly follows power state',()=>{
 const a=makeScreenClock(42),b=makeScreenClock(42);const seen=new Set<number>();
 for(let i=0;i<2400;i++){const u=a.step(.1),v=b.step(.1);assert.deepEqual(u,v);seen.add(u.palette);assert.ok(u.level>=.025&&u.level<=1)}
 assert.ok(seen.size>=2);
 let state;for(let i=0;i<60;i++)state=a.step(.1,false);
 assert.ok(state!.level<.03);
 for(let i=0;i<120;i++)state=a.step(.1,true);
 assert.ok(state!.level>.08);
});
test('screen updates with no object churn and disposes its own meshes',()=>{
 const monitor=makeDeepScreen({width:2,height:1,seed:123});
 const g=new THREE.Group();g.add(monitor.group);const children=[...monitor.group.children];
 for(let i=0;i<1600;i++)monitor.update(.016,i%160<80);
 assert.deepEqual(monitor.group.children,children);
 monitor.dispose();assert.equal(g.children.length,0);
});
