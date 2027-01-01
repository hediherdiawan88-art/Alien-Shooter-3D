import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {SectorZeroEngine} from '../src/game/engine';
const m=SectorZeroEngine.prototype as any;
test('fictional destroyed fence and monitor open traversal; damaged vehicle remains as wreck',()=>{
 for(const k of ['fence','screen','vehicle']){
  const updates:number[]=[];let bursts=0,explosions=0,cinematic=0;
  const art={group:new THREE.Group(),update(_dt:number,hp:number){updates.push(hp)},dispose(){}};
  const c={x:3,z:4,radius:2,art:art.group};
  const e:any={reactiveScenery:[],obstacles:[],breakablesBroken:0,score:0,groundHeightAt:()=>0,spawnParticles(){bursts++},blastVfx:{emit(){cinematic++}},playerX:0,playerZ:0,audio:{playExplosion(){explosions++}},spawnShockwave(){},explosionLight:{color:new THREE.Color(),position:new THREE.Vector3(),intensity:0},addDecal(){}};
  m.registerReactive.call(e,k,art,c,80);
  assert.equal(e.obstacles.length,1);assert.equal(e.reactiveScenery.length,1);
  m.damageReactive.call(e,e.reactiveScenery[0],30);assert.equal(updates[0],.625);
  m.damageReactive.call(e,e.reactiveScenery[0],70);assert.equal(updates.at(-1),0);
  assert.equal(e.breakablesBroken,1);assert.equal(e.obstacles.length,k==='vehicle'?1:0);assert.equal(bursts,1);assert.equal(cinematic,k==='vehicle'?1:0);assert.equal(explosions,k==='vehicle'?1:0);
  m.damageReactive.call(e,e.reactiveScenery[0],100);assert.equal(e.breakablesBroken,1);
 }
});
