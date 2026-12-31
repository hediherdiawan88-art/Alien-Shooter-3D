import assert from 'node:assert/strict';
import {test} from 'node:test';
import {BUNKER_ROUTE,BUNKER_ENEMIES,BUNKER_CRATES,BUNKER_GENERATOR,BUNKER_EXIT,BUNKER_ENTRANCE,resolveRuinMove,wallBlocked,bunkerWaypoint} from '../src/game/ruin';
import {SectorZeroEngine} from '../src/game/engine';
import * as THREE from 'three';
const plan={x:0,z:0,yaw:0,bunker:true};
test('expanded bunker five-room route reaches generator and exit through open aisles',()=>{
 for(const [i,from] of BUNKER_ROUTE.entries()){
  if(i===BUNKER_ROUTE.length-1)break;const to=BUNKER_ROUTE[i+1],p=resolveRuinMove(plan,from,to,.72);
  assert.ok(Math.hypot(p.x-to.x,p.z-to.z)<.03,'segment '+i);
 }
 for(const e of [...BUNKER_ENEMIES,...BUNKER_CRATES,BUNKER_GENERATOR,BUNKER_ENTRANCE,BUNKER_EXIT])assert.equal(wallBlocked(e,.7,plan),false);
 assert.ok(resolveRuinMove(plan,{x:0,z:23},{x:0,z:10},.72).z>16.5);
 assert.deepEqual(bunkerWaypoint({x:0,z:20},{x:0,z:-20}),{x:14,z:13.8});
});
test('actual blackout engine switches power once and restores generator on approach',()=>{
 const m=SectorZeroEngine.prototype as any,events:any[]=[];
 const e:any={bunkerActive:true,bunkerClock:0,bunkerBlackoutAt:7,bunkerPower:true,bunkerBlackoutDone:false,transitionCooldown:0,
  ruinPlan:plan,playerX:0,playerZ:22,keys:new Set(),moveTouch:{held:false},setBunkerLighting(on:boolean){this.bunkerPower=on;events.push(on)},showBanner:()=>{},audio:{playPickup:()=>{}},spawnShockwave:()=>{},groundHeightAt:()=>-12};
 m.updateBunker.call(e,6);assert.equal(e.bunkerPower,true);
 m.updateBunker.call(e,1.1);assert.equal(e.bunkerPower,false);assert.deepEqual(events,[false]);
 m.updateBunker.call(e,1);assert.deepEqual(events,[false]);
 e.playerX=BUNKER_GENERATOR.x;e.playerZ=BUNKER_GENERATOR.z;m.updateBunker.call(e,1);assert.equal(e.bunkerPower,true);assert.equal(e.bunkerBlackoutDone,true);
 m.updateBunker.call(e,15);assert.deepEqual(events,[false,true]);
});
test('actual area swap preserves persistent objects and entity state while dropping transient effects',()=>{
 const m=SectorZeroEngine.prototype as any,g=new THREE.Group(),ent=new THREE.Group(),fx=new THREE.Group(),hero=new THREE.Group(),scenery=new THREE.Group(),enemy=new THREE.Group(),persistent=new THREE.Group();
 g.add(scenery);ent.add(hero,enemy);fx.add(persistent);
 const e:any={worldGroup:g,entityGroup:ent,fxGroup:fx,playerRig:{root:hero},playerShadow:null,surfaceImpact:{clear:()=>{}},cinematicScatter:{clear:()=>{},mesh:new THREE.Group()},
  bullets:[],grenadesLive:[],particles:[],shockwaves:[],obstacles:[],barrels:[],breakables:[{alive:false}],nests:[{alive:false}],enemies:[{hp:17}],pickups:[],decals:[],towerBeacons:[],dustPoints:null,worldLayout:null,waypointBeacons:[],pathChevrons:[],homeArrows:[],ruinPlan:null,ruinVisual:null,ruinAvoid:[],ruinEntered:true,ruinRewarded:true,ruinActors:[],indoors:true,encounter:null,arenaRadius:92};
 const area=m.takeArea.call(e);assert.equal(g.children.length,0);assert.equal(ent.children.length,1);assert.equal(fx.children.length,0);
 e.enemies=[];e.nests=[];m.restoreArea.call(e,area);assert.equal(e.enemies[0].hp,17);assert.equal(e.nests[0].alive,false);assert.ok(g.children.includes(scenery));assert.ok(ent.children.includes(enemy));assert.ok(ent.children.includes(hero));assert.ok(fx.children.includes(persistent));
});
