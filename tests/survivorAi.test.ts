import assert from 'node:assert/strict';
import {test} from 'node:test';
import {decideCompanion,nextRoam, type CompanionInput} from '../src/game/survivorAi.ts';
const defaults=():CompanionInput=>({pos:{x:0,z:0},hp:1,shield:1,range:40,arenaRadius:60,threats:[],danger:[],supplies:[],crates:[],obstacles:[],forbidden:[],roam:{x:20,z:0},manual:{held:false,x:0,z:0},enabled:true});
test('manual movement and held center always win while AI can fire',()=>{
 const i=defaults();i.threats=[{x:10,z:0,hp:100,kind:'crawler',radius:1}];
 i.manual={held:true,x:0,z:0};let d=decideCompanion(i);assert.equal(d.x,0);assert.equal(d.z,0);assert.equal(d.fire,true);
 i.manual={held:true,x:-.5,z:.25};d=decideCompanion(i);assert.equal(d.x,-.5);assert.equal(d.z,.25);assert.equal(d.fire,true);
 i.enabled=false;d=decideCompanion(i);assert.equal(d.fire,false);assert.equal(d.x,-.5);
});
test('healing and armor pickup, no unconditional free heal',()=>{
 const i=defaults();i.hp=.5;i.shield=.65;i.supplies=[{x:-8,z:0,type:'medkit',life:40},{x:15,z:0,type:'shield',life:40}];
 let d=decideCompanion(i);assert.equal(d.status,'CARI MEDKIT');assert.ok(d.x<0);
 i.hp=1;d=decideCompanion(i);assert.equal(d.status,'CARI ARMOR');assert.ok(d.x>0);
});
test('evade nearby fantasy enemies and danger markers',()=>{
 const i=defaults();i.threats=[{x:2,z:0,radius:.8,hp:50,kind:'crawler'}];
 let d=decideCompanion(i);assert.equal(d.status,'EVADE');assert.ok(d.x<0);
 i.threats=[];i.danger=[{x:0,z:2}];d=decideCompanion(i);assert.ok(d.z<0);
});
test('exploration avoids mission checkpoints and final boss is not auto hunted',()=>{
 const i=defaults();i.forbidden=[{x:3,z:0,radius:1.2}];
 let d=decideCompanion(i);assert.equal(d.fire,false);assert.notEqual(d.z,0);
 i.threats=[{x:10,z:0,radius:2,hp:100,kind:'boss'}];d=decideCompanion(i);assert.equal(d.fire,false);
 for(let n=0;n<300;n++){const p=nextRoam(i.pos,i.arenaRadius,Math.random,i.forbidden);assert.ok(Math.hypot(p.x,p.z)<i.arenaRadius-5);assert.ok(Math.hypot(p.x-3,p.z)>5.2);}
});
test('autonomous attack only on ordinary alien and open lane',()=>{
 const i=defaults();i.threats=[{x:14,z:0,radius:1,hp:100,kind:'spitter'}];
 assert.equal(decideCompanion(i).fire,true);i.obstacles=[{x:6,z:0,radius:2}];assert.equal(decideCompanion(i).fire,false);
});

test('only selected boss arena activates boss interaction and still honors manual controls',()=>{
 const i=defaults();
 i.threats=[{x:0,z:-18,radius:2.85,hp:3800,kind:'boss'}];
 assert.equal(decideCompanion(i).fire,false);
 i.allowBoss=true;
 let d=decideCompanion(i);
 assert.equal(d.fire,true);assert.equal(d.status,'AUTO BOSS');assert.ok(d.z<0);assert.deepEqual(d.aim,i.threats[0]);
 i.manual={held:true,x:.7,z:0};d=decideCompanion(i);assert.equal(d.x,.7);assert.equal(d.z,0);assert.equal(d.fire,true);
 i.manual={held:false,x:0,z:0};i.obstacles=[{x:0,z:-3,radius:1.1}];d=decideCompanion(i);
 assert.equal(d.fire,false);assert.equal(d.status,'AUTO BOSS');assert.ok(Math.abs(d.x)>.1);
 i.enabled=false;assert.equal(decideCompanion(i).fire,false);
});
test('boss arena prioritizes nearby alien and evades close boss while preserving aim',()=>{
 const i=defaults();i.allowBoss=true;
 const boss={x:0,z:15,kind:'boss',radius:2.85,hp:3800};
 i.threats=[boss,{x:3,z:0,kind:'crawler',radius:1,hp:30}];
 let d=decideCompanion(i);assert.equal(d.aim?.x,3);assert.equal(d.status,'EVADE');
 i.threats=[{...boss,z:3}];d=decideCompanion(i);
 assert.equal(d.status,'EVADE');assert.ok(d.z<0);assert.equal(d.fire,true);
 i.pos={x:0,z:-20};i.threats=[boss];i.range=12;d=decideCompanion(i);
 assert.equal(d.status,'AUTO BOSS');assert.equal(d.fire,false);
});

test('boss warning area leads AI out while manual input stays authoritative',()=>{
 const i=defaults();i.danger=[{x:-8,z:0,radius:10.5}];
 assert.equal(decideCompanion(i).status,'EVADE');assert.ok(decideCompanion(i).x>0);
 i.manual={held:true,x:-.5,z:0};assert.equal(decideCompanion(i).x,-.5);
});
