import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SectorZeroEngine} from '../src/game/engine';
import {LAB_STAIRS,LAB_RETURN,BUNKER_EXIT,BUNKER_GENERATOR,bunkerRoom,wallBlocked,clearRuinLane,LAB_PORTALS} from '../src/game/ruin';
const plan={x:0,z:0,yaw:0,bunker:true},lab={...plan,lab:true};
test('B2 entries and all mirrored auto door openings are walkable',()=>{
 assert.equal(wallBlocked(LAB_STAIRS,.72,plan),false);assert.equal(wallBlocked(LAB_RETURN,.72,plan),false);
 for(const q of LAB_PORTALS)assert.equal(clearRuinLane(lab,{x:q.x,z:q.z-2},{x:q.x,z:q.z+2},.72),true);
 assert.equal(bunkerRoom(-22),4);
});
test('engine only permits deliberate descent after B1 power restoration and returns correctly',()=>{
 const m=SectorZeroEngine.prototype as any;let entered=0,exited=0;
 const e:any={bunkerActive:true,labActive:false,bunkerClock:0,bunkerBlackoutAt:7,bunkerPower:false,bunkerBlackoutDone:false,transitionCooldown:0,
  ruinPlan:plan,playerX:LAB_STAIRS.x,playerZ:LAB_STAIRS.z,keys:new Set(),moveTouch:{held:true},missionBannerTimer:0,
  bunkerVisited:new Set(),labVisited:new Set(),showBanner:()=>{},setBunkerLighting(on:boolean){this.bunkerPower=on},audio:{playPickup:()=>{}},spawnShockwave:()=>{},groundHeightAt:()=>-12,
  enterLab(){entered++;this.labActive=true},exitLab(){exited++;this.labActive=false}};
 m.updateBunker.call(e,.1);assert.equal(entered,0);
 e.playerX=BUNKER_GENERATOR.x;e.playerZ=BUNKER_GENERATOR.z;m.updateBunker.call(e,.1);assert.ok(e.bunkerPower&&e.bunkerBlackoutDone);
 e.playerX=LAB_STAIRS.x;e.playerZ=LAB_STAIRS.z;e.moveTouch.held=false;m.updateBunker.call(e,.1);assert.equal(entered,0);
 e.moveTouch.held=true;m.updateBunker.call(e,.1);assert.equal(entered,1);
 e.playerX=BUNKER_EXIT.x;e.playerZ=BUNKER_EXIT.z;e.moveTouch.held=false;m.updateBunker.call(e,.1);assert.equal(exited,0);
 e.moveTouch.held=true;m.updateBunker.call(e,.1);assert.equal(exited,1);
});
