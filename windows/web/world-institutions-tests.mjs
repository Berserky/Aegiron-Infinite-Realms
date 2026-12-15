import test from 'node:test';
import assert from 'node:assert/strict';
import {geography,plannedCorridors} from './world-geography.mjs';
import {governments,cultures,beliefs,organizations,relations,institutionalCanon,validateInstitutions} from './world-institutions.mjs';
import {compileCanon} from './canon.mjs';
const copies=()=>[structuredClone(governments),structuredClone(cultures),structuredClone(beliefs),structuredClone(organizations),structuredClone(relations),structuredClone(plannedCorridors)];
const reject=(edit,pattern)=>{const x=copies();edit(x);assert.throws(()=>validateInstitutions(geography,...x),pattern);};
test('W01.2 institutional canon compiles without changing geographical or historical facts',()=>{
 assert.deepEqual(compileCanon(JSON.parse(JSON.stringify(institutionalCanon))),institutionalCanon);
 for(const k of ['regions','locations','facts','routes','characters','species'])assert.deepEqual(institutionalCanon[k],geography[k]);
 assert.equal(institutionalCanon.factions.length,19);
 assert.ok(institutionalCanon.factions.every(x=>x.leaderId===null));
});
test('W01.2 six different political systems have succession, limits, resources and competing interests',()=>{
 assert.equal(governments.length,6);
 assert.equal(new Set(governments.map(x=>x.system)).size,6);
 assert.equal(governments.filter(x=>x.kind==='kingdom').length,2);
 assert.ok(governments.every(x=>x.succession&&x.checks&&x.imports&&x.exports&&x.objective&&x.tension));
 assert.equal(validateInstitutions(geography,...copies()),true);
});
test('W01.2 coverage and seats must match actual geography; no fabricated leaders',()=>{
 reject(x=>x[0].pop(),/cobertura/);
 reject(x=>x[0][0].seatId='place:kar-drum',/gobierno/);
 reject(x=>x[0][0].originFactId='fact:missing',/gobierno/);
 reject(x=>x[0][0].leaderId='npc:invented',/liderazgo/);
});
test('W01.2 cultures are plural and religions voluntary beliefs rather than universal truths',()=>{
 assert.equal(cultures.length,6);assert.equal(beliefs.length,5);
 reject(x=>x[1][0].exclusive=true,/cultura/);
 reject(x=>x[2][0].truthStatus='fact',/credo/);
 reject(x=>x[2][0].membership='forced',/credo/);
 assert.ok(beliefs.every(x=>x.regionIds.length>=2));
});
test('W01.2 organizations have meaningful entry, exit, resources and geographic presence',()=>{
 assert.equal(organizations.length,8);
 reject(x=>x[3][0].entry='',/campo/);
 reject(x=>x[3][0].regionIds=['region:nam'],/presencia/);
 reject(x=>x[3][0].id=x[0][0].id,/duplicada/);
});
test('W01.2 every diplomatic relationship corresponds to a distinct planned geographic corridor',()=>{
 assert.equal(relations.length,8);
 reject(x=>x[4].pop(),/corredor sin relación/);
 reject(x=>x[4][0].b='faction:gov-vey',/corredor geográfico/);
 reject(x=>x[4][0].stance='war',/relación inválida/);
 reject(x=>x[4][1].corridorId=x[4][0].corridorId,/relación inválida/);
});
test('W01.2 institutional references are frozen, independent of cloned editorial edits',()=>{
 assert.ok(Object.isFrozen(governments)&&Object.isFrozen(beliefs[0].regionIds)&&Object.isFrozen(relations[0]));
 assert.throws(()=>beliefs[0].regionIds.push('region:nam'),TypeError);
 const copy=copies();copy[0][0].name='Cambio';assert.notEqual(copy[0][0].name,governments[0].name);
});
