import assert from 'node:assert/strict';
import {test} from 'node:test';
import * as THREE from 'three';
import {createAftermathFence,createAftermathScreen,decorateAftermathVehicle} from '../src/game/aftermathObjects';

test('wire fence forms an instanced diamond lattice, collapses and leaves low stubs',()=>{
 const a=createAftermathFence({width:3.4,height:1.8,seed:48});
 const panel=a.group.getObjectByName('wire-fence-panel')!;
 const lattice=panel.getObjectByName('wire-fence-diamond-mesh') as THREE.InstancedMesh;
 assert.ok(lattice.isInstancedMesh&&lattice.count>25&&lattice.count<160);
 a.update(.016,.5);assert.ok(panel.rotation.x>0);
 for(let i=0;i<10;i++)a.update(.1,0);
 assert.ok(panel.rotation.x>1.5&&a.group.getObjectByName('wire-fence-stumps')!.visible);
 for(let i=0;i<30;i++)a.update(.1,0);
 assert.equal(a.group.getObjectByName('aftermath-dust')?.visible,false);
 a.dispose();assert.equal(a.group.parent,null);
});

test('roadside screen can become cracked and dark without removing its pedestal',()=>{
 const a=createAftermathScreen({seed:12});
 a.update(.05,1);assert.equal(a.group.getObjectByName('screen-glass-cracks')!.visible,false);
 a.update(.05,.5);assert.equal(a.group.getObjectByName('screen-glass-cracks')!.visible,true);
 for(let i=0;i<20;i++)a.update(.1,0,true);
 const scorch=a.group.getObjectByName('screen-scorched-glass') as THREE.Mesh;
 assert.ok(scorch.visible&&(scorch.material as THREE.MeshBasicMaterial).opacity>.94);
 assert.ok(a.group.children.length>=3);
 a.dispose();
});

test('damaged vehicle does not mutate source artist materials and adapts to late mesh swap',()=>{
 const root=new THREE.Group(),parent=new THREE.Group(),material=new THREE.MeshStandardMaterial({color:0xa0aaa0});
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(2,1,4),material);root.add(mesh);root.position.set(4,0,-6);parent.add(root);
 const orig=material.color.getHex(),a=decorateAftermathVehicle(root,{seed:4});
 assert.deepEqual(a.group.position.toArray(),[4,0,-6]);assert.equal(root.parent,a.group);
 a.update(.016,.45);assert.notEqual(mesh.material,material);assert.equal(material.color.getHex(),orig);
 const late=new THREE.Mesh(new THREE.BoxGeometry(),material);root.clear();root.add(late);
 a.update(.016,0);assert.notEqual(late.material,material);assert.ok((late.material as THREE.MeshStandardMaterial).color.r<material.color.r);
 assert.equal(material.color.getHex(),orig);a.dispose();assert.equal(late.material,material);
});
