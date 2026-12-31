import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type EnvironmentKind = 'pine' | 'dead' | 'building';
export type EnvironmentAsset = 'pine-photo' | 'PineTree_3' | 'CommonTree_Dead_1' | 'CommonTree_Dead_3'
  | 'factory-building' | 'factory-wall' | 'building' | 'big-building';

const loader = new GLTFLoader();
const cachedModels = new Map<EnvironmentAsset, THREE.Group>();
const pending = new Map<EnvironmentAsset, Promise<THREE.Group>>();
const templates = new Map<string, THREE.Group>();
const pick = (n: number, m: number) => ((Math.trunc(n)%m)+m)%m;

export const buildingDimensions = (v: number): [number,number,number] => [
  [6.2,5.4,7.0,5.8][pick(v,4)]+.35,
  [9.5,13,7.8,11.4][pick(v,4)]+.55,
  [5.6,6.2,5.4,5.8][pick(v,4)]+.35
];

export function chooseEnvironment(kind: EnvironmentKind, variant: number): EnvironmentAsset {
  if(kind==='pine') return pick(variant,3)===2?'PineTree_3':'pine-photo';
  if(kind==='dead') return pick(variant,2)===0?'CommonTree_Dead_1':'CommonTree_Dead_3';
  return (['factory-building','building','big-building','factory-building'] as const)[pick(variant,4)];
}

function load(key: EnvironmentAsset): Promise<THREE.Group> {
  let task=pending.get(key);
  if(!task){
    task=loader.loadAsync('/models/environment/'+key+'.glb').then(g=>{
      cachedModels.set(key,g.scene);
      return g.scene;
    });
    pending.set(key,task);
  }
  return task;
}

export function fitEnvironmentModel(model:THREE.Object3D, dims:[number,number,number], uniform:boolean):THREE.Group {
  const fitted=new THREE.Group();
  const pivot=new THREE.Group();
  fitted.add(pivot); pivot.add(model);
  let bbox=new THREE.Box3().setFromObject(pivot);
  let size=bbox.getSize(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(n=>Number.isFinite(n)&&n>0)) return fitted;
  const ratio=dims.map((x,i)=>x/[size.x,size.y,size.z][i]);
  if(uniform)pivot.scale.setScalar(Math.min(...ratio));
  else pivot.scale.set(ratio[0],ratio[1],ratio[2]);
  pivot.updateMatrixWorld(true);
  bbox=new THREE.Box3().setFromObject(pivot);
  const center=bbox.getCenter(new THREE.Vector3());
  pivot.position.set(-center.x,-bbox.min.y,-center.z);
  return fitted;
}

function styleAsset(model:THREE.Group, key:EnvironmentAsset, variant:number) {
  const cache=new Map<THREE.Material,THREE.Material>();
  function styled(src:THREE.Material):THREE.Material {
    let material=cache.get(src);
    if(material)return material;
    material=src.clone();
    if(material instanceof THREE.MeshStandardMaterial){
      const n=material.name.toLowerCase();
      // Imported texture colors and existing scene light are retained; shade the post-apocalyptic palette.
      if(key==='pine-photo'){
        material.color.multiply(new THREE.Color(n.includes('twig')?'#b8c4a9':'#c2b7a8'));
      } else if(key==='PineTree_3'){
        material.color.multiply(new THREE.Color(n==='green'?'#527f57':'#928370'));
        material.roughness=.9;
      } else if(key.startsWith('CommonTree_Dead')){
        material.color.multiply(new THREE.Color('#a0917d'));material.roughness=.92;
      } else if(key==='factory-building'||key==='factory-wall'){
        material.color.multiply(new THREE.Color('#b6aca1'));
        material.side=THREE.DoubleSide;
        // Muted reflections from intact office windows preserve the tactical night ambience.
        if(n.includes('glass')){
          material.emissive.set(variant%2===0?'#b47c3d':'#396785');
          material.emissiveIntensity=.13;
          material.transparent=false;material.opacity=1;material.depthWrite=true;
        }
      } else {
        material.color.multiply(new THREE.Color(variant%2===0?'#a7a197':'#9caab0'));
        material.roughness=Math.max(.58,material.roughness);
      }
    }
    cache.set(src,material);return material;
  }
  model.traverse(o=>{
    const mesh=o as THREE.Mesh;
    if(!mesh.isMesh)return;
    mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(styled):styled(mesh.material);
  });
}

function template(kind:EnvironmentKind,variant:number,key:EnvironmentAsset,source:THREE.Group) {
  const v=pick(variant,4), id=kind+':'+key+':'+v;
  let t=templates.get(id); if(t)return t;
  const dims:[number,number,number]=kind==='building'?buildingDimensions(variant):
    kind==='pine'?[4.2,6.05,4.2]:[2.75,4.4,2.75];
  const copy=source.clone(true);styleAsset(copy,key,variant);
  t=fitEnvironmentModel(copy,dims,kind!=='building');
  if(key==='factory-building'){
    // Original surrounding geometry and collision remain unchanged. Give the authored
    // four-sided window/brick facade a dark interior core and a roof cap.
    const [w,h,d]=dims;
    const interior=new THREE.Mesh(new THREE.BoxGeometry(w*.89,h*.985,d*.89),
      new THREE.MeshStandardMaterial({color:'#25282d',roughness:.92,metalness:.06}));
    interior.position.y=h*.4925;interior.receiveShadow=true;t.add(interior);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(w*.99,.16,d*.99),
      new THREE.MeshStandardMaterial({color:'#333b41',roughness:.8,metalness:.18}));
    roof.position.y=h-.13;roof.castShadow=true;roof.receiveShadow=true;t.add(roof);
  }
  templates.set(id,t);return t;
}

export function readyEnvironment(kind:EnvironmentKind,variant:number,scale:number):THREE.Group|null {
  const key=chooseEnvironment(kind,variant),source=cachedModels.get(key);
  if(!source)return null;
  const instance=template(kind,variant,key,source).clone(true);instance.scale.setScalar(scale);return instance;
}

function disposeFallback(root:THREE.Object3D) {
  const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
  root.traverse(o=>{const m=o as THREE.Mesh;if(m.isMesh){gs.add(m.geometry);for(const mat of Array.isArray(m.material)?m.material:[m.material])ms.add(mat);}});
  gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
}

export function upgradeEnvironmentWhenReady(wrapper:THREE.Group,kind:EnvironmentKind,variant:number,scale:number) {
  const key=chooseEnvironment(kind,variant);
  void load(key).then(source=>{
    if(!wrapper.parent)return;
    const instance=template(kind,variant,key,source).clone(true);instance.scale.setScalar(scale);
    disposeFallback(wrapper);wrapper.clear();wrapper.add(instance);
  }).catch(()=>{/* existing geometry remains visible if asset is unavailable */});
}

export function upgradeWarehouseWalls(wrapper:THREE.Group, oldWalls:THREE.Mesh[]) {
  void load('factory-wall').then(source=>{
    if(!wrapper.parent)return;
    const id='warehouse-wall';let wall=templates.get(id);
    if(!wall){
      const copy=source.clone(true);styleAsset(copy,'factory-wall',0);
      wall=fitEnvironmentModel(copy,[1,1,1],false);
      templates.set(id,wall);
    }
    // Retain the original open entrance, painted metal roof and amber bay light.
    const positions=[{x:0,z:-3.5,r:Math.PI,w:8.8},
      {x:-4.2,z:0,r:-Math.PI/2,w:7.2},{x:4.2,z:0,r:Math.PI/2,w:7.2}];
    positions.forEach(p=>{
      const panel=wall!.clone(true);panel.scale.set(p.w,5.2,.5);
      panel.rotation.y=p.r;panel.position.set(p.x,0,p.z);wrapper.add(panel);
    });
    const gs=new Set<THREE.BufferGeometry>(),ms=new Set<THREE.Material>();
    for(const mesh of oldWalls){wrapper.remove(mesh);gs.add(mesh.geometry);for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])ms.add(m);}
    gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());
  }).catch(()=>{/* original walls stay in place */});
}
