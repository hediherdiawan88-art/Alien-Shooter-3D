import test from 'node:test';
import assert from 'node:assert/strict';
import {BlastVfx} from '../src/game/blastVfx';

test('four bounded layers, soft flame first, long-lived smoke and clean expiry',()=>{
 const v=new BlastVfx(false,()=>.45);
 v.emit(1,.5,2,1);
 assert.deepEqual(v.counts,{flame:15,smoke:18,dust:15,ember:22});
 v.update(.12,()=>0);assert.equal(v.group.children.length,4);
 for(let i=0;i<8;i++)v.update(.12,()=>0);
 assert.equal(v.counts.flame,0);assert.ok(v.counts.smoke>0&&v.counts.dust>0);
 for(let i=0;i<50;i++)v.update(.12,()=>0);
 assert.equal(Object.values(v.counts).reduce((a,b)=>a+b,0),0);
 v.dispose();assert.equal(v.group.children.length,0);
});
test('chain bursts cannot grow beyond fixed pools, fog is honored by all batches',()=>{
 const v=new BlastVfx(true,()=>.7);
 for(let i=0;i<30;i++)v.emit(i,1,0,5);
 assert.ok(Object.values(v.counts).reduce((a,b)=>a+b,0)<=v.capacity);
 for(const obj of v.group.children){const mesh=obj as any;assert.equal(mesh.material.fog,true);assert.equal(mesh.material.depthWrite,false);}
 v.clear();assert.ok(v.group.children.every(o=>!o.visible));v.emit(NaN,0,0);assert.equal(v.counts.smoke,0);v.dispose();
});
test('continuous roof smoke is bounded, non-explosive and fades when emissions stop',()=>{
 const v=new BlastVfx(true,()=>.6);
 for(let i=0;i<100;i++)v.emitSmoke(i%5,5,8);
 assert.equal(v.counts.flame,0);assert.equal(v.counts.ember,0);assert.ok(v.counts.smoke>0&&v.counts.smoke<=42);
 for(let i=0;i<60;i++)v.update(.12,()=>0);
 assert.equal(v.counts.smoke,0);v.dispose();
});

test('temporary scenery flames remain bounded and extinguish after emissions stop',()=>{
 const v=new BlastVfx(true,()=>.6);
 for(let i=0;i<100;i++){v.emitSceneryFlame(i%3,5,6);v.emitSmoke(i%3,5,6);}
 assert.ok(v.counts.flame>0&&v.counts.flame<=24);assert.ok(v.counts.smoke<=42);assert.equal(v.counts.dust,0);
 for(let i=0;i<60;i++)v.update(.12,()=>0);assert.equal(v.counts.flame,0);assert.equal(v.counts.smoke,0);v.dispose();
});
