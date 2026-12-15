import test from 'node:test';
import assert from 'node:assert/strict';
import {geography,plannedCorridors} from './world-geography.mjs';
import {compileCanon,createWorldState} from './canon.mjs';

test('W01.1 geographical catalog compiles and remains an immutable editorial candidate',()=>{
 assert.deepEqual(compileCanon(JSON.parse(JSON.stringify(geography))),geography);
 assert.equal(geography.canonId,'world:avarthia');
 assert.ok(Object.isFrozen(geography.locations[0]));
 assert.equal(geography.regions.filter(x=>x.parentId==='region:ilyr').length,6);
 assert.equal(geography.locations.length,33);
});
test('W01.1 all six regions have distinct geographical anchors',()=>{
 const regions=geography.regions.filter(x=>x.parentId==='region:ilyr');
 for(const r of regions)assert.ok(geography.locations.filter(x=>x.regionId===r.id).length>=5,r.id);
 assert.equal(new Set(geography.locations.map(x=>x.name)).size,geography.locations.length);
});
test('W01.1 preserve the five prototype places without importing campaign outcomes',()=>{
 const names=['Villa de Valdoria','La Última Lumbre','Bosque de las Cenizas','Puente de la Guardia','Fortaleza del Cuervo'];
 for(const name of names)assert.ok(geography.locations.some(x=>x.name===name&&x.regionId==='region:val'),name);
 assert.equal(geography.locations.find(x=>x.id==='place:ultima-lumbre').parentId,'place:valdoria-villa');
 assert.equal(geography.characters.length,0);
 assert.equal(geography.factions.length,0);
});
test('W01.1 chronology is ordered, nonretroactive and ends at common epoch',()=>{
 const years=geography.facts.map(f=>f.epoch);
 assert.equal(years.length,11);
 assert.deepEqual([...years].sort((a,b)=>a-b),years);
 assert.ok(years.includes(0));
 assert.equal(years.at(-1),geography.startEpoch);
 assert.equal(geography.startEpoch,483);
});
test('W01.1 no placeholder is accessible as an active gameplay location',()=>{
 assert.equal(geography.routes.length,0);
 for(const p of geography.locations){
  assert.equal(p.availability,'planned');
  assert.throws(()=>createWorldState(geography,'qa',p.id),/no jugable/);
 }
});
test('W01.1 planned corridors have valid distinct endpoints and connect the six regions',()=>{
 const byId=new Map(geography.locations.map(p=>[p.id,p])),edges=new Set(),adj=new Map();
 assert.equal(plannedCorridors.length,8);
 assert.equal(new Set(plannedCorridors.map(c=>c.id)).size,8);
 for(const c of plannedCorridors){
  const a=byId.get(c.fromId),b=byId.get(c.toId);
  assert.ok(a&&b);assert.notEqual(a.regionId,b.regionId);assert.equal(c.status,'planned');
  assert.ok(['mountain','river','road','sea'].includes(c.mode));assert.ok(c.reason.length>10);
  const pair=[a.regionId,b.regionId].sort().join('|');assert.ok(!edges.has(pair));edges.add(pair);
  for(const [x,y] of [[a.regionId,b.regionId],[b.regionId,a.regionId]]){if(!adj.has(x))adj.set(x,new Set());adj.get(x).add(y);}
 }
 const seen=new Set(),stack=['region:val'];
 while(stack.length){const id=stack.pop();if(seen.has(id))continue;seen.add(id);stack.push(...adj.get(id));}
 assert.equal(seen.size,6);
});
