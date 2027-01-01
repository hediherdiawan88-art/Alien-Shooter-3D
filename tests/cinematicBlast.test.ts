import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLAST_SECONDS, createCinematicBlast, cinematicBlastVolume } from '../src/game/cinematicBlast';

const rms = (samples: Float32Array, from:number, to:number, rate:number) => {
  const start=Math.floor(from*rate), end=Math.min(samples.length, Math.floor(to*rate));
  let energy=0;
  for (let i=start; i<end; i++) energy+=samples[i]*samples[i];
  return Math.sqrt(energy/Math.max(1,end-start));
};

test('original blast layer is bounded, stereo, fades cleanly and has a substantial but diminishing tail',()=>{
  for (const rate of [22050,44100,48000]) {
    const {left,right}=createCinematicBlast(rate);
    assert.equal(left.length,Math.ceil(BLAST_SECONDS*rate));
    assert.equal(right.length,left.length);
    assert.equal(left[0],0);
    assert.equal(left.at(-1),0);
    assert.equal(right.at(-1),0);
    let peak=0, stereoDifference=0;
    for(let i=0;i<left.length;i++){
      assert.ok(Number.isFinite(left[i]) && Number.isFinite(right[i]));
      peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
      stereoDifference+=Math.abs(left[i]-right[i]);
    }
    assert.ok(peak<=.821 && peak>.12);
    assert.ok(stereoDifference/left.length>.004);
    const first=rms(left,0,.24,rate), tail=rms(left,.65,1.1,rate), end=rms(left,2.3,BLAST_SECONDS,rate);
    assert.ok(first>tail && tail>.005, String({first,tail}));
    assert.ok(end<tail*.4 && end>0);
  }
});

test('blast noise has reproducible variations and bounded game-camera falloff',()=>{
  const a=createCinematicBlast(22050,23), b=createCinematicBlast(22050,23), c=createCinematicBlast(22050,24);
  assert.deepEqual(a.left,b.left);
  assert.notDeepEqual(a.left,c.left);
  assert.equal(cinematicBlastVolume(0),1);
  assert.equal(cinematicBlastVolume(-10),1);
  assert.ok(cinematicBlastVolume(50)<cinematicBlastVolume(20));
  assert.ok(cinematicBlastVolume(20)>0);
  assert.throws(()=>createCinematicBlast(0));
});
