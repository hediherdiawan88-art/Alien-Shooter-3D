import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { AftermathHome,clampHomeTier,nearestHomeSupply,stepHomeCompanion } from '../src/game/aftermathHome';

test('home tier bounded and companion follows a friendly distance',()=>{
 assert.equal(clampHomeTier(90),2);assert.equal(clampHomeTier(-1),0);assert.equal(clampHomeTier(NaN),0);
 let pos={x:0,z:0};
 for(let i=0;i<180;i++)pos=stepHomeCompanion(pos,{x:10,z:0},1/60);
 assert.ok(Math.abs(Math.hypot(pos.x-10,pos.z)-2.5)<.01);
 const displaced=stepHomeCompanion(pos,{x:99,z:99},.016);assert.equal(displaced.teleported,true);
 assert.ok(Math.hypot(displaced.x-99,displaced.z-99)<3.5);
});
test('supply hint only selects real nearby supply',()=>{
 const a={x:2,z:3},b={x:1,z:1};
 assert.equal(nearestHomeSupply({x:0,z:0},[a,b]),b);
 assert.equal(nearestHomeSupply({x:100,z:100},[a,b]),null);
});
test('hub tiers add distinct scenery and disposal removes the group',async()=>{
 const stub=async()=>null;
 const root=new THREE.Group();
 const home=new AftermathHome({x:8,y:1,z:5,tier:0,lowDetail:true,loadActor:stub,groundHeightAt:()=>1});
 root.add(home.group);
 assert.equal(home.label,'POS SINGGAH');
 assert.ok(!home.group.getObjectByName('solar-panel'));
 home.setTier(1);assert.ok(home.group.getObjectByName('solar-panel'));assert.ok(!home.group.getObjectByName('workbench'));
 home.setTier(2);assert.ok(home.group.getObjectByName('workbench'));assert.ok(home.group.getObjectByName('solar-panel'));
 home.update(.1,{x:55,y:1,z:55},[{x:56,z:56}]);assert.ok(home.group.getObjectByName('companion-supply-hint')?.visible);
 home.setCompanionEnabled(false);assert.equal(home.group.getObjectByName('home-companion')?.visible,false);
 home.dispose();assert.equal(root.children.length,0);assert.equal(home.isDisposed,true);
});
test('loading actors after teardown disposes them instead of attaching to stale area',async()=>{
 const pending:((value:any)=>void)[]=[];
 const home=new AftermathHome({x:0,y:0,z:0,tier:0,loadActor:()=>new Promise(resolve=>pending.push(resolve))});
 home.dispose();
 let released=0;
 for(const resolve of pending)resolve({group:new THREE.Group(),kind:'shepherd',animations:['Idle'],update:()=>{},dispose:()=>released++});
 await Promise.resolve();await Promise.resolve();
 assert.equal(released,3);assert.equal(home.group.children.length,0);
});
