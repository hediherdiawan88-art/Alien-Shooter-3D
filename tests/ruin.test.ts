import assert from 'node:assert/strict';
import {test} from 'node:test';
import {generateInterconnectedWorld} from '../src/game/worldGen';
import {chooseRuin,containsRuin,toWorld,toLocal,resolveRuinMove,wallBlocked,exitRoute,RUIN_ENEMIES,RUIN_CRATES} from '../src/game/ruin';
const p={x:40,z:20,yaw:Math.PI/2};
test('ruin fits playable area, city checkpoint remains outside, across randomized maps',()=>{
 for(let seed=1;seed<=500;seed++){
  const world=generateInterconnectedWorld(seed,92,true);
  const city=world.zones.find(z=>z.id==='city')!;
  const r=chooseRuin(city,92);
  for(const x of [-13,13])for(const z of [-16,16])assert.ok(Math.hypot(toWorld(r,{x,z}).x,toWorld(r,{x,z}).z)<91);
  assert.equal(containsRuin(r,city,1),false);
  for(const loc of [...RUIN_ENEMIES,...RUIN_CRATES])assert.ok(!wallBlocked(loc,.8));
 }
});
test('hero can walk through entrance and along lit corridor route to escape; wall blocks direct crossing',()=>{
 const walk=(from:{x:number;z:number},to:{x:number;z:number})=>toLocal(p,resolveRuinMove(p,toWorld(p,from),toWorld(p,to),.72));
 const nodes=[{x:0,z:18},{x:0,z:10},{x:8,z:9},{x:8,z:0},{x:-8,z:-2},{x:-8,z:-12}];
 for(let i=0;i<nodes.length-1;i++){
  const a=walk(nodes[i],nodes[i+1]);assert.ok(Math.hypot(a.x-nodes[i+1].x,a.z-nodes[i+1].z)<.02);
 }
 const blocked=walk({x:0,z:10},{x:0,z:0});assert.ok(blocked.z>5.5);
 const path=exitRoute(p,toWorld(p,{x:-8,z:-12})).map(v=>toLocal(p,v));assert.equal(path.at(-1)?.z,18);
});

import * as THREE from 'three';
import {SectorZeroEngine} from '../src/game/engine';
test('engine walk-in encounter activates once, reward once, leaving preserves outside Free Roam',()=>{
 const m=SectorZeroEngine.prototype as any, actors:any[]=[], drops:any[]=[];
 const p={x:40,z:20,yaw:0},player=toWorld(p,{x:0,z:10});
 const e:any={ruinPlan:p,ruinVisual:{walls:[],arrows:[]},ruinEntered:false,ruinRewarded:false,ruinActors:[],indoors:false,
 playerX:player.x,playerZ:player.z,homeArrows:[],enemies:actors,camera:{position:new THREE.Vector3(40,20,45)},
 showBanner:()=>{},spawnEnemy:(kind:string,x:number,z:number)=>{const actor={kind,x,z};actors.push(actor);return actor;},spawnPickup:(...v:any[])=>drops.push(v)};
 m.updateRuin.call(e,0);assert.equal(e.indoors,true);assert.equal(actors.length,8);
 e.playerZ=p.z+20;m.updateRuin.call(e,1);assert.equal(e.indoors,false);
 e.playerZ=p.z+10;m.updateRuin.call(e,2);assert.equal(actors.length,8);
 actors.length=0;m.updateRuin.call(e,3);assert.equal(e.ruinRewarded,true);assert.equal(drops.length,2);
 m.updateRuin.call(e,4);assert.equal(drops.length,2);
});
