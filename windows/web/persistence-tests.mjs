
import test from 'node:test';
import assert from 'node:assert/strict';
import {freshCampaign} from './engine.mjs';
import {newRpg2,execute} from './rpg2.mjs';
import {loadStateSafely,serializeState,exportCampaignRecord,importCampaignRecord,validatedRpg2,inspectState,parseJson,utf8Bytes,MAX_SAVE_BYTES} from './persistence.mjs';
const make=(id='hero-a')=>{const c=freshCampaign('QA');c.id=id;c.character.name='Berserky';c.rpg2=newRpg2(c.character);c.living={secret:{unknownFutureField:[1,2,3]},npcs:[{id:'mira',memory:'Promesa'}]};return c;};
const state=(...campaigns)=>({active:campaigns[0].id,campaigns});
const fresh=()=>state(make('new'));
test('W00.2 genuinely absent file allows creation, literal null does not',()=>{assert.equal(loadStateSafely(()=>null,fresh).mode,'new');assert.equal(loadStateSafely(()=> 'null',fresh).mode,'recovery');});
test('W00.2 malformed JSON and native read failures never create fresh data',()=>{let created=0;for(const read of [()=>'{broken',()=>{throw Error('disk error')},()=> '__AEGIRON_READ_ERROR__',()=> '']){const r=loadStateSafely(read,()=>{created++;return fresh()});assert.equal(r.mode,'recovery');assert.equal(r.state,null);}assert.equal(created,0);});
test('W00.2 future root and duplicate IDs fail closed',()=>{const c=make();for(const x of [{...state(c),schemaVersion:99},state(c,c),{campaigns:[]}])assert.equal(loadStateSafely(()=>JSON.stringify(x),fresh).mode,'recovery');});
test('W00.2 isolate corrupt campaign without modifying its bytes in JSON',()=>{const a=make(),b=make('hero-b');a.rpg2.hero.gold=-5;const r=loadStateSafely(()=>JSON.stringify(state(a,b)),fresh);assert.equal(r.mode,'ready');assert.equal(r.state.active,b.id);assert.deepEqual(r.state.campaigns[0],a);assert.deepEqual(inspectState(r.state).quarantined,[a]);assert.deepEqual(JSON.parse(serializeState(r.state)).campaigns[0],a);});
test('W00.2 when all campaigns are damaged preserve raw recovery payload',()=>{const a=make();a.rpg2.flags.helped='yes';const raw=JSON.stringify(state(a));const r=loadStateSafely(()=>raw,fresh);assert.equal(r.mode,'recovery');assert.equal(r.raw,raw);});
test('W00.2 strict authoritative validation rejects silent changes',()=>{const a=make().rpg2;for(const change of [s=>s.flags.helped='yes',s=>s.relations.mira=101,s=>s.companions.push('unknown'),s=>s.visited=[],s=>s.version=2,s=>s.hero.gold=-1,s=>s.hero.extra='future']){const x=structuredClone(a);change(x);assert.throws(()=>validatedRpg2(x));}assert.deepEqual(validatedRpg2(a),a);});
test('W00.2 legacy and v2 export import preserve all original fields',()=>{const c=make();c.futureData={x:'á',children:[{id:'custom'}]};for(const raw of [JSON.stringify({version:1,campaign:c}),exportCampaignRecord(c)])assert.deepEqual(importCampaignRecord(raw,[],()=> 'unused'),c);});
test('W00.2 collision changes only identity and never overwrites existing campaign',()=>{const c=make(),copy=importCampaignRecord(exportCampaignRecord(c),[c.id],()=> 'hero-copy');assert.deepEqual(copy,{...c,id:'hero-copy'});assert.throws(()=>importCampaignRecord(exportCampaignRecord(c),[c.id],()=>c.id));});
test('W00.2 unknown export and corrupt RPG are rejected without normalization',()=>{const c=make();assert.throws(()=>importCampaignRecord(JSON.stringify({version:3,campaign:c}),[],()=> 'x'));c.rpg2.hero.gold=-1;assert.throws(()=>importCampaignRecord(exportCampaignRecord(c),[],()=> 'x'));assert.deepEqual(JSON.parse(exportCampaignRecord(c)).campaign,c);});
test('W00.2 UTF-8 byte limit and structural depth enforced',()=>{assert.equal(utf8Bytes('á🐉'),6);assert.throws(()=>parseJson('"'+ 'é'.repeat(MAX_SAVE_BYTES/2)+'"'));let x={};for(let i=0;i<98;i++)x={child:x};assert.throws(()=>parseJson(JSON.stringify(x)));});
test('W00.2 reload preserves earned progress and stale decisions cannot duplicate spending',()=>{const c=make(),start=c.rpg2;const next=execute(validatedRpg2(start),'aid',start.revision,()=>10).state;c.rpg2=next;const loaded=loadStateSafely(()=>serializeState(state(c)),fresh).state.campaigns[0].rpg2;assert.deepEqual(loaded,next);assert.throws(()=>execute(loaded,'aid',start.revision));assert.throws(()=>execute(loaded,'aid',loaded.revision));assert.equal(loaded.hero.gold,15);});

import {draft,createRpgCampaign,RPG_PROFILE_FORMAT} from './creator.mjs';
import {campaignProblem} from './persistence.mjs';
const nativeDraft=(name='Origen QA')=>({...draft(),name,history:'Mi aldea cayó.\nMi hermana viajó al norte.\nNo sé quién dio la orden.',personality:'Reservado y leal',goal:'Encontrar a mi hermana',appearance:'Cabello plateado'});
test('W00.3.1 new heroes share the same pilot geography, not random legacy origins',()=>{
 const a=createRpgCampaign(nativeDraft('A')),b=createRpgCampaign(nativeDraft('B'));
 assert.notEqual(a.id,b.id);assert.equal(a.world,b.world);assert.equal(a.rpg2.location,b.rpg2.location);
 assert.equal(a.recordFormat,RPG_PROFILE_FORMAT);assert.equal(a.introPending,false);
 for(const c of [a,b]){for(const k of ['origin','living','battle','pendingRoll','pendingIntent','chatDraft'])assert.equal(Object.hasOwn(c,k),false);assert.equal(campaignProblem(c),null);}
});
test('W00.3.1 mutable resources exist only in RPG hero, not profile',()=>{
 const c=createRpgCampaign(nativeDraft());assert.equal(c.rpg2.hero.gold,20);
 for(const k of ['gold','hp','maxHp','level','xp','abilities','skills','inventory','ac'])assert.equal(Object.hasOwn(c.character,k),false);
 c.rpg2=execute(c.rpg2,'aid',0,()=>10).state;assert.equal(c.rpg2.hero.gold,15);assert.equal(campaignProblem(c),null);
});
test('W00.3.1 explicit origin survives storage, export and import without rewriting text',()=>{
 const d=nativeDraft(),c=createRpgCampaign(d);assert.deepEqual(c.heroOrigin,{background:d.background,history:d.history,personality:d.personality,goal:d.goal,appearance:d.appearance});
 const raw=serializeState(state(c));assert.deepEqual(loadStateSafely(()=>raw,fresh).state.campaigns[0],c);
 assert.deepEqual(importCampaignRecord(exportCampaignRecord(c),[],()=> 'unused'),c);
});
test('W00.3.1 reject overlong origin and duplicated or contradictory identity',()=>{
 assert.throws(()=>createRpgCampaign({...nativeDraft(),history:'x'.repeat(6001)}));
 for(const change of [c=>c.character.gold=20,c=>c.character.name='Otro',c=>c.heroOrigin.goal=123,c=>c.living={},c=>c.recordFormat='future']){const c=createRpgCampaign(nativeDraft());change(c);assert.ok(campaignProblem(c));}
});
test('W00.3.1 old campaign remains untouched and playable under alpha rules',()=>{
 const old=make('old');const copy=structuredClone(old),next=createRpgCampaign(nativeDraft());
 const reloaded=loadStateSafely(()=>serializeState(state(old,next)),fresh);
 assert.deepEqual(reloaded.state.campaigns[0],copy);assert.equal(campaignProblem(old),null);
 assert.equal(reloaded.state.campaigns[1].rpg2.hero.gold,20);
});
