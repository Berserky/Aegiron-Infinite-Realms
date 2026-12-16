import test from 'node:test';
import assert from 'node:assert/strict';
import {worldBible} from './world-bible.mjs';
import {castCanon,castIdentities} from './world-cast.mjs';
test('W04.2 preserves original canon and all non-character layers',()=>{assert.equal(worldBible.canon.characters.length,0);assert.equal(castCanon.canonVersion,2);for(const k of Object.keys(worldBible.canon).filter(k=>!['characters','canonVersion'].includes(k)))assert.deepEqual(castCanon[k],worldBible.canon[k])});
test('W04.2 four individual profiles with distinct histories and voices',()=>{assert.equal(castCanon.characters.length,4);assert.equal(castIdentities.length,4);for(const k of ['history','voice','occupation'])assert.equal(new Set(castIdentities.map(x=>x[k])).size,4)});
test('W04.2 preserves asymmetric attitudes and independent adventurer',()=>{assert.equal(castCanon.characters.find(x=>x.id==='npc:sira').factionId,null);assert.equal(castIdentities.find(x=>x.id==='npc:maela').relationships[0].attitude,'conflicted');assert.equal(castIdentities.find(x=>x.id==='npc:taren').relationships[0].attitude,'friendly')});
test('W04.2 no playable places, assigned leaders or activated routes',()=>{assert.ok(castCanon.locations.every(x=>x.availability==='planned'));assert.ok(castCanon.factions.every(x=>x.leaderId===null));assert.equal(castCanon.routes.length,0)});

import {compileLife,lifeRecords,plannedRoutine,knownFacts,meetsDisclosurePlan} from './character-life.mjs';
test('W04.3 all four independent routines cover exactly one day without overlap',()=>{
 assert.equal(lifeRecords.length,4);
 for(const r of lifeRecords){assert.equal(r.routine[0].from,0);assert.equal(r.routine.at(-1).to,1440);for(let i=1;i<r.routine.length;i++)assert.equal(r.routine[i-1].to,r.routine[i].from);assert.ok(Object.isFrozen(r.routine[0]));}
 assert.equal(plannedRoutine('npc:elian',480).placeId,'place:ultima-lumbre');
 assert.equal(plannedRoutine('npc:elian',479).availability,'private');
 assert.throws(()=>plannedRoutine('npc:elian',1440));assert.throws(()=>plannedRoutine('npc:fake',0));
});
test('W04.3 rejects missing or duplicate identities, overlap, gaps and impossible travel',()=>{
 const check=change=>{const copy=structuredClone(lifeRecords);change(copy);assert.throws(()=>compileLife(castCanon,castIdentities,copy));};
 check(x=>x.pop());check(x=>x[1]=x[0]);check(x=>x[0].routine[1].from--);check(x=>x[0].routine[1].from++);check(x=>x[0].routine[0].placeId='place:kar-drum');check(x=>x[0].routine.at(-1).to--);
});
test('W04.3 each knowledge view has its own provenance and no private disclosures',()=>{
 assert.deepEqual(knownFacts('npc:maela').map(k=>k.factId),['fact:reparacion-cuervo']);
 assert.deepEqual(knownFacts('npc:taren').map(k=>k.factId),['fact:caminos-khar']);
 assert.equal(knownFacts('npc:sira')[0].certainty,'testimony');
 assert.ok(!JSON.stringify(knownFacts('npc:elian')).includes('disclosureCondition'));
 assert.ok(Object.isFrozen(knownFacts('npc:maela')[0]));
});
test('W04.3 disclosure plans require every scoped condition and reject unknown secrets',()=>{
 assert.equal(meetsDisclosurePlan('npc:maela','dorso',['private-conversation']),false);
 assert.equal(meetsDisclosurePlan('npc:maela','dorso',['document-protection','private-conversation']),true);
 assert.equal(meetsDisclosurePlan('npc:taren','dorso',['document-protection','private-conversation']),false);
 assert.equal(meetsDisclosurePlan('npc:sira','carta',['earned-trust','discretion-confirmed']),false);
 assert.equal(meetsDisclosurePlan('npc:maela','dorso','private-conversation'),false);
 const x=structuredClone(lifeRecords);x[0].disclosures[0].requires=['private-conversation'];assert.throws(()=>compileLife(castCanon,castIdentities,x));
});
test('W04.3 schedule never activates world state, routes or locations',()=>{
 assert.equal(worldBible.canon.characters.length,0);assert.equal(castCanon.routes.length,0);assert.ok(castCanon.locations.every(p=>p.availability==='planned'));
});
