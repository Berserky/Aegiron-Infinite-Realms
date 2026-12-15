import test from 'node:test';
import assert from 'node:assert/strict';
import {compileCanon} from './canon.mjs';
import {worldBible} from './world-bible.mjs';
import {createWorldSave,validateWorldSave,encodeWorldSave,decodeWorldSave,decideWorldAction,inspectWorldSave,commitWorldAction,importWorldSave} from './world-save.mjs';
const c=compileCanon({schemaVersion:1,canonId:'world:fixture',canonVersion:1,name:'Fixture',startEpoch:0,regions:[{id:'region:test',name:'Test',parentId:null,x:0,y:0}],locations:[{id:'place:test',name:'Test',regionId:'region:test',parentId:null,kind:'village',availability:'playable',x:0,y:0}],routes:[],species:[{id:'species:test',name:'Test'}],factions:[],characters:[],facts:[]});
const hero={id:'hero:a',name:'Test',speciesId:'species:test',origin:{history:'Mi historia',personality:'',goal:'',appearance:'',confirmedFactIds:[]}};
const make=(saveId='save:a')=>createWorldSave(c,{saveId,startId:'place:test',hero,now:'2026-12-15T00:00:00.000Z'});
test('W03.1 exact genesis roundtrip',()=>{const s=make();assert.deepEqual(decodeWorldSave(c,encodeWorldSave(c,s)),s)});
test('W03.1 independent heroes and state',()=>{const a=make(),b=make('save:b');a.hero.origin.history='Cambio';assert.equal(b.hero.origin.history,hero.origin.history);assert.notEqual(a.worldState,b.worldState);assert.notEqual(a.worldState.discoveredIds,b.worldState.discoveredIds)});
test('W03.1 rejects incompatible identities and revisions',()=>{for(const patch of [{canonVersion:2},{saveId:'save:b'},{revision:1},{schemaVersion:2},{extra:true}])assert.throws(()=>validateWorldSave(c,{...make(),...patch}))});
test('W03.1 rejects invented confirmed facts and unknown species',()=>{const s=make();s.hero.origin.confirmedFactIds=['fact:fake'];assert.throws(()=>validateWorldSave(c,s));s.hero.origin.confirmedFactIds=[];s.hero.speciesId='species:fake';assert.throws(()=>validateWorldSave(c,s))});
test('W03.1 refuses non-genesis mutations until event engine',()=>{const s=make();s.worldState.tick=1;assert.throws(()=>validateWorldSave(c,s));s.worldState.tick=0;s.history.push({type:'fake'});assert.throws(()=>validateWorldSave(c,s))});
test('W03.1 production planned locations remain blocked',()=>{assert.throws(()=>createWorldSave(worldBible.canon,{saveId:'save:a',startId:'place:valdoria-villa',hero,now:'2026-12-15T00:00:00.000Z'}),/no jugable/)});
test('W03.1 rejects malformed oversized and invalid timestamps',()=>{assert.throws(()=>decodeWorldSave(c,'{'));assert.throws(()=>decodeWorldSave(c,' '.repeat(2000001)));const s=make();s.createdAt='2026-02-30T00:00:00.000Z';assert.throws(()=>validateWorldSave(c,s))});

const travelCanon=compileCanon({...JSON.parse(JSON.stringify(c)),locations:[...c.locations,{...c.locations[0],id:'place:other',name:'Other'}],routes:[{id:'route:test',fromId:'place:test',toId:'place:other',bidirectional:true,cost:3}]});
const now='2026-12-15T00:00:01.000Z';
const start=()=>createWorldSave(travelCanon,{saveId:'save:a',startId:'place:test',hero,now:'2026-12-15T00:00:00.000Z'});
const req={actionId:'action:a',actorId:'hero:a',targetIds:['place:other'],params:{type:'travel',routeId:'route:test'},expectedRevision:0};
const go=s=>decideWorldAction(travelCanon,s,req,now);
test('W03.2 travel transaction preserves input and advances clock',()=>{const s=start(),before=JSON.stringify(s),r=go(s);assert.equal(JSON.stringify(s),before);assert.equal(r.nextState.worldState.locationId,'place:other');assert.equal(r.nextState.worldState.tick,3);assert.equal(r.nextState.revision,1);assert.equal(r.events.length,1);assert.deepEqual(decodeWorldSave(travelCanon,encodeWorldSave(travelCanon,r.nextState)),r.nextState)});
test('W03.2 retry does not duplicate effect after reload',()=>{const s=go(start()).nextState,r=go(decodeWorldSave(travelCanon,encodeWorldSave(travelCanon,s)));assert.equal(r.outcome,'duplicate');assert.deepEqual(r.nextState,s);assert.deepEqual(r.events,[])});
test('W03.2 rejects stale revision and conflicting action ID',()=>{const s=go(start()).nextState;assert.throws(()=>decideWorldAction(travelCanon,s,{...req,actionId:'action:b'},now),/obsoleta/);assert.throws(()=>decideWorldAction(travelCanon,s,{...req,targetIds:['place:test']},now),/reutilizado/)});
test('W03.2 replay rejects tampered state and events',()=>{for(const mutate of [s=>s.worldState.tick++,s=>s.history[0].tick++,s=>s.history[0].payload.routeId='route:fake',s=>s.history[0].actorId='hero:fake',s=>s.worldState.discoveredIds.reverse()]){const s=go(start()).nextState;mutate(s);assert.throws(()=>validateWorldSave(travelCanon,s))}});
test('W03.2 return travel retains discovery and advances sequence',()=>{const s=go(start()).nextState,r=decideWorldAction(travelCanon,s,{...req,actionId:'action:b',expectedRevision:1,targetIds:['place:test']},now);assert.equal(r.nextState.worldState.tick,6);assert.equal(r.nextState.revision,2);assert.deepEqual(r.nextState.worldState.discoveredIds,['place:test','place:other'])});
test('W03.2 invalid route, actor or time cannot mutate save',()=>{const s=start(),before=JSON.stringify(s);for(const q of [{...req,actorId:'hero:b'},{...req,params:{type:'travel',routeId:'route:fake'}},{...req,targetIds:['place:test']}])assert.throws(()=>decideWorldAction(travelCanon,s,q,now));assert.throws(()=>decideWorldAction(travelCanon,s,req,'2025-01-01T00:00:00.000Z'));assert.equal(JSON.stringify(s),before)});

function storageFor(raw,mode='ok'){return {raw,writes:0,async read(){return this.raw},async compareAndSwap(before,after){this.writes++;if(mode==='fail')throw Error('disk');if(mode==='conflict'||this.raw!==before)return false;this.raw=after;return true}}}
test('W03.3 commits before returning success and retry writes nothing',async()=>{const st=storageFor(encodeWorldSave(travelCanon,start()));const r=await commitWorldAction(travelCanon,st,req,now);assert.equal(r.status,'committed');assert.deepEqual(decodeWorldSave(travelCanon,st.raw),r.save);assert.equal((await commitWorldAction(travelCanon,st,req,now)).status,'duplicate');assert.equal(st.writes,1)});
test('W03.3 failed write preserves prior bytes and publishes no events',async()=>{const raw=encodeWorldSave(travelCanon,start()),st=storageFor(raw,'fail');assert.deepEqual(await commitWorldAction(travelCanon,st,req,now),{status:'write-failed'});assert.equal(st.raw,raw)});
test('W03.3 CAS conflict never overwrites newer save',async()=>{const raw=encodeWorldSave(travelCanon,start()),st=storageFor(raw,'conflict');assert.deepEqual(await commitWorldAction(travelCanon,st,req,now),{status:'conflict'});assert.equal(st.raw,raw)});
test('W03.3 malformed and legacy bytes retained without write',async()=>{for(const raw of ['{','{"format":"aegiron.campaign","version":2}']){const st=storageFor(raw);assert.equal(inspectWorldSave(travelCanon,raw).raw,raw);assert.equal((await commitWorldAction(travelCanon,st,req,now)).status,'recovery');assert.equal(st.writes,0)}});
test('W03.3 absent storage never creates implicit campaign',async()=>{const st=storageFor(null);assert.equal((await commitWorldAction(travelCanon,st,req,now)).status,'absent');assert.equal(st.writes,0)});
test('W03.3 import preserves identity and rejects collisions and versions',()=>{const s=go(start()).nextState,raw=encodeWorldSave(travelCanon,s);assert.deepEqual(importWorldSave(travelCanon,raw,new Set()),s);assert.throws(()=>importWorldSave(travelCanon,raw,new Set([s.saveId])));assert.throws(()=>importWorldSave(travelCanon,JSON.stringify({...s,schemaVersion:2}),new Set()))});

test('W03.4 two campaigns diverge across persistent reloads without changing canon',async()=>{
 const before=JSON.stringify(travelCanon),a=storageFor(encodeWorldSave(travelCanon,start()));
 const b=storageFor(encodeWorldSave(travelCanon,createWorldSave(travelCanon,{saveId:'save:b',startId:'place:test',hero:{...hero,id:'hero:b'},now:'2026-12-15T00:00:00.000Z'})));
 const originalB=b.raw;
 assert.equal((await commitWorldAction(travelCanon,a,req,now)).status,'committed');
 assert.equal(b.raw,originalB);
 const reloaded=storageFor(a.raw);
 assert.equal((await commitWorldAction(travelCanon,reloaded,{...req,actionId:'action:return',targetIds:['place:test'],expectedRevision:1},now)).status,'committed');
 const sa=decodeWorldSave(travelCanon,reloaded.raw),sb=decodeWorldSave(travelCanon,b.raw);
 assert.equal(sa.revision,2);assert.equal(sb.revision,0);assert.equal(sa.worldState.tick,6);assert.equal(sb.worldState.tick,0);
 assert.deepEqual(sa.worldState.discoveredIds,['place:test','place:other']);assert.deepEqual(sb.worldState.discoveredIds,['place:test']);
 assert.equal(JSON.stringify(travelCanon),before);
});
test('W03.4 concurrent decisions at same revision have exactly one durable winner',async()=>{
 const st=storageFor(encodeWorldSave(travelCanon,start()));
 const results=await Promise.all([commitWorldAction(travelCanon,st,req,now),commitWorldAction(travelCanon,st,{...req,actionId:'action:other'},now)]);
 assert.deepEqual(results.map(r=>r.status).sort(),['committed','conflict']);
 assert.equal(decodeWorldSave(travelCanon,st.raw).history.length,1);
});
test('W03.4 retry after failed storage operation commits exactly once',async()=>{
 const raw=encodeWorldSave(travelCanon,start()),bad=storageFor(raw,'fail');
 assert.equal((await commitWorldAction(travelCanon,bad,req,now)).status,'write-failed');
 const good=storageFor(bad.raw);
 assert.equal((await commitWorldAction(travelCanon,good,req,now)).status,'committed');
 assert.equal((await commitWorldAction(travelCanon,good,req,now)).status,'duplicate');
 assert.equal(decodeWorldSave(travelCanon,good.raw).history.length,1);
});
