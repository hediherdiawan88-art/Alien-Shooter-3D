import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraProfile,vistaObstructed,targetVistaBlend,readCameraView,storeCameraView,CAMERA_KEY} from '../src/game/cameraView';
test('panorama is lower, wider, farther and smoothly interpolated; zoom bounds unchanged',()=>{
 const a=cameraProfile(0,1),b=cameraProfile(1,1),mid=cameraProfile(.5,1);
 assert.ok(b.height<a.height&&b.distance>a.distance&&b.fov>a.fov&&b.focusAhead>a.focusAhead);
 assert.equal(mid.height,(a.height+b.height)/2);assert.equal(cameraProfile(1,10).distance,b.distance*1.45);
 assert.equal(cameraProfile(0,.01).height,a.height*.68);
});
test('occlusion raises camera only for tall scenery in camera path; indoor uses safe view',()=>{
 const p={x:0,z:0};
 assert.equal(vistaObstructed(p,[{x:0,z:4,radius:3,surface:'building'}],1),true);
 assert.equal(vistaObstructed(p,[{x:10,z:4,radius:2,surface:'building'}],1),false);
 assert.equal(vistaObstructed(p,[{x:0,z:-5,radius:3,surface:'building'}],1),false);
 assert.equal(vistaObstructed(p,[{x:0,z:4,radius:3,surface:'vehicle'}],1),false);
 assert.equal(targetVistaBlend('vista',false,false),1);
 assert.equal(targetVistaBlend('vista',true,false),0);
 assert.equal(targetVistaBlend('tactical',false,false),0);
 assert.ok(targetVistaBlend('vista',false,true)<1);
});
test('camera choice persists independently of old hero progress; unavailable storage falls back',()=>{
 const mem=new Map<string,string>();const storage={getItem:(k:string)=>mem.get(k)??null,setItem:(k:string,v:string)=>{mem.set(k,v);}};
 assert.equal(readCameraView(storage),'vista');storeCameraView('tactical',storage);assert.equal(mem.get(CAMERA_KEY),'tactical');assert.equal(readCameraView(storage),'tactical');
 assert.equal(readCameraView({getItem(){throw Error('blocked')}}),'vista');
});
import * as THREE from 'three';
import {VistaSky} from '../src/game/cameraView';
test('sky dome uses actual fog horizon, does not change fog and hides indoors',()=>{
 const sky=new VistaSky(),cam=new THREE.PerspectiveCamera();cam.position.set(5,12,25);
 const f=new THREE.FogExp2('#8e9fae',.02);sky.update(cam,true,'#142033',f.color);
 assert.equal(sky.mesh.visible,true);assert.deepEqual(sky.mesh.position.toArray(),cam.position.toArray());
 assert.equal(sky.mesh.material.uniforms.horizon.value.getHex(),f.color.getHex());assert.equal(f.density,.02);
 sky.update(cam,false,'#000',f.color);assert.equal(sky.mesh.visible,false);sky.dispose();
});
