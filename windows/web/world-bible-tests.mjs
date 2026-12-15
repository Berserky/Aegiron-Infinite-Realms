import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {worldBible,worldBibleSummary,auditWorldBible,canonicalText} from './world-bible.mjs';
const reject=(edit,pattern)=>{const b=structuredClone(worldBible);edit(b);assert.throws(()=>auditWorldBible(b),pattern);};
test('W01.4 one versioned catalogue contains all editorial layers',()=>{
 assert.deepEqual(auditWorldBible(worldBible),worldBibleSummary);
 assert.deepEqual(worldBibleSummary,{regions:6,locations:33,facts:11,governments:6,cultures:6,beliefs:5,organizations:8,factions:19,corridors:8,relations:8,species:10,disciplines:6,creatures:16,individuals:0,playableLocations:0,uniqueIds:114});
});
test('W01.4 stable serialization and deeply frozen editorial references',()=>{
 assert.equal(canonicalText({b:2,a:1}),canonicalText({a:1,b:2}));
 assert.ok(Object.isFrozen(worldBible)&&Object.isFrozen(worldBible.speciesProfiles[0].lifespan));
 assert.throws(()=>worldBible.speciesProfiles[0].lifespan.maturity=1,TypeError);
 assert.equal(canonicalText(JSON.parse(canonicalText(worldBible))),canonicalText(worldBible));
});
test('W01.4 chronology and geographical anchors cannot change silently',()=>{
 reject(b=>b.canon.facts[0].description='Altered',/cronología alterada/);
 reject(b=>b.canon.locations[0].x+=1,/geografía o cronología/);
 reject(b=>b.canon.startEpoch=484,/identidad inicial/);
});
test('W01.4 projected identity and cross-layer IDs cannot diverge',()=>{
 reject(b=>b.canon.factions[0].name='Altered',/proyección de facciones/);
 reject(b=>b.canon.species[0].name='Altered',/proyección de especies/);
 reject(b=>b.cultures[0].id=b.bestiary[0].id,/ID duplicado/);
});
test('W01.4 historical precedents must concern their own territorial government',()=>{
 reject(b=>b.governments[0].originFactId='fact:pactos-agua',/precedente histórico/);
});
test('W01.4 age ranges are numeric and distinguish maturity from typical lifespan',()=>{
 assert.deepEqual(worldBible.speciesProfiles.find(x=>x.id==='species:humano').lifespan,{maturity:18,typicalMin:70,typicalMax:90});
 reject(b=>b.speciesProfiles[0].lifespan.maturity=91,/edades incompatibles/);
 reject(b=>b.speciesProfiles[0].lifespan.typicalMin='70',/edades incompatibles/);
});
test('W01.4 no premature gameplay activation or mandatory story',()=>{
 reject(b=>b.constraints.plannedPlacesPlayable=true,/activación prematura/);
 reject(b=>b.constraints.mandatoryMainQuest=true,/activación prematura/);
 reject(b=>b.constraints.autoAssignNpcLeaders=true,/activación prematura/);
 assert.equal(worldBible.canon.characters.length,0);
 assert.equal(worldBible.canon.routes.length,0);
});
test('W01.4 integrity manifest pins the exact reviewed source modules',()=>{
 const lock=JSON.parse(readFileSync(new URL('./world-bible-lock.json',import.meta.url),'utf8'));
 assert.equal(lock.editorialVersion,worldBible.editorialVersion);
 assert.equal(lock.canonId,worldBible.canon.canonId);
 assert.deepEqual(Object.keys(lock.files).sort(),['canon.mjs','world-bible.mjs','world-geography.mjs','world-institutions.mjs','world-nature.mjs'].sort());
 for(const [file,expected] of Object.entries(lock.files)){
  const bytes=readFileSync(new URL('./'+file,import.meta.url));
  const actual=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  assert.equal(actual,expected,'Unreviewed editorial change: '+file);
 }
});
