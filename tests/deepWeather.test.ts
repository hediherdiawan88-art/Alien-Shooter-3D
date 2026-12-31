import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DeepRain,sectorWeather} from '../src/game/deepWeather';
test('Free Roam climate is periodic and bounded',()=>{
 assert.equal(sectorWeather(0).label,'SIANG');assert.equal(sectorWeather(44).label,'HUJAN');assert.equal(sectorWeather(80).label,'SENJA');assert.equal(sectorWeather(145).label,'MALAM');assert.equal(sectorWeather(182).label,'KABUT');
 for(let i=0;i<4800;i++){const a=sectorWeather(i*.1);for(const k of ['dusk','night','rain','mist'] as const)assert.ok(a[k]>=0&&a[k]<=1)}
 assert.deepEqual(sectorWeather(44),sectorWeather(284));
 const rain=new DeepRain(true);rain.update(.016,1,3,0,6);assert.ok(rain.mesh.visible);assert.equal(rain.mesh.geometry.attributes.position.count,200);rain.update(.016,0,3,0,6);assert.ok(!rain.mesh.visible);rain.dispose();
});
