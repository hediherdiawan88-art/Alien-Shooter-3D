import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {choosePsxMutant,mutantPose,PSX_MUTANTS} from '../src/game/psxMutants';

test('four actual PSX mutant meshes preserve embedded texture and add bounded morph geometry',()=>{
 let total=0;
 for(const key of PSX_MUTANTS){
  const bytes=readFileSync(new URL('../public/models/psx-mutants/'+key+'.glb',import.meta.url));
  assert.equal(bytes.subarray(0,4).toString(),'glTF');
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  const j=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)).toString());
  assert.equal(j.asset.extras.license,'CC-BY-4.0');
  assert.equal(j.meshes.length,1);
  const p=j.meshes[0].primitives[0],base=j.accessors[p.attributes.POSITION];
  assert.ok(base.count>600&&base.max[1]>base.min[1]);
  assert.equal(j.images.length,1);assert.equal(j.images[0].mimeType,'image/png');
  assert.ok(j.bufferViews[j.images[0].bufferView].byteLength>100000);
  assert.equal(p.targets.length,3);
  for(const t of p.targets){assert.equal(j.accessors[t.POSITION].count,base.count);assert.equal(j.accessors[t.NORMAL].count,base.count);assert.ok(j.accessors[t.POSITION].max.some((v:number)=>v>.02));}
  total+=bytes.length;
 }
 assert.ok(total<1800000);
});
test('mutants appear as ordinary free roam art, never substitute bosses',()=>{
 assert.equal(choosePsxMutant('boss',()=>0),null);
 for(const kind of ['crawler','stalker','spitter','brute'] as const){
  assert.equal(choosePsxMutant(kind,()=>.9),null);
  assert.ok(PSX_MUTANTS.includes(choosePsxMutant(kind,()=>.1)!));
 }
 assert.equal(choosePsxMutant('brute',()=>.1),'maw');
});
test('opposed cosmetic morphs alternate limbs with movement and become neutral on stop',()=>{
 const a=mutantPose(Math.PI/2,1,0),b=mutantPose(Math.PI*1.5,1,0);
 assert.equal(a.left,1);assert.equal(a.right,0);
 assert.equal(b.left,0);assert.equal(b.right,1);
 const stopped=mutantPose(0,0,0);
 assert.equal(stopped.left,0);assert.equal(Math.abs(stopped.right),0);assert.equal(stopped.lunge,0);
 const attack=mutantPose(Math.PI/2,1,1);
 assert.ok(attack.left<1&&attack.lunge===1);
});
