import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCanon,createWorldState,validateWorldState} from './canon.mjs';
// Synthetic fixture ONLY. None of these names or places are editorial canon.
const fixture=()=>({
 schemaVersion:1,canonId:'world:qa',canonVersion:1,name:'QA — no canónico',startEpoch:100,
 regions:[{id:'region:qa',name:'Región QA',parentId:null,x:100,y:200},{id:'region:sub',name:'Subregión QA',parentId:'region:qa',x:200,y:300}],
 locations:[
 {id:'place:a',name:'Lugar A',regionId:'region:sub',parentId:null,kind:'village',availability:'playable',x:100,y:100},
 {id:'place:b',name:'Lugar B',regionId:'region:sub',parentId:null,kind:'cave',availability:'playable',x:200,y:200},
 {id:'place:interior',name:'Interior',regionId:'region:sub',parentId:'place:b',kind:'interior',availability:'playable',x:10,y:20},
 {id:'place:future',name:'Futuro',regionId:'region:qa',parentId:null,kind:'city',availability:'planned',x:300,y:400}],
 routes:[{id:'route:ab',fromId:'place:a',toId:'place:b',bidirectional:true,cost:2},{id:'route:inside',fromId:'place:b',toId:'place:interior',bidirectional:true,cost:1}],
 species:[{id:'species:qa',name:'Especie QA'}],
 factions:[{id:'faction:qa',name:'Facción QA',kind:'guild',seatId:'place:a',leaderId:'npc:leader'}],
 characters:[{id:'npc:leader',name:'Líder QA',tier:'A',speciesId:'species:qa',homeId:'place:a',factionId:'faction:qa'},{id:'npc:scout',name:'Explorador QA',tier:'B',speciesId:'species:qa',homeId:'place:b',factionId:null}],
 facts:[{id:'fact:founding',epoch:90,subjectIds:['region:sub','faction:qa'],description:'Evento sintético.'}]
});
const reject=(edit,pattern)=>{const raw=fixture();edit(raw);assert.throws(()=>compileCanon(raw),pattern);};
test('W00.4 compile typed catalog and deep-freeze a detached copy',()=>{
 const raw=fixture(),canon=compileCanon(raw);
 assert.notEqual(canon,raw);assert.deepEqual(canon,raw);
 assert.ok(Object.isFrozen(canon)&&Object.isFrozen(canon.locations)&&Object.isFrozen(canon.locations[0])&&Object.isFrozen(canon.facts[0].subjectIds));
 raw.locations[0].name='Cambio externo';assert.equal(canon.locations[0].name,'Lugar A');
 assert.throws(()=>{canon.factions[0].leaderId=null;},TypeError);
 assert.throws(()=>canon.facts[0].subjectIds.push('place:a'),TypeError);
});
test('W00.4 reject unknown schema versions and ambiguous fields',()=>{
 reject(x=>x.schemaVersion=2,/versión/);reject(x=>x.canonVersion=0,/versión/);reject(x=>x.extra=true,/campos/);
 reject(x=>x.characters[0].mystery='extra',/campos/);
});
test('W00.4 reject duplicate, malformed or wrong-type stable IDs',()=>{
 reject(x=>x.locations.push({...x.locations[0]}),/duplicado/);
 reject(x=>x.locations[0].id='npc:leader',/ID/);
 reject(x=>x.locations[0].id='place:Árbol',/ID/);
});
test('W00.4 reject missing or mistyped references',()=>{
 reject(x=>x.locations[0].regionId='place:b',/referencia/);
 reject(x=>x.characters[0].speciesId='species:missing',/referencia/);
 reject(x=>x.factions[0].seatId='region:qa',/referencia/);
 reject(x=>x.facts[0].subjectIds=['npc:missing'],/referencia/);
});
test('W00.4 reject cyclic region and location hierarchies',()=>{
 reject(x=>x.regions[0].parentId='region:sub',/cíclica/);
 reject(x=>x.locations[1].parentId='place:interior',/cíclica/);
 reject(x=>x.locations[0].parentId='place:a',/cíclica/);
});
test('W00.4 reject mismatched parent region and playable child of planned parent',()=>{
 reject(x=>x.locations[2].regionId='region:qa',/parent/);
 reject(x=>x.locations[1].availability='planned',/parent/);
});
test('W00.4 validate coordinate range, explicit direction and travel cost',()=>{
 reject(x=>x.locations[0].x=-1,/coordenadas/);
 reject(x=>x.routes[0].bidirectional='yes',/ruta/);
 reject(x=>x.routes[0].cost=0,/ruta/);
 reject(x=>x.routes[0].toId='place:a',/ruta/);
});
test('W00.4 planned locations have no playable travel routes',()=>{
 reject(x=>x.routes[0].toId='place:future',/transitable/);
 const c=compileCanon(fixture());assert.throws(()=>createWorldState(c,'save-a','place:future'),/no jugable/);
});
test('W00.4 duplicate directional edges rejected; explicit opposite one-way edges allowed',()=>{
 reject(x=>x.routes.push({id:'route:reverse',fromId:'place:b',toId:'place:a',bidirectional:false,cost:1}),/duplicada/);
 const raw=fixture();raw.routes[0].bidirectional=false;raw.routes.push({id:'route:reverse',fromId:'place:b',toId:'place:a',bidirectional:false,cost:3});assert.doesNotThrow(()=>compileCanon(raw));
});
test('W00.4 faction leaders must belong to their faction; NPC tiers are typed',()=>{
 reject(x=>x.factions[0].leaderId='npc:scout',/afiliación/);reject(x=>x.characters[0].tier='D',/categoría/);
});
test('W00.4 chronology and historical facts have valid subjects',()=>{
 reject(x=>x.facts[0].epoch=101,/cronología/);reject(x=>x.facts[0].subjectIds=[],/sujetos/);reject(x=>x.facts[0].subjectIds=['fact:founding'],/sujeto/);
});
test('W00.4 two saves share immutable geography but never mutable NPC or faction state',()=>{
 const c=compileCanon(fixture()),a=createWorldState(c,'save-a','place:a'),b=createWorldState(c,'save-b','place:a');
 a.locationId='place:b';a.discoveredIds.push('place:b');a.tick=4;a.revision=2;
 a.npcOverrides['npc:leader']={locationId:'place:b',alive:false};a.factionOverrides['faction:qa']={status:'dissolved'};
 assert.equal(validateWorldState(c,a),true);assert.equal(validateWorldState(c,b),true);
 assert.deepEqual(b.discoveredIds,['place:a']);assert.deepEqual(b.npcOverrides,{});assert.deepEqual(b.factionOverrides,{});assert.equal(b.tick,0);
 assert.equal(c.characters[0].homeId,'place:a');assert.equal(c.factions[0].leaderId,'npc:leader');
});
test('W00.4 world-state roundtrip retains separate tick and revision',()=>{
 const c=compileCanon(fixture()),s=createWorldState(c,'save-a','place:a');s.tick=7;s.revision=2;
 const restored=JSON.parse(JSON.stringify(s));assert.deepEqual(restored,s);assert.equal(validateWorldState(c,restored),true);
});
test('W00.4 invalid overlays and version changes require explicit migration',()=>{
 const c=compileCanon(fixture()),fresh=()=>createWorldState(c,'save-a','place:a');
 for(const edit of [s=>s.schemaVersion=2,s=>s.canonVersion=2,s=>s.canonId='world:other',s=>s.discoveredIds=[],s=>s.discoveredIds.push('place:future'),s=>s.npcOverrides['npc:missing']={locationId:'place:a',alive:true},s=>s.npcOverrides['npc:leader']={locationId:'place:a',alive:0},s=>s.factionOverrides['faction:qa']={status:'unknown'}]){
  const s=fresh();edit(s);assert.throws(()=>validateWorldState(c,s));
 }
 const newer=fixture();newer.canonVersion=2;assert.throws(()=>validateWorldState(compileCanon(newer),fresh()),/migración/);
});
