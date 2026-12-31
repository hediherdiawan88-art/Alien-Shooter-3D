import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {getOperative} from '../src/game/data';
import {DEFAULT_SAVE} from '../src/game/data';
import {awardHeroXp,getHeroProgress} from '../src/game/progression';
function glb(path:string){
 const b=readFileSync(path); assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(8),b.length);
 return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
}
test('real human Lis and Matt are embedded rigged artist-derived avatars with four clips',()=>{
 for(const id of ['survivor-lis','survivor-matt'] as const){
  const d=glb('public/models/real-heroes/'+id+'.glb');
  assert.ok(d.extensionsRequired.includes('EXT_meshopt_compression'));
  assert.ok(d.skins[0].joints.length>=60);
  assert.deepEqual(d.animations.map((a:any)=>a.name).sort(),['Idle','Idle_Gun','Run','Walk']);
  assert.ok(d.animations.every((a:any)=>a.channels.length>10));
  assert.ok(d.nodes.some((n:any)=>n.name==='WeaponR'));
  assert.ok(d.images.every((img:any)=>typeof img.bufferView==='number'&&!img.uri));
  assert.ok(d.buffers.every((b:any)=>!b.uri));
  assert.equal(getOperative(id).id,id);
  const save={...structuredClone(DEFAULT_SAVE),selectedOperative:id,unlockedOperatives:[id]};
  const next=awardHeroXp(save,id,120);assert.equal(getHeroProgress(next,id).xp,120);
  // Older art stays available as local fallback.
  assert.ok(glb('public/models/aftermath-heroes/'+id+'.glb').skins.length>0);
 }
});
