import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

test('Aftermath held-prop heroes retain authored animations and self-contained artist assets', () => {
  const variants = [
    ['survivor-lis', 'Rifle', 'cdfeea905a7137bf0981704d86c7277cd105296b7857990898485461858a8e05'],
    ['survivor-matt', 'SMG', 'a6b212baf8fd0b6c2b4531b7aa613eb76e738fca0ebf863d3eb3561bc634410f'],
  ];
  for (const [id, heldProp, sha256] of variants) {
    const bytes = readFileSync(new URL('../public/models/aftermath-heroes/'+id+'.glb', import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256);
    assert.equal(bytes.readUInt32LE(0), 0x46546c67);
    assert.equal(bytes.readUInt32LE(4), 2);
    assert.equal(bytes.readUInt32LE(8), bytes.length);
    const jsonSize = bytes.readUInt32LE(12);
    const model = JSON.parse(bytes.subarray(20,20+jsonSize).toString());
    assert.equal(bytes.readUInt32LE(24+jsonSize),0x004e4942);
    assert.equal(model.buffers[0].uri,undefined);
    assert.ok(model.images.every((i:{uri?:string})=>!i.uri));
    assert.ok(model.skins[0].joints.length>=40);
    assert.ok(model.nodes.some((n:{name:string,mesh?:number})=>n.name===heldProp && Number.isInteger(n.mesh)));
    const clips = model.animations.map((a:{name:string})=>a.name);
    for(const clip of ['Idle','Walk','Run','Idle_Gun','Walk_Gun','Run_Gun']) assert.ok(clips.includes(clip),clip);
  }
});
