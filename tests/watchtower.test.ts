import test from 'node:test';
import assert from 'node:assert/strict';
import {beginExpedition,generateSeamlessExpedition,EXPEDITION_CENTERS} from '../src/game/expedition';
import {planWatchtowers,beginClimb,beginDescent,advanceTower,towerGroundMeleeAllowed,TOWER_DECK,buildWatchtower} from '../src/game/watchtower';
test('four observation towers have independent clear sites and accessible entry points',()=>{
 for(let i=1;i<=24;i++){
  const world=generateSeamlessExpedition(beginExpedition(i)),sites=planWatchtowers(world,EXPEDITION_CENTERS);
  assert.equal(sites.length,4);
  for(const s of sites){assert.ok(world.props.every(p=>Math.hypot(s.x-p.x,s.z-p.z)>p.colliderRadius+3));assert.ok(world.waypoints.every(p=>Math.hypot(s.x-p.x,s.z-p.z)>9));}
 }
});
test('manual tower ride remains in one world; player climbs and safely descends; ground enemy cannot melee high',()=>{
 const site={id:0,x:10,z:20,name:'menara',entry:{x:10,z:24.25}};
 assert.equal(beginClimb(site,{x:0,z:0},1,1),null);
 let ride=beginClimb(site,site.entry,1,.5)!;
 assert.equal(beginDescent(ride),null);
 const mid=advanceTower(ride,.8);assert.ok(mid.y>.5&&mid.y<1+TOWER_DECK);
 const top=advanceTower(mid.ride!,1);assert.equal(top.ride?.phase,'perched');assert.equal(top.y,1+TOWER_DECK);assert.equal(top.x,10);assert.equal(top.z,20);
 assert.equal(towerGroundMeleeAllowed(top.ride,top.y,1),false);
 assert.equal(towerGroundMeleeAllowed(null,0,0),true);
 const down=advanceTower(beginDescent(top.ride!)!,2);assert.equal(down.ride,null);assert.equal(down.y,.5);assert.deepEqual([down.x,down.z],[10,24.25]);
 const art=buildWatchtower(site,1);assert.ok(art.group.children.length>20);assert.equal(art.group.position.y,1);art.dispose();
});
