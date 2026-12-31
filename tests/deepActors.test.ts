import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEEP_ACTOR_FILES} from '../src/game/deepActors';

test('ten local authored apocalypse actors contain valid meshes, skins, textures and idle/locomotion clips',()=>{
 const entries=Object.entries(DEEP_ACTOR_FILES);
 assert.equal(entries.length,10);
 for(const [kind,spec] of entries){
   const bytes=readFileSync('public/models/deep-actors/'+kind+'.glb');
   assert.equal(bytes.subarray(0,4).toString(),'glTF');assert.equal(bytes.readUInt32LE(4),2);
   assert.equal(bytes.readUInt32LE(8),bytes.length);
   const n=bytes.readUInt32LE(12),j=JSON.parse(bytes.subarray(20,20+n).toString());
   assert.equal(bytes.subarray(16,20).toString(),'JSON');
   assert.equal(bytes.subarray(24+n,28+n).toString(),'BIN\0');
   assert.ok(j.meshes.length>0&&j.skins.length>0&&j.images.length>0,kind);
   assert.ok(j.buffers.length===1&&!j.buffers[0].uri,kind);
   assert.ok(j.images.every((i:any)=>i.bufferView!==undefined&&!i.uri),kind);
   const clips=new Set(j.animations.map((a:any)=>a.name));
   for(const name of ['Idle','Walk','Run'])assert.ok(clips.has(name),kind+':'+name);
   for(const view of j.bufferViews)assert.ok(view.byteOffset+view.byteLength<=j.buffers[0].byteLength);
   if(spec.category==='survivor'){
      assert.ok(clips.has('Wave'));
      assert.ok(j.nodes.every((n:any)=>n.mesh===undefined||n.skin!==undefined),'passive survivor must not carry prop mesh');
   }
   if(spec.category==='dog')assert.ok(clips.has('Eating'));
 }
});
