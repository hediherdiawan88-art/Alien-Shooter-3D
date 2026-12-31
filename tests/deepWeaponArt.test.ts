import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const assets=[
 ['rifle-deep-pbr.glb','8e18f5fc2f3864ed0cf4ae5613afa30ac630cad44608e34039be91893535e583',true],
 ['compact-deep-pbr.glb','1533ccc31a35d39f3e6392f556c4096b93723bc5728b3fca556cca66ff0f81bc',true],
 ['plasma-deep-pbr.glb','dd63ef1a92989d7c5414ebc63bc0cdee5490636f3ca0cfb1ae0de5c9f411ee88',true],
 ['scatter-deep.glb','c88b4e2c5b2b73ddbc79d9c89c8eec1d7ff6c2e37f5cb212ea505760bae29784',false],
] as const;
test('Deep Sector visual props match licensed artist source files and are self-contained',()=>{
 for(const [name,hash,expectedPBR] of assets){
   const b=readFileSync(new URL('../public/models/weapons/'+name,import.meta.url));
   assert.equal(b.toString('ascii',0,4),'glTF');
   assert.equal(b.readUInt32LE(4),2);
   assert.equal(b.readUInt32LE(8),b.length);
   assert.equal(createHash('sha256').update(b).digest('hex'),hash);
   const doc=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
   assert.ok(doc.meshes.length && doc.materials.length);
   assert.ok(doc.buffers.every((v:{uri?:string})=>v.uri===undefined));
   assert.ok((doc.images??[]).every((v:{bufferView?:number;uri?:string})=>typeof v.bufferView==='number'&&v.uri===undefined));
   if(expectedPBR){
     assert.ok(doc.materials.every((m:any)=>m.pbrMetallicRoughness.baseColorTexture&&m.pbrMetallicRoughness.metallicRoughnessTexture&&m.normalTexture));
   }
 }
});
