import test from 'node:test';
import assert from 'node:assert/strict';
import {generateInterconnectedWorld} from '../src/game/worldGen';
import {planLivingCity,reserveLivingCity,CityDiscoveryState,chooseAlienMutation,LivingCity} from '../src/game/livingCity';
import {nextEventKind,eventStatus,EVENT_LABELS} from '../src/game/worldEvents';

test('city sites are deterministic, bounded, disjoint and reserved from props across many maps',()=>{
 let count=0;
 for(let seed=1;seed<=70;seed++){
  const layout=generateInterconnectedWorld(seed,90,true);
  const sites=planLivingCity(layout);
  assert.deepEqual(sites,planLivingCity(layout));
  for(const s of sites)assert.ok(Math.hypot(s.x,s.z)+s.radius+3<layout.arenaRadius);
  for(const a of sites)for(const b of sites)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>a.radius+b.radius+5);
  count+=sites.length;
  reserveLivingCity(layout,sites);
  for(const s of sites)assert.ok(layout.props.every(p=>Math.hypot(p.x-s.x,p.z-s.z)>s.radius+p.colliderRadius+1));
 }
 assert.ok(count>=120,`only ${count} sites`);
});
test('reserve exclusion and each reward are honoured, even after repeated visits',()=>{
 const layout=generateInterconnectedWorld(322,90,true);
 assert.deepEqual(planLivingCity(layout,()=>true),[]);
 const sites=planLivingCity(layout);
 assert.equal(sites.length,3);
 const state=new CityDiscoveryState();
 for(const s of sites){
  assert.equal(state.discover(sites,s)?.kind,s.kind);
  assert.equal(state.discover(sites,s),null);
  assert.equal(state.has(s.kind),true);
 }
});
test('blackout appears only at night and ends predictably',()=>{
 assert.notEqual(nextEventKind(null,false,()=>.999,false),'blackout');
 assert.equal(nextEventKind(null,false,()=>.999,true),'blackout');
 assert.notEqual(nextEventKind('blackout',true,()=>.999,true),'blackout');
 assert.equal(eventStatus('blackout',12,false,1),'wait');
 assert.equal(eventStatus('blackout',12,false,0),'complete');
 assert.equal(eventStatus('blackout',65,false,1),'expired');
 assert.ok(EVENT_LABELS.blackout.length>0);
});
test('fictional alien mutations never affect bosses or create unbounded stats',()=>{
 assert.equal(chooseAlienMutation('boss',()=>0),null);
 assert.equal(chooseAlienMutation('crawler',()=>.9),null);
 for(const n of [0,.1,.21]){const m=chooseAlienMutation('spitter',()=>n);assert.ok(m);assert.ok(m.hp<=1.22&&m.pace<=1.09);}
});
test('scene owns children, returns one discovery and safely disposes',()=>{
 const sites=planLivingCity(generateInterconnectedWorld(322,90,true));
 const city=new LivingCity({sites,lowDetail:true,groundHeightAt:()=>0,loadActor:async()=>null});
 assert.equal(city.group.children.length,3);
 assert.equal(city.update(.016,sites[0])?.kind,sites[0].kind);
 assert.equal(city.update(.016,sites[0]),null);
 city.dispose();assert.equal(city.group.children.length,0);
 assert.equal(city.update(.016,sites[1]),null);
});

test('actual free roam ruin exclusions reserve market, cache and most crash sites',async()=>{
 const {chooseRuin,containsRuin}=await import('../src/game/ruin');
 let crashes=0;
 for(let seed=1;seed<=100;seed++){
  const layout=generateInterconnectedWorld(seed,92,true),ruin=chooseRuin(layout.zones.find(z=>z.id==='city')!,92);
  const sites=planLivingCity(layout,(p,r)=>containsRuin(ruin,p,r+3)||Math.hypot(p.x-20,p.z)<r+12);
  assert.ok(sites.find(s=>s.kind==='market'));assert.ok(sites.find(s=>s.kind==='cache'));
  for(const s of sites)assert.ok(!containsRuin(ruin,s,s.radius+3));
  if(sites.find(s=>s.kind==='crash'))crashes++;
 }
 assert.ok(crashes>=75,`only ${crashes} crashes`);
});
