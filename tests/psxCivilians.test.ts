import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import {generateInterconnectedWorld} from '../src/game/worldGen';
import {planCivilians,stepCitizen,citizenDist,PsxPopulation,type CitizenState} from '../src/game/psxCivilians';
import {chooseRuin,containsRuin} from '../src/game/ruin';
test('population includes medicine, rescue and residents in safe clear spots over seeded maps',()=>{
 for(let i=1;i<30;i++){
  const l=generateInterconnectedWorld(i,102,true),ruin=chooseRuin(l.zones.find(z=>z.id==='city')!,102);
  const clear=(p:{x:number;z:number})=>Math.hypot(p.x,p.z)<100&&!containsRuin(ruin,p,1.6)&&l.props.every(o=>citizenDist(o,p)>o.colliderRadius+.55);
  const p=planCivilians(l,{x:20,z:0},null,clear);
  assert.ok(p.length>=8);
  assert.ok(p.some(x=>x.role==='doctor'));assert.ok(p.some(x=>x.role==='rescuer'));assert.ok(p.some(x=>x.role==='citizen'));
  for(const x of p){assert.ok(clear(x));assert.ok(p.every(y=>x===y||citizenDist(x,y)>2.1));}
 }
});
test('citizens run away, stop panicking and return within bounds; blocked move never crosses',()=>{
 let s:CitizenState={x:1,z:0,anchor:{x:1,z:0},kind:'civilian-a',role:'citizen',phase:0,pace:0,panic:0,danger:null};
 const danger={x:0,z:0},clear=(p:{x:number;z:number})=>p.x<8&&Math.abs(p.z)<8;
 const n=stepCitizen(s,.1,0,[danger],null,clear);assert.ok(n.x>s.x);assert.equal(n.pace,3.8);assert.ok(n.panic>0);
 for(let i=0;i<60;i++){const next=stepCitizen(s,.1,i*.1,[danger],null,clear);assert.ok(clear(next));s=next;}
 for(let i=0;i<160;i++)s=stepCitizen(s,.1,6+i*.1,[],null,clear);
 assert.equal(s.panic,0);assert.ok(citizenDist(s,s.anchor)<3.5);
 assert.equal(stepCitizen(s,.1,30,[],s,()=>false).pace,0);
});
test('all eight original meshes have real skins, textures and distinct Idle Walk Run clips',()=>{
 for(const name of fs.readdirSync('public/models/psx-civilians').filter(x=>x.endsWith('.glb'))){
  const b=fs.readFileSync('public/models/psx-civilians/'+name),d=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  assert.equal(d.skins.length,1);assert.ok(d.images.length>=1);assert.deepEqual(d.animations.map((x:any)=>x.name).sort(),['Idle','Run','Walk']);
  assert.ok(d.meshes[0].primitives[0].attributes.JOINTS_0!==undefined);
 }
});
test('medical healing only near loaded, calm doctors and no enemies; disposal stops actors',async()=>{
 const p=new PsxPopulation({plans:[{x:0,z:0,kind:'doctor-a',role:'doctor',phase:0}],ground:()=>0,clear:()=>true,load:async()=>({group:new THREE.Group(),update(){},dispose(){}})});
 await Promise.resolve();await Promise.resolve();
 assert.equal(p.doctorNear({x:1,z:0},[]),true);assert.equal(p.doctorNear({x:1,z:0},[{x:2,z:0}]),false);
 p.update(.12,{x:0,z:1},[],{x:0,z:1});assert.equal(p.doctorNear({x:1,z:0},[]),false);
 p.dispose();assert.equal(p.snapshot.length,0);
});


test('flee waypoint stays fixed through alternating threats, then shelters instead of running indefinitely',()=>{
 let s:CitizenState={x:0,z:0,anchor:{x:0,z:0},kind:'civilian-a',role:'citizen',phase:0,pace:0,panic:0,danger:null};
 s=stepCitizen(s,.1,0,[{x:-2,z:-1}],null,()=>true);
 const goal=s.goal;
 assert.ok(goal&&goal.x>0);
 for(let i=1;i<8;i++){
  const previous=s;
  const enemy={x:-2,z:i%2?1:-1};
  s=stepCitizen(s,.1,i*.1,[enemy],null,()=>true);
  assert.deepEqual(s.goal,goal,'nearby threat jitter should not re-aim the route');
  assert.ok(s.x>previous.x);
 }
 let sheltered=false;
 for(let i=0;i<25;i++){
  s=stepCitizen(s,.1,.8+i*.1,[],null,()=>true);
  if(s.motion==='shelter'&&s.pace===0){sheltered=true;break;}
 }
 assert.ok(sheltered);
 const position={x:s.x,z:s.z};
 for(let i=0;i<5;i++)s=stepCitizen(s,.1,4+i*.1,[],null,()=>true);
 assert.deepEqual({x:s.x,z:s.z},position);
});

test('blocked escape corridor picks a stable clear detour, trapped citizen rests rather than oscillating',()=>{
 let s:CitizenState={x:0,z:0,anchor:{x:0,z:0},kind:'civilian-a',role:'citizen',phase:0,pace:0,panic:0,danger:null};
 const enemy={x:-2,z:0}, clear=(p:{x:number;z:number})=>!(p.x>1.7&&p.x<3.4&&Math.abs(p.z)<1.6);
 for(let i=0;i<20;i++){
  s=stepCitizen(s,.1,i*.1,[enemy],null,clear);
  assert.ok(clear(s));
 }
 assert.ok(Math.abs(s.z)>1.6||s.x<1.7);
 assert.ok(citizenDist(s,enemy)>2);
 let trapped:CitizenState={x:0,z:0,anchor:{x:0,z:0},kind:'civilian-a',role:'citizen',phase:0,pace:0,panic:0,danger:null};
 for(let i=0;i<20;i++){
  trapped=stepCitizen(trapped,.12,i*.12,[enemy],null,()=>false);
  assert.equal(trapped.pace,0);
  assert.equal(trapped.motion,'shelter');
 }
 assert.equal(trapped.x,0);assert.equal(trapped.z,0);
});

test('indoor actors ignore combat across an occluded wall but react to threats in their room',async()=>{
 const p=new PsxPopulation({plans:[{x:0,z:0,kind:'doctor-a',role:'doctor',phase:0}],ground:()=>0,clear:()=>true,canSense:(a,b)=>(a.x<1)===(b.x<1),load:async()=>({group:new THREE.Group(),update(){},dispose(){}})});
 await Promise.resolve();await Promise.resolve();
 p.update(.12,{x:1.5,z:0},[{x:2,z:0}],{x:2,z:0});
 assert.equal(p.snapshot[0].panic,0);
 assert.equal(p.doctorNear({x:1.5,z:0},[]),false,'cannot heal through a wall');
 assert.equal(p.doctorNear({x:.5,z:0},[{x:2,z:0}]),true);
 p.update(.12,{x:0,z:1},[{x:0,z:2}],null);
 assert.ok(p.snapshot[0].panic>0);
 assert.equal(p.doctorNear({x:0,z:1},[]),false);
 p.dispose();
});
