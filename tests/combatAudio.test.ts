import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { COMBAT_SAMPLES } from '../src/game/audio';

test('all 17 unique combat samples are small and bundled offline', () => {
  assert.equal(COMBAT_SAMPLES.length, 17);
  assert.equal(new Set(COMBAT_SAMPLES).size, 17);
  let total=0;
  for (const name of COMBAT_SAMPLES) {
    const p=new URL('../public/sfx/'+name,import.meta.url);
    const data=readFileSync(p);
    total+=statSync(p).size;
    if(name.endsWith('.ogg')) assert.equal(data.subarray(0,4).toString(),'OggS');
    else assert.ok(data.subarray(0,3).toString()==='ID3' || data[0]===255);
  }
  assert.ok(total<300_000);
});
