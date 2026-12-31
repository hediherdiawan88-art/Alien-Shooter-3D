import {test} from 'node:test';
import assert from 'node:assert/strict';
import {enemyEvolution} from '../src/game/enemyEvolution';
test('fictional enemy level scales gradually, bounded, rare legendary stronger',()=>{
 assert.deepEqual(enemyEvolution(1,0),{hp:1,damage:1,pace:1,reward:1});
 for(let i=2;i<50;i++)assert.ok(enemyEvolution(i,0).hp>=enemyEvolution(i-1,0).hp);
 assert.ok(enemyEvolution(10,1,true).hp>enemyEvolution(10,1,false).hp);
 assert.equal(enemyEvolution(10000,100).hp,enemyEvolution(50,8).hp);
 assert.deepEqual(enemyEvolution(NaN,NaN),enemyEvolution(1,0));
});
