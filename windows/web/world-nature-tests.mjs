import test from 'node:test';
import assert from 'node:assert/strict';
import {institutionalCanon} from './world-institutions.mjs';
import {species as creatorSpecies} from './creator.mjs';
import {speciesProfiles,magicLaws,magicDisciplines,bestiary,naturalCanon,validateNaturalCanon} from './world-nature.mjs';
import {compileCanon} from './canon.mjs';
const copies=()=>[structuredClone(speciesProfiles),structuredClone(magicLaws),structuredClone(magicDisciplines),structuredClone(bestiary)];
const reject=(edit,pattern)=>{const x=copies();edit(x);assert.throws(()=>validateNaturalCanon(institutionalCanon,...x),pattern);};
test('W01.3 nature extends canon without altering geography institutions or history',()=>{
 assert.deepEqual(compileCanon(JSON.parse(JSON.stringify(naturalCanon))),naturalCanon);
 for(const k of ['regions','locations','routes','factions','characters','facts'])assert.deepEqual(naturalCanon[k],institutionalCanon[k]);
 assert.equal(naturalCanon.species.length,10);
 assert.deepEqual(speciesProfiles.map(x=>x.name),creatorSpecies);
 assert.equal(validateNaturalCanon(institutionalCanon,...copies()),true);
});
test('W01.3 intelligent species have personhood and no exclusive culture',()=>{
 assert.ok(speciesProfiles.every(x=>x.personhood&&x.playableCandidate&&!x.exclusiveCulture));
 reject(x=>x[0][0].personhood=false,/especie/);
 reject(x=>x[0][0].exclusiveCulture=true,/especie/);
 reject(x=>x[0][0].regionIds=['region:missing'],/especie/);
 reject(x=>x[0][0].limits='',/campo/);
});
test('W01.3 magic requires finite costs and forbids omniscience and arbitrary authority',()=>{
 for(const key of ['costRequired','finiteResources','deathFinal'])reject(x=>x[1][key]=false,/ley obligatoria/);
 for(const key of ['freeCreation','forcedLoyalty','omniscience','unrestrictedTravel','echoIsPerson','religiousProof'])reject(x=>x[1][key]=true,/ley prohibida/);
 assert.equal(magicDisciplines.length,6);
 reject(x=>x[2][0].cost='',/campo/);
 reject(x=>x[2][0].limits='',/campo/);
});
test('W01.3 creatures have valid habitats, signs and alternatives; encounters remain planned',()=>{
 assert.equal(bestiary.length,16);
 reject(x=>x[3][0].habitatIds=['place:missing'],/hábitat/);
 reject(x=>x[3][0].alternatives='',/campo/);
 reject(x=>x[3][0].encounterStatus='active',/encuentro/);
});
test('W01.3 dragons are exceptional intelligent individuals, not generic encounters',()=>{
 const dragons=bestiary.filter(x=>x.kind==='dragon');
 assert.equal(dragons.length,3);
 assert.ok(dragons.every(x=>x.rarity==='exceptional'&&x.personhood&&x.requiresIndividual));
 reject(x=>x[3].find(c=>c.kind==='dragon').rarity='common',/rareza/);
 reject(x=>x[3].find(c=>c.kind==='dragon').requiresIndividual=false,/identidad/);
});
test('W01.3 echoes and constructs are rare; echoes are not revived persons',()=>{
 assert.equal(bestiary.filter(x=>x.kind==='echo').length,2);
 reject(x=>x[3].find(c=>c.kind==='echo').personhood=true,/identidad/);
 reject(x=>x[3].find(c=>c.kind==='construct').rarity='common',/rareza/);
});
test('W01.3 every region has ecological coverage',()=>{
 const places=new Map(naturalCanon.locations.map(x=>[x.id,x.regionId]));
 const regions=new Set(bestiary.flatMap(x=>x.habitatIds.map(id=>places.get(id))));
 assert.equal(regions.size,6);
 reject(x=>x[3]=x[3].filter(c=>c.habitatIds.every(id=>places.get(id)!=='region:nam')),/cobertura/);
});
test('W01.3 records are immutable and duplicate identifiers are rejected',()=>{
 assert.ok(Object.isFrozen(magicLaws)&&Object.isFrozen(speciesProfiles[0].regionIds)&&Object.isFrozen(bestiary[0].habitatIds));
 assert.throws(()=>bestiary[0].habitatIds.push('place:missing'),TypeError);
 reject(x=>x[3][1].id=x[3][0].id,/identidad/);
});
