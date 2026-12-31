import * as THREE from 'three';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyWardrobeFinish} from '../src/game/wardrobeFinish';
test('wardrobe finish recolors named clothing but preserves faces and restores original',()=>{
 const a=new THREE.MeshStandardMaterial({name:'Techwear jacket',color:'#546476'}),b=new THREE.MeshStandardMaterial({name:'Skin',color:'#9d6245'});
 const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.BoxGeometry(),[a,b]));
 const before=a.color.clone(),skin=b.color.clone();applyWardrobeFinish(g,'ember');assert(!before.equals(a.color));assert(skin.equals(b.color));applyWardrobeFinish(g,'ocean');applyWardrobeFinish(g,'original');assert(before.equals(a.color));assert(skin.equals(b.color));
});
