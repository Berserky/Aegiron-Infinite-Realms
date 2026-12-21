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

import {createContinuity,restoreContinuity,relationshipView,appendSocialEvent} from './character-continuity.mjs';
const socialEvent=(s,kind,observerId='npc:maela',subjectId='hero:berserky',patch={})=>({id:'event:'+ (s.revision+1),seq:s.revision+1,tick:s.revision+1,observerId,subjectId,kind,evidenceId:'proof:'+(s.revision+1),...patch});
const socialStep=(s,kind,observerId,subjectId,patch)=>appendSocialEvent(s,socialEvent(s,kind,observerId,subjectId,patch),s.revision).nextState;
test('W04.4 initial relations preserve editorial asymmetry and independent opinions',()=>{
 const s=createContinuity('hero:berserky');assert.equal(relationshipView(s,'npc:maela','npc:taren').stance,'conflicted');assert.equal(relationshipView(s,'npc:taren','npc:maela').stance,'friendly');assert.equal(relationshipView(s,'npc:maela','hero:berserky').stance,'neutral');
});
test('W04.4 completed actions affect only their observer and subject, never global reputation',()=>{
 const s=createContinuity('hero:berserky'),n=socialStep(s,'keptPromise');assert.equal(relationshipView(n,'npc:maela','hero:berserky').trust,15);assert.equal(relationshipView(n,'npc:taren','hero:berserky').trust,0);assert.equal(relationshipView(s,'npc:maela','hero:berserky').trust,0);
 const m=socialStep(n,'insult','npc:taren','npc:maela');assert.equal(relationshipView(m,'npc:maela','npc:taren').stance,'conflicted');assert.equal(relationshipView(m,'npc:taren','npc:maela').affinity,8);
});
test('W04.4 a betrayal has persistent consequences; apology is not restitution',()=>{
 let s=createContinuity('hero:berserky');for(let i=0;i<3;i++)s=socialStep(s,'keptPromise');assert.equal(relationshipView(s,'npc:maela','hero:berserky').stance,'neutral');s=socialStep(s,'help');assert.equal(relationshipView(s,'npc:maela','hero:berserky').stance,'friendly');
 s=socialStep(s,'betrayal');assert.equal(relationshipView(s,'npc:maela','hero:berserky').unresolvedHarm,1);s=socialStep(s,'apology');assert.equal(relationshipView(s,'npc:maela','hero:berserky').stance,'guarded');s=socialStep(s,'restitution');assert.equal(relationshipView(s,'npc:maela','hero:berserky').unresolvedHarm,0);assert.throws(()=>socialStep(s,'restitution'));
});
test('W04.4 replay is deterministic and rejects duplicate evidence, stale revision and conflicting event ID',()=>{
 const s=createContinuity('hero:berserky'),e=socialEvent(s,'help'),n=appendSocialEvent(s,e,0).nextState;
 assert.equal(appendSocialEvent(n,e,0).outcome,'duplicate');assert.throws(()=>appendSocialEvent(n,{...e,kind:'insult'},0));assert.throws(()=>appendSocialEvent(n,socialEvent(n,'help'),0));assert.throws(()=>socialStep(n,'help',undefined,undefined,{evidenceId:e.evidenceId}));
 const copy=restoreContinuity(JSON.parse(JSON.stringify(n)));assert.deepEqual(relationshipView(copy,'npc:maela','hero:berserky'),relationshipView(n,'npc:maela','hero:berserky'));assert.ok(Object.isFrozen(copy.events[0]));
});
test('W04.4 rejects fabricated identities, other campaign heroes, invalid clocks and unknown outcomes',()=>{
 const s=createContinuity('hero:berserky'),n=socialStep(s,'help');
 for(const patch of [{observerId:'npc:fake'},{subjectId:'hero:another'},{subjectId:'npc:maela'},{kind:'promise'},{tick:-1},{seq:99},{trust:100}])assert.throws(()=>socialStep(n,'help',undefined,undefined,patch));
 assert.throws(()=>restoreContinuity({...n,revision:10}));assert.throws(()=>restoreContinuity({...n,canonVersion:1}));
});
test('W04.4 bounds repeated effects and keeps all relationships campaign-local',()=>{
 let s=createContinuity('hero:berserky');for(let i=0;i<20;i++)s=socialStep(s,'threat');
 const r=relationshipView(s,'npc:maela','hero:berserky');assert.equal(r.trust,-100);assert.equal(r.affinity,-100);assert.equal(r.fear,100);assert.equal(r.unresolvedHarm,20);assert.equal(relationshipView(createContinuity('hero:berserky'),'npc:maela','hero:berserky').trust,0);assert.equal(castCanon.routes.length,0);
});

import {autonomyProfiles,validateAutonomyProfiles,proposeNpcDecision} from './npc-autonomy.mjs';
const npcContext=(npcId,placeId,tick=750,patch={})=>({npcId,placeId,tick,energy:80,observations:[],completedToday:[],socialState:null,visitorId:null,...patch});
const observed=(npcId,tick,...tags)=>tags.map(tag=>({tag,observerId:npcId,observedTick:tick}));
test('W05.1 each inhabitant has a distinct validated repertoire tied to personal goals',()=>{
 assert.equal(validateAutonomyProfiles(autonomyProfiles),true);assert.equal(new Set(autonomyProfiles.flatMap(x=>x.actions.map(a=>a.id))).size,12);
 const bad=structuredClone(autonomyProfiles);bad[0].actions[0].goal=99;assert.throws(()=>validateAutonomyProfiles(bad));
});
test('W05.1 characters propose different initiatives even without a player',()=>{
 const cases=[['npc:maela','place:vado-albor','disputed-record','audit-record'],['npc:taren','place:puente-guardia','wages-due','request-wages'],['npc:sira','place:valdoria-villa','fair-contract','review-contract'],['npc:elian','place:ultima-lumbre','low-stores','request-supplies']];
 for(const [id,p,tag,expected] of cases){const ctx=npcContext(id,p,750,{observations:observed(id,750,tag)}),copy=structuredClone(ctx),a=proposeNpcDecision(ctx);assert.equal(a.action.id,expected);assert.deepEqual(ctx,copy);assert.deepEqual(a,proposeNpcDecision(ctx));assert.ok(Object.isFrozen(a.action));}
});
test('W05.1 refuses coercion and prioritizes worker safety over other opportunities',()=>{
 const s=proposeNpcDecision(npcContext('npc:sira','place:valdoria-villa',750,{observations:observed('npc:sira',750,'fair-contract','coercive-contract')}));assert.equal(s.action.id,'refuse-coercion');
 const t=proposeNpcDecision(npcContext('npc:taren','place:puente-guardia',600,{observations:observed('npc:taren',600,'wages-due','unsafe-work')}));assert.equal(t.action.id,'halt-unsafe-work');
});
test('W05.1 sleep, fatigue, privacy and actual location cannot be overridden by goals',()=>{
 const id='npc:elian',p='place:ultima-lumbre';
 assert.equal(proposeNpcDecision(npcContext(id,p,400,{observations:observed(id,400,'urgent-guest')})).kind,'routine');
 assert.equal(proposeNpcDecision(npcContext(id,p,750,{energy:10})).kind,'rest');
 assert.equal(proposeNpcDecision(npcContext(id,'place:valdoria-villa',100)).kind,'rest');
 assert.equal(proposeNpcDecision(npcContext(id,'place:valdoria-villa',750)).reason,'location-mismatch');
});
test('W05.1 observations are individual, time-bounded and cannot be invented across roles',()=>{
 const id='npc:maela',p='place:vado-albor';
 for(const observations of [observed('npc:taren',750,'disputed-record'),observed(id,751,'disputed-record'),observed(id,750,'wages-due'),observed(id,750,'disputed-record','disputed-record')])assert.throws(()=>proposeNpcDecision(npcContext(id,p,750,{observations})));
 assert.throws(()=>proposeNpcDecision(npcContext(id,p,2000,{observations:observed(id,1,'disputed-record')})));
});
test('W05.1 completed initiatives cannot repeat and insufficient energy prevents expensive actions',()=>{
 const id='npc:maela',p='place:vado-albor',ctx=npcContext(id,p,750,{observations:observed(id,750,'disputed-record'),completedToday:['audit-record']});
 assert.equal(proposeNpcDecision(ctx).action.id,'prepare-tribunal-case');
 assert.equal(proposeNpcDecision({...ctx,completedToday:['audit-record','prepare-tribunal-case']}).kind,'routine');
 assert.equal(proposeNpcDecision({...ctx,energy:19}).kind,'routine');
});
test('W05.1 continuity can inform a visitor response without overriding the NPC agenda',()=>{
 const id='npc:maela',p='place:vado-albor';let social=createContinuity('hero:berserky');social=socialStep(social,'betrayal');
 const ctx=npcContext(id,p,750,{socialState:social,visitorId:'hero:berserky',completedToday:['audit-record','prepare-tribunal-case']});
 assert.equal(proposeNpcDecision(ctx).kind,'decline');
 assert.equal(proposeNpcDecision({...ctx,socialState:createContinuity('hero:berserky')}).kind,'listen');
 assert.equal(proposeNpcDecision({...ctx,completedToday:[],observations:observed(id,750,'disputed-record')}).action.id,'audit-record');
 assert.equal(castCanon.routes.length,0);
});

import {agendaProfiles,createAgendas,restoreAgendas,agendaView,appendAgendaOutcome,agendaInitiatives} from './npc-agenda.mjs';
const agendaEvent=(s,patch={})=>({id:'agenda:'+ (s.revision+1),seq:s.revision+1,tick:750,npcId:'npc:maela',goalIndex:0,kind:'succeeded',actionId:'audit-record',evidenceId:'agenda-proof:'+(s.revision+1),...patch});
const agendaStep=(s,patch={})=>appendAgendaOutcome(s,agendaEvent(s,patch),s.revision).nextState;
test('W05.2 agendas cover all seven individual ambitions and have no shared progress',()=>{
 const s=createAgendas('campaign:one');assert.equal(agendaProfiles.length,7);assert.equal(agendaView(s,'npc:maela',0).length,2);
 const n=agendaStep(s);assert.equal(agendaView(n,'npc:maela',750)[0].progress,1);assert.equal(agendaView(n,'npc:maela',750)[1].progress,0);assert.equal(agendaView(n,'npc:taren',750)[0].progress,0);assert.equal(agendaView(s,'npc:maela',0)[0].progress,0);
});
test('W05.2 time alone never completes an ambition and deadlines are explicit',()=>{
 const s=createAgendas('campaign:one');assert.equal(agendaView(s,'npc:maela',7199)[0].status,'active');const r=agendaView(s,'npc:maela',7200)[0];assert.equal(r.status,'overdue');assert.equal(r.progress,0);assert.equal(r.nextMilestone,null);assert.equal(r.canReplan,true);assert.throws(()=>agendaStep(s,{tick:7200}));
});
test('W05.2 milestones require confirmed distinct daily outcomes; completion is preparatory only',()=>{
 let s=createAgendas('campaign:one');s=agendaStep(s);assert.throws(()=>agendaStep(s,{tick:751}));s=agendaStep(s,{tick:2190});const r=agendaView(s,'npc:maela',2190)[0];assert.equal(r.status,'milestones-complete');assert.equal(r.progress,2);assert.equal(r.nextMilestone,null);assert.throws(()=>agendaStep(s,{tick:3630}));assert.equal(castCanon.routes.length,0);
});
test('W05.2 obstacles persist and allow a new planning cycle without erasing history',()=>{
 let s=createAgendas('campaign:one');assert.throws(()=>agendaStep(s,{kind:'replan',actionId:null}));
 s=agendaStep(s,{kind:'blocked'});s=agendaStep(s,{tick:2190,kind:'blocked'});assert.equal(agendaView(s,'npc:maela',2190)[0].canReplan,true);
 s=agendaStep(s,{tick:2200,kind:'replan',actionId:null});const r=agendaView(s,'npc:maela',2200)[0];assert.equal(r.cycle,2);assert.equal(r.progress,0);assert.equal(r.attempts,2);assert.equal(r.deadline,9400);assert.equal(s.events.length,3);assert.equal(r.attemptedToday,true);assert.throws(()=>agendaStep(s,{tick:2201}));
});
test('W05.2 replay rejects stale writes, duplicate evidence, altered events and foreign initiatives',()=>{
 const s=createAgendas('campaign:one'),e=agendaEvent(s),n=appendAgendaOutcome(s,e,0).nextState;
 assert.equal(appendAgendaOutcome(n,e,0).outcome,'duplicate');assert.throws(()=>appendAgendaOutcome(n,{...e,kind:'blocked'},0));assert.throws(()=>appendAgendaOutcome(n,agendaEvent(n,{tick:2190}),0));
 for(const patch of [{tick:749},{npcId:'npc:unknown'},{goalIndex:1},{actionId:'request-wages'},{evidenceId:e.evidenceId,tick:2190},{kind:'proposed'}])assert.throws(()=>agendaStep(n,patch));
 const copy=restoreAgendas(JSON.parse(JSON.stringify(n)));assert.deepEqual(agendaView(copy,'npc:maela',750),agendaView(n,'npc:maela',750));assert.ok(Object.isFrozen(copy.events[0]));
});
test('W05.2 autonomy candidates prioritize upcoming deadlines and exclude attempted or expired milestones',()=>{
 let s=createAgendas('campaign:one');assert.deepEqual(agendaInitiatives(s,'npc:maela',0).map(x=>x.actionId),['audit-record','prepare-tribunal-case']);s=agendaStep(s);assert.deepEqual(agendaInitiatives(s,'npc:maela',750).map(x=>x.actionId),['prepare-tribunal-case']);assert.equal(agendaInitiatives(s,'npc:maela',2190)[0].actionId,'audit-record');assert.deepEqual(agendaInitiatives(s,'npc:maela',7200).map(x=>x.actionId),['prepare-tribunal-case']);
});

import {createDynamics,restoreDynamics,dynamicsView,appendDynamicsEvent,proposeSocialDynamics,socialOpportunities} from './npc-dynamics.mjs';
const dynContext=(patch={})=>({tick:750,agendaState:createAgendas('campaign:dynamics'),socialState:createContinuity('hero:berserky'),presence:[{npcId:'npc:sira',placeId:'place:valdoria-villa',energy:80},{npcId:'npc:elian',placeId:'place:ultima-lumbre',energy:80}],observations:[{opportunityId:'repair-for-supplies',observerId:'npc:sira',tick:750}],...patch});
const dynEvent=(s,patch={})=>({id:'dyn:'+(s.revision+1),seq:s.revision+1,tick:750,opportunityId:'repair-for-supplies',actorId:'npc:sira',kind:'offer',evidenceId:'dyn-proof:'+(s.revision+1),...patch});
const dynStep=(s,patch={})=>appendDynamicsEvent(s,dynEvent(s,patch),s.revision).nextState;
test('W05.3 distinct cooperative and competing interests produce proposals without player involvement',()=>{
 const s=createDynamics('campaign:dynamics'),ctx=dynContext(),copy=structuredClone(ctx);assert.equal(socialOpportunities.length,4);
 assert.equal(proposeSocialDynamics(s,ctx)[0].kind,'offer');assert.deepEqual(ctx,copy);assert.equal(s.revision,0);
 const dispute=proposeSocialDynamics(s,dynContext({observations:[{opportunityId:'scarce-supplies',observerId:'npc:sira',tick:750}]}));assert.equal(dispute[0].topic,'dispute');
});
test('W05.3 correspondence needs individual awareness, available routines and actual planned presence',()=>{
 const s=createDynamics('campaign:dynamics'),ctx=dynContext();
 assert.deepEqual(proposeSocialDynamics(s,{...ctx,observations:[]}),[]);
 assert.deepEqual(proposeSocialDynamics(s,{...ctx,presence:ctx.presence.slice(0,1)}),[]);
 assert.deepEqual(proposeSocialDynamics(s,{...ctx,presence:ctx.presence.map(x=>({...x,energy:10}))}),[]);
 assert.deepEqual(proposeSocialDynamics(s,{...ctx,presence:ctx.presence.map(x=>({...x,placeId:'place:kar-drum'}))}),[]);
 assert.throws(()=>proposeSocialDynamics(s,{...ctx,observations:[{opportunityId:'repair-for-supplies',observerId:'npc:maela',tick:750}]}));
 assert.throws(()=>proposeSocialDynamics(s,{...ctx,agendaState:createAgendas('campaign:other')}));
});
test('W05.3 offer is not acceptance, and recipient can independently refuse',()=>{
 let s=createDynamics('campaign:dynamics');s=dynStep(s);
 assert.equal(dynamicsView(s,750)[0].status,'offered');assert.deepEqual(proposeSocialDynamics(s,dynContext()),[]);
 const observations=[{opportunityId:'repair-for-supplies',observerId:'npc:elian',tick:751}];
 const ctx=dynContext({tick:751,observations});assert.equal(proposeSocialDynamics(s,ctx)[0].kind,'accept');
 assert.deepEqual(proposeSocialDynamics(s,{...ctx,observations:[{...observations[0],tick:749}]}),[]);
 let social=createContinuity('hero:berserky');social=socialStep(social,'betrayal','npc:elian','npc:sira');
 assert.equal(proposeSocialDynamics(s,{...ctx,socialState:social})[0].kind,'decline');
 assert.throws(()=>dynStep(s,{kind:'accept'}));
 s=dynStep(s,{kind:'decline',actorId:'npc:elian',tick:751});assert.equal(dynamicsView(s,751)[0].status,'declined');
});
test('W05.3 agreements can end independently without awarding items or agenda success',()=>{
 let s=createDynamics('campaign:dynamics');s=dynStep(s);assert.throws(()=>dynStep(s,{kind:'fulfilled'}));
 s=dynStep(s,{kind:'accept',actorId:'npc:elian',tick:751});assert.equal(dynamicsView(s,751)[0].status,'accepted');
 const withdrawn=dynStep(s,{kind:'withdraw',actorId:'npc:elian',tick:752});assert.equal(dynamicsView(withdrawn,752)[0].status,'withdrawn');
 const fulfilled=dynStep(s,{kind:'fulfilled',tick:752});assert.equal(dynamicsView(fulfilled,752)[0].status,'fulfilled');assert.throws(()=>dynStep(fulfilled,{kind:'breached',tick:753}));
 assert.equal(agendaView(createAgendas('campaign:dynamics'),'npc:sira',752)[0].progress,0);assert.equal(castCanon.routes.length,0);
});
test('W05.3 deadlines, replay, idempotence and evidence prevent fabricated duplicate agreements',()=>{
 const s=createDynamics('campaign:dynamics'),e=dynEvent(s),n=appendDynamicsEvent(s,e,0).nextState;
 assert.equal(appendDynamicsEvent(n,e,0).outcome,'duplicate');assert.throws(()=>appendDynamicsEvent(n,{...e,kind:'withdraw'},0));
 assert.throws(()=>appendDynamicsEvent(n,dynEvent(n),0));assert.throws(()=>dynStep(n,{kind:'accept',actorId:'npc:elian',evidenceId:e.evidenceId}));
 assert.equal(dynamicsView(n,3630)[0].status,'expired');assert.throws(()=>dynStep(n,{kind:'accept',actorId:'npc:elian',tick:3630}));
 assert.deepEqual(dynamicsView(restoreDynamics(JSON.parse(JSON.stringify(n))),750),dynamicsView(n,750));assert.ok(Object.isFrozen(n.events[0]));
});
test('W05.3 a changed relationship can lead to a withdrawal proposal but never a forced result',()=>{
 let s=createDynamics('campaign:dynamics');s=dynStep(s);s=dynStep(s,{kind:'accept',actorId:'npc:elian',tick:751});
 let social=createContinuity('hero:berserky');social=socialStep(social,'betrayal','npc:elian','npc:sira');
 const ctx=dynContext({tick:752,socialState:social,observations:[{opportunityId:'repair-for-supplies',observerId:'npc:elian',tick:752}]});
 assert.equal(proposeSocialDynamics(s,ctx)[0].kind,'withdraw');assert.equal(dynamicsView(s,752)[0].status,'accepted');
});

import {createLivingSimulation,emptyLivingFrame,advanceLivingSimulation,restoreLivingSimulation,livingSimulationView} from './living-simulation.mjs';
const simStart=(tick=0)=>createLivingSimulation('campaign:sim','hero:berserky',tick);
const simAdvance=(s,frames)=>advanceLivingSimulation(s,frames,s.revision);
const simHours=(start,n)=>Array.from({length:n},(_,i)=>emptyLivingFrame(start+(i+1)*60));
test('W05.4 one bounded shared clock advances all NPCs without the player and respects daily routines',()=>{
 const s=simStart(),n=simAdvance(s,simHours(0,12)),v=livingSimulationView(n);
 assert.equal(v.tick,720);assert.equal(v.people.length,4);assert.equal(v.people.find(p=>p.npcId==='npc:elian').placeId,'place:ultima-lumbre');assert.equal(livingSimulationView(s).tick,0);
 assert.ok(v.people.every(p=>p.energy>=0&&p.energy<=100));
 assert.ok(v.people.find(p=>p.npcId==='npc:sira').agendas[0].progress>0);
});
test('W05.4 individual preparatory work progresses once per day and does not grant external results',()=>{
 let s=simStart(660);const frame={...emptyLivingFrame(720),signals:[{npcId:'npc:maela',tag:'disputed-record'}]};
 s=simAdvance(s,[frame]);let v=livingSimulationView(s);
 assert.equal(v.lastActions.find(a=>a.npcId==='npc:maela').kind,'requires-resolution');assert.equal(v.people.find(p=>p.npcId==='npc:maela').agendas[0].progress,0);
 s=simAdvance(s,[emptyLivingFrame(780)]);v=livingSimulationView(s);assert.equal(v.people.find(p=>p.npcId==='npc:maela').agendas[1].progress,1);
 s=simAdvance(s,[emptyLivingFrame(840)]);assert.equal(livingSimulationView(s).people.find(p=>p.npcId==='npc:maela').agendas[1].progress,1);
});
test('W05.4 local offers and responses occur in separate ticks and never grant supplies',()=>{
 let s=simStart(540);s=simAdvance(s,[{...emptyLivingFrame(600),notices:[{opportunityId:'repair-for-supplies',observerId:'npc:sira'}]}]);
 let v=livingSimulationView(s);assert.equal(v.agreements[0].status,'offered');assert.equal(v.people.find(p=>p.npcId==='npc:sira').agendas[0].progress,0);
 s=simAdvance(s,[emptyLivingFrame(660)]);v=livingSimulationView(s);assert.equal(v.agreements[0].status,'accepted');assert.equal(v.agreements[0].acceptedAt,660);
 assert.equal(v.people.find(p=>p.npcId==='npc:elian').agendas[0].progress,0);
});
test('W05.4 distant correspondence requires explicit delivery; negative relationships can cause refusal',()=>{
 let s=simStart(660);s=simAdvance(s,[{...emptyLivingFrame(720),notices:[{opportunityId:'document-wages',observerId:'npc:taren'}]}]);
 assert.equal(livingSimulationView(s).agreements[0].status,'offered');
 s=simAdvance(s,[emptyLivingFrame(780)]);assert.equal(livingSimulationView(s).agreements[0].status,'offered');
 s=simAdvance(s,[{...emptyLivingFrame(840),notices:[{opportunityId:'document-wages',observerId:'npc:maela'}]}]);
 // Taren's open period ends at minute 840, so receipt cannot override his work.
 assert.equal(livingSimulationView(s).agreements[0].status,'offered');
 let local=simStart(540);local=simAdvance(local,[{...emptyLivingFrame(600),notices:[{opportunityId:'repair-for-supplies',observerId:'npc:sira'}]}]);
 local=simAdvance(local,[{...emptyLivingFrame(660),social:[{observerId:'npc:elian',subjectId:'npc:sira',kind:'betrayal',evidenceId:'proof:betrayal'}]}]);assert.equal(livingSimulationView(local).agreements[0].status,'declined');
});
test('W05.4 frame replay and chunking are deterministic and campaign isolated',()=>{
 const s=simStart(),frames=simHours(0,24),all=simAdvance(s,frames),split=simAdvance(simAdvance(s,frames.slice(0,12)),frames.slice(12));
 assert.deepEqual(livingSimulationView(all),livingSimulationView(split));
 assert.deepEqual(livingSimulationView(restoreLivingSimulation(JSON.parse(JSON.stringify(all)))),livingSimulationView(all));assert.ok(Object.isFrozen(all.frames[0]));
 assert.equal(livingSimulationView(simStart()).people.find(p=>p.npcId==='npc:sira').agendas[0].progress,0);
});
test('W05.4 rejects time skips, stale revisions, forged observations and partial batch commits',()=>{
 const s=simStart();assert.throws(()=>simAdvance(s,[emptyLivingFrame(120)]));assert.throws(()=>advanceLivingSimulation(s,[emptyLivingFrame(60)],1));
 assert.throws(()=>simAdvance(s,simHours(0,25)));assert.throws(()=>simAdvance(s,[emptyLivingFrame(60),{...emptyLivingFrame(120),signals:[{npcId:'npc:maela',tag:'wages-due'}]}]));
 assert.throws(()=>simAdvance(s,[{...emptyLivingFrame(60),notices:[{opportunityId:'repair-for-supplies',observerId:'npc:elian'}]}]));
 assert.equal(s.revision,0);assert.throws(()=>restoreLivingSimulation({...s,revision:1}));assert.equal(castCanon.routes.length,0);
});

import {factionProfiles,createFactionMembership,restoreFactionMembership,membershipView,factionView,appendMembershipEvent} from './faction-membership.mjs';
const factionStart=()=>createFactionMembership('campaign:institutions');
const factionEvent=(s,patch={})=>({id:'membership:'+(s.revision+1),seq:s.revision+1,tick:s.revision+1,npcId:'npc:sira',factionId:'faction:org-puentes',kind:'apply',evidenceId:'membership-proof:'+(s.revision+1),authority:'individual',...patch});
const factionStep=(s,patch={})=>appendMembershipEvent(s,factionEvent(s,patch),s.revision).nextState;
test('W06.1 all 19 institutions retain canonical identity, government diversity and initial memberships',()=>{
 const s=factionStart();assert.equal(factionProfiles.length,19);assert.equal(factionProfiles.filter(f=>f.kind==='government').length,6);
 assert.deepEqual(membershipView(s,'npc:sira'),[]);assert.equal(membershipView(s,'npc:maela')[0].factionId,'faction:gov-val');
 assert.equal(factionView(s,'faction:org-puentes').activeCount,1);assert.ok(factionProfiles.every(f=>factionView(s,f.id).leaderId===null));
});
test('W06.1 joining an organization requires distinct application and institutional admission',()=>{
 const s=factionStart();assert.throws(()=>factionStep(s,{kind:'admit',authority:'institution'}));
 const n=factionStep(s);assert.equal(membershipView(n,'npc:sira')[0].status,'applicant');assert.equal(factionView(n,'faction:org-puentes').activeCount,1);
 assert.throws(()=>factionStep(n,{kind:'admit'}));const m=factionStep(n,{kind:'admit',authority:'institution'});assert.equal(factionView(m,'faction:org-puentes').activeCount,2);
 assert.deepEqual(membershipView(s,'npc:sira'),[]);assert.equal(castCanon.characters.find(n=>n.id==='npc:sira').factionId,null);
});
test('W06.1 faith is voluntary and does not erase existing affiliations',()=>{
 let s=factionStart();s=factionStep(s,{npcId:'npc:maela',factionId:'faction:faith-lumbre'});
 assert.equal(membershipView(s,'npc:maela').length,2);assert.equal(factionView(s,'faction:faith-lumbre').activeCount,2);
 assert.throws(()=>factionStep(s,{npcId:'npc:maela',factionId:'faction:faith-lumbre',kind:'review',authority:'institution'}));
 s=factionStep(s,{npcId:'npc:maela',factionId:'faction:faith-lumbre',kind:'resign'});assert.equal(factionView(s,'faction:faith-lumbre').activeCount,1);
 assert.equal(factionView(s,'faction:gov-val').activeCount,1);
});
test('W06.1 government appointment and resignation are distinct from organizational membership',()=>{
 let s=factionStart();const p={npcId:'npc:maela',factionId:'faction:gov-khar'};s=factionStep(s,p);
 assert.throws(()=>factionStep(s,{...p,kind:'admit',authority:'institution'}));
 s=factionStep(s,{npcId:'npc:maela',factionId:'faction:gov-val',kind:'resign'});
 assert.equal(factionView(s,'faction:gov-val').activeCount,1);
 s=factionStep(s,{npcId:'npc:maela',factionId:'faction:gov-val',kind:'release',authority:'institution'});
 s=factionStep(s,{...p,kind:'admit',authority:'institution'});assert.equal(factionView(s,'faction:gov-khar').activeCount,1);
});
test('W06.1 allegations cannot automatically expel a member and clearance is possible',()=>{
 let s=factionStart(),p={npcId:'npc:taren',factionId:'faction:org-puentes'};
 assert.throws(()=>factionStep(s,{...p,kind:'dismiss',authority:'institution'}));
 s=factionStep(s,{...p,kind:'review',authority:'institution'});assert.equal(factionView(s,p.factionId).activeCount,1);
 let cleared=factionStep(s,{...p,kind:'clear',authority:'institution'});assert.equal(membershipView(cleared,p.npcId)[0].status,'member');
 s=factionStep(s,{...p,kind:'dismiss',authority:'institution'});assert.equal(factionView(s,p.factionId).activeCount,0);assert.equal(membershipView(s,p.npcId)[0].status,'dismissed');
});
test('W06.1 replay is deterministic and rejects stale writes, reused proof, fabricated IDs and incompatible authority',()=>{
 const s=factionStart(),e=factionEvent(s),n=appendMembershipEvent(s,e,0).nextState;
 assert.equal(appendMembershipEvent(n,e,0).outcome,'duplicate');assert.throws(()=>appendMembershipEvent(n,{...e,kind:'withdraw'},0));
 assert.throws(()=>appendMembershipEvent(n,factionEvent(n),0));
 for(const p of [{npcId:'npc:unknown'},{factionId:'faction:fake'},{kind:'admit'},{kind:'withdraw',evidenceId:e.evidenceId},{tick:0},{kind:'promote'}])assert.throws(()=>factionStep(n,p));
 assert.deepEqual(membershipView(restoreFactionMembership(JSON.parse(JSON.stringify(n))),'npc:sira'),membershipView(n,'npc:sira'));
 assert.ok(Object.isFrozen(n.events[0]));assert.equal(castCanon.routes.length,0);
});

import {officeProfiles,createInstitutionalPower,restoreInstitutionalPower,institutionalPowerView,officeCanPropose,appendPowerEvent} from './institutional-power.mjs';
const powerStart=()=>createInstitutionalPower('campaign:power');
const govOffice='faction:gov-val:office',guildOffice='faction:org-puentes:office';
const powerEvent=(s,kind,payload,patch={})=>({id:'power:'+(s.revision+1),seq:s.revision+1,tick:s.revision+1,kind,payload,evidenceId:'power-proof:'+(s.revision+1),...patch});
const powerStep=(s,kind,payload,patch)=>appendPowerEvent(s,powerEvent(s,kind,payload,patch),s.revision).nextState;
const officePayload=(officeId,npcId,procedure)=>({officeId,npcId,procedure});
const powerOffice=(s,officeId,tick=s.events.at(-1)?.tick??0)=>institutionalPowerView(s,tick).offices.find(o=>o.officeId===officeId);
const nominateGuild=s=>powerStep(s,'nominate',officePayload(guildOffice,'npc:taren','qualified-member-candidacy'));
const confirmGuild=s=>powerStep(s,'confirm',officePayload(guildOffice,'npc:taren','documented-member-selection'));
test('W06.2 nineteen distinct offices start vacant and six constitutions preserve different succession methods',()=>{
 const s=powerStart(),v=institutionalPowerView(s,0);assert.equal(officeProfiles.length,19);assert.equal(new Set(officeProfiles.slice(0,6).map(o=>o.method)).size,6);
 assert.ok(v.offices.every(o=>o.status==='vacant'&&o.holderId===null));assert.ok(castCanon.factions.every(f=>f.leaderId===null));
});
test('W06.2 membership is not office and an heir requires independent later confirmation',()=>{
 let s=powerStart();assert.equal(officeCanPropose(s,govOffice,'npc:maela','propose-tribute',0),false);
 assert.throws(()=>powerStep(s,'nominate',officePayload(govOffice,'npc:maela','qualified-member-candidacy')));
 s=powerStep(s,'nominate',officePayload(govOffice,'npc:maela','verified-heir'));
 assert.equal(powerOffice(s,govOffice).nomineeId,'npc:maela');assert.equal(powerOffice(s,govOffice).holderId,null);
 assert.throws(()=>powerStep(s,'confirm',officePayload(govOffice,'npc:maela','houses-election-result')));
 assert.throws(()=>powerStep(s,'confirm',officePayload(govOffice,'npc:maela','village-council-confirmation'),{tick:1}));
 s=powerStep(s,'confirm',officePayload(govOffice,'npc:maela','village-council-confirmation'));
 assert.equal(officeCanPropose(s,govOffice,'npc:maela','propose-tribute',2),true);assert.equal(officeCanPropose(s,govOffice,'npc:maela','declare-war',2),false);
});
test('W06.2 limited terms end without automatic successors and subsequent appointment needs new proceedings',()=>{
 let s=confirmGuild(nominateGuild(powerStart())),o=powerOffice(s,guildOffice);
 assert.equal(o.termEnd,2+90*1440);assert.equal(powerOffice(s,guildOffice,o.termEnd-1).status,'occupied');
 assert.equal(powerOffice(s,guildOffice,o.termEnd).status,'vacant');assert.equal(powerOffice(s,guildOffice,o.termEnd).vacancyReason,'term-ended');
 s=powerStep(s,'nominate',officePayload(guildOffice,'npc:taren','qualified-member-candidacy'),{tick:o.termEnd});assert.equal(powerOffice(s,guildOffice).holderId,null);
});
test('W06.2 membership review suspends powers, dismissal permanently vacates the office',()=>{
 let s=confirmGuild(nominateGuild(powerStart()));
 const membership=(kind,authority)=>({npcId:'npc:taren',factionId:'faction:org-puentes',kind,authority});
 s=powerStep(s,'membership',membership('review','institution'));assert.equal(powerOffice(s,guildOffice).status,'suspended');
 assert.equal(officeCanPropose(s,guildOffice,'npc:taren','coordinate-organizational-work',3),false);
 let cleared=powerStep(s,'membership',membership('clear','institution'));assert.equal(powerOffice(cleared,guildOffice).status,'occupied');
 s=powerStep(s,'membership',membership('dismiss','institution'));assert.equal(powerOffice(s,guildOffice).holderId,null);
 s=powerStep(s,'membership',membership('apply','individual'));s=powerStep(s,'membership',membership('admit','institution'));assert.equal(powerOffice(s,guildOffice).holderId,null);
});
test('W06.2 office review requires documented resolution and removal does not erase membership',()=>{
 let s=confirmGuild(nominateGuild(powerStart())),p=officePayload(guildOffice,'npc:taren','verified-review-resolution');
 assert.throws(()=>powerStep(s,'remove-office',p));
 s=powerStep(s,'review-office',officePayload(guildOffice,'npc:taren','documented-office-review'));assert.equal(powerOffice(s,guildOffice).status,'suspended');
 assert.equal(powerOffice(powerStep(s,'clear-office',p),guildOffice).status,'occupied');
 s=powerStep(s,'remove-office',p);assert.equal(powerOffice(s,guildOffice).vacancyReason,'removed');
 assert.equal(membershipView(institutionalPowerView(s,4).membership,'npc:taren')[0].status,'member');
});
test('W06.2 replay rejects wrong identities, stale revisions and shared evidence across institutional events',()=>{
 const s=powerStart(),e=powerEvent(s,'nominate',officePayload(guildOffice,'npc:taren','qualified-member-candidacy')),n=appendPowerEvent(s,e,0).nextState;
 assert.equal(appendPowerEvent(n,e,0).outcome,'duplicate');assert.throws(()=>appendPowerEvent(n,{...e,payload:{...e.payload,npcId:'npc:sira'}},0));
 assert.throws(()=>appendPowerEvent(n,powerEvent(n,'confirm',officePayload(guildOffice,'npc:taren','documented-member-selection')),0));
 assert.throws(()=>powerStep(n,'confirm',officePayload(guildOffice,'npc:taren','documented-member-selection'),{evidenceId:e.evidenceId}));
 assert.throws(()=>powerStep(s,'nominate',officePayload(guildOffice,'npc:sira','qualified-member-candidacy')));
 assert.deepEqual(institutionalPowerView(restoreInstitutionalPower(JSON.parse(JSON.stringify(n))),1),institutionalPowerView(n,1));
 assert.ok(Object.isFrozen(n.events[0].payload));assert.equal(castCanon.routes.length,0);
});

import {diplomaticProfiles,createDiplomacy,restoreDiplomacy,diplomacyView,appendDiplomaticEvent} from './diplomacy.mjs';
const dipStart=()=>createDiplomacy('campaign:diplomacy');
const dipEvent=(s,kind,payload,patch={})=>({id:'dip:'+(s.revision+1),seq:s.revision+1,tick:s.revision+1,kind,payload,evidenceId:'dip-proof:'+(s.revision+1),...patch});
const dipStep=(s,kind,payload,patch)=>appendDiplomaticEvent(s,dipEvent(s,kind,payload,patch),s.revision).nextState;
const dipPower=(s,kind,payload)=>dipStep(s,'power',{kind,payload});
const dipA={treatyId:'treaty:roads',relationId:'relation:c1',factionId:'faction:gov-val',npcId:'npc:maela',type:'corridor-cooperation'};
const dipB={...dipA,factionId:'faction:gov-khar',npcId:'npc:taren'};
function dipLeaders(){
 let s=dipStart();
 s=dipPower(s,'nominate',officePayload('faction:gov-val:office','npc:maela','verified-heir'));
 s=dipPower(s,'confirm',officePayload('faction:gov-val:office','npc:maela','village-council-confirmation'));
 s=dipPower(s,'membership',{npcId:'npc:taren',factionId:'faction:gov-khar',kind:'apply',authority:'individual'});
 s=dipPower(s,'membership',{npcId:'npc:taren',factionId:'faction:gov-khar',kind:'admit',authority:'institution'});
 s=dipPower(s,'nominate',officePayload('faction:gov-khar:office','npc:taren','eligible-house-candidate'));
 return dipPower(s,'confirm',officePayload('faction:gov-khar:office','npc:taren','houses-election-result'));
}
test('W06.3 eight canonical relations retain geography and differentiated starting trust',()=>{
 const v=diplomacyView(dipStart(),0);assert.equal(diplomaticProfiles.length,8);assert.equal(v.relations.length,8);assert.equal(new Set(v.relations.map(r=>r.initialTrust)).size,4);assert.equal(v.treaties.length,0);assert.equal(castCanon.routes.length,0);
});
test('W06.3 a proposal requires lawful current authority and the correct geographic parties',()=>{
 assert.throws(()=>dipStep(dipStart(),'propose',dipA));const s=dipLeaders();assert.throws(()=>dipStep(s,'propose',{...dipA,npcId:'npc:sira'}));assert.throws(()=>dipStep(s,'propose',{...dipA,relationId:'relation:c7'}));
 const n=dipStep(s,'propose',dipA);assert.equal(diplomacyView(n,7).treaties[0].status,'proposed');assert.equal(diplomacyView(n,7).relations[0].trust,15);
});
test('W06.3 acceptance is not ratification; both parties must separately ratify',()=>{
 let s=dipStep(dipLeaders(),'propose',dipA);assert.throws(()=>dipStep(s,'accept',dipA));assert.throws(()=>dipStep(s,'ratify',dipB));
 s=dipStep(s,'accept',dipB);s=dipStep(s,'ratify',dipA);assert.equal(diplomacyView(s,9).treaties[0].status,'accepted');assert.throws(()=>dipStep(s,'ratify',dipA));
 s=dipStep(s,'ratify',dipB);const v=diplomacyView(s,10);assert.equal(v.treaties[0].status,'active');assert.equal(v.relations[0].trust,23);assert.equal(v.treaties[0].deadline,10+30*1440);
});
test('W06.3 rejection, suspension and expiry cannot silently create an alliance',()=>{
 let s=dipStep(dipLeaders(),'propose',dipA);
 const rejected=dipStep(s,'reject',dipB);assert.equal(diplomacyView(rejected,8).treaties[0].status,'rejected');
 let suspended=dipPower(s,'review-office',officePayload('faction:gov-khar:office','npc:taren','documented-office-review'));assert.throws(()=>dipStep(suspended,'accept',dipB));
 assert.equal(diplomacyView(s,7+7*1440).treaties[0].status,'expired');assert.throws(()=>dipStep(s,'accept',dipB,{tick:7+7*1440}));
});
test('W06.3 verified incidents affect only their relation, bounded trust does not declare war',()=>{
 let s=dipStart();for(let i=0;i<8;i++)s=dipStep(s,'incident',{relationId:'relation:c1',type:'verified-breach'});
 const v=diplomacyView(s,8);assert.equal(v.relations[0].trust,-100);assert.equal(v.relations[0].attitude,'hostile');assert.equal(v.relations[1].trust,30);assert.equal(v.treaties.length,0);assert.equal(castCanon.routes.length,0);
});
test('W06.3 active treaties can be withdrawn, and chronological replay prevents duplicate evidence',()=>{
 let s=dipStep(dipLeaders(),'propose',dipA);s=dipStep(s,'accept',dipB);s=dipStep(s,'ratify',dipA);s=dipStep(s,'ratify',dipB);
 const e=dipEvent(s,'withdraw',dipB),n=appendDiplomaticEvent(s,e,s.revision).nextState;assert.equal(diplomacyView(n,11).treaties[0].status,'withdrawn');assert.equal(appendDiplomaticEvent(n,e,s.revision).outcome,'duplicate');
 assert.throws(()=>appendDiplomaticEvent(n,{...e,payload:dipA},s.revision));assert.throws(()=>dipStep(n,'incident',{relationId:'relation:c1',type:'verified-dispute'},{evidenceId:e.evidenceId}));
 assert.deepEqual(diplomacyView(restoreDiplomacy(JSON.parse(JSON.stringify(n))),11),diplomacyView(n,11));assert.ok(Object.isFrozen(n.events[0].payload));
});

import {createFactionEvolution,restoreFactionEvolution,factionEvolutionView,appendEvolutionEvent} from './faction-evolution.mjs';
const evoStart=()=>createFactionEvolution('campaign:evolution');
const evoEvent=(s,kind,payload,patch={})=>({id:'evo:'+(s.revision+1),seq:s.revision+1,tick:s.revision+1,kind,payload,evidenceId:'evo-proof:'+(s.revision+1),...patch});
const evoStep=(s,kind,payload,patch)=>appendEvolutionEvent(s,evoEvent(s,kind,payload,patch),s.revision).nextState;
const evoView=s=>factionEvolutionView(s,s.events.at(-1)?.tick??0);
const evoDip=(s,kind,payload)=>evoStep(s,'diplomacy',{kind,payload});
const evoPower=(s,kind,payload)=>evoDip(s,'power',{kind,payload});
const founding={factionId:'faction:new-camino',name:'Compañía del Camino',seatId:'place:valdoria-villa',objective:'Mantener equipo y ayudar a viajeros',founders:['npc:sira','npc:elian'],parentId:null,procedure:'verified-founding-consent'};
test('W06.4 nineteen canonical institutions remain unchanged and new organizations need distinct verified founders',()=>{
 const s=evoStart();assert.equal(evoView(s).institutions.length,19);
 assert.throws(()=>evoStep(s,'found',{...founding,founders:['npc:sira','npc:sira']}));
 assert.throws(()=>evoStep(s,'found',{...founding,seatId:'place:fake'}));
 const n=evoStep(s,'found',founding),r=evoView(n).institutions.at(-1);assert.equal(r.origin,'found');assert.equal(r.founders.length,2);assert.equal(r.members.length,0);assert.equal(r.membershipAvailable,false);assert.equal(castCanon.factions.length,19);
 assert.throws(()=>evoStep(n,'found',founding));
});
test('W06.4 reforms preserve identity, historical evidence and membership',()=>{
 let s=evoStart();s=evoStep(s,'reform',{factionId:'faction:org-puentes',objective:'Reparar refugios y puentes con seguridad',procedure:'verified-charter-amendment'});
 const r=evoView(s).institutions.find(x=>x.id==='faction:org-puentes');assert.equal(r.charterVersion,2);assert.equal(r.members[0].npcId,'npc:taren');
 assert.throws(()=>evoStep(s,'reform',{factionId:r.id,objective:r.objective,procedure:'verified-charter-amendment'}));
});
test('W06.4 schism requires two existing members and never transfers them automatically',()=>{
 let s=evoStart();const p={...founding,founders:['npc:sira','npc:taren'],parentId:'faction:org-puentes',procedure:'verified-secession-consent'};
 assert.throws(()=>evoStep(s,'split',p));
 s=evoPower(s,'membership',{npcId:'npc:sira',factionId:p.parentId,kind:'apply',authority:'individual'});
 s=evoPower(s,'membership',{npcId:'npc:sira',factionId:p.parentId,kind:'admit',authority:'institution'});
 s=evoStep(s,'split',p);const v=evoView(s);assert.equal(v.institutions.at(-1).parentId,p.parentId);assert.equal(v.institutions.at(-1).members.length,0);assert.equal(v.institutions.find(x=>x.id===p.parentId).members.filter(x=>x.effectiveStatus==='member').length,2);
});
test('W06.4 dissolution invalidates institutional authority while preserving historical membership',()=>{
 let s=evoStart();s=evoPower(s,'nominate',officePayload(guildOffice,'npc:taren','qualified-member-candidacy'));s=evoPower(s,'confirm',officePayload(guildOffice,'npc:taren','documented-member-selection'));
 s=evoStep(s,'dissolve',{factionId:'faction:org-puentes',procedure:'verified-dissolution-resolution',reason:'Cierre documentado por sus miembros'});
 const v=evoView(s),r=v.institutions.find(x=>x.id==='faction:org-puentes'),o=v.offices.find(x=>x.officeId===guildOffice);
 assert.equal(r.status,'dissolved');assert.equal(r.members[0].effectiveStatus,'institution-closed');assert.equal(o.status,'institution-closed');assert.equal(o.holderId,null);assert.equal(o.historicalHolderId,'npc:taren');assert.equal(factionEvolutionView(s,200000).offices.find(x=>x.officeId===guildOffice).historicalHolderId,'npc:taren');
 assert.throws(()=>evoPower(s,'membership',{npcId:'npc:sira',factionId:r.id,kind:'apply',authority:'individual'}));assert.throws(()=>evoPower(s,'nominate',officePayload(guildOffice,'npc:taren','qualified-member-candidacy')));
});
test('W06.4 collapse closes existing treaties and relations without annexing land',()=>{
 let s=evoStart();for(const e of dipLeaders().events)s=evoDip(s,e.kind,e.payload);
 s=evoDip(s,'propose',dipA);s=evoDip(s,'accept',dipB);s=evoDip(s,'ratify',dipA);s=evoDip(s,'ratify',dipB);
 s=evoStep(s,'collapse',{factionId:'faction:gov-val',procedure:'verified-institutional-failure',reason:'Pérdida documentada de capacidad institucional'});
 const v=evoView(s);assert.equal(v.treaties[0].status,'institution-closed');assert.equal(v.treaties[0].closedAt,11);assert.equal(v.relations.find(r=>r.id==='relation:c1').available,false);
 assert.throws(()=>evoDip(s,'incident',{relationId:'relation:c1',type:'verified-dispute'}));assert.equal(castCanon.routes.length,0);assert.equal(castCanon.factions.find(f=>f.id==='faction:gov-val').leaderId,null);
});
test('W06.4 replay, campaign isolation and duplicate evidence protection preserve history',()=>{
 const s=evoStart(),e=evoEvent(s,'found',founding),n=appendEvolutionEvent(s,e,0).nextState;
 assert.equal(appendEvolutionEvent(n,e,0).outcome,'duplicate');assert.throws(()=>appendEvolutionEvent(n,{...e,payload:{...founding,name:'Otra compañía'}},0));
 assert.throws(()=>evoStep(n,'collapse',{factionId:founding.factionId,procedure:'verified-institutional-failure',reason:'Cierre confirmado'},{evidenceId:e.evidenceId}));
 assert.deepEqual(evoView(restoreFactionEvolution(JSON.parse(JSON.stringify(n)))),evoView(n));assert.equal(evoView(s).institutions.length,19);assert.ok(Object.isFrozen(n.events[0].payload.founders));
});

import {commodities,economicAccounts,createEconomy,restoreEconomy,economyView,appendEconomicEvent} from './world-economy.mjs';
const econStart=()=>createEconomy('campaign:economy');
const econEvent=(s,kind,payload,patch={})=>({id:'econ:'+(s.revision+1),seq:s.revision+1,tick:s.revision+1,kind,payload,evidenceId:'econ-proof:'+(s.revision+1),...patch});
const econStep=(s,kind,payload,patch)=>appendEconomicEvent(s,econEvent(s,kind,payload,patch),s.revision).nextState;
const econView=s=>economyView(s,s.events.at(-1)?.tick??0);
const econAccount=(s,id)=>econView(s).accounts.find(a=>a.id===id);
test('W07.1 finite opening reserves cover six canonical regions and eight commodities',()=>{
 const s=econStart(),v=econView(s);assert.equal(commodities.length,8);assert.equal(economicAccounts.length,12);assert.equal(new Set(v.accounts.map(a=>a.regionId)).size,6);assert.equal(v.totalCopper,18000);assert.equal(v.shortages.length,0);
 assert.ok(v.accounts.every(a=>castCanon.locations.some(p=>p.id===a.placeId)));assert.equal(castCanon.routes.length,0);
});
test('W07.1 production follows regional specialization and aggregate daily caps',()=>{
 let s=econStart(),p={accountId:'market:val',commodityId:'grain',quantity:20};s=econStep(s,'produce',p);assert.equal(econAccount(s,'market:val').stock.grain,80);
 assert.throws(()=>econStep(s,'produce',{...p,quantity:11}));assert.throws(()=>econStep(s,'produce',{...p,commodityId:'metal'}));assert.throws(()=>econStep(s,'produce',{...p,accountId:'reserve:val'}));
 s=econStep(s,'produce',{...p,quantity:10});s=econStep(s,'produce',p,{tick:1440});assert.equal(econAccount(s,'market:val').stock.grain,110);
});
test('W07.1 local purchases conserve goods and copper and settle both sides atomically',()=>{
 const s=econStart(),p={sellerId:'market:val',buyerId:'reserve:val',commodityId:'grain',quantity:5,unitCopper:8},n=econStep(s,'trade',p);
 assert.equal(econAccount(n,p.sellerId).stock.grain,55);assert.equal(econAccount(n,p.buyerId).stock.grain,25);assert.equal(econAccount(n,p.sellerId).copper,2040);assert.equal(econAccount(n,p.buyerId).copper,960);
 assert.deepEqual(econView(n).totalStock,econView(s).totalStock);assert.equal(econView(n).totalCopper,econView(s).totalCopper);
 for(const patch of [{quantity:61},{unitCopper:1000},{buyerId:'reserve:khar'},{buyerId:p.sellerId},{quantity:-1},{unitCopper:0}])assert.throws(()=>econStep(s,'trade',{...p,...patch}));
 assert.equal(econAccount(s,p.sellerId).stock.grain,60);
});
test('W07.1 local transfers conserve stock and cannot teleport or create supplies',()=>{
 const s=econStart(),p={fromId:'market:val',toId:'reserve:val',commodityId:'wood',quantity:10},n=econStep(s,'transfer',p);
 assert.deepEqual(econView(n).totalStock,econView(s).totalStock);assert.equal(econAccount(n,p.toId).stock.wood,30);
 assert.throws(()=>econStep(s,'transfer',{...p,toId:'reserve:khar'}));assert.throws(()=>econStep(s,'transfer',{...p,quantity:100}));
});
test('W07.1 unmet consumption is recorded as scarcity without negative inventory',()=>{
 let s=econStart();s=econStep(s,'consume',{accountId:'reserve:val',commodityId:'grain',quantity:25});const v=econView(s);
 assert.equal(econAccount(s,'reserve:val').stock.grain,0);assert.equal(v.shortages[0].fulfilled,20);assert.equal(v.shortages[0].unmet,5);
 s=econStep(s,'consume',{accountId:'reserve:val',commodityId:'grain',quantity:3});assert.equal(econView(s).shortages[1].unmet,3);assert.equal(econView(s).totalCopper,18000);
});
test('W07.1 replay isolates campaigns and rejects duplicated proof, stale revision and invalid chronology',()=>{
 const s=econStart(),e=econEvent(s,'produce',{accountId:'market:val',commodityId:'grain',quantity:5}),n=appendEconomicEvent(s,e,0).nextState;
 assert.equal(appendEconomicEvent(n,e,0).outcome,'duplicate');assert.throws(()=>appendEconomicEvent(n,{...e,payload:{...e.payload,quantity:6}},0));assert.throws(()=>econStep(n,'produce',e.payload,{evidenceId:e.evidenceId}));
 assert.throws(()=>appendEconomicEvent(n,econEvent(n,'produce',e.payload),0));assert.throws(()=>econStep(n,'produce',e.payload,{tick:0}));
 assert.deepEqual(econView(restoreEconomy(JSON.parse(JSON.stringify(n)))),econView(n));assert.ok(Object.isFrozen(n.events[0].payload));assert.equal(econAccount(s,'market:val').stock.grain,60);
});

import {createDynamicMarkets,restoreDynamicMarkets,marketQuote,dynamicMarketView,appendMarketEvent} from './dynamic-markets.mjs';
const marketStart=()=>createDynamicMarkets('campaign:markets');
const marketEvent=(s,kind,payload,patch={})=>({id:'market-event:'+(s.revision+1),seq:s.revision+1,tick:s.revision+1,kind,payload,evidenceId:'market-proof:'+(s.revision+1),...patch});
const marketStep=(s,kind,payload,patch)=>appendMarketEvent(s,marketEvent(s,kind,payload,patch),s.revision).nextState;
const marketResource=(s,kind,payload,patch)=>marketStep(s,'resource',{kind,payload},patch);
const marketBuy={marketId:'market:val',buyerId:'reserve:val',commodityId:'grain',quantity:5,maxUnitCopper:8};
test('W07.2 forty-eight local quotes reflect regional availability and canonical commodities',()=>{
 const s=marketStart(),v=dynamicMarketView(s,0);assert.equal(v.quotes.length,48);
 assert.equal(marketQuote(s,'market:val','grain',0).unitCopper,4);assert.equal(marketQuote(s,'market:khar','grain',0).unitCopper,14);
 assert.throws(()=>marketQuote(s,'reserve:val','grain',0));assert.throws(()=>marketQuote(s,'market:val','fake',0));
});
test('W07.2 consumption and scarcity increase local prices while production restores supply',()=>{
 let s=marketStart();s=marketResource(s,'consume',{accountId:'market:val',commodityId:'grain',quantity:50});
 const q=marketQuote(s,'market:val','grain',1);assert.equal(q.stock,10);assert.equal(q.demand,50);assert.equal(q.unitCopper,22);
 assert.equal(marketQuote(s,'market:khar','grain',1).unitCopper,14);
 s=marketResource(s,'produce',{accountId:'market:val',commodityId:'grain',quantity:30});assert.equal(marketQuote(s,'market:val','grain',2).unitCopper,16);
});
test('W07.2 demand ages out after seven game days without creating new inventory',()=>{
 let s=marketStart();s=marketResource(s,'consume',{accountId:'reserve:val',commodityId:'grain',quantity:100});
 const before=marketQuote(s,'market:val','grain',1),after=marketQuote(s,'market:val','grain',1+7*1440);
 assert.equal(before.stock,after.stock);assert.equal(before.demand,100);assert.equal(after.demand,0);assert.equal(before.unitCopper,12);assert.equal(after.unitCopper,4);
});
test('W07.2 a purchase uses current deterministic price and conserves stock and money',()=>{
 const s=marketStart(),n=marketStep(s,'purchase',marketBuy),v=dynamicMarketView(n,1),old=dynamicMarketView(s,0);
 assert.equal(v.receipts[0].unitCopper,4);assert.equal(v.receipts[0].totalCopper,20);assert.deepEqual(v.economy.totalStock,old.economy.totalStock);assert.equal(v.economy.totalCopper,old.economy.totalCopper);
 assert.equal(v.economy.accounts.find(a=>a.id==='reserve:val').copper,980);
 assert.throws(()=>marketStep(s,'purchase',{...marketBuy,maxUnitCopper:3}));assert.throws(()=>marketStep(s,'purchase',{...marketBuy,buyerId:'reserve:khar'}));
 assert.throws(()=>marketStep(s,'purchase',{...marketBuy,unitCopper:1}));assert.throws(()=>marketResource(s,'trade',{}));
});
test('W07.2 zero inventory cannot be bought and price limits remain bounded under extreme shortage',()=>{
 let s=marketStart();s=marketResource(s,'consume',{accountId:'market:val',commodityId:'grain',quantity:1000000});
 const q=marketQuote(s,'market:val','grain',1);assert.equal(q.stock,0);assert.equal(q.available,false);assert.equal(q.unitCopper,24);
 assert.throws(()=>marketStep(s,'purchase',{...marketBuy,maxUnitCopper:100}));assert.equal(dynamicMarketView(s,1).economy.shortages[0].unmet,999940);
});
test('W07.2 deterministic replay rejects stale quote limits, duplicate proof and incompatible revisions',()=>{
 const s=marketStart(),e=marketEvent(s,'purchase',marketBuy),n=appendMarketEvent(s,e,0).nextState;
 assert.equal(appendMarketEvent(n,e,0).outcome,'duplicate');assert.throws(()=>appendMarketEvent(n,{...e,payload:{...marketBuy,quantity:6}},0));
 assert.throws(()=>appendMarketEvent(n,marketEvent(n,'purchase',marketBuy),0));assert.throws(()=>marketStep(n,'purchase',marketBuy,{evidenceId:e.evidenceId}));
 assert.deepEqual(dynamicMarketView(restoreDynamicMarkets(JSON.parse(JSON.stringify(n))),1),dynamicMarketView(n,1));assert.equal(dynamicMarketView(s,0).receipts.length,0);
});

import {planFreight,freightCapacity} from './trade-logistics.mjs';
import {previewJourney as freightPreview} from './world-connectivity.mjs';
const freightOptions=(from,to,season='summer',modes=['foot','boat','ship'])=>({season,modes,clearances:freightPreview(from,to,{season,modes})?.requirements??[]});
const freightPayload=(patch={})=>({shipmentId:'cargo:one',fromId:'market:val',toId:'market:khar',commodityId:'grain',quantity:10,...freightOptions('place:vado-albor','place:kar-drum'),...patch});
test('W07.3 freight uses canonical directional routes and their requirements without enabling RPG travel',()=>{
 const opts=freightOptions('place:vado-albor','place:kar-drum'),r=planFreight('place:vado-albor','place:kar-drum',opts);
 assert.ok(r.legs.length>0&&r.durationMinutes>0);assert.equal(r.canTravel,false);assert.equal(r.capacity,Math.min(...r.legs.map(l=>freightCapacity[l.mode])));
 assert.throws(()=>planFreight('place:vado-albor','place:kar-drum',{...opts,clearances:[]}));
 assert.throws(()=>planFreight('place:vado-albor','place:kar-drum',{...opts,modes:['ship']}));
 assert.equal(castCanon.routes.length,0);
});
test('W07.3 dispatch moves finite stock into transit, not into destination reserves',()=>{
 const s=econStart(),p=freightPayload(),n=econStep(s,'dispatch',p),v=econView(n),sh=v.shipments[0];
 assert.equal(sh.status,'in-transit');assert.equal(econAccount(n,p.fromId).stock.grain,50);assert.equal(econAccount(n,p.toId).stock.grain,12);assert.equal(v.stockInTransit.grain,10);
 assert.deepEqual(v.totalStock,econView(s).totalStock);assert.equal(v.totalCopper,econView(s).totalCopper);
 assert.throws(()=>econStep(s,'dispatch',{...p,quantity:101}));assert.throws(()=>econStep(n,'dispatch',p));assert.throws(()=>econStep(s,'dispatch',{...p,toId:'reserve:val'}));
});
test('W07.3 arrival requires elapsed travel and an explicit verified event; duplicates cannot deliver twice',()=>{
 let s=econStep(econStart(),'dispatch',freightPayload()),sh=econView(s).shipments[0];
 assert.throws(()=>econStep(s,'arrive',{shipmentId:sh.shipmentId},{tick:sh.eta-1}));
 assert.equal(economyView(s,sh.eta+60).shipments[0].status,'in-transit');
 const e=econEvent(s,'arrive',{shipmentId:sh.shipmentId},{tick:sh.eta}),n=appendEconomicEvent(s,e,s.revision).nextState;
 assert.equal(econView(n).shipments[0].status,'delivered');assert.equal(econAccount(n,'market:khar').stock.grain,22);assert.equal(econView(n).stockInTransit.grain,0);
 assert.equal(appendEconomicEvent(n,e,s.revision).outcome,'duplicate');assert.throws(()=>econStep(n,'arrive',{shipmentId:sh.shipmentId},{tick:sh.eta+1}));
 assert.deepEqual(econView(n).totalStock,econView(s).totalStock);
});
test('W07.3 verified delays and losses change cargo without duplication or negative stock',()=>{
 let s=econStep(econStart(),'dispatch',freightPayload()),eta=econView(s).shipments[0].eta;
 s=econStep(s,'delay',{shipmentId:'cargo:one',minutes:120});assert.equal(econView(s).shipments[0].eta,eta+120);
 assert.throws(()=>econStep(s,'arrive',{shipmentId:'cargo:one'},{tick:eta}));
 assert.throws(()=>econStep(s,'loss',{shipmentId:'cargo:one',quantity:11}));
 s=econStep(s,'loss',{shipmentId:'cargo:one',quantity:3});assert.equal(econView(s).stockInTransit.grain,7);assert.equal(econView(s).totalStock.grain,econView(econStart()).totalStock.grain-3);
 s=econStep(s,'arrive',{shipmentId:'cargo:one'},{tick:eta+120});assert.equal(econAccount(s,'market:khar').stock.grain,19);assert.equal(econView(s).shipments[0].lost,3);
});
test('W07.3 delivered stock changes destination quotes, while in-transit cargo cannot be purchased there',()=>{
 let s=marketStart(),old=marketQuote(s,'market:khar','grain',0);s=marketResource(s,'dispatch',freightPayload());
 assert.equal(marketQuote(s,'market:khar','grain',1).unitCopper,old.unitCopper);
 const sh=dynamicMarketView(s,1).economy.shipments[0];assert.throws(()=>marketStep(s,'purchase',{marketId:'market:khar',buyerId:'reserve:khar',commodityId:'grain',quantity:20,maxUnitCopper:100}));
 s=marketResource(s,'arrive',{shipmentId:sh.shipmentId},{tick:sh.eta});assert.ok(marketQuote(s,'market:khar','grain',sh.eta).unitCopper<old.unitCopper);
});
test('W07.3 shipment loss and replay are deterministic, with isolated campaign journals',()=>{
 let s=econStep(econStart(),'dispatch',freightPayload());s=econStep(s,'loss',{shipmentId:'cargo:one',quantity:10});
 assert.equal(econView(s).shipments[0].status,'lost');assert.equal(econView(s).stockInTransit.grain,0);assert.throws(()=>econStep(s,'delay',{shipmentId:'cargo:one',minutes:60}));
 assert.deepEqual(econView(restoreEconomy(JSON.parse(JSON.stringify(s)))),econView(s));assert.equal(econView(econStart()).shipments.length,0);assert.ok(Object.isFrozen(econView(s).shipments[0].route.legs));
});

import {regionalEconomyProfiles,emptyEconomicDay,createEconomicSimulation,restoreEconomicSimulation,advanceEconomicSimulation,economicSimulationView} from './economic-simulation.mjs';
const esStart=()=>createEconomicSimulation('campaign:economic-sim');
const esStep=(s,frames)=>advanceEconomicSimulation(s,frames,s.revision);
const esDays=(start,n)=>Array.from({length:n},(_,i)=>emptyEconomicDay(start+(i+1)*1440));
const esAccount=(v,id)=>v.markets.economy.accounts.find(a=>a.id===id);
test('W07.4 daily production and consumption cover six regions, conserve money and retain the original state',()=>{
 const s=esStart(),n=esStep(s,esDays(0,1)),v=economicSimulationView(n);
 assert.equal(regionalEconomyProfiles.length,6);assert.equal(v.tick,1440);assert.equal(v.regions.length,6);
 assert.equal(esAccount(v,'market:val').stock.grain,84);assert.equal(esAccount(v,'reserve:val').stock.grain,14);
 assert.equal(v.markets.economy.totalCopper,18000);assert.ok(v.regions.every(r=>r.status==='supplied'));
 assert.equal(economicSimulationView(s).tick,0);
});
test('W07.4 local production shocks affect the relevant region only',()=>{
 const s=esStart(),f={...emptyEconomicDay(1440),productionFactors:[{regionId:'region:val',percent:0}]};
 const v=economicSimulationView(esStep(s,[f]));
 assert.equal(esAccount(v,'market:val').stock.grain,60);assert.equal(esAccount(v,'market:khar').stock.metal,72);
 assert.equal(v.regions[0].productionPercent,0);assert.equal(v.regions[1].productionPercent,100);
});
test('W07.4 local procurement settles actual market quotes and cannot overdraw stock or treasury',()=>{
 const v=economicSimulationView(esStep(esStart(),esDays(0,5)));
 assert.ok(v.markets.receipts.some(r=>r.buyerId==='reserve:val'&&r.commodityId==='grain'));
 assert.equal(v.markets.economy.totalCopper,18000);
 assert.ok(v.markets.economy.accounts.every(a=>a.copper>=0&&Object.values(a.stock).every(x=>x>=0)));
 assert.equal(v.regions.find(r=>r.regionId==='region:val').unmet,0);
});
test('W07.4 persistent shortages can become crises without automatic political collapse',()=>{
 let s=esStep(esStart(),esDays(0,7));
 s=esStep(s,esDays(7*1440,3));const v=economicSimulationView(s),nam=v.regions.find(r=>r.regionId==='region:nam');
 assert.equal(nam.status,'crisis');assert.ok(nam.shortageDays>=3&&nam.unmet>0);
 assert.equal(castCanon.factions.length,19);assert.equal(v.markets.economy.totalCopper,18000);
});
test('W07.4 freight requires explicit evidence and transit is not credited as available inventory',()=>{
 const f={...emptyEconomicDay(1440),freight:[{kind:'dispatch',payload:freightPayload(),evidenceId:'verified:dispatch'}]};
 const s=esStep(esStart(),[f]),v=economicSimulationView(s);
 assert.equal(v.markets.economy.stockInTransit.grain,10);assert.equal(v.markets.economy.shipments[0].status,'in-transit');
 assert.throws(()=>esStep(esStart(),[{...f,freight:[{...f.freight[0],evidenceId:'unverified'}]}]));
 assert.throws(()=>esStep(s,[{...emptyEconomicDay(2880),freight:[{kind:'arrive',payload:{shipmentId:'cargo:one'},evidenceId:'verified:dispatch'}]}]));
});
test('W07.4 deterministic replay and atomic batches reject stale revisions, skipped days and bad factors',()=>{
 const s=esStart(),frames=esDays(0,2),a=esStep(s,frames),b=esStep(esStep(s,frames.slice(0,1)),frames.slice(1));
 assert.deepEqual(economicSimulationView(a),economicSimulationView(b));
 assert.deepEqual(economicSimulationView(restoreEconomicSimulation(JSON.parse(JSON.stringify(a)))),economicSimulationView(a));
 assert.throws(()=>esStep(s,[emptyEconomicDay(2880)]));assert.throws(()=>advanceEconomicSimulation(s,frames,1));
 assert.throws(()=>esStep(s,[frames[0],{...frames[1],productionFactors:[{regionId:'region:val',percent:101}]}]));
 assert.throws(()=>esStep(s,esDays(0,8)));assert.equal(s.revision,0);assert.ok(Object.isFrozen(a.frames[0]));
});
test('W08.5 economic replay accepts the shared 32-day limit and rejects day 33',()=>{
 let s=esStart();for(let i=0;i<32;i++)s=esStep(s,[emptyEconomicDay((i+1)*1440)]);
 assert.equal(s.revision,32);assert.equal(economicSimulationView(s).tick,32*1440);
 assert.throws(()=>esStep(s,[emptyEconomicDay(33*1440)]),/límite/);
});

import {createUnifiedWorld,emptyWorldDay,advanceUnifiedWorld,restoreUnifiedWorld,unifiedWorldView,unifiedWorldLimits} from './unified-world.mjs';
const uwStart=()=>createUnifiedWorld('campaign:unified','hero:berserky');
const uwStep=(s,days)=>advanceUnifiedWorld(s,days,s.revision);
test('W08.1 one campaign starts with four NPCs, six economies and nineteen institutions',()=>{
 const s=uwStart(),v=unifiedWorldView(s);assert.equal(v.tick,0);assert.equal(v.living.people.length,4);assert.equal(v.economy.markets.economy.accounts.length,12);assert.equal(v.institutions.institutions.length,19);
 assert.equal(v.campaignId,s.campaignId);assert.equal(v.heroId,s.heroId);assert.equal(unifiedWorldLimits.maxDays,32);
});
test('W08.1 one day advances all three clocks and leaves the previous snapshot untouched',()=>{
 const s=uwStart(),n=uwStep(s,[emptyWorldDay(1440)]),v=unifiedWorldView(n);
 assert.equal(v.living.tick,1440);assert.equal(v.economy.tick,1440);assert.equal(v.institutions.tick,1440);
 assert.equal(v.economy.days.length,1);assert.equal(v.economy.markets.economy.totalCopper,18000);
 assert.ok(v.living.people.some(p=>p.agendas.some(g=>g.progress>0)));assert.equal(unifiedWorldView(s).tick,0);
});
test('W08.1 sparse hourly inputs, production shocks and lawful institutional proceedings coexist',()=>{
 const d=emptyWorldDay(1440);
 d.npcHours=[{tick:720,signals:[{npcId:'npc:maela',tag:'disputed-record'}],notices:[],social:[]}];
 d.economy.productionFactors=[{regionId:'region:val',percent:0}];
 d.institutions=[{kind:'reform',payload:{factionId:'faction:org-puentes',objective:'Reparar caminos y refugios seguros',procedure:'verified-charter-amendment'},evidenceId:'verified:charter'}];
 const v=unifiedWorldView(uwStep(uwStart(),[d]));
 assert.equal(v.economy.regions.find(r=>r.regionId==='region:val').productionPercent,0);
 assert.equal(v.institutions.institutions.find(x=>x.id==='faction:org-puentes').charterVersion,2);
 assert.equal(v.living.people.find(p=>p.npcId==='npc:maela').agendas[0].progress,0);
});
test('W08.1 global evidence deduplication rejects one proof reused across domains',()=>{
 const s=uwStart(),d=emptyWorldDay(1440);
 d.npcHours=[{tick:720,signals:[],notices:[],social:[{observerId:'npc:elian',subjectId:'npc:sira',kind:'betrayal',evidenceId:'verified:same'}]}];
 d.institutions=[{kind:'reform',payload:{factionId:'faction:org-puentes',objective:'Cuidar los caminos',procedure:'verified-charter-amendment'},evidenceId:'verified:same'}];
 assert.throws(()=>uwStep(s,[d]),/evidencia/);assert.equal(s.revision,0);
});
test('W08.1 atomic world transactions reject wrong clocks, duplicate hours and invalid domain events',()=>{
 const s=uwStart(),d=emptyWorldDay(1440);
 assert.throws(()=>uwStep(s,[emptyWorldDay(2880)]));assert.throws(()=>advanceUnifiedWorld(s,[d],1));
 assert.throws(()=>uwStep(s,[{...d,economy:emptyEconomicDay(2880)}]));
 assert.throws(()=>uwStep(s,[{...d,npcHours:[emptyLivingFrame(60),emptyLivingFrame(60)]}]));
 assert.throws(()=>uwStep(s,[d,{...emptyWorldDay(2880),institutions:[{kind:'reform',payload:{factionId:'faction:fake',objective:'Cuidar caminos',procedure:'verified-charter-amendment'},evidenceId:'verified:bad'}]}]));
 assert.equal(s.days.length,0);
});
test('W08.1 replay from the sole day journal is deterministic and independent across campaigns',()=>{
 const s=uwStart(),days=[emptyWorldDay(1440),emptyWorldDay(2880)],a=uwStep(s,days),b=uwStep(uwStep(s,days.slice(0,1)),days.slice(1));
 assert.deepEqual(unifiedWorldView(a),unifiedWorldView(b));
 assert.deepEqual(unifiedWorldView(restoreUnifiedWorld(JSON.parse(JSON.stringify(a)))),unifiedWorldView(a));
 assert.ok(Object.isFrozen(a.days[0].economy));assert.equal(unifiedWorldView(createUnifiedWorld('campaign:other','hero:other')).tick,0);
});

import {deriveRegionalPriorities,regionalShortageSignal} from './world-consequences.mjs';
const uwShortageDay=()=>{
 const d=emptyWorldDay(1440);
 d.economy.freight=[
 {kind:'dispatch',payload:freightPayload({shipmentId:'cargo:reserve-water',fromId:'reserve:val',toId:'reserve:khar',commodityId:'water',quantity:20}),evidenceId:'verified:reserve-water'},
 {kind:'dispatch',payload:freightPayload({shipmentId:'cargo:market-water',commodityId:'water',quantity:12}),evidenceId:'verified:market-water'}
 ];return d;
};
test('W08.2 local supply crisis produces an institutional priority but not an automatic decree',()=>{
 const v=unifiedWorldView(uwStep(uwStart(),[uwShortageDay()]));
 const p=v.consequences.priorities.find(x=>x.regionId==='region:val');
 assert.equal(p.unmet,3);assert.equal(p.status,'proposed');assert.equal(p.requiresResolution,true);
 assert.equal(v.consequences.notices.length,0);assert.equal(v.consequences.npcInitiatives.length,0);
 assert.equal(v.institutions.institutions.find(x=>x.id==='faction:gov-val').charterVersion,1);
});
test('W08.2 prior day local report can trigger Maela initiative without inventing a disputed account',()=>{
 const v=unifiedWorldView(uwStep(uwStart(),[uwShortageDay(),emptyWorldDay(2880)]));
 assert.equal(v.consequences.notices.length,1);const n=v.consequences.notices[0];
 assert.equal(n.sourceTick,1440);assert.equal(n.tick,2160);assert.equal(n.signal.npcId,'npc:maela');
 assert.ok(v.consequences.npcInitiatives.some(x=>x.tick===2160&&x.actionId==='review-supply-shortfall'));
 assert.ok(v.consequences.npcInitiatives.every(x=>x.npcId==='npc:maela'&&x.kind==='requires-resolution'));
 assert.equal(v.living.people.find(x=>x.npcId==='npc:maela').agendas[0].progress,0);
});
test('W08.2 closed institutions cannot issue a modeled audit notice or receive an active priority',()=>{
 const d=uwShortageDay();d.institutions=[{kind:'collapse',payload:{factionId:'faction:gov-val',procedure:'verified-institutional-failure',reason:'Cierre institucional documentado'},evidenceId:'verified:closure'}];
 const v=unifiedWorldView(uwStep(uwStart(),[d,emptyWorldDay(2880)]));
 assert.equal(v.consequences.notices.length,0);assert.equal(v.consequences.npcInitiatives.length,0);
 assert.equal(v.consequences.priorities.find(x=>x.regionId==='region:val').status,'unassigned');
});
test('W08.2 regional priorities are scoped and do not change political status or treasury',()=>{
 const v=unifiedWorldView(uwStart());
 const report={tick:1440,regions:[{regionId:'region:khar',unmet:4,shortageDays:3,status:'crisis'}]};
 const p=deriveRegionalPriorities(report,v.institutions);
 assert.equal(p.length,1);assert.equal(p[0].factionId,'faction:gov-khar');assert.equal(p[0].severity,'critical');
 assert.equal(v.economy.markets.economy.totalCopper,18000);assert.equal(v.consequences.notices.length,0);
});
test('W08.2 external callers cannot inject derived supply notices',()=>{
 const d=emptyWorldDay(1440);d.npcHours=[{tick:720,signals:[{npcId:'npc:maela',tag:regionalShortageSignal}],notices:[],social:[]}];
 assert.throws(()=>uwStep(uwStart(),[d]),/reservada/);
});
test('W08.2 derived consequences are replayable from the world journal, not separate mutable facts',()=>{
 const s=uwStart(),d=[uwShortageDay(),emptyWorldDay(2880)],a=uwStep(s,d),b=uwStep(uwStep(s,d.slice(0,1)),d.slice(1));
 assert.deepEqual(unifiedWorldView(a).consequences,unifiedWorldView(b).consequences);
 assert.deepEqual(unifiedWorldView(restoreUnifiedWorld(JSON.parse(JSON.stringify(a)))).consequences,unifiedWorldView(a).consequences);
 assert.equal(a.days[1].npcHours.length,0);
});

import {unifiedNpcChronicle} from './unified-world.mjs';
test('W08.3 verified shortage facts precede scoped notices and unresolved initiatives',()=>{
 const s=uwStep(uwStart(),[uwShortageDay(),emptyWorldDay(2880)]),v=unifiedWorldView(s);
 const fact=v.chronicle.find(r=>r.id==='supply:region:val:1440'),notice=v.chronicle.find(r=>r.id==='notice:npc:maela:2160'),intent=v.chronicle.find(r=>r.id==='initiative:npc:maela:2160');
 assert.equal(fact.status,'occurred');assert.equal(notice.causes[0],fact.id);assert.equal(intent.causes[0],notice.id);assert.equal(intent.status,'proposed');
 assert.ok(v.chronicle.every((r,i)=>i===0||r.tick>=v.chronicle[i-1].tick));
 assert.equal(new Set(v.chronicle.map(r=>r.id)).size,v.chronicle.length);
});
test('W08.3 NPC memory is scoped to received reports and never exposes internal causal IDs',()=>{
 const s=uwStep(uwStart(),[uwShortageDay(),emptyWorldDay(2880)]),a=unifiedNpcChronicle(s,'npc:maela'),b=unifiedNpcChronicle(s,'npc:sira');
 assert.ok(a.some(r=>r.kind==='audit-report-received'&&r.details.unmet===3));assert.ok(a.every(r=>!Object.hasOwn(r,'causes')&&!Object.hasOwn(r,'knownBy')));
 assert.equal(b.length,0);assert.equal(unifiedNpcChronicle(s,'npc:maela',{until:1440}).length,0);assert.throws(()=>unifiedNpcChronicle(s,'npc:fake'));
});
test('W08.3 social memory remains with the recorded observer, not the entire population',()=>{
 const d=emptyWorldDay(1440);d.npcHours=[{tick:720,signals:[],notices:[],social:[{observerId:'npc:elian',subjectId:'npc:sira',kind:'betrayal',evidenceId:'verified:private'}]}];
 const s=uwStep(uwStart(),[d]),v=unifiedWorldView(s);
 assert.equal(v.chronicle.find(r=>r.id==='social:verified:private').regionId,null);
 assert.equal(unifiedNpcChronicle(s,'npc:elian')[0].kind,'betrayal');assert.equal(unifiedNpcChronicle(s,'npc:elian')[0].details.subjectId,'npc:sira');assert.equal(unifiedNpcChronicle(s,'npc:sira').length,0);
});
test('W08.3 freight and institutional history record actions, not future outcomes',()=>{
 const d=uwShortageDay();d.institutions=[{kind:'reform',payload:{factionId:'faction:org-puentes',objective:'Cuidar los refugios',procedure:'verified-charter-amendment'},evidenceId:'verified:reform'}];
 const v=unifiedWorldView(uwStep(uwStart(),[d]));
 assert.equal(v.chronicle.filter(r=>r.category==='freight'&&r.kind==='dispatch').length,2);
 assert.equal(v.chronicle.filter(r=>r.kind==='arrive').length,0);assert.equal(v.chronicle.find(r=>r.id==='institution:verified:reform').status,'occurred');
 assert.equal(v.chronicle.find(r=>r.category==='priority').status,'proposed');
});
test('W08.3 chronicle replay preserves identity and does not mutate previous snapshots',()=>{
 const s=uwStart(),a=uwStep(s,[uwShortageDay()]),b=uwStep(a,[emptyWorldDay(2880)]),av=unifiedWorldView(a),bv=unifiedWorldView(b);
 assert.deepEqual(unifiedWorldView(restoreUnifiedWorld(JSON.parse(JSON.stringify(b)))).chronicle,bv.chronicle);
 for(const r of av.chronicle)assert.deepEqual(bv.chronicle.find(x=>x.id===r.id),r);
 assert.equal(unifiedWorldView(s).chronicle.length,0);assert.ok(Object.isFrozen(bv.chronicle));assert.ok(Object.isFrozen(bv.chronicle[0].details));
});

test('W08.3 later institutional closure never rewrites earlier priorities',()=>{
 const d=emptyWorldDay(2880);d.institutions=[{kind:'collapse',payload:{factionId:'faction:gov-val',procedure:'verified-institutional-failure',reason:'Cierre institucional documentado'},evidenceId:'verified:later-closure'}];
 const s=uwStep(uwStart(),[uwShortageDay(),d]),v=unifiedWorldView(s);
 assert.equal(v.chronicle.find(r=>r.id==='priority:supply:region:val:1440').details.assignment,'proposed');
 assert.equal(v.chronicle.find(r=>r.id==='priority:supply:region:val:2880').details.assignment,'unassigned');
});

import {encodeUnifiedSave,decodeUnifiedSave,inspectUnifiedStorage,initializeUnifiedStorage,commitUnifiedDays,recoverUnifiedStorage} from './unified-save.mjs';
const usIdentity={campaignId:'campaign:unified',heroId:'hero:berserky'};
function usStorage(){
 let raw=null;
 return {read:async()=>raw,compareAndSwap:async(a,b)=>{if(a!==raw)return false;raw=b;return true},replace:x=>{raw=x}};
}
test('W08.4 checksummed saves round-trip the full campaign and its chronicle',async()=>{
 const s=uwStep(uwStart(),[uwShortageDay()]),raw=await encodeUnifiedSave(s),decoded=await decodeUnifiedSave(raw,usIdentity);
 assert.deepEqual(unifiedWorldView(decoded),unifiedWorldView(s));assert.equal(JSON.parse(raw).checksum.length,64);assert.ok(Object.isFrozen(decoded.days));
 const reordered=JSON.parse(raw);assert.deepEqual(await decodeUnifiedSave(JSON.stringify({checksum:reordered.checksum,world:reordered.world,schemaVersion:1,format:reordered.format}),usIdentity),s);
});
test('W08.4 invalid checksum, foreign campaign, malformed JSON and version are rejected',async()=>{
 const raw=await encodeUnifiedSave(uwStart()),x=JSON.parse(raw);
 await assert.rejects(decodeUnifiedSave(JSON.stringify({...x,world:{...x.world,campaignId:'campaign:other'}}),usIdentity),/integridad/);
 await assert.rejects(decodeUnifiedSave(raw,{...usIdentity,heroId:'hero:other'}),/incompatible/);
 await assert.rejects(decodeUnifiedSave('{',usIdentity));await assert.rejects(decodeUnifiedSave(JSON.stringify({...x,schemaVersion:2}),usIdentity));
});
test('W08.4 atomic storage preserves the previous revision and handles identical retries',async()=>{
 const storage=usStorage(),s=uwStart();
 assert.equal((await initializeUnifiedStorage(storage,s,usIdentity)).status,'committed');
 assert.equal((await initializeUnifiedStorage(storage,s,usIdentity)).status,'occupied');
 const days=[emptyWorldDay(1440)],result=await commitUnifiedDays(storage,usIdentity,days,0);
 assert.equal(result.status,'committed');assert.equal(result.world.revision,1);
 const raw=await storage.read(),v=await inspectUnifiedStorage(raw,usIdentity);assert.equal(v.backupRevision,0);assert.equal(v.backupStatus,'valid');
 assert.equal((await commitUnifiedDays(storage,usIdentity,days,0)).status,'duplicate');assert.equal(await storage.read(),raw);
 assert.equal((await commitUnifiedDays(storage,usIdentity,[emptyWorldDay(2880)],0)).status,'conflict');
});
test('W08.4 corrupted primary offers explicit recovery without silently overwriting it',async()=>{
 const storage=usStorage();await initializeUnifiedStorage(storage,uwStart(),usIdentity);await commitUnifiedDays(storage,usIdentity,[emptyWorldDay(1440)],0);
 const x=JSON.parse(await storage.read());x.primary='damaged';storage.replace(JSON.stringify(x));const raw=await storage.read();
 const v=await inspectUnifiedStorage(raw,usIdentity);assert.equal(v.status,'recovery');assert.equal(v.backupRevision,0);
 assert.equal((await commitUnifiedDays(storage,usIdentity,[emptyWorldDay(1440)],0)).status,'recovery');assert.equal(await storage.read(),raw);
 assert.equal((await recoverUnifiedStorage(storage,usIdentity,1,raw)).status,'conflict');
 assert.equal((await recoverUnifiedStorage(storage,usIdentity,0,raw)).status,'committed');
 const recovered=await inspectUnifiedStorage(await storage.read(),usIdentity);assert.equal(recovered.status,'ready');assert.equal(recovered.world.revision,0);
});
test('W08.4 write conflicts and failures cannot report success or destroy the previous save',async()=>{
 const storage=usStorage();await initializeUnifiedStorage(storage,uwStart(),usIdentity);const raw=await storage.read();
 const conflict={read:storage.read,compareAndSwap:async()=>false},failed={read:storage.read,compareAndSwap:async()=>{throw Error('disk')}};
 assert.equal((await commitUnifiedDays(conflict,usIdentity,[emptyWorldDay(1440)],0)).status,'conflict');
 assert.equal((await commitUnifiedDays(failed,usIdentity,[emptyWorldDay(1440)],0)).status,'write-failed');assert.equal(await storage.read(),raw);
});
test('W08.4 unrelated backup, corrupt container and stale recovery bytes remain protected',async()=>{
 const storage=usStorage();await initializeUnifiedStorage(storage,uwStart(),usIdentity);await commitUnifiedDays(storage,usIdentity,[emptyWorldDay(1440)],0);
 const x=JSON.parse(await storage.read());x.backup=await encodeUnifiedSave(createUnifiedWorld('campaign:other','hero:other'));storage.replace(JSON.stringify(x));
 assert.equal((await inspectUnifiedStorage(await storage.read(),usIdentity)).backupStatus,'invalid');
 x.primary='bad';storage.replace(JSON.stringify(x));assert.equal((await inspectUnifiedStorage(await storage.read(),usIdentity)).status,'unrecoverable');
 assert.equal((await inspectUnifiedStorage('bad',usIdentity)).status,'unrecoverable');assert.equal((await recoverUnifiedStorage(storage,usIdentity,0,'stale')).status,'conflict');
});

// W08.5 gameplay boundary — no migration of the production RPG2 pilot.
import {startGameplayWorld,readGameplayWorld,gameplayScene,npcDialogueContext,executeGameplayWorldAction} from './gameplay-world.mjs';
test('W08.5 explicit start, read-only scene and persistent committed world clock',async()=>{
 const storage=usStorage();assert.equal((await readGameplayWorld(storage,usIdentity)).status,'absent');
 assert.equal((await startGameplayWorld(storage,usIdentity)).status,'committed');
 const raw=await storage.read(),v=await readGameplayWorld(storage,usIdentity);
 const scene=gameplayScene(v.world,'place:valdoria-villa');
 assert.equal(scene.tick,0);assert.equal(scene.playable,false);assert.equal(await storage.read(),raw);
 assert.equal((await startGameplayWorld(storage,usIdentity)).status,'occupied');
 const action={kind:'wait-day',expectedRevision:0};
 const next=await executeGameplayWorldAction(storage,usIdentity,action);
 assert.equal(next.status,'committed');assert.equal(unifiedWorldView(next.world).tick,1440);
 assert.equal((await readGameplayWorld(storage,usIdentity)).backupRevision,0);
 const committed=await storage.read();
 assert.equal((await executeGameplayWorldAction(storage,usIdentity,action)).status,'duplicate');
 assert.equal(await storage.read(),committed);
});
test('W08.5 canonical scene filters by real location and routine, never exposes private profiles',()=>{
 const world=uwStart(),v=unifiedWorldView(world);
 for(const p of castCanon.locations){
  const scene=gameplayScene(world,p.id);
  assert.deepEqual(scene.people.map(x=>x.id),v.living.people.filter(x=>x.placeId===p.id&&plannedRoutine(x.npcId,0).availability==='open').map(x=>x.npcId));
  for(const n of scene.people){assert.deepEqual(Object.keys(n).sort(),['id','name','occupation']);}
 }
 assert.throws(()=>gameplayScene(world,'village'),/canónico/);
 assert.throws(()=>npcDialogueContext(world,'place:valdoria-villa','npc:maela'),/no disponible/);
});
test('W08.5 only explicit verified day action reaches the world engine',async()=>{
 const storage=usStorage();await startGameplayWorld(storage,usIdentity);const raw=await storage.read();
 for(const a of [{kind:'talk',expectedRevision:0},{kind:'wait-day',expectedRevision:0,days:[emptyWorldDay(1440)]},{kind:'wait-day',expectedRevision:-1},{kind:'wait-day',expectedRevision:0.5}]){
  await assert.rejects(executeGameplayWorldAction(storage,usIdentity,a),/no autorizada/);
 }
 assert.equal((await executeGameplayWorldAction(storage,usIdentity,{kind:'wait-day',expectedRevision:2})).status,'conflict');
 assert.equal(await storage.read(),raw);
});
test('W08.5 foreign or corrupted saves are never silently reset',async()=>{
 const storage=usStorage();await startGameplayWorld(storage,usIdentity);
 await executeGameplayWorldAction(storage,usIdentity,{kind:'wait-day',expectedRevision:0});
 const x=JSON.parse(await storage.read());x.primary='corrupt';storage.replace(JSON.stringify(x));const raw=await storage.read();
 assert.equal((await executeGameplayWorldAction(storage,usIdentity,{kind:'wait-day',expectedRevision:1})).status,'recovery');
 assert.equal((await executeGameplayWorldAction(storage,{...usIdentity,heroId:'hero:other'},{kind:'wait-day',expectedRevision:1})).status,'unrecoverable');
 assert.equal(await storage.read(),raw);
});
test('W08.5 optimistic write failures do not advance the persistent clock',async()=>{
 const storage=usStorage();await startGameplayWorld(storage,usIdentity);const raw=await storage.read();
 for(const [compareAndSwap,status] of [[async()=>false,'conflict'],[async()=>{throw Error('disk')},'write-failed']]){
  assert.equal((await executeGameplayWorldAction({read:storage.read,compareAndSwap},usIdentity,{kind:'wait-day',expectedRevision:0})).status,status);
 }
 assert.equal(await storage.read(),raw);assert.equal((await readGameplayWorld(storage,usIdentity)).world.revision,0);
});
test('W08.5 32-day horizon preserves legacy journals and rejects day 33 atomically',async()=>{
 const storage=usStorage(),s=uwStart();let state=s;
 for(let i=0;i<32;i++)state=advanceUnifiedWorld(state,[emptyWorldDay((i+1)*1440)],i);
 assert.equal(state.revision,32);assert.equal(unifiedWorldView(state).tick,32*1440);
 assert.equal(restoreUnifiedWorld(structuredClone({...s,revision:14,days:Array.from({length:14},(_,i)=>emptyWorldDay((i+1)*1440))})).revision,14);
 assert.equal(32*24-(118+190+190+118),152); // 616 h round trip + 152 h playable margin.
 assert.throws(()=>advanceUnifiedWorld(state,[emptyWorldDay(33*1440)],32),/límite/);
 await initializeUnifiedStorage(storage,state,usIdentity);
 const raw=await storage.read();
 assert.equal(gameplayScene(state,'place:valdoria-villa').canAdvanceDay,false);
 assert.equal((await executeGameplayWorldAction(storage,usIdentity,{kind:'wait-day',expectedRevision:32})).status,'limit');
 assert.equal(await storage.read(),raw);
});

import {startGameplaySession,inspectGameplaySession,commitGameplaySession,gameplaySessionView,recoverGameplaySession} from './gameplay-session.mjs';
const clockPlace='place:ultima-lumbre';
test('W08.5 clock: minutes and the day boundary remain separate and replay after reload',async()=>{
 const storage=usStorage();let r=await startGameplaySession(storage,usIdentity,clockPlace);
 assert.equal(r.status,'committed');assert.equal(gameplaySessionView(r.session,usIdentity).tick,0);
 r=await commitGameplaySession(storage,usIdentity,{kind:'wait-quarter'},0);
 assert.equal(r.status,'committed');assert.equal(gameplaySessionView(r.session,usIdentity).tick,15);
 assert.equal(gameplaySessionView(r.session,usIdentity).worldTick,0);
 for(let i=1;i<=3;i++){r=await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},i);assert.equal(r.status,'committed');}
 const reload=await inspectGameplaySession(await storage.read(),usIdentity),v=gameplaySessionView(reload.session,usIdentity);
 assert.equal(v.tick,1455);assert.equal(v.worldTick,1440);assert.equal(v.worldRevision,1);assert.equal(v.minuteOfDay,15);
 assert.equal(reload.backupRevision,3);
});
test('W08.5 clock: only scheduled present NPCs may complete a dialogue time action',async()=>{
 const storage=usStorage();let r=await startGameplaySession(storage,usIdentity,clockPlace);
 assert.ok(!gameplaySessionView(r.session,usIdentity).scheduledPeople.some(n=>n.id==='npc:elian'));
 await assert.rejects(commitGameplaySession(storage,usIdentity,{kind:'resolved-dialogue',npcId:'npc:elian'},0),/no disponible/);
 r=await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},0);
 assert.ok(gameplaySessionView(r.session,usIdentity).scheduledPeople.some(n=>n.id==='npc:elian'));
 r=await commitGameplaySession(storage,usIdentity,{kind:'resolved-dialogue',npcId:'npc:elian'},1);
 assert.equal(gameplaySessionView(r.session,usIdentity).tick,495);assert.equal(gameplaySessionView(r.session,usIdentity).worldTick,0);
 assert.equal(gameplaySessionView(r.session,usIdentity).playable,false);
});
test('W08.5 clock: retries and failed CAS cannot double-charge or partially advance time',async()=>{
 const storage=usStorage();await startGameplaySession(storage,usIdentity,clockPlace);
 const a={kind:'wait-quarter'};await commitGameplaySession(storage,usIdentity,a,0);
 const raw=await storage.read();
 assert.equal((await commitGameplaySession(storage,usIdentity,a,0)).status,'duplicate');
 assert.equal((await commitGameplaySession(storage,usIdentity,{kind:'wait-hour'},0)).status,'conflict');
 assert.equal((await commitGameplaySession(storage,usIdentity,a,2)).status,'conflict');
 assert.equal((await commitGameplaySession({read:storage.read,compareAndSwap:async()=>false},usIdentity,a,1)).status,'conflict');
 assert.equal((await commitGameplaySession({read:storage.read,compareAndSwap:async()=>{throw Error('disk')}},usIdentity,a,1)).status,'write-failed');
 assert.equal(await storage.read(),raw);
});
test('W08.5 clock: arbitrary durations, travel, mechanical rewards and unknown locations are rejected',async()=>{
 const storage=usStorage();await assert.rejects(startGameplaySession(storage,usIdentity,'inn'),/incompatible/);
 await startGameplaySession(storage,usIdentity,clockPlace);const raw=await storage.read();
 for(const a of [{kind:'wait-hour',minutes:999},{kind:'travel',destination:'place:valdoria-villa'},{kind:'rest-time',hp:100}]){
  await assert.rejects(commitGameplaySession(storage,usIdentity,a,0));
 }
 assert.equal(await storage.read(),raw);
});
test('W08.5 clock: explicit recovery restores world and minute journal together',async()=>{
 const storage=usStorage();await startGameplaySession(storage,usIdentity,clockPlace);
 for(let i=0;i<3;i++)await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},i);
 const x=JSON.parse(await storage.read());x.primary='corrupt';storage.replace(JSON.stringify(x));const raw=await storage.read();
 const r=await inspectGameplaySession(raw,usIdentity);assert.equal(r.status,'recovery');assert.equal(r.backupRevision,2);
 assert.equal((await commitGameplaySession(storage,usIdentity,{kind:'wait-hour'},3)).status,'recovery');
 assert.equal((await recoverGameplaySession(storage,usIdentity,3,raw)).status,'conflict');
 assert.equal((await recoverGameplaySession(storage,usIdentity,2,'stale')).status,'conflict');
 const next=await recoverGameplaySession(storage,usIdentity,2,raw);assert.equal(next.status,'committed');
 const v=gameplaySessionView(next.session,usIdentity);assert.equal(v.tick,960);assert.equal(v.worldTick,0);
 assert.equal((await inspectGameplaySession(await storage.read(),{...usIdentity,heroId:'hero:other'})).status,'unrecoverable');
});
test('W08.5 clock: preview saves cannot replace W08.4 or production records',async()=>{
 const storage=usStorage();await initializeUnifiedStorage(storage,uwStart(),usIdentity);const raw=await storage.read();
 assert.equal((await startGameplaySession(storage,usIdentity,clockPlace)).status,'occupied');
 assert.equal((await inspectGameplaySession(raw,usIdentity)).status,'unrecoverable');
 assert.equal(await storage.read(),raw);
});

import {gameplaySocialContext,gameplayConfirmedWorld} from './gameplay-session.mjs';
async function openSocialSession(place=clockPlace){
 const storage=usStorage();await startGameplaySession(storage,usIdentity,place);
 const r=await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},0);
 assert.equal(r.status,'committed');return {storage,session:r.session};
}
test('W08.5 social: ordinary dialogue is not friendship; verified help and insults change distinct branches',async()=>{
 const a=await openSocialSession(),b=await openSocialSession();
 const before=gameplaySocialContext(a.session,usIdentity,'npc:elian');
 const talk=await commitGameplaySession(a.storage,usIdentity,{kind:'resolved-dialogue',npcId:'npc:elian'},1);
 assert.deepEqual(gameplaySocialContext(talk.session,usIdentity,'npc:elian').relationship,before.relationship);
 const help=await commitGameplaySession(a.storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'help'},2);
 const insult=await commitGameplaySession(b.storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'insult'},1);
 const h=gameplaySocialContext(help.session,usIdentity,'npc:elian'),i=gameplaySocialContext(insult.session,usIdentity,'npc:elian');
 assert.equal(h.relationship.trust,8);assert.equal(i.relationship.trust,-5);assert.equal(h.memory[0].kind,'help');assert.equal(h.memory[0].tick,510);
 assert.equal(h.memory.length,1);assert.equal(gameplayConfirmedWorld(help.session,usIdentity).revision,0);
});
test('W08.5 social: harm, apology and restitution obey W04.4 without instant forgiveness',async()=>{
 const {storage}=await openSocialSession();
 let r=await commitGameplaySession(storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'betrayal'},1);
 assert.equal(gameplaySocialContext(r.session,usIdentity,'npc:elian').relationship.unresolvedHarm,1);
 r=await commitGameplaySession(storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'apology'},2);
 const apology=gameplaySocialContext(r.session,usIdentity,'npc:elian').relationship;assert.equal(apology.unresolvedHarm,1);assert.equal(apology.trust,-34);
 r=await commitGameplaySession(storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'restitution'},3);
 assert.equal(gameplaySocialContext(r.session,usIdentity,'npc:elian').relationship.unresolvedHarm,0);
 const raw=await storage.read();
 await assert.rejects(commitGameplaySession(storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'restitution'},4),/reparación sin daño/);
 assert.equal(await storage.read(),raw);
});
test('W08.5 social: direct private facts enter unified history once at the day boundary',async()=>{
 const {storage}=await openSocialSession();
 await commitGameplaySession(storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'help'},1);
 await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},2);
 const r=await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},3);
 const world=gameplayConfirmedWorld(r.session,usIdentity),v=unifiedWorldView(world);
 const events=v.chronicle.filter(x=>x.category==='social');
 assert.equal(world.revision,1);assert.equal(events.length,1);assert.equal(events[0].tick,540);
 assert.deepEqual(events[0].knownBy,['npc:elian']);assert.equal(unifiedNpcChronicle(world,'npc:sira').length,0);
 assert.equal(v.living.heroRelationships.find(x=>x.observerId==='npc:elian').trust,8);
 assert.equal(v.living.heroRelationships.find(x=>x.observerId==='npc:sira').trust,0);
 const loaded=await inspectGameplaySession(await storage.read(),usIdentity);
 assert.deepEqual(gameplayConfirmedWorld(loaded.session,usIdentity),world);
});
test('W08.5 social: stale or fabricated fields and nonlocal observers cannot modify saves',async()=>{
 const {storage}=await openSocialSession();const raw=await storage.read();
 for(const a of [{kind:'resolved-social',npcId:'npc:sira',outcome:'help'},{kind:'resolved-social',npcId:'npc:elian',outcome:'love'},{kind:'resolved-social',npcId:'npc:elian',outcome:'help',trust:100},{kind:'resolved-social',npcId:'npc:elian',outcome:'help',evidenceId:'fake'}]){
  await assert.rejects(commitGameplaySession(storage,usIdentity,a,1));
 }
 assert.equal(await storage.read(),raw);
 const a={kind:'resolved-social',npcId:'npc:elian',outcome:'help'};
 const r=await commitGameplaySession(storage,usIdentity,a,1),written=await storage.read();
 assert.equal((await commitGameplaySession(storage,usIdentity,a,1)).status,'duplicate');
 assert.equal((await commitGameplaySession(storage,usIdentity,{...a,outcome:'insult'},1)).status,'conflict');
 assert.equal(await storage.read(),written);
 assert.throws(()=>gameplaySocialContext(r.session,usIdentity,'npc:maela'),/no disponible/);
});
test('W08.5 social: recovery rolls back the relationship and its exact-time memory atomically',async()=>{
 const {storage}=await openSocialSession();
 await commitGameplaySession(storage,usIdentity,{kind:'resolved-social',npcId:'npc:elian',outcome:'help'},1);
 const x=JSON.parse(await storage.read());x.primary='damaged';storage.replace(JSON.stringify(x));
 const raw=await storage.read(),r=await inspectGameplaySession(raw,usIdentity);assert.equal(r.status,'recovery');
 const recovered=await recoverGameplaySession(storage,usIdentity,1,raw);
 const context=gameplaySocialContext(recovered.session,usIdentity,'npc:elian');
 assert.equal(context.tick,480);assert.equal(context.relationship.trust,0);assert.deepEqual(context.memory,[]);
});
test('W08.5 social: action ending exactly at closing hour is filed only once in its original day',async()=>{
 const {storage}=await openSocialSession();let revision=1;
 for(let i=0;i<5;i++)await commitGameplaySession(storage,usIdentity,{kind:'wait-hour'},revision++);
 for(let i=0;i<3;i++)await commitGameplaySession(storage,usIdentity,{kind:'wait-quarter'},revision++);
 const action={kind:'resolved-social',npcId:'npc:elian',outcome:'help'};
 let r=await commitGameplaySession(storage,usIdentity,action,revision++);
 assert.equal(gameplaySessionView(r.session,usIdentity).tick,840);
 assert.throws(()=>gameplaySocialContext(r.session,usIdentity,'npc:elian'),/no disponible/);
 for(let i=0;i<2;i++)r=await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},revision++);
 const v=unifiedWorldView(gameplayConfirmedWorld(r.session,usIdentity));
 assert.equal(v.chronicle.filter(x=>x.category==='social').length,1);
 assert.equal(v.chronicle.find(x=>x.category==='social').tick,840);
});

import {gameplayMarketView} from './gameplay-session.mjs';
const localMarketPlace='place:vado-albor';
const buyGrain=(quantity=5,maxUnitCopper=8)=>({kind:'market-buy',commodityId:'grain',quantity,maxUnitCopper});
async function marketSession(){
 const storage=usStorage(),r=await startGameplaySession(storage,usIdentity,localMarketPlace);
 assert.equal(r.status,'committed');return {storage,session:r.session};
}
test('W08.5 economy: a local purchase settles actual stock, copper and dynamic price at once',async()=>{
 const {storage,session}=await marketSession(),before=gameplayMarketView(session,usIdentity);
 assert.equal(before.wallet.copper,100);assert.equal(before.quotes.find(x=>x.commodityId==='grain').stock,60);
 const r=await commitGameplaySession(storage,usIdentity,buyGrain(),0);
 assert.equal(r.status,'committed');
 const after=gameplayMarketView(r.session,usIdentity);
 assert.equal(after.tick,15);assert.equal(after.wallet.copper,80);assert.equal(after.wallet.stock.grain,5);
 assert.equal(after.quotes.find(x=>x.commodityId==='grain').stock,55);
 assert.ok(after.quotes.find(x=>x.commodityId==='grain').unitCopper>before.quotes.find(x=>x.commodityId==='grain').unitCopper);
 assert.equal(after.receipts[0].totalCopper,20);
 assert.equal(gameplayConfirmedWorld(r.session,usIdentity).revision,0);
});
test('W08.5 economy: insufficient funds, stale price, false location and caller-controlled prices are rejected atomically',async()=>{
 const {storage}=await marketSession(),raw=await storage.read();
 for(const a of [buyGrain(1,1),{...buyGrain(),commodityId:'metal',quantity:20},{...buyGrain(),unitCopper:1},{...buyGrain(),quantity:21},{...buyGrain(),commodityId:'fake'}])await assert.rejects(commitGameplaySession(storage,usIdentity,a,0));
 assert.equal(await storage.read(),raw);
 const other=usStorage();await startGameplaySession(other,usIdentity,clockPlace);
 await assert.rejects(commitGameplaySession(other,usIdentity,buyGrain(),0),/compra local/);
});
test('W08.5 economy: purchases survive reload, alter the confirmed market and appear once in the chronicle',async()=>{
 const {storage}=await marketSession();await commitGameplaySession(storage,usIdentity,buyGrain(),0);
 let r;for(let i=1;i<=3;i++)r=await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},i);
 const view=gameplayMarketView(r.session,usIdentity),world=gameplayConfirmedWorld(r.session,usIdentity),v=unifiedWorldView(world);
 assert.equal(world.revision,1);assert.equal(view.wallet.copper,80);assert.equal(view.wallet.stock.grain,5);
 assert.equal(v.economy.markets.economy.accounts.find(x=>x.id==='market:val').stock.grain,79);
 assert.equal(v.economy.markets.economy.totalCopper,18100);
 assert.equal(v.chronicle.filter(x=>x.category==='commerce').length,1);
 assert.equal(v.chronicle.find(x=>x.category==='commerce').tick,15);
 assert.equal(v.chronicle.find(x=>x.category==='commerce').details.totalCopper,20);
 const load=await inspectGameplaySession(await storage.read(),usIdentity);
 assert.deepEqual(gameplayMarketView(load.session,usIdentity),view);
});
test('W08.5 economy: retry is idempotent and a divergent cart conflicts',async()=>{
 const {storage}=await marketSession();await commitGameplaySession(storage,usIdentity,buyGrain(),0);const raw=await storage.read();
 assert.equal((await commitGameplaySession(storage,usIdentity,buyGrain(),0)).status,'duplicate');
 assert.equal((await commitGameplaySession(storage,usIdentity,buyGrain(4),0)).status,'conflict');
 assert.equal((await commitGameplaySession(storage,usIdentity,buyGrain(5,9),0)).status,'conflict');
 assert.equal(await storage.read(),raw);
});
test('W08.5 economy: recovery restores cash, purchased inventory and market together',async()=>{
 const {storage}=await marketSession();await commitGameplaySession(storage,usIdentity,buyGrain(),0);
 const damaged=JSON.parse(await storage.read());damaged.primary='bad';storage.replace(JSON.stringify(damaged));const raw=await storage.read();
 const r=await recoverGameplaySession(storage,usIdentity,0,raw);assert.equal(r.status,'committed');
 const v=gameplayMarketView(r.session,usIdentity);assert.equal(v.tick,0);assert.equal(v.wallet.copper,100);assert.equal(v.wallet.stock.grain,0);assert.equal(v.receipts.length,0);assert.equal(v.quotes.find(q=>q.commodityId==='grain').stock,60);
});
test('W08.5 economy: foreign heroes and reused evidence are rejected by the unified world',()=>{
 const d=emptyWorldDay(1440);d.economy.purchases=[{tick:15,evidenceId:'verified:commerce-test',payload:{marketId:'market:val',heroId:'hero:other',placeId:localMarketPlace,commodityId:'grain',quantity:1,maxUnitCopper:8}}];
 assert.throws(()=>advanceUnifiedWorld(uwStart(),[d],0),/comprador ajeno/);
 const saleDay=emptyWorldDay(1440);saleDay.economy.sales=[{tick:15,evidenceId:'verified:foreign-sale',payload:{heroId:'hero:other'}}];
 assert.throws(()=>advanceUnifiedWorld(uwStart(),[saleDay],0),/vendedor ajeno/);
 const provisionDay=emptyWorldDay(1440);provisionDay.economy.provisions=[{tick:15,evidenceId:'verified:foreign-provisions',payload:{heroId:'hero:other',grain:1,water:1}}];
 assert.throws(()=>advanceUnifiedWorld(uwStart(),[provisionDay],0),/consumo de héroe ajeno/);
 d.economy.purchases[0].payload.heroId=usIdentity.heroId;
 d.economy.purchases.push({...d.economy.purchases[0],tick:30});
 assert.throws(()=>advanceUnifiedWorld(uwStart(),[d],0),/duplicada/);
});

import {gameplayInstitutionView} from './gameplay-session.mjs';
const archiveFaction='faction:org-archivo',faithFaction='faction:faith-lumbre';
const applyFaction=factionId=>({kind:'faction-apply',factionId});
const institutionRow=(s,id)=>gameplayInstitutionView(s,usIdentity).institutions.find(f=>f.id===id);
test('W08.5 institutions: local guild application is not admission or political power',async()=>{
 const {storage,session}=await marketSession();
 assert.equal(institutionRow(session,archiveFaction).membershipStatus,'none');
 const r=await commitGameplaySession(storage,usIdentity,applyFaction(archiveFaction),0);
 assert.equal(r.status,'committed');const row=institutionRow(r.session,archiveFaction);
 assert.equal(row.membershipStatus,'applicant');assert.equal(row.changedAt,15);
 assert.deepEqual(row.actions,['faction-withdraw']);
 const v=unifiedWorldView(gameplayConfirmedWorld(r.session,usIdentity));
 assert.ok(v.institutions.offices.every(o=>o.holderId!==usIdentity.heroId));
 assert.ok(!Object.hasOwn(row,'members'));
});
test('W08.5 institutions: voluntary faith entry and departure differ from guild approval',async()=>{
 const storage=usStorage();await startGameplaySession(storage,usIdentity,'place:valdoria-villa');
 let r=await commitGameplaySession(storage,usIdentity,applyFaction(faithFaction),0);
 assert.equal(institutionRow(r.session,faithFaction).membershipStatus,'member');
 r=await commitGameplaySession(storage,usIdentity,{kind:'faction-resign',factionId:faithFaction},1);
 assert.equal(institutionRow(r.session,faithFaction).membershipStatus,'departed');
 assert.deepEqual(institutionRow(r.session,faithFaction).actions,['faction-apply']);
});
test('W08.5 institutions: requests and withdrawal persist in the confirmed world and chronicle',async()=>{
 const {storage}=await marketSession();
 await commitGameplaySession(storage,usIdentity,applyFaction(archiveFaction),0);
 await commitGameplaySession(storage,usIdentity,{kind:'faction-withdraw',factionId:archiveFaction},1);
 let r;for(let i=2;i<=4;i++)r=await commitGameplaySession(storage,usIdentity,{kind:'rest-time'},i);
 const v=unifiedWorldView(gameplayConfirmedWorld(r.session,usIdentity));
 const row=v.institutions.institutions.find(x=>x.id===archiveFaction);
 assert.equal(row.members.find(x=>x.npcId===usIdentity.heroId).effectiveStatus,'withdrawn');
 assert.equal(v.chronicle.filter(x=>x.category==='institution').length,2);
 const loaded=await inspectGameplaySession(await storage.read(),usIdentity);
 assert.deepEqual(gameplayInstitutionView(loaded.session,usIdentity),gameplayInstitutionView(r.session,usIdentity));
});
test('W08.5 institutions: remote application, invented authority, self-admission and invalid transitions fail atomically',async()=>{
 const {storage}=await marketSession(),raw=await storage.read();
 for(const a of [applyFaction('faction:org-puentes'),{...applyFaction(archiveFaction),authority:'institution'},{kind:'faction-admit',factionId:archiveFaction},{kind:'faction-withdraw',factionId:archiveFaction},{kind:'faction-nominate',factionId:archiveFaction}])await assert.rejects(commitGameplaySession(storage,usIdentity,a,0));
 assert.equal(await storage.read(),raw);
 await commitGameplaySession(storage,usIdentity,applyFaction(archiveFaction),0);const saved=await storage.read();
 await assert.rejects(commitGameplaySession(storage,usIdentity,applyFaction(archiveFaction),1),/solicitud incompatible/);
 assert.equal((await commitGameplaySession(storage,usIdentity,applyFaction(archiveFaction),0)).status,'duplicate');
 assert.equal((await commitGameplaySession(storage,usIdentity,applyFaction('faction:gov-val'),0)).status,'conflict');
 assert.equal(await storage.read(),saved);
});
test('W08.5 institutions: only campaign hero may join through W06 and office advancement remains gated',()=>{
 let s=createFactionMembership(usIdentity.campaignId,0,usIdentity.heroId);
 const e={id:'hero-application',seq:1,tick:15,npcId:usIdentity.heroId,factionId:archiveFaction,kind:'apply',authority:'individual',evidenceId:'verified:hero-application'};
 s=appendMembershipEvent(s,e,0).nextState;
 assert.throws(()=>appendMembershipEvent(s,{...e,id:'foreign',seq:2,tick:30,npcId:'hero:other',evidenceId:'verified:foreign'},1));
 const admission={...e,id:'hero-admission',seq:2,tick:30,kind:'admit',authority:'institution',evidenceId:'verified:hero-admission'};
 assert.throws(()=>appendMembershipEvent(s,{...admission,authority:'individual'},1));
 s=appendMembershipEvent(s,admission,1).nextState;
 assert.equal(membershipView(s,usIdentity.heroId)[0].status,'member');
 assert.throws(()=>membershipView(createFactionMembership(usIdentity.campaignId),usIdentity.heroId));
});
test('W08.5 institutions: recovering prior revision restores affiliation and time jointly',async()=>{
 const {storage}=await marketSession();
 await commitGameplaySession(storage,usIdentity,applyFaction(archiveFaction),0);
 const damaged=JSON.parse(await storage.read());damaged.primary='bad';storage.replace(JSON.stringify(damaged));const raw=await storage.read();
 const recovered=await recoverGameplaySession(storage,usIdentity,0,raw);assert.equal(recovered.status,'committed');
 assert.equal(institutionRow(recovered.session,archiveFaction).membershipStatus,'none');
 assert.equal(gameplayInstitutionView(recovered.session,usIdentity).tick,0);
});

import {gameplayControllerView,executeGameplayCommand} from './gameplay-controller.mjs';
const controllerCommand=(view,action)=>({revision:view.scene.revision,snapshot:view.snapshot,action});
async function controllerView(storage){const r=await gameplayControllerView(storage,usIdentity);assert.equal(r.status,'ready');return r.view;}
test('W08.5 controller: contextual preview offers local choices but no secret data or authority',async()=>{
 const {storage}=await marketSession(),v=await controllerView(storage);
 assert.equal(v.mode,'preview');assert.equal(v.scene.playable,false);
 assert.ok(v.options.some(o=>o.kind==='market-buy'&&o.commodityId==='grain'));
 assert.ok(v.options.some(o=>o.kind==='faction-apply'&&o.factionId===archiveFaction));
 assert.ok(!v.options.some(o=>o.kind==='faction-admit'||o.kind==='resolved-social'));
 assert.ok(v.institutions.every(i=>!Object.hasOwn(i,'members')));
 assert.ok(Object.isFrozen(v.options));assert.equal(v.snapshot.length,64);
 const other=usStorage();await startGameplaySession(other,usIdentity,clockPlace);
 const w=await controllerView(other);assert.equal(w.market,null);assert.ok(!w.options.some(o=>o.kind==='market-buy'));
});
test('W08.5 controller: purchases and institutional applications share one revision and persist across reload',async()=>{
 const {storage}=await marketSession();let v=await controllerView(storage);
 const q=v.options.find(o=>o.kind==='market-buy'&&o.commodityId==='grain');
 assert.equal((await executeGameplayCommand(storage,usIdentity,controllerCommand(v,buyGrain(1,q.unitCopper)))).status,'committed');
 v=await controllerView(storage);assert.equal(v.market.wallet.copper,96);assert.equal(v.scene.revision,1);
 assert.equal((await executeGameplayCommand(storage,usIdentity,controllerCommand(v,applyFaction(archiveFaction)))).status,'committed');
 v=await controllerView(storage);assert.equal(v.scene.revision,2);assert.equal(v.scene.tick,30);
 assert.equal(v.institutions.find(i=>i.id===archiveFaction).membershipStatus,'applicant');
 assert.ok(v.options.some(o=>o.kind==='faction-withdraw'&&o.factionId===archiveFaction));
});
test('W08.5 controller: untrusted effects, nonlocal actions and extra fields never write',async()=>{
 const {storage}=await marketSession(),v=await controllerView(storage),raw=await storage.read();
 for(const a of [{kind:'resolved-social',npcId:'npc:elian',outcome:'help'},{kind:'faction-admit',factionId:archiveFaction},applyFaction('faction:org-puentes'),{kind:'wait-hour',minutes:1},buyGrain(21,4),buyGrain(1,1),{kind:'talk',npcId:'npc:fake'}]){
  assert.equal((await executeGameplayCommand(storage,usIdentity,controllerCommand(v,a))).status,'rejected');
 }
 assert.equal(await storage.read(),raw);
});
test('W08.5 controller: duplicate click and divergent concurrent decisions cannot double commit',async()=>{
 const {storage}=await marketSession(),v=await controllerView(storage);
 const a=controllerCommand(v,{kind:'wait-quarter'}),b=controllerCommand(v,applyFaction(archiveFaction));
 const results=await Promise.all([executeGameplayCommand(storage,usIdentity,a),executeGameplayCommand(storage,usIdentity,b)]);
 assert.deepEqual(results.map(x=>x.status).sort(),['committed','conflict']);
 assert.equal((await executeGameplayCommand(storage,usIdentity,a)).status,'conflict');
 assert.equal((await controllerView(storage)).scene.revision,1);
});
test('W08.5 controller: context follows NPC schedules; talk is time only and does not create social facts',async()=>{
 const {storage}=await openSocialSession(),v=await controllerView(storage);
 assert.ok(v.options.some(o=>o.kind==='talk'&&o.npcId==='npc:elian'));
 const before=await inspectGameplaySession(await storage.read(),usIdentity);
 assert.equal((await executeGameplayCommand(storage,usIdentity,controllerCommand(v,{kind:'talk',npcId:'npc:elian'}))).status,'committed');
 const after=await inspectGameplaySession(await storage.read(),usIdentity);
 assert.deepEqual(gameplaySocialContext(after.session,usIdentity,'npc:elian').relationship,gameplaySocialContext(before.session,usIdentity,'npc:elian').relationship);
 assert.equal((await controllerView(storage)).scene.tick,495);
});
test('W08.5 controller: recovery and missing storage fail closed without automatic writes',async()=>{
 const storage=usStorage();assert.equal((await gameplayControllerView(storage,usIdentity)).status,'absent');
 await startGameplaySession(storage,usIdentity,localMarketPlace);let v=await controllerView(storage);
 await executeGameplayCommand(storage,usIdentity,controllerCommand(v,{kind:'wait-quarter'}));v=await controllerView(storage);
 const damaged=JSON.parse(await storage.read());damaged.primary='bad';storage.replace(JSON.stringify(damaged));
 const raw=await storage.read();
 assert.equal((await gameplayControllerView(storage,usIdentity)).status,'recovery');
 assert.equal((await executeGameplayCommand(storage,usIdentity,controllerCommand(v,{kind:'wait-quarter'}))).status,'recovery');
 assert.equal(await storage.read(),raw);
});
test('W08.5 controller: institutional daily quota is reflected in the available commands',async()=>{
 const {storage}=await marketSession();
 for(let i=0;i<12;i++){
  const v=await controllerView(storage),kind=i%2?'faction-withdraw':'faction-apply';
  assert.equal((await executeGameplayCommand(storage,usIdentity,controllerCommand(v,{kind,factionId:archiveFaction}))).status,'committed');
 }
 const v=await controllerView(storage);assert.ok(!v.options.some(o=>o.kind.startsWith('faction-')));
 assert.ok(v.options.some(o=>o.kind==='wait-hour'));
});

import {canonicalScenario,canonicalScenarioStorageKey,startCanonicalScenario,canonicalScenarioView,executeCanonicalScenario} from './canonical-scenario.mjs';
async function candidateStorage(){
 const storage=usStorage();
 assert.equal((await startCanonicalScenario(storage,usIdentity,canonicalScenario.id)).status,'committed');
 return storage;
}
async function candidateView(storage,identity=usIdentity){
 const r=await canonicalScenarioView(storage,identity);assert.equal(r.status,'ready');return r.view;
}
test('W08.5 scenario: only an explicit canonical local start is allowed, without changing the atlas',async()=>{
 const storage=usStorage();
 assert.equal((await canonicalScenarioView(storage,usIdentity)).status,'absent');
 assert.equal((await startCanonicalScenario(storage,usIdentity,'scenario:unknown')).status,'rejected');
 assert.equal(await storage.read(),null);
 assert.equal((await startCanonicalScenario(storage,usIdentity,canonicalScenario.id)).status,'committed');
 const raw=await storage.read(),v=await candidateView(storage);
 assert.equal(v.mode,'canonical-candidate');assert.equal(v.scene.location.id,localMarketPlace);
 assert.equal(v.scene.location.availability,'planned');assert.equal(v.scene.playable,false);
 assert.deepEqual(v.scenario.routes,['connection:val-villa-vado','connection:val-villa-bosque']);assert.equal(v.travel.routes[0].available,false);assert.equal(v.scenario.status,'candidate');
 assert.ok(v.options.some(o=>o.kind==='market-buy'));
 assert.equal((await startCanonicalScenario(storage,usIdentity,canonicalScenario.id)).status,'occupied');
 assert.equal(await storage.read(),raw);
});
test('W08.5 scenario: isolated campaign storage keys do not depend on hero and reject malformed identities',()=>{
 const key=canonicalScenarioStorageKey(usIdentity);
 assert.ok(key.startsWith('scenario-vado-v1:'));
 assert.equal(canonicalScenarioStorageKey({...usIdentity,heroId:'hero:other'}),key);
 assert.notEqual(canonicalScenarioStorageKey({...usIdentity,campaignId:'campaign:other'}),key);
 assert.throws(()=>canonicalScenarioStorageKey({...usIdentity,heroId:'invalid'}));
 assert.throws(()=>canonicalScenarioStorageKey({...usIdentity,extra:true}));
});
test('W08.5 scenario: a completed purchase and membership request survive a day boundary and reload',async()=>{
 const storage=await candidateStorage();let v=await candidateView(storage);
 const q=v.options.find(o=>o.kind==='market-buy'&&o.commodityId==='grain');
 assert.equal((await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,buyGrain(2,q.unitCopper)))).status,'committed');
 v=await candidateView(storage);
 assert.equal((await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,applyFaction(archiveFaction)))).status,'committed');
 for(let i=0;i<3;i++){
  v=await candidateView(storage);
  assert.equal((await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,{kind:'rest-time'}))).status,'committed');
 }
 v=await candidateView(storage);
 assert.equal(v.scene.worldRevision,1);assert.equal(v.market.wallet.copper,92);assert.equal(v.market.wallet.stock.grain,2);
 assert.equal(v.institutions.find(f=>f.id===archiveFaction).membershipStatus,'applicant');
 assert.deepEqual(await candidateView(storage),v);
});
test('W08.5 scenario: NPC availability changes; structured dialogue is offered but generic talk and unprepared travel stay forbidden',async()=>{
 const storage=await candidateStorage();let v=await candidateView(storage);
 assert.ok(!v.scene.scheduledPeople.some(p=>p.id==='npc:maela'));
 assert.equal((await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,{kind:'rest-time'}))).status,'committed');
 for(let i=0;i<4;i++){v=await candidateView(storage);await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,{kind:'wait-hour'}));}
 v=await candidateView(storage);assert.equal(v.scene.tick,720);assert.ok(v.scene.scheduledPeople.some(p=>p.id==='npc:maela'));
 assert.ok(!v.options.some(o=>o.kind==='talk'||o.kind==='travel'));
 assert.ok(v.options.some(o=>o.kind==='dialogue-choice'&&o.choiceId==='ask-records'));
 const raw=await storage.read();
 for(const a of [{kind:'talk',npcId:'npc:maela'},{kind:'travel',placeId:clockPlace},{kind:'resolved-social',npcId:'npc:maela',outcome:'help'},{kind:'faction-admit',factionId:archiveFaction}]){
  assert.equal((await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,a))).status,'rejected');
 }
 assert.equal(await storage.read(),raw);
});
test('W08.5 scenario: foreign location or hero and corrupt journals do not enable actions',async()=>{
 const foreign=usStorage();await startGameplaySession(foreign,usIdentity,clockPlace);
 assert.equal((await canonicalScenarioView(foreign,usIdentity)).status,'incompatible');
 const storage=await candidateStorage(),v=await candidateView(storage),raw=await storage.read();
 assert.equal((await canonicalScenarioView(storage,{...usIdentity,heroId:'hero:other'})).status,'unrecoverable');
 assert.equal((await executeCanonicalScenario(storage,{...usIdentity,heroId:'hero:other'},controllerCommand(v,{kind:'wait-hour'}))).status,'unrecoverable');
 assert.equal(await storage.read(),raw);
 storage.replace('bad');
 assert.equal((await canonicalScenarioView(storage,usIdentity)).status,'unrecoverable');
 assert.equal((await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,{kind:'wait-hour'}))).status,'unrecoverable');
 assert.equal(await storage.read(),'bad');
});
test('W08.5 scenario: divergent choices remain independent and stale commands cannot replay',async()=>{
 const a=await candidateStorage(),b=await candidateStorage(),av=await candidateView(a),bv=await candidateView(b);
 const q=av.options.find(o=>o.kind==='market-buy'&&o.commodityId==='grain');
 const purchase=controllerCommand(av,buyGrain(1,q.unitCopper));
 assert.equal((await executeCanonicalScenario(a,usIdentity,purchase)).status,'committed');
 assert.equal((await executeCanonicalScenario(b,usIdentity,controllerCommand(bv,applyFaction(archiveFaction)))).status,'committed');
 assert.equal((await executeCanonicalScenario(a,usIdentity,purchase)).status,'conflict');
 const x=await candidateView(a),y=await candidateView(b);
 assert.equal(x.market.wallet.copper,96);assert.equal(y.market.wallet.copper,100);
 assert.equal(x.institutions.find(f=>f.id===archiveFaction).membershipStatus,'none');
 assert.equal(y.institutions.find(f=>f.id===archiveFaction).membershipStatus,'applicant');
});

import {canonicalArchiveInfo,exportCanonicalCampaign,importCanonicalCampaign,recoverCanonicalCampaign} from './canonical-scenario.mjs';
test('W08.5 archive: verified transfer restores economy, membership, time and backup revision',async()=>{
 const source=await candidateStorage();let v=await candidateView(source);const q=v.options.find(o=>o.kind==='market-buy'&&o.commodityId==='grain');
 await executeCanonicalScenario(source,usIdentity,controllerCommand(v,buyGrain(1,q.unitCopper)));v=await candidateView(source);
 await executeCanonicalScenario(source,usIdentity,controllerCommand(v,applyFaction(archiveFaction)));
 const exported=await exportCanonicalCampaign(source,usIdentity);assert.equal(exported.status,'ready');assert.equal(exported.revision,2);
 const info=await canonicalArchiveInfo(exported.raw,usIdentity);assert.equal(info.backupRevision,1);
 const target=usStorage();assert.equal((await importCanonicalCampaign(target,usIdentity,exported.raw,info.token)).status,'committed');
 assert.deepEqual(await candidateView(target),await candidateView(source));
});
test('W08.5 archive: import never overwrites or accepts stale confirmation, foreign identity or damaged primary',async()=>{
 const source=await candidateStorage(),exported=await exportCanonicalCampaign(source,usIdentity),info=await canonicalArchiveInfo(exported.raw,usIdentity);
 const target=usStorage();assert.equal((await importCanonicalCampaign(target,usIdentity,exported.raw,'bad')).status,'rejected');
 assert.equal((await importCanonicalCampaign(target,{...usIdentity,heroId:'hero:other'},exported.raw,info.token)).status,'rejected');
 const damaged=JSON.parse(exported.raw);damaged.primary='bad';
 assert.equal((await importCanonicalCampaign(target,usIdentity,JSON.stringify(damaged),info.token)).status,'rejected');assert.equal(await target.read(),null);
 const before=await source.read();assert.equal((await importCanonicalCampaign(source,usIdentity,exported.raw,info.token)).status,'occupied');assert.equal(await source.read(),before);
});
test('W08.5 archive: recovery is explicit, rolls back all derived facts and rejects a changed snapshot',async()=>{
 const source=await candidateStorage(),v=await candidateView(source);await executeCanonicalScenario(source,usIdentity,controllerCommand(v,applyFaction(archiveFaction)));
 const slots=JSON.parse(await source.read());slots.primary='bad';source.replace(JSON.stringify(slots));
 const raw=await source.read(),info=await canonicalArchiveInfo(raw,usIdentity);assert.equal(info.status,'recovery');assert.equal(info.revision,0);
 assert.equal((await exportCanonicalCampaign(source,usIdentity)).status,'recovery');
 assert.equal((await recoverCanonicalCampaign(source,usIdentity,1,info.token)).status,'conflict');
 assert.equal((await recoverCanonicalCampaign(source,usIdentity,0,'bad')).status,'conflict');assert.equal(await source.read(),raw);
 assert.equal((await recoverCanonicalCampaign(source,usIdentity,0,info.token)).status,'committed');
 const recovered=await candidateView(source);assert.equal(recovered.scene.revision,0);assert.equal(recovered.institutions.find(f=>f.id===archiveFaction).membershipStatus,'none');
 assert.equal((await recoverCanonicalCampaign(source,usIdentity,0,info.token)).status,'not-required');
});
test('W08.5 archive: a valid primary with a broken backup exports without propagating the broken copy',async()=>{
 const source=await candidateStorage(),v=await candidateView(source);await executeCanonicalScenario(source,usIdentity,controllerCommand(v,{kind:'wait-quarter'}));
 const slots=JSON.parse(await source.read());slots.backup='bad';source.replace(JSON.stringify(slots));
 const raw=await source.read(),r=await exportCanonicalCampaign(source,usIdentity);assert.equal(r.status,'ready');assert.equal(JSON.parse(r.raw).backup,null);assert.equal(await source.read(),raw);
});
test('W08.5 archive: concurrent imports into an empty target permit exactly one write',async()=>{
 const source=await candidateStorage(),r=await exportCanonicalCampaign(source,usIdentity),info=await canonicalArchiveInfo(r.raw,usIdentity),target=usStorage();
 const result=await Promise.all([importCanonicalCampaign(target,usIdentity,r.raw,info.token),importCanonicalCampaign(target,usIdentity,r.raw,info.token)]);
 assert.equal(result.filter(x=>x.status==='committed').length,1);assert.ok(result.every(x=>['committed','occupied','conflict'].includes(x.status)));
});


// W08.5 increment 10: use the existing public boundary and actual campaign journal.
const maelaIntent=choiceId=>({kind:'dialogue-choice',npcId:'npc:maela',choiceId});
async function dialogueStep(storage,action){const v=await candidateView(storage);return executeCanonicalScenario(storage,usIdentity,controllerCommand(v,action))}
async function maelaCampaign(){
 const storage=await candidateStorage();
 for(const kind of ['rest-time','wait-hour','wait-hour','wait-hour','wait-hour'])assert.equal((await dialogueStep(storage,{kind})).status,'committed');
 return storage;
}
test('W08.5 dialogue: only Maela local opening, typed intentions and no secret or private relationship fields',async()=>{
 const storage=await candidateStorage(),v=await candidateView(storage),raw=await storage.read();
 assert.equal((await executeCanonicalScenario(storage,usIdentity,controllerCommand(v,maelaIntent('ask-records')))).status,'rejected');
 assert.equal(await storage.read(),raw);
 const open=await maelaCampaign(),view=await candidateView(open),saved=await open.read();
 assert.equal(view.scene.tick,720);
 assert.deepEqual(view.options.filter(x=>x.kind==='dialogue-choice').map(x=>x.choiceId),['ask-records','ask-proof','demand-falsification','threaten']);
 for(const a of [maelaIntent('apologize'),maelaIntent('help'),{...maelaIntent('ask-records'),outcome:'help'},{...maelaIntent('ask-records'),npcId:'npc:taren'}])assert.equal((await dialogueStep(open,a)).status,'rejected');
 assert.equal(await open.read(),saved);
 for(const key of ['unresolvedHarm','"trust"','"affinity"','"fear"','dorso','copia privada'])assert.ok(!JSON.stringify(view).includes(key));
});
test('W08.5 dialogue: ordinary questions and refusal grant no social benefit; public answers use only known canon',async()=>{
 const storage=await maelaCampaign();
 for(const choiceId of ['ask-records','demand-falsification'])assert.equal((await dialogueStep(storage,maelaIntent(choiceId))).status,'committed');
 const v=await candidateView(storage),loaded=await inspectGameplaySession(await storage.read(),usIdentity),ctx=gameplaySocialContext(loaded.session,usIdentity,'npc:maela');
 assert.equal(v.dialogue.length,2);assert.match(v.dialogue[0].reply,/466/);assert.match(v.dialogue[1].reply,/No\./);
 assert.equal(ctx.relationship.trust,0);assert.equal(ctx.relationship.affinity,0);assert.deepEqual(ctx.memory,[]);
 assert.deepEqual(ctx.dialogueMemory.map(x=>x.choiceId),['ask-records','demand-falsification']);
 const raw=await storage.read();assert.equal((await dialogueStep(storage,maelaIntent('ask-records'))).status,'rejected');assert.equal(await storage.read(),raw);
});
test('W08.5 dialogue: divergent threat and apology preserve harm, change later responses and cannot farm affinity',async()=>{
 const a=await maelaCampaign(),b=await maelaCampaign();
 assert.equal((await dialogueStep(a,maelaIntent('threaten'))).status,'committed');
 assert.equal((await dialogueStep(a,maelaIntent('apologize'))).status,'committed');
 assert.equal((await dialogueStep(a,maelaIntent('ask-proof'))).status,'committed');
 assert.equal((await dialogueStep(b,maelaIntent('ask-proof'))).status,'committed');
 const av=await candidateView(a),bv=await candidateView(b);
 assert.match(av.dialogue.at(-1).reply,/No te debo/);assert.match(bv.dialogue.at(-1).reply,/Fechas/);
 const l=await inspectGameplaySession(await a.read(),usIdentity),c=gameplaySocialContext(l.session,usIdentity,'npc:maela');
 assert.equal(c.relationship.trust,-14);assert.equal(c.relationship.affinity,-8);assert.equal(c.relationship.unresolvedHarm,1);assert.equal(c.relationship.fear,25);
 const raw=await a.read();assert.equal((await dialogueStep(a,maelaIntent('apologize'))).status,'rejected');assert.equal((await dialogueStep(a,maelaIntent('threaten'))).status,'rejected');assert.equal(await a.read(),raw);
 await assert.rejects(commitGameplaySession(a,usIdentity,maelaIntent('apologize'),l.session.revision),/repetida/);
 assert.equal(await a.read(),raw);
});
test('W08.5 dialogue: CAS prevents divergent duplicate choices and closing time removes options',async()=>{
 const storage=await maelaCampaign(),v=await candidateView(storage);
 const results=await Promise.all(['ask-proof','threaten'].map(x=>executeCanonicalScenario(storage,usIdentity,controllerCommand(v,maelaIntent(x)))));
 assert.deepEqual(results.map(x=>x.status).sort(),['committed','conflict']);
 assert.equal((await candidateView(storage)).dialogue.length,1);
 for(let i=0;i<3;i++)assert.equal((await dialogueStep(storage,{kind:'wait-hour'})).status,'committed');
 const after=await candidateView(storage);assert.equal(after.scene.tick,915);assert.ok(!after.options.some(x=>x.kind==='dialogue-choice'));
 assert.equal(after.dialogue.length,1);
});
test('W08.5 dialogue: transfer and recovery reproduce choices, responses and relationship atomically',async()=>{
 const source=await maelaCampaign();await dialogueStep(source,maelaIntent('threaten'));await dialogueStep(source,maelaIntent('apologize'));
 const ex=await exportCanonicalCampaign(source,usIdentity),info=await canonicalArchiveInfo(ex.raw,usIdentity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,usIdentity,ex.raw,info.token)).status,'committed');
 assert.deepEqual(await candidateView(source),await candidateView(target));
 const slots=JSON.parse(await target.read());slots.primary='bad';target.replace(JSON.stringify(slots));
 const rec=await canonicalArchiveInfo(await target.read(),usIdentity);
 assert.equal((await recoverCanonicalCampaign(target,usIdentity,rec.revision,rec.token)).status,'committed');
 const view=await candidateView(target);assert.equal(view.dialogue.length,1);assert.equal(view.dialogue[0].choiceId,'threaten');assert.ok(view.options.some(x=>x.choiceId==='apologize'));
 const loaded=await inspectGameplaySession(await target.read(),usIdentity);
 assert.equal(gameplaySocialContext(loaded.session,usIdentity,'npc:maela').relationship.trust,-15);
});
test('W08.5 dialogue: social facts reach unified world once, ordinary conversation stays local',async()=>{
 const storage=await maelaCampaign();await dialogueStep(storage,maelaIntent('ask-proof'));await dialogueStep(storage,maelaIntent('threaten'));await dialogueStep(storage,maelaIntent('apologize'));
 for(let i=0;i<2;i++)assert.equal((await dialogueStep(storage,{kind:'rest-time'})).status,'committed');
 const loaded=await inspectGameplaySession(await storage.read(),usIdentity),world=gameplayConfirmedWorld(loaded.session,usIdentity),v=unifiedWorldView(world);
 assert.equal(world.revision,1);assert.equal(v.chronicle.filter(x=>x.category==='social').length,2);
 const rel=v.living.heroRelationships.find(x=>x.observerId==='npc:maela');assert.equal(rel.unresolvedHarm,1);assert.equal(rel.trust,-14);
 assert.equal(v.living.heroRelationships.find(x=>x.observerId==='npc:taren').trust,0);
 assert.ok(v.chronicle.filter(x=>x.category==='social').every(x=>x.knownBy.length===1&&x.knownBy[0]==='npc:maela'));
});


// W08.5 increment 11: documentary evidence is derived from settled journal actions.
async function socialReceiptBuy(storage){
 const v=await candidateView(storage),q=v.options.find(x=>x.kind==='market-buy'&&x.commodityId==='grain');
 return executeCanonicalScenario(storage,usIdentity,controllerCommand(v,buyGrain(1,q.unitCopper)));
}
async function maelaPledge(){
 const s=await maelaCampaign();
 for(const id of ['ask-proof','pledge-receipt'])assert.equal((await dialogueStep(s,maelaIntent(id))).status,'committed');
 return s;
}
async function maelaRetraction(){
 const s=await maelaCampaign();
 for(const id of ['threaten','apologize','file-retraction'])assert.equal((await dialogueStep(s,maelaIntent(id))).status,'committed');
 return s;
}
async function maelaNextDay(s){for(let i=0;i<3;i++)assert.equal((await dialogueStep(s,{kind:'rest-time'})).status,'committed')}
async function maelaSocial(s){const r=await inspectGameplaySession(await s.read(),usIdentity);assert.equal(r.status,'ready');return gameplaySocialContext(r.session,usIdentity,'npc:maela')}
test('W08.5 verified social: earlier receipts, unsupported claims and pledging alone cannot grant trust',async()=>{
 const s=await maelaCampaign();assert.equal((await socialReceiptBuy(s)).status,'committed');
 assert.equal((await dialogueStep(s,maelaIntent('pledge-receipt'))).status,'rejected');
 await dialogueStep(s,maelaIntent('ask-proof'));await dialogueStep(s,maelaIntent('pledge-receipt'));
 const v=await candidateView(s),raw=await s.read();assert.deepEqual(v.commitments,[{kind:'receipt',status:'awaiting-purchase'}]);assert.equal((await maelaSocial(s)).relationship.trust,0);
 for(const a of [maelaIntent('submit-receipt'),{...maelaIntent('submit-receipt'),evidenceId:'fake'},{kind:'resolved-social',npcId:'npc:maela',outcome:'keptPromise'}])assert.equal((await dialogueStep(s,a)).status,'rejected');
 await assert.rejects(commitGameplaySession(s,usIdentity,maelaIntent('submit-receipt'),v.scene.revision),/incompatible/);
 assert.equal(await s.read(),raw);
});
test('W08.5 verified social: only a new settled purchase permits one promise completion with no currency reward',async()=>{
 const s=await maelaPledge(),before=await candidateView(s);
 await assert.rejects(commitGameplaySession(s,usIdentity,buyGrain(1,1),before.scene.revision));assert.deepEqual(await candidateView(s),before);
 assert.equal((await socialReceiptBuy(s)).status,'committed');const purchased=await candidateView(s);
 assert.equal(purchased.market.wallet.stock.grain,1);assert.equal(purchased.market.wallet.copper,96);assert.equal(purchased.commitments[0].status,'ready');
 assert.equal((await dialogueStep(s,maelaIntent('submit-receipt'))).status,'committed');
 const v=await candidateView(s),c=await maelaSocial(s);
 assert.deepEqual(v.market.wallet,purchased.market.wallet);assert.equal(v.commitments[0].status,'fulfilled');assert.equal(c.relationship.trust,15);assert.equal(c.relationship.affinity,8);assert.deepEqual(c.memory.map(x=>x.kind),['keptPromise']);
 const raw=await s.read();assert.equal((await dialogueStep(s,maelaIntent('submit-receipt'))).status,'rejected');assert.equal((await dialogueStep(s,maelaIntent('pledge-receipt'))).status,'rejected');assert.equal(await s.read(),raw);
});
test('W08.5 verified social: threat and apology do not repair harm; written withdrawal needs a later review',async()=>{
 const s=await maelaCampaign();assert.equal((await dialogueStep(s,maelaIntent('file-retraction'))).status,'rejected');
 await dialogueStep(s,maelaIntent('threaten'));assert.equal((await dialogueStep(s,maelaIntent('file-retraction'))).status,'rejected');
 await dialogueStep(s,maelaIntent('apologize'));assert.equal((await dialogueStep(s,maelaIntent('file-retraction'))).status,'committed');
 let v=await candidateView(s),raw=await s.read();assert.equal(v.commitments[0].status,'awaiting-review');assert.equal((await maelaSocial(s)).relationship.unresolvedHarm,1);
 assert.equal((await dialogueStep(s,maelaIntent('review-retraction'))).status,'rejected');assert.equal(await s.read(),raw);
 await maelaNextDay(s);v=await candidateView(s);assert.equal(v.commitments[0].status,'ready');assert.equal((await maelaSocial(s)).relationship.unresolvedHarm,1);
 assert.equal((await dialogueStep(s,maelaIntent('review-retraction'))).status,'committed');
 const c=await maelaSocial(s);assert.equal(c.relationship.unresolvedHarm,0);assert.equal(c.relationship.trust,-2);assert.equal(c.relationship.fear,20);assert.notEqual(c.relationship.stance,'friendly');
 assert.equal((await candidateView(s)).commitments[0].status,'reviewed');assert.equal((await dialogueStep(s,maelaIntent('review-retraction'))).status,'rejected');
});
test('W08.5 verified social: guarded Maela will not accept a receipt while the prior threat remains unresolved',async()=>{
 const s=await maelaPledge();await socialReceiptBuy(s);await dialogueStep(s,maelaIntent('threaten'));await dialogueStep(s,maelaIntent('apologize'));
 assert.equal((await dialogueStep(s,maelaIntent('submit-receipt'))).status,'rejected');assert.equal((await maelaSocial(s)).relationship.unresolvedHarm,1);
 assert.equal((await dialogueStep(s,maelaIntent('file-retraction'))).status,'committed');await maelaNextDay(s);
 assert.equal((await dialogueStep(s,maelaIntent('review-retraction'))).status,'committed');
 assert.equal((await dialogueStep(s,maelaIntent('submit-receipt'))).status,'committed');assert.equal((await maelaSocial(s)).relationship.trust,13);
});
test('W08.5 verified social: concurrent submission is atomic and transfer and recovery preserve evidence state',async()=>{
 const s=await maelaPledge();await socialReceiptBuy(s);const v=await candidateView(s),cmd=controllerCommand(v,maelaIntent('submit-receipt'));
 const rr=await Promise.all([executeCanonicalScenario(s,usIdentity,cmd),executeCanonicalScenario(s,usIdentity,cmd)]);
 assert.deepEqual(rr.map(r=>r.status).sort(),['committed','conflict']);
 const ex=await exportCanonicalCampaign(s,usIdentity),info=await canonicalArchiveInfo(ex.raw,usIdentity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,usIdentity,ex.raw,info.token)).status,'committed');assert.deepEqual(await candidateView(target),await candidateView(s));
 const slots=JSON.parse(await target.read());slots.primary='bad';target.replace(JSON.stringify(slots));const rec=await canonicalArchiveInfo(await target.read(),usIdentity);
 assert.equal((await recoverCanonicalCampaign(target,usIdentity,rec.revision,rec.token)).status,'committed');assert.equal((await candidateView(target)).commitments[0].status,'ready');assert.equal((await maelaSocial(target)).relationship.trust,0);
 assert.equal((await dialogueStep(target,maelaIntent('submit-receipt'))).status,'committed');assert.equal((await maelaSocial(target)).relationship.trust,15);
});
test('W08.5 verified social: prior-day evidence reaches the unified world once, not a second authority',async()=>{
 const s=await maelaRetraction();await maelaNextDay(s);await dialogueStep(s,maelaIntent('review-retraction'));await maelaNextDay(s);
 const r=await inspectGameplaySession(await s.read(),usIdentity),w=gameplayConfirmedWorld(r.session,usIdentity),v=unifiedWorldView(w);
 assert.equal(w.revision,2);assert.equal(v.chronicle.filter(x=>x.category==='social').length,3);
 const rel=v.living.heroRelationships.find(x=>x.observerId==='npc:maela');assert.equal(rel.unresolvedHarm,0);assert.equal(rel.trust,-2);
 assert.equal(v.living.heroRelationships.find(x=>x.observerId==='npc:taren').trust,0);
});

test('W08.5 verified social: economic receipt and social recognition use distinct proof IDs at daily closure',async()=>{
 const s=await maelaPledge();await socialReceiptBuy(s);await dialogueStep(s,maelaIntent('submit-receipt'));await maelaNextDay(s);
 const r=await inspectGameplaySession(await s.read(),usIdentity);assert.equal(r.status,'ready');
 const w=gameplayConfirmedWorld(r.session,usIdentity),v=unifiedWorldView(w);
 assert.equal(w.revision,1);
 const social=v.chronicle.filter(x=>x.category==='social'),commerce=v.chronicle.filter(x=>x.category==='commerce'&&x.kind==='player-purchase');
 assert.equal(social.length,1);assert.equal(commerce.length,1);assert.notEqual(social[0].id,commerce[0].id);
 assert.equal(v.living.heroRelationships.find(x=>x.observerId==='npc:maela').trust,15);
 assert.equal((await candidateView(s)).commitments[0].status,'fulfilled');
});

// W08.5 increment 12: finite local sell-back, preserving the existing ledger and journal.
const saleGrain=(quantity=1,minUnitCopper=1)=>({kind:'market-sell',commodityId:'grain',quantity,minUnitCopper});
async function sellLocalGrain(storage,quantity=1){
 const v=await candidateView(storage),q=v.options.find(x=>x.kind==='market-sell'&&x.commodityId==='grain');
 assert.ok(q);return executeCanonicalScenario(storage,usIdentity,controllerCommand(v,saleGrain(quantity,q.unitCopper)));
}
test('W08.5 sales: atomic exchange conserves money and goods, requires existing hero and actual market cash',()=>{
 const s=econStart(),buy={sellerId:'market:val',buyerId:'hero:test',placeId:'place:vado-albor',commodityId:'grain',quantity:2,unitCopper:4};
 const sell={sellerId:buy.buyerId,buyerId:buy.sellerId,placeId:buy.placeId,commodityId:'grain',quantity:1,unitCopper:2};
 assert.throws(()=>econStep(s,'player-sale',sell));
 const n=econStep(s,'player-trade',buy),a=econStep(n,'player-sale',sell),before=econView(n),after=econView(a);
 assert.equal(after.totalCopper,before.totalCopper);assert.deepEqual(after.totalStock,before.totalStock);
 assert.equal(econAccount(a,'hero:test').copper,94);assert.equal(econAccount(a,'hero:test').stock.grain,1);assert.equal(econAccount(a,'market:val').stock.grain,59);
 for(const patch of [{quantity:3},{sellerId:'hero:other'},{buyerId:'market:khar'},{buyerId:'reserve:val'},{placeId:'place:kar-drum'},{unitCopper:0}])assert.throws(()=>econStep(n,'player-sale',{...sell,...patch}));
 const drained=econStep(n,'trade',{sellerId:'reserve:val',buyerId:'market:val',commodityId:'wood',quantity:1,unitCopper:2008});
 assert.equal(econAccount(drained,'market:val').copper,0);assert.throws(()=>econStep(drained,'player-sale',sell),/venta sin respaldo/);
});
test('W08.5 sales: bid is below minimum retail ask, capacity uses market cash and sales do not increase demand',()=>{
 let s=marketStart();const p={marketId:'market:val',heroId:'hero:test',placeId:'place:vado-albor',commodityId:'grain',quantity:2,maxUnitCopper:4};
 s=marketStep(s,'player-purchase',p);
 const before=marketQuote(s,'market:val','grain',2),sale={marketId:p.marketId,heroId:p.heroId,placeId:p.placeId,commodityId:p.commodityId,quantity:1,minUnitCopper:before.sellUnitCopper};
 assert.ok(before.sellUnitCopper<4);assert.throws(()=>marketStep(s,'player-sale',{...sale,minUnitCopper:before.sellUnitCopper+1}));
 const n=marketStep(s,'player-sale',sale),after=marketQuote(n,'market:val','grain',2);
 assert.equal(after.demand,before.demand);assert.equal(after.stock,before.stock+1);
 assert.equal(dynamicMarketView(n,2).receipts.at(-1).sellerId,p.heroId);
 for(const q of dynamicMarketView(n,2).quotes){const good=commodities.find(x=>x.id===q.commodityId);assert.ok(q.sellUnitCopper<Math.ceil(good.baseCopper/2));assert.ok(q.saleCapacity>=0)}
 const cash=dynamicMarketView(n,2).economy.accounts.find(x=>x.id==='market:val').copper;
 assert.equal(after.saleCapacity,Math.min(1000000-after.stock,Math.floor(cash/after.sellUnitCopper)));
});
test('W08.5 sales: local options reject empty inventory, invented price, extra fields and excess quantity',async()=>{
 const s=await candidateStorage(),v=await candidateView(s),raw=await s.read();
 assert.ok(!v.options.some(x=>x.kind==='market-sell'));assert.equal((await dialogueStep(s,saleGrain())).status,'rejected');assert.equal(await s.read(),raw);
 assert.equal((await socialReceiptBuy(s)).status,'committed');
 const w=await candidateView(s),o=w.options.find(x=>x.kind==='market-sell'&&x.commodityId==='grain'),saved=await s.read();
 assert.equal(o.maxQuantity,1);assert.equal(o.unitCopper,w.market.quotes.find(x=>x.commodityId==='grain').sellUnitCopper);
 for(const a of [saleGrain(2,o.unitCopper),saleGrain(1,o.unitCopper+1),{...saleGrain(1,o.unitCopper),heroId:'hero:other'},saleGrain(0,o.unitCopper)])assert.equal((await dialogueStep(s,a)).status,'rejected');
 assert.equal(await s.read(),saved);assert.equal((await sellLocalGrain(s)).status,'committed');
 const x=await candidateView(s);assert.equal(x.market.wallet.copper,96+o.unitCopper);assert.equal(x.market.wallet.stock.grain,0);assert.equal(x.market.saleReceipts.length,1);assert.equal(x.market.receipts.length,1);
});
test('W08.5 sales: repeated local buy and sell cycles lose copper, stale requests cannot settle twice',async()=>{
 const s=await candidateStorage();let previous=100;
 for(let i=0;i<3;i++){
  assert.equal((await socialReceiptBuy(s)).status,'committed');
  const v=await candidateView(s),q=v.options.find(x=>x.kind==='market-sell'&&x.commodityId==='grain'),cmd=controllerCommand(v,saleGrain(1,q.unitCopper));
  const rr=await Promise.all([executeCanonicalScenario(s,usIdentity,cmd),executeCanonicalScenario(s,usIdentity,cmd)]);
  assert.deepEqual(rr.map(x=>x.status).sort(),['committed','conflict']);
  const w=await candidateView(s);assert.ok(w.market.wallet.copper<previous);previous=w.market.wallet.copper;assert.equal(w.market.wallet.stock.grain,0);
 }
});
test('W08.5 sales: transfer and recovery preserve both ledger directions without changing archive format',async()=>{
 const s=await candidateStorage();await socialReceiptBuy(s);await sellLocalGrain(s);
 const ex=await exportCanonicalCampaign(s,usIdentity),info=await canonicalArchiveInfo(ex.raw,usIdentity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,usIdentity,ex.raw,info.token)).status,'committed');assert.deepEqual(await candidateView(target),await candidateView(s));
 const slots=JSON.parse(await target.read());slots.primary='bad';target.replace(JSON.stringify(slots));const rec=await canonicalArchiveInfo(await target.read(),usIdentity);
 assert.equal((await recoverCanonicalCampaign(target,usIdentity,rec.revision,rec.token)).status,'committed');
 const v=await candidateView(target);assert.equal(v.market.wallet.copper,96);assert.equal(v.market.wallet.stock.grain,1);assert.equal(v.market.saleReceipts.length,0);
});
test('W08.5 sales: day ordering survives world closure and a sale cannot count as new purchase proof',async()=>{
 const s=await maelaCampaign();await socialReceiptBuy(s);await dialogueStep(s,maelaIntent('ask-proof'));await dialogueStep(s,maelaIntent('pledge-receipt'));await sellLocalGrain(s);
 assert.equal((await candidateView(s)).commitments[0].status,'awaiting-purchase');assert.equal((await dialogueStep(s,maelaIntent('submit-receipt'))).status,'rejected');
 await socialReceiptBuy(s);await sellLocalGrain(s);assert.equal((await dialogueStep(s,maelaIntent('submit-receipt'))).status,'committed');
 await dialogueStep(s,{kind:'rest-time'});await dialogueStep(s,{kind:'rest-time'});
 const r=await inspectGameplaySession(await s.read(),usIdentity);assert.equal(r.status,'ready');const w=gameplayConfirmedWorld(r.session,usIdentity),v=unifiedWorldView(w);
 assert.equal(w.revision,1);assert.equal(v.chronicle.filter(x=>x.kind==='player-purchase').length,2);assert.equal(v.chronicle.filter(x=>x.kind==='player-sale').length,2);
 assert.equal(v.chronicle.filter(x=>x.category==='social').length,1);assert.equal(v.living.heroRelationships.find(x=>x.observerId==='npc:maela').trust,15);
 assert.equal((await candidateView(s)).market.wallet.stock.grain,0);
});

 // W08.5 increment 13: one candidate road, no atlas-wide activation or new save schema.
const travelIntent=(toId,connectionId='connection:val-villa-vado')=>({kind:'travel',connectionId,toId});
const travelVilla='place:valdoria-villa';
async function provisionTravel(s){
 const initial=await candidateView(s),r=initial.travel.routes[0];
 for(const commodityId of ['grain','water']){
  const v=await candidateView(s),q=v.options.find(x=>x.kind==='market-buy'&&x.commodityId===commodityId);
  assert.ok(q&&q.maxQuantity>=r.requiredSupplies[commodityId]);
  assert.equal((await dialogueStep(s,{kind:'market-buy',commodityId,quantity:r.requiredSupplies[commodityId],maxUnitCopper:q.unitCopper})).status,'committed');
 }
 return candidateView(s);
}
test('W08.5 travel: canonical direction, real provisions, exact fields and restricted destinations',async()=>{
 const s=await candidateStorage(),v=await candidateView(s),raw=await s.read(),r=v.travel.routes[0];
 const planned=freightPreview(localMarketPlace,travelVilla,{modes:['foot']});
 assert.equal(r.minutes,planned.durationHours*60);assert.equal(r.distanceKm,planned.distanceKm);assert.equal(r.mode,'foot');
 assert.equal(r.reason,'supplies');assert.equal((await dialogueStep(s,travelIntent(travelVilla))).status,'rejected');assert.equal(await s.read(),raw);
 await assert.rejects(commitGameplaySession(s,usIdentity,{...travelIntent(travelVilla),kind:'travel-funded'},0),/provisiones/);assert.equal(await s.read(),raw);
 const p=await provisionTravel(s),saved=await s.read();
 assert.ok(p.travel.routes[0].available);
 for(const a of [{...travelIntent(travelVilla),minutes:1},{...travelIntent(travelVilla),connectionId:'connection:val-vado-sauce'},travelIntent('place:puerto-sauce'),travelIntent(localMarketPlace)])
  assert.equal((await dialogueStep(s,a)).status,'rejected');
 assert.equal(await s.read(),saved);
 // Selling one required unit removes permission; the journal, not a UI flag, authorizes travel.
 const q=p.options.find(x=>x.kind==='market-sell'&&x.commodityId==='grain');
 assert.equal((await dialogueStep(s,{kind:'market-sell',commodityId:'grain',quantity:1,minUnitCopper:q.unitCopper})).status,'committed');
 assert.equal((await candidateView(s)).travel.routes[0].available,false);
});
test('W08.5 travel: arrival derives from the journal, closes elapsed days and preserves wallet, history and identity',async()=>{
 const s=await candidateStorage(),p=await provisionTravel(s),r=p.travel.routes[0];
 assert.equal((await dialogueStep(s,{kind:'faction-apply',factionId:archiveFaction})).status,'committed');
 const before=await candidateView(s),cmd=controllerCommand(before,travelIntent(travelVilla));
 assert.equal((await executeCanonicalScenario(s,usIdentity,cmd)).status,'committed');
 const after=await candidateView(s);
 assert.equal(after.scene.originId,localMarketPlace);assert.equal(after.scene.location.id,travelVilla);
 assert.equal(after.scene.tick,before.scene.tick+r.minutes);assert.equal(after.scene.worldRevision,Math.floor(after.scene.tick/1440));
 assert.equal(after.market,null);assert.equal(after.wallet.copper,before.wallet.copper);
 assert.equal(after.wallet.stock.grain,before.wallet.stock.grain-r.supplies.grain);assert.equal(after.wallet.stock.water,before.wallet.stock.water-r.supplies.water);
 assert.deepEqual(after.travel.history[0].consumed,r.supplies);
 assert.ok(!after.options.some(o=>o.kind==='market-buy'||o.kind==='market-sell'||o.npcId==='npc:maela'));
 assert.equal(after.travel.history.length,1);assert.equal(after.travel.history[0].departedAt,before.scene.tick);assert.equal(after.travel.history[0].arrivedAt,after.scene.tick);
 assert.equal((await executeCanonicalScenario(s,usIdentity,cmd)).status,'conflict');
 const loaded=await inspectGameplaySession(await s.read(),usIdentity);
 assert.equal(loaded.session.locationId,localMarketPlace);assert.equal(castCanon.routes.length,0);
 assert.equal((await dialogueStep(s,travelIntent(localMarketPlace))).status,'committed');
 const returned=await candidateView(s);assert.equal(returned.scene.location.id,localMarketPlace);assert.equal(returned.wallet.copper,before.wallet.copper);
 assert.equal(returned.wallet.stock.grain,0);assert.equal(returned.wallet.stock.water,0);
 assert.equal(returned.travel.history.length,2);assert.equal(returned.institutions.find(x=>x.id===archiveFaction).membershipStatus,'applicant');
 assert.equal(returned.travel.routes[0].reason,'supplies');assert.equal((await dialogueStep(s,travelIntent(travelVilla))).status,'rejected');
});
test('W08.5 travel: exported journal replays arrival and explicit recovery restores departure location',async()=>{
 const s=await candidateStorage();await provisionTravel(s);const before=await candidateView(s);
 assert.equal((await dialogueStep(s,travelIntent(travelVilla))).status,'committed');
 const ex=await exportCanonicalCampaign(s,usIdentity),info=await canonicalArchiveInfo(ex.raw,usIdentity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,usIdentity,ex.raw,info.token)).status,'committed');
 const arrived=await candidateView(target);assert.equal(arrived.scene.location.id,travelVilla);assert.equal(arrived.wallet.copper,before.wallet.copper);
 assert.equal(arrived.wallet.stock.grain,before.wallet.stock.grain-before.travel.routes[0].supplies.grain);assert.equal(arrived.wallet.stock.water,before.wallet.stock.water-before.travel.routes[0].supplies.water);
 const slots=JSON.parse(await target.read());slots.primary='bad';target.replace(JSON.stringify(slots));const rec=await canonicalArchiveInfo(await target.read(),usIdentity);
 assert.equal((await recoverCanonicalCampaign(target,usIdentity,rec.revision,rec.token)).status,'committed');
 const restored=await candidateView(target);assert.equal(restored.scene.location.id,localMarketPlace);assert.equal(restored.scene.tick,before.scene.tick);assert.equal(restored.travel.history.length,0);assert.deepEqual(restored.wallet,before.wallet);
});

// Regression: incremental market derivation is a disposable projection, never a second ledger.
test('W08.5 market replay: owned snapshots, cold restore, branches and invalid events preserve identical results',()=>{
 const base=marketStart();let hot=base;
 for(let i=0;i<24;i++)hot=marketResource(hot,'consume',{accountId:'reserve:val',commodityId:'grain',quantity:1});
 const raw=JSON.parse(JSON.stringify(hot)),tick=hot.events.at(-1).tick;
 assert.deepEqual(dynamicMarketView(hot,tick),dynamicMarketView(raw,tick));
 const sibling=marketResource(hot,'consume',{accountId:'reserve:val',commodityId:'water',quantity:1});
 const other=marketResource(raw,'consume',{accountId:'reserve:val',commodityId:'wood',quantity:1});
 assert.deepEqual(dynamicMarketView(sibling,sibling.events.at(-1).tick),dynamicMarketView(JSON.parse(JSON.stringify(sibling)),sibling.events.at(-1).tick));
 assert.deepEqual(dynamicMarketView(other,other.events.at(-1).tick),dynamicMarketView(JSON.parse(JSON.stringify(other)),other.events.at(-1).tick));
 assert.deepEqual(dynamicMarketView(hot,tick),dynamicMarketView(raw,tick));
 assert.throws(()=>marketResource(hot,'produce',{accountId:'reserve:val',commodityId:'grain',quantity:1}));
 const tampered=JSON.parse(JSON.stringify(hot));tampered.events[0].payload.payload.quantity=-1;
 assert.throws(()=>dynamicMarketView(tampered,tick));
 const shallow=Object.freeze(tampered);assert.throws(()=>dynamicMarketView(shallow,tick));
 assert.deepEqual(dynamicMarketView(hot,tick),dynamicMarketView(raw,tick));
 assert.equal(dynamicMarketView(base,0).economy.shortages.length,0);
});

// W08.5 increment 14: exact atomic consumption, no monetary charge or historical rewrite.
test('W08.5 provisions: W07 consumes both goods atomically and rejects missing stock, foreign hero and repeated evidence',()=>{
 let s=econStart();const buy={sellerId:'market:val',buyerId:'hero:test',placeId:'place:vado-albor',quantity:4,unitCopper:4};
 s=econStep(s,'player-trade',{...buy,commodityId:'grain'});s=econStep(s,'player-trade',{...buy,commodityId:'water'});
 const p={heroId:'hero:test',grain:2,water:3},e=econEvent(s,'player-provisions',p),before=econView(s);
 const n=appendEconomicEvent(s,e,s.revision).nextState,after=econView(n);
 assert.equal(after.totalCopper,before.totalCopper);assert.equal(after.totalStock.grain,before.totalStock.grain-2);assert.equal(after.totalStock.water,before.totalStock.water-3);
 assert.equal(econAccount(n,'hero:test').stock.grain,2);assert.equal(econAccount(n,'hero:test').stock.water,1);
 for(const patch of [{heroId:'hero:other'},{grain:5},{water:5},{water:0},{grain:-1},{costCopper:10}])assert.throws(()=>econStep(s,'player-provisions',{...p,...patch}));
 assert.equal(appendEconomicEvent(n,e,s.revision).outcome,'duplicate');assert.throws(()=>econStep(n,'player-provisions',p,{evidenceId:e.evidenceId}));
 assert.deepEqual(econView(s),before);assert.deepEqual(econView(restoreEconomy(JSON.parse(JSON.stringify(n)))),after);
});
test('W08.5 provisions: legacy travel journal stays reservation-only; new legacy writes are blocked',async()=>{
 const s=await candidateStorage();await provisionTravel(s);
 const ready=await candidateView(s),raw=await s.read(),loaded=await inspectGameplaySession(raw,usIdentity);
 const action=travelIntent(travelVilla);
 await assert.rejects(commitGameplaySession(s,usIdentity,action,loaded.session.revision),/histórico/);
 assert.equal(await s.read(),raw);
 const legacyUnits=Math.ceil(ready.travel.routes[0].minutes/1440);
 assert.ok(ready.wallet.stock.grain>=legacyUnits&&ready.wallet.stock.water>=legacyUnits);
 const old={...loaded.session,revision:loaded.session.revision+1,actions:[...loaded.session.actions,action]};
 const payload=JSON.stringify(old),checksum=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload))),b=>b.toString(16).padStart(2,'0')).join('');
 const slots=JSON.parse(raw);slots.backup=slots.primary;slots.primary=JSON.stringify({payload,checksum});
 const historic=JSON.stringify(slots),info=await canonicalArchiveInfo(historic,usIdentity),target=usStorage();assert.equal(info.status,'ready');
 assert.equal((await importCanonicalCampaign(target,usIdentity,historic,info.token)).status,'committed');
 const arrived=await candidateView(target);assert.deepEqual(arrived.wallet,ready.wallet);assert.deepEqual(arrived.travel.history[0].consumed,{grain:0,water:0});
 assert.equal((await dialogueStep(target,travelIntent(localMarketPlace))).status,'committed');
 const returned=await candidateView(target);assert.equal(returned.wallet.stock.grain,ready.wallet.stock.grain-arrived.travel.routes[0].supplies.grain);
});
test('W08.5 provisions: one-way stock is insufficient without the return reserve and cannot be bypassed by crafted commands',async()=>{
 const s=await candidateStorage(),initial=await candidateView(s),r=initial.travel.routes[0];
 for(const commodityId of ['grain','water']){
  const v=await candidateView(s),q=v.options.find(x=>x.kind==='market-buy'&&x.commodityId===commodityId);
  assert.equal((await dialogueStep(s,{kind:'market-buy',commodityId,quantity:r.supplies[commodityId],maxUnitCopper:q.unitCopper})).status,'committed');
 }
 const before=await candidateView(s),raw=await s.read();assert.equal(before.travel.routes[0].reason,'supplies');
 assert.equal((await dialogueStep(s,travelIntent(travelVilla))).status,'rejected');
 await assert.rejects(commitGameplaySession(s,usIdentity,{...travelIntent(travelVilla),kind:'travel-funded'},before.scene.revision),/provisiones/);
 assert.equal(await s.read(),raw);
});

// W08.5 increment 15: a real second finite market, one wallet, no new genesis money.
test('W08.5 market arrival: finite subdivision conserves wealth and forbids remote commerce, repeat arrival and foreign heroes',()=>{
 const initial=econStart(),buy={sellerId:'market:val',buyerId:'hero:test',placeId:'place:vado-albor',commodityId:'grain',quantity:2,unitCopper:4};
 const s=econStep(initial,'player-trade',buy),before=econView(s),p={heroId:'hero:test',fromId:'place:vado-albor',toId:'place:valdoria-villa'};
 const villageBuy={...buy,sellerId:'market:val-villa',placeId:p.toId};
 assert.throws(()=>econStep(s,'player-trade',villageBuy));
 for(const patch of [{heroId:'hero:other'},{toId:'place:kar-drum'},{fromId:p.toId}])assert.throws(()=>econStep(s,'player-market-arrival',{...p,...patch}));
 const n=econStep(s,'player-market-arrival',p),after=econView(n);
 assert.equal(after.totalCopper,before.totalCopper);assert.deepEqual(after.totalStock,before.totalStock);
 const stall=econAccount(n,'market:val-villa');assert.equal(stall.copper,200);assert.ok(stall.stock.grain>0);
 assert.equal(econAccount(n,'hero:test').placeId,p.toId);assert.deepEqual(econAccount(n,'hero:test').stock,econAccount(s,'hero:test').stock);
 assert.throws(()=>econStep(n,'player-market-arrival',p));assert.throws(()=>econStep(n,'player-trade',buy));
 assert.throws(()=>econStep(n,'produce',{accountId:stall.id,commodityId:'grain',quantity:1}));
 const b=econStep(n,'player-trade',{...villageBuy,quantity:1}),sold=econStep(b,'player-sale',{sellerId:'hero:test',buyerId:stall.id,placeId:p.toId,commodityId:'grain',quantity:1,unitCopper:2});
 const back=econStep(sold,'player-market-arrival',{...p,fromId:p.toId,toId:p.fromId});
 assert.equal(econAccount(back,'hero:test').placeId,p.fromId);assert.equal(econAccount(back,'hero:test').copper,econAccount(s,'hero:test').copper-2);
 assert.equal(econView(back).totalCopper,before.totalCopper);assert.deepEqual(econView(back).totalStock,before.totalStock);
 assert.deepEqual(econView(restoreEconomy(JSON.parse(JSON.stringify(back)))),econView(back));
});
test('W08.5 village commerce: access is local, persistent, finite and preserves the hero wallet across both roads',async()=>{
 const s=await candidateStorage(),before=await provisionTravel(s),raw=await s.read(),access={kind:'market-access'};
 assert.equal((await dialogueStep(s,access)).status,'rejected');assert.equal(await s.read(),raw);
 assert.equal((await dialogueStep(s,travelIntent(travelVilla))).status,'committed');
 const arrived=await candidateView(s);assert.equal(arrived.market,null);assert.ok(arrived.options.some(o=>o.kind===access.kind));
 assert.equal((await dialogueStep(s,{...access,copper:100})).status,'rejected');
 assert.equal((await dialogueStep(s,access)).status,'committed');
 const opened=await candidateView(s);assert.equal(opened.market.marketId,'market:val-villa');assert.deepEqual(opened.wallet,arrived.wallet);
 assert.ok(opened.market.quotes.length===8);
 const sale=opened.options.find(o=>o.kind==='market-sell'&&o.commodityId==='grain');assert.ok(sale);
 assert.equal((await dialogueStep(s,{kind:'market-sell',commodityId:'grain',quantity:1,minUnitCopper:sale.unitCopper})).status,'committed');
 const sold=await candidateView(s);assert.equal(sold.wallet.copper,opened.wallet.copper+sale.unitCopper);
 assert.equal(sold.market.saleReceipts.at(-1).placeId,travelVilla);assert.equal(sold.travel.routes[0].available,false);
 const q=sold.options.find(o=>o.kind==='market-buy'&&o.commodityId==='grain');assert.ok(q);
 assert.equal((await dialogueStep(s,{kind:'market-buy',commodityId:'grain',quantity:1,maxUnitCopper:q.unitCopper})).status,'committed');
 const ready=await candidateView(s);assert.equal(ready.market.receipts.at(-1).placeId,travelVilla);assert.equal(ready.travel.routes[0].available,true);
 const repeatRaw=await s.read();assert.equal((await dialogueStep(s,access)).status,'rejected');assert.equal(await s.read(),repeatRaw);
 const ex=await exportCanonicalCampaign(s,usIdentity),info=await canonicalArchiveInfo(ex.raw,usIdentity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,usIdentity,ex.raw,info.token)).status,'committed');
 const imported=await candidateView(target);assert.deepEqual(imported.wallet,ready.wallet);assert.deepEqual(imported.market,ready.market);
 assert.equal((await dialogueStep(target,travelIntent(localMarketPlace))).status,'committed');
 const returned=await candidateView(target);assert.equal(returned.market.marketId,'market:val');assert.equal(returned.wallet.copper,ready.wallet.copper);
 assert.equal(returned.wallet.stock.grain,0);assert.equal(returned.wallet.stock.water,0);assert.equal(returned.market.receipts.at(-1).placeId,travelVilla);
 const loaded=await inspectGameplaySession(await target.read(),usIdentity),v=unifiedWorldView(gameplayConfirmedWorld(loaded.session,usIdentity));
 assert.ok(v.economy.markets.economy.accounts.some(a=>a.id==='market:val-villa'));
 assert.ok(v.chronicle.some(x=>x.kind==='player-market-arrival'));
 assert.equal(before.scene.originId,returned.scene.originId);
});

// W08.5 increment 16: versioned opt-in, autonomous finite freight and deterministic arrival.
function villageSupplyDay(){
 const day=emptyWorldDay(1440);
 day.economy.purchases=[{tick:15,evidenceId:'verified:setup-buy',payload:{marketId:'market:val',heroId:'hero:berserky',placeId:localMarketPlace,commodityId:'grain',quantity:1,maxUnitCopper:100}}];
 day.economy.marketArrivals=[{tick:30,evidenceId:'verified:setup-arrival',payload:{heroId:'hero:berserky',fromId:localMarketPlace,toId:travelVilla}}];
 return day;
}
test('W08.5 village supply: explicit one-time activation, finite dispatch, no teleportation or treasury mint',()=>{
 const day=villageSupplyDay(),legacy=unifiedWorldView(uwStep(uwStart(),[day]));
 const f={...day,economy:{...day.economy,villageSupplyStart:true}},world=uwStep(uwStart(),[f]),view=unifiedWorldView(world);
 const e=view.economy.markets.economy,b=legacy.economy.markets.economy,sh=e.shipments[0];
 assert.equal(b.shipments.length,0);assert.equal(e.shipments.length,1);
 assert.equal(sh.status,'in-transit');assert.equal(sh.commodityId,'grain');assert.equal(sh.quantity,4);
 assert.equal(sh.route.legs[0].connectionId,'connection:val-villa-vado');
 assert.equal(sh.eta,1440+sh.route.durationMinutes);assert.ok(sh.eta>1440);
 assert.equal(e.stockInTransit.grain,sh.quantity);
 const row=(v,id)=>v.accounts.find(a=>a.id===id);
 assert.equal(row(e,'market:val').stock.grain,row(b,'market:val').stock.grain-sh.quantity);
 assert.equal(row(e,'market:val-villa').stock.grain,row(b,'market:val-villa').stock.grain);
 assert.deepEqual(e.totalStock,b.totalStock);assert.equal(e.totalCopper,b.totalCopper);
 assert.equal(view.chronicle.filter(x=>x.category==='freight'&&x.kind==='dispatch').length,1);
 assert.throws(()=>uwStep(uwStart(),[{...emptyWorldDay(1440),economy:{...emptyEconomicDay(1440),villageSupplyStart:true}}]),/sin mercado/);
 assert.throws(()=>uwStep(world,[{...emptyWorldDay(2880),economy:{...emptyEconomicDay(2880),villageSupplyStart:true}}]),/activación/);
 const bad=villageSupplyDay();bad.economy.villageSupplyStart='true';assert.throws(()=>uwStep(uwStart(),[bad]),/activación/);
 const spoof=villageSupplyDay();spoof.economy.freight=[{kind:'dispatch',payload:{...freightPayload(),shipmentId:'auto-villa:spoof'},evidenceId:'verified:spoof'}];assert.throws(()=>uwStep(uwStart(),[spoof]),/transporte/);
});
test('W08.5 village supply: arrival not before ETA, no duplicate, stable restore and old frames unaffected',()=>{
 const day=villageSupplyDay();day.economy.villageSupplyStart=true;
 let s=uwStep(uwStart(),[day]);const initial=unifiedWorldView(s).economy.markets.economy.shipments[0];
 const steps=Math.ceil(initial.eta/1440);
 for(let d=2;d<=steps;d++){
  s=uwStep(s,[emptyWorldDay(d*1440)]);const v=unifiedWorldView(s),cargo=v.economy.markets.economy.shipments.find(x=>x.shipmentId===initial.shipmentId);
  assert.equal(cargo.status,d===steps?'delivered':'in-transit');
  if(d<steps)assert.equal(v.economy.markets.economy.shipments.length,1);
 }
 const end=unifiedWorldView(s),cargo=end.economy.markets.economy.shipments[0];
 assert.equal(cargo.closedAt,steps*1440);assert.equal(cargo.remaining,0);
 assert.equal(end.economy.markets.economy.accounts.find(a=>a.id==='market:val-villa').stock.grain,12);
 assert.equal(end.chronicle.filter(x=>x.category==='freight'&&x.kind==='arrive'&&x.details.shipmentId===initial.shipmentId).length,1);
 assert.deepEqual(unifiedWorldView(restoreUnifiedWorld(JSON.parse(JSON.stringify(s)))),end);
});
test('W08.5 village supply: local controller activation persists, runs during return travel, and cannot be repeated',async()=>{
 const s=await candidateStorage();await provisionTravel(s);
 assert.equal((await dialogueStep(s,{kind:'market-supply'})).status,'rejected');
 assert.equal((await dialogueStep(s,travelIntent(travelVilla))).status,'committed');
 assert.equal((await dialogueStep(s,{kind:'market-supply'})).status,'rejected');
 assert.equal((await dialogueStep(s,{kind:'market-access'})).status,'committed');
 const before=await candidateView(s);assert.equal(before.market.resupply.enabled,false);
 assert.equal((await dialogueStep(s,{kind:'market-supply',quantity:20})).status,'rejected');
 const action={kind:'market-supply'};
 assert.equal((await dialogueStep(s,action)).status,'committed');
 const active=await candidateView(s);assert.equal(active.market.resupply.enabled,true);assert.deepEqual(active.wallet,before.wallet);
 assert.equal((await dialogueStep(s,action)).status,'rejected');
 const ex=await exportCanonicalCampaign(s,usIdentity),info=await canonicalArchiveInfo(ex.raw,usIdentity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,usIdentity,ex.raw,info.token)).status,'committed');
 assert.deepEqual((await candidateView(target)).market,active.market);
 assert.equal((await dialogueStep(target,travelIntent(localMarketPlace))).status,'committed');
 assert.equal((await dialogueStep(target,{kind:'rest-time'})).status,'committed');
 const loaded=await inspectGameplaySession(await target.read(),usIdentity),world=gameplayConfirmedWorld(loaded.session,usIdentity),v=unifiedWorldView(world);
 assert.equal(world.days.filter(d=>d.economy.villageSupplyStart===true).length,1);
 assert.ok(v.chronicle.some(x=>x.category==='freight'&&x.kind==='dispatch'));
 assert.ok(v.chronicle.some(x=>x.category==='freight'&&x.kind==='arrive'));
 assert.equal((await candidateView(target)).wallet.copper,active.wallet.copper);
});
test('W08.5 village supply: protects source reserves and leaves previously recorded economy unchanged until activation',()=>{
 const day=villageSupplyDay();
 day.economy.productionFactors=[{regionId:'region:val',percent:0}];
 // The capital retained 51 grain after the initial purchase and village subdivision.
 // Competing, independently verified shipments leave only eleven units there.
 day.economy.freight=[0,1].map(i=>({kind:'dispatch',payload:freightPayload({shipmentId:'cargo:competing-grain:'+i,quantity:20}),evidenceId:'verified:competing-grain:'+i}));
 const old=unifiedWorldView(uwStep(uwStart(),[day]));
 const source=old.economy.markets.economy.accounts.find(a=>a.id==='market:val');
 assert.equal(source.stock.grain,11);
 const f={...day,economy:{...day.economy,villageSupplyStart:true}},active=unifiedWorldView(uwStep(uwStart(),[f]));
 const a=active.economy.markets.economy;
 assert.equal(a.accounts.find(x=>x.id==='market:val').stock.grain,11);
 assert.ok(!a.shipments.some(x=>x.shipmentId.startsWith('auto-villa:')&&x.commodityId==='grain'));
 assert.deepEqual(a.totalStock,old.economy.markets.economy.totalStock);
 assert.equal(a.totalCopper,old.economy.markets.economy.totalCopper);
});

// W08.5 increment 17 — risks are deterministic, versioned, and settled by the existing W07 freight ledger.
function riskWorld(campaignId,enable=true){
 const day=villageSupplyDay();day.economy.villageSupplyStart=true;
 if(enable)day.economy.villageRiskStart=true;
 return uwStep(createUnifiedWorld(campaignId,'hero:berserky'),[day]);
}
function riskAdvance(s,until){
 while(s.revision<until)s=uwStep(s,[emptyWorldDay((s.revision+1)*1440)]);
 return s;
}
const riskCargo=v=>v.economy.markets.economy.shipments[0];
const riskNotices=v=>v.chronicle.filter(x=>x.category==='freight'&&x.details.riskReason);
test('W08.5 route risks: seeded delay changes ETA, never credits early, and has one causal event',()=>{
 const first=riskWorld('campaign:risk-0'),original=riskCargo(unifiedWorldView(first));
 const halfway=riskAdvance(first,3),v=unifiedWorldView(halfway),cargo=riskCargo(v),records=riskNotices(v);
 assert.equal(cargo.eta,original.eta+1440);assert.equal(cargo.remaining,original.quantity);
 assert.equal(records.length,1);assert.equal(records[0].kind,'delay');assert.equal(records[0].details.riskReason,'flooded-road');
 assert.equal(records[0].tick,4320);assert.equal(records[0].causes.length,1);
 assert.equal(v.chronicle.find(x=>x.id===records[0].causes[0]).kind,'dispatch');
 assert.deepEqual(v.economy.markets.economy.totalStock,unifiedWorldView(riskAdvance(riskWorld('campaign:risk-0',false),3)).economy.markets.economy.totalStock);
 const before=riskAdvance(halfway,Math.ceil(original.eta/1440));assert.equal(riskCargo(unifiedWorldView(before)).status,'in-transit');
 const end=riskAdvance(before,Math.ceil(cargo.eta/1440)),p=unifiedWorldView(end);
 assert.equal(riskCargo(p).status,'delivered');assert.equal(riskNotices(p).filter(x=>x.details.shipmentId===cargo.shipmentId).length,1);
 assert.deepEqual(unifiedWorldView(restoreUnifiedWorld(JSON.parse(JSON.stringify(end)))),p);
});
test('W08.5 route risks: packaging failure destroys only recorded units, preserves currency and delivers the rest',()=>{
 const risk=riskAdvance(riskWorld('campaign:risk-10'),3),v=unifiedWorldView(risk),legacy=unifiedWorldView(riskAdvance(riskWorld('campaign:risk-10',false),3));
 const sh=riskCargo(v),before=riskCargo(legacy),events=riskNotices(v);
 assert.equal(sh.lost,1);assert.equal(sh.remaining,before.remaining-1);assert.equal(sh.eta,before.eta);
 assert.equal(events.length,1);assert.equal(events[0].kind,'loss');assert.equal(events[0].details.riskReason,'damaged-packaging');
 assert.equal(v.economy.markets.economy.totalStock.grain,legacy.economy.markets.economy.totalStock.grain-1);
 assert.equal(v.economy.markets.economy.totalCopper,legacy.economy.markets.economy.totalCopper);
 assert.equal(v.economy.markets.economy.stockInTransit.grain,before.quantity-1);
 const end=unifiedWorldView(riskAdvance(risk,6));
 assert.equal(riskCargo(end).status,'delivered');assert.equal(riskCargo(end).lost,1);
 assert.equal(end.economy.markets.economy.accounts.find(x=>x.id==='market:val-villa').stock.grain,11);
 assert.equal(riskNotices(end).filter(x=>x.details.shipmentId===sh.shipmentId).length,1);
});
test('W08.5 route risks: safe voyage, old in-transit cargo, exact activation, no retrospective change',()=>{
 const safe=unifiedWorldView(riskAdvance(riskWorld('campaign:risk-2'),6));assert.equal(riskCargo(safe).status,'delivered');assert.equal(riskNotices(safe).length,0);
 const legacy=riskWorld('campaign:risk-0',false),second=emptyWorldDay(2880);second.economy.villageRiskStart=true;
 const upgrade=uwStep(legacy,[second]),end=unifiedWorldView(riskAdvance(upgrade,6)),old=unifiedWorldView(riskAdvance(legacy,6));
 assert.deepEqual(riskCargo(end),riskCargo(old));assert.equal(riskNotices(end).length,0);
 assert.throws(()=>uwStep(upgrade,[{...emptyWorldDay(4320),economy:{...emptyEconomicDay(4320),villageRiskStart:true}}]),/activación de riesgos/);
 assert.throws(()=>uwStep(uwStart(),[{...emptyWorldDay(1440),economy:{...emptyEconomicDay(1440),villageRiskStart:true}}]),/activación de riesgos/);
 const bad=villageSupplyDay();bad.economy.villageSupplyStart=true;bad.economy.villageRiskStart='true';assert.throws(()=>uwStep(uwStart(),[bad]),/activación de riesgos/);
});
test('W08.5 route risks: local controller activation, immutable archive and player-facing lost stock',async()=>{
 const identity={campaignId:'campaign:risk-7',heroId:'hero:berserky'},storage=usStorage();
 assert.equal((await startCanonicalScenario(storage,identity,canonicalScenario.id)).status,'committed');
 const view=()=>candidateView(storage,identity);
 const step=async a=>executeCanonicalScenario(storage,identity,controllerCommand(await view(),a));
 const action={kind:'market-risk'};
 assert.equal((await step(action)).status,'rejected');
 const start=await view();
 for(const commodityId of ['grain','water']){
  const v=await view(),q=v.options.find(x=>x.kind==='market-buy'&&x.commodityId===commodityId);
  assert.equal((await step({kind:'market-buy',commodityId,quantity:start.travel.routes[0].requiredSupplies[commodityId],maxUnitCopper:q.unitCopper})).status,'committed');
 }
 assert.equal((await step(travelIntent(travelVilla))).status,'committed');
 assert.equal((await step({kind:'market-access'})).status,'committed');
 assert.equal((await step(action)).status,'rejected');
 assert.equal((await step({kind:'market-supply'})).status,'committed');
 const unprotected=await view();assert.equal(unprotected.market.resupply.risksEnabled,false);
 assert.equal((await step({...action,reason:'damaged-packaging'})).status,'rejected');
 assert.equal((await step(action)).status,'committed');
 const active=await view();assert.equal(active.market.resupply.risksEnabled,true);assert.deepEqual(active.wallet,unprotected.wallet);
 assert.equal((await step(action)).status,'rejected');
 let rev=active.scene.revision;
 for(let i=0;i<7;i++){const r=await commitGameplaySession(storage,identity,{kind:'rest-time'},rev++);assert.equal(r.status,'committed');}
 const observed=await view(),cargo=observed.market.resupply.shipments[0];
 assert.equal(cargo.lost,1);assert.equal(cargo.remaining,cargo.quantity-1);
 assert.equal(cargo.incidents.length,1);assert.equal(cargo.incidents[0].reason,'damaged-packaging');
 assert.deepEqual(observed.wallet,active.wallet);
 const archive=await exportCanonicalCampaign(storage,identity),info=await canonicalArchiveInfo(archive.raw,identity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,identity,archive.raw,info.token)).status,'committed');
 assert.deepEqual((await candidateView(target,identity)).market,observed.market);
});

// W08.5 increment 18: one autonomous operator, real trade and service fees, escrow conserved.
function merchantWorld(campaignId,enable=true){
 const d=villageSupplyDay();Object.assign(d.economy,{villageSupplyStart:true,villageRiskStart:true,...(enable?{villageMerchantStart:true}:{})});
 return uwStep(createUnifiedWorld(campaignId,'hero:berserky'),[d]);
}
const merchantRow=(world,id)=>world.economy.markets.economy.accounts.find(a=>a.id===id);
test('W08.5 merchant: funded purchase, route service, escrow and finite stock; no generated currency',()=>{
 const start=merchantWorld('campaign:risk-2'),v=unifiedWorldView(start),legacy=unifiedWorldView(merchantWorld('campaign:risk-2',false)),sh=riskCargo(v),c=sh.merchant;
 assert.equal(sh.status,'in-transit');assert.equal(c.quantity,4);assert.equal(c.feeCopper,10);assert.equal(c.costCopper,c.goodsCopper+c.feeCopper);
 assert.equal(c.profitCopper,null);assert.equal(c.revenueCopper,null);assert.equal(c.escrowCopper,c.estimatedRevenue);
 const capital=merchantRow(v,'merchant:val-villa').copper;
 assert.equal(capital,150-c.costCopper);
 assert.equal(merchantRow(v,'market:val').copper,merchantRow(legacy,'market:val').copper-150+c.goodsCopper);
 assert.equal(merchantRow(v,'reserve:val').copper,merchantRow(legacy,'reserve:val').copper+c.feeCopper);
 assert.equal(merchantRow(v,'market:val-villa').copper,merchantRow(legacy,'market:val-villa').copper-c.escrowCopper);
 assert.equal(v.economy.markets.economy.totalCopper,legacy.economy.markets.economy.totalCopper);
 assert.equal(v.economy.markets.economy.totalCopper,v.economy.markets.economy.accounts.reduce((n,a)=>n+a.copper,0)+v.economy.markets.economy.escrowCopper);
 assert.deepEqual(v.economy.markets.economy.totalStock,legacy.economy.markets.economy.totalStock);
 assert.equal(merchantRow(v,'market:val-villa').stock.grain,merchantRow(legacy,'market:val-villa').stock.grain);
 assert.equal(v.chronicle.filter(x=>x.kind==='merchant-open').length,1);assert.equal(v.chronicle.filter(x=>x.kind==='merchant-dispatch').length,1);
 assert.throws(()=>uwStep(start,[{...emptyWorldDay(2880),economy:{...emptyEconomicDay(2880),villageMerchantStart:true}}]),/activación mercantil/);
 assert.throws(()=>uwStep(uwStart(),[{...emptyWorldDay(1440),economy:{...emptyEconomicDay(1440),villageMerchantStart:true}}]),/activación mercantil/);
});
test('W08.5 merchant: profits and losses settle once, loss refunds reserved destination copper',()=>{
 for(const [campaign,loss] of [['campaign:risk-2',false],['campaign:risk-10',true]]){
  const start=merchantWorld(campaign),initial=unifiedWorldView(start),first=riskCargo(initial);
  const final=riskAdvance(start,6),v=unifiedWorldView(final),sh=riskCargo(v),c=sh.merchant;
  assert.equal(sh.status,'delivered');assert.equal(c.escrowCopper,0);
  assert.equal(sh.lost,loss?1:0);assert.equal(c.revenueCopper,(sh.quantity-sh.lost)*c.sellUnitCopper);
  assert.equal(c.profitCopper,c.revenueCopper-c.costCopper);assert.ok(loss?c.profitCopper<0:c.profitCopper>0);
  assert.equal(v.economy.markets.economy.totalCopper,initial.economy.markets.economy.totalCopper);
  const second=v.economy.markets.economy.shipments[1]?.merchant;
  assert.equal(merchantRow(v,'merchant:val-villa').copper,150+c.profitCopper-(second?.costCopper??0));
  assert.equal(merchantRow(v,'market:val-villa').copper,200-c.revenueCopper-(second?.escrowCopper??0));
  const records=v.chronicle.filter(x=>x.kind==='arrive'&&x.details.shipmentId===first.shipmentId);
  assert.equal(records.length,1);assert.equal(records[0].details.profitCopper,c.profitCopper);assert.equal(records[0].causes.length,1);
  assert.deepEqual(unifiedWorldView(restoreUnifiedWorld(JSON.parse(JSON.stringify(final)))),v);
 }
});
test('W08.5 merchant: market derives prices, rejects spoofing and insolvency, total loss refunds all escrow',()=>{
 let s=marketStart();s=marketStep(s,'player-purchase',{marketId:'market:val',heroId:'hero:test',placeId:localMarketPlace,commodityId:'grain',quantity:1,maxUnitCopper:100});
 s=marketStep(s,'player-market-arrival',{heroId:'hero:test',fromId:localMarketPlace,toId:travelVilla});
 const p={shipmentId:'auto-villa:merchant-test',commodityId:'grain',quantity:4};
 assert.throws(()=>marketStep(s,'merchant-dispatch',p));
 s=marketStep(s,'merchant-open',{});assert.throws(()=>marketStep(s,'merchant-open',{}));
 assert.throws(()=>marketStep(s,'merchant-dispatch',{...p,buyUnitCopper:1}));
 // A large high-priced load is not backed by the operator or destination; no mutation.
 assert.throws(()=>marketStep(s,'merchant-dispatch',{...p,quantity:20,commodityId:'wood'}));
 const before=dynamicMarketView(s,s.revision),n=marketStep(s,'merchant-dispatch',p),mid=dynamicMarketView(n,n.revision),sh=mid.economy.shipments[0],c=sh.merchant;
 assert.equal(c.buyUnitCopper,marketQuote(s,'market:val','grain',n.revision).unitCopper);
 assert.throws(()=>marketResource(n,'arrive',{shipmentId:p.shipmentId},{tick:sh.eta-1}));
 assert.throws(()=>marketStep(n,'merchant-dispatch',{...p,shipmentId:'auto-villa:other'}));
 const lost=marketResource(n,'loss',{shipmentId:p.shipmentId,quantity:4}),v=dynamicMarketView(lost,lost.revision),closed=v.economy.shipments[0];
 assert.equal(closed.status,'lost');assert.equal(closed.merchant.revenueCopper,0);assert.equal(closed.merchant.profitCopper,-c.costCopper);assert.equal(v.economy.escrowCopper,0);
 assert.equal(v.economy.accounts.find(a=>a.id==='market:val-villa').copper,before.economy.accounts.find(a=>a.id==='market:val-villa').copper);
 assert.equal(v.economy.totalCopper,before.economy.totalCopper);
 assert.throws(()=>marketResource(lost,'arrive',{shipmentId:p.shipmentId},{tick:sh.eta}));
});
test('W08.5 merchant: upgrading preserves old in-transit shipments and first new dispatch uses contract',()=>{
 const legacy=merchantWorld('campaign:risk-2',false),old=riskCargo(unifiedWorldView(legacy)),d=emptyWorldDay(2880);d.economy.villageMerchantStart=true;
 const updated=uwStep(legacy,[d]),v=unifiedWorldView(updated);
 assert.deepEqual(riskCargo(v),old);assert.ok(!riskCargo(v).merchant);
 const end=unifiedWorldView(riskAdvance(updated,6));
 assert.equal(riskCargo(end).status,'delivered');assert.equal(riskCargo(end).merchant,undefined);
 assert.ok(end.economy.markets.economy.shipments.some(x=>x.merchant));
});
test('W08.5 merchant: local activation, quote display and archive persistence without charging hero',async()=>{
 const s=await candidateStorage(),action={kind:'market-merchant'};
 assert.equal((await dialogueStep(s,action)).status,'rejected');
 await provisionTravel(s);assert.equal((await dialogueStep(s,travelIntent(travelVilla))).status,'committed');
 assert.equal((await dialogueStep(s,{kind:'market-access'})).status,'committed');
 assert.equal((await dialogueStep(s,action)).status,'rejected');
 assert.equal((await dialogueStep(s,{kind:'market-supply'})).status,'committed');
 assert.equal((await dialogueStep(s,{kind:'market-risk'})).status,'committed');
 const before=await candidateView(s);assert.equal((await dialogueStep(s,{...action,copper:100})).status,'rejected');
 assert.equal((await dialogueStep(s,action)).status,'committed');
 assert.equal((await dialogueStep(s,action)).status,'rejected');
 assert.equal((await dialogueStep(s,{kind:'rest-time'})).status,'committed');
 const v=await candidateView(s);assert.deepEqual(v.wallet,before.wallet);assert.equal(v.market.resupply.merchantEnabled,true);
 assert.equal(v.market.resupply.operator.name,'Porteadores del Vado');assert.ok(v.market.resupply.shipments.some(x=>x.contract?.feeCopper===10));
 const ex=await exportCanonicalCampaign(s,usIdentity),info=await canonicalArchiveInfo(ex.raw,usIdentity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,usIdentity,ex.raw,info.token)).status,'committed');
 assert.deepEqual((await candidateView(target)).market,v.market);
});

// W08.5.19a: canonical hero and a non-combat exploration hazard.
const alborIdentity=n=>({campaignId:'campaign:albor-'+n,heroId:'hero:test'});
const alborHero={kind:'hero-create-v1',name:'Aren',speciesId:'species:humano',className:'Guerrero',background:'Forastero'};
async function alborStart(n){
 const identity=alborIdentity(n),storage=usStorage();
 assert.equal((await startCanonicalScenario(storage,identity,canonicalScenario.id)).status,'committed');
 const view=()=>candidateView(storage,identity),step=async action=>executeCanonicalScenario(storage,identity,controllerCommand(await view(),action));
 return {identity,storage,view,step};
}
test('W08.5.19a hero: old journals remain valid; profile derived once from creator and independent of wallet/pilot',async()=>{
 const a=await alborStart(0);await a.step({kind:'wait-hour'});
 const old=await a.view(),before=await a.storage.read();
 assert.equal(old.adventure.hero,null);
 assert.ok(old.options.some(o=>o.kind==='hero-create-v1'));
 for(const action of [{...alborHero,hp:999},{...alborHero,speciesId:'species:unknown'},{...alborHero,className:'???'},{...alborHero,name:' '},{kind:'albor-survey-v1'}])assert.equal((await a.step(action)).status,'rejected');
 assert.equal(await a.storage.read(),before);
 assert.equal((await a.step(alborHero)).status,'committed');
 const v=await a.view(),h=v.adventure.hero;
 assert.deepEqual(h.abilities,{STR:15,CON:14,DEX:13,WIS:12,CHA:10,INT:8});
 assert.equal(h.hp,12);assert.equal(h.maxHp,12);assert.equal(h.ac,16);assert.deepEqual(h.skills,['Atletismo','Percepción']);
 assert.equal(v.scene.tick,old.scene.tick+15);assert.deepEqual(v.wallet,old.wallet);assert.equal((await a.step(alborHero)).status,'rejected');
 const b=await alborStart(1);assert.equal((await b.view()).adventure.hero,null);
 assert.equal((await b.step({...alborHero,className:'Mago'})).status,'committed');
 assert.notDeepEqual((await b.view()).adventure.hero.abilities,h.abilities);
 assert.deepEqual((await a.view()).adventure.hero,h);
});
test('W08.5.19a encounter: failed survey enables alternative; injuries are persistent, no second attempt or fake result',async()=>{
 const a=await alborStart(0);await a.step(alborHero);
 const before=await a.view(),cmd=controllerCommand(before,{kind:'albor-survey-v1'});
 assert.equal((await a.step({kind:'albor-survey-v1',natural:20})).status,'rejected');
 assert.equal((await executeCanonicalScenario(a.storage,a.identity,cmd)).status,'committed');
 assert.equal((await executeCanonicalScenario(a.storage,a.identity,cmd)).status,'conflict');
 let v=await a.view(),e=v.adventure.encounter;
 assert.equal(e.status,'unresolved');assert.deepEqual(e.history[0].check,{skill:'Percepción',natural:3,bonus:3,total:6,dc:12,success:false});
 assert.ok(!v.options.some(o=>o.kind==='albor-survey-v1'));assert.ok(v.options.some(o=>o.kind==='albor-cross-v1'));
 assert.equal((await a.step({kind:'albor-survey-v1'})).status,'rejected');
 assert.equal((await a.step({kind:'albor-cross-v1'})).status,'committed');
 v=await a.view();e=v.adventure.encounter;assert.equal(e.status,'injured');assert.equal(e.history[1].check.success,false);assert.equal(e.history[1].damage,2);
 assert.equal(v.adventure.hero.hp,before.adventure.hero.hp-2);assert.deepEqual(v.wallet,before.wallet);
 assert.ok(!v.options.some(o=>o.kind.startsWith('albor-')));
 assert.equal((await a.step({kind:'albor-cross-v1'})).status,'rejected');
 await a.step({kind:'rest-time'});assert.equal((await a.view()).adventure.hero.hp,v.adventure.hero.hp);
 const ex=await exportCanonicalCampaign(a.storage,a.identity),info=await canonicalArchiveInfo(ex.raw,a.identity),copy=usStorage();
 assert.equal((await importCanonicalCampaign(copy,a.identity,ex.raw,info.token)).status,'committed');
 assert.deepEqual((await candidateView(copy,a.identity)).adventure,(await a.view()).adventure);
});
test('W08.5.19a encounter: successful survey and voluntary withdrawal have distinct terminal outcomes',async()=>{
 const a=await alborStart(1);await a.step(alborHero);await a.step({kind:'albor-survey-v1'});
 let v=await a.view();assert.equal(v.adventure.encounter.status,'resolved');assert.equal(v.adventure.encounter.history[0].check.success,true);assert.equal(v.adventure.hero.hp,v.adventure.hero.maxHp);
 assert.equal((await a.step({kind:'albor-withdraw-v1'})).status,'rejected');
 const b=await alborStart(0);await b.step(alborHero);await b.step({kind:'albor-withdraw-v1'});
 v=await b.view();assert.equal(v.adventure.encounter.status,'withdrawn');assert.equal(v.adventure.encounter.history[0].check,null);assert.equal(v.adventure.hero.hp,v.adventure.hero.maxHp);
 assert.equal((await b.step({kind:'albor-survey-v1'})).status,'rejected');
});
test('W08.5.19a encounter: CAS failure, concurrent action and recovery cannot manufacture a new roll',async()=>{
 const a=await alborStart(0);await a.step(alborHero);
 const v=await a.view(),cmd=controllerCommand(v,{kind:'albor-survey-v1'}),raw=await a.storage.read();
 const broken={read:a.storage.read,compareAndSwap:async()=>{throw Error('disk')}};
 assert.equal((await executeCanonicalScenario(broken,a.identity,cmd)).status,'write-failed');assert.equal(await a.storage.read(),raw);
 const results=await Promise.all([executeCanonicalScenario(a.storage,a.identity,cmd),executeCanonicalScenario(a.storage,a.identity,cmd)]);
 assert.deepEqual(results.map(x=>x.status).sort(),['committed','conflict']);
 const prior=await a.view(),slots=JSON.parse(await a.storage.read());slots.primary='damaged';a.storage.replace(JSON.stringify(slots));
 const info=await canonicalArchiveInfo(await a.storage.read(),a.identity);
 assert.equal(info.status,'recovery');assert.equal((await recoverCanonicalCampaign(a.storage,a.identity,info.revision,info.token)).status,'committed');
 assert.equal((await a.step({kind:'albor-survey-v1'})).status,'committed');
 assert.deepEqual((await a.view()).adventure,prior.adventure);
});
test('W08.5.19a encounter: cannot explore remotely, and the original journal continues to control time',async()=>{
 const a=await alborStart(0);await a.step(alborHero);
 for(const commodityId of ['grain','water']){const v=await a.view(),q=v.options.find(o=>o.kind==='market-buy'&&o.commodityId===commodityId);
 assert.equal((await a.step({kind:'market-buy',commodityId,quantity:v.travel.routes[0].requiredSupplies[commodityId],maxUnitCopper:q.unitCopper})).status,'committed');}
 assert.equal((await a.step(travelIntent(travelVilla))).status,'committed');
 const v=await a.view();assert.equal(v.scene.location.id,travelVilla);assert.equal(v.adventure.encounter.status,'unresolved');
 assert.ok(!v.options.some(o=>o.kind.startsWith('albor-')));
 assert.equal((await a.step({kind:'albor-cross-v1'})).status,'rejected');
 assert.equal((await a.step(travelIntent(localMarketPlace))).status,'committed');
 assert.ok((await a.view()).options.some(o=>o.kind==='albor-cross-v1'));
});

// W08.5.19b: one scoped, consensual tactical opponent tied to canonical Sira.
import {emptyAdventure,advanceAdventure,adventureOptions,exclusiveAdventure} from './canonical-adventure.mjs';
const duelOrigin='place:vado-albor',duelVilla='place:valdoria-villa',duelStart='sira-duel-start-v1',duelForce='sira-duel-force-v1',duelAgile='sira-duel-agile-v1',duelGuard='sira-duel-guard-v1',duelYield='sira-duel-yield-v1',duelRecover='sira-duel-recover-v1',duelDecline='sira-duel-decline-v1';
function duelFixture(n,cls='Guerrero'){
 const state=emptyAdventure(),identity={campaignId:'campaign:sira-'+n,heroId:'hero:test'};let tick=600;
 advanceAdventure(state,{...alborHero,className:cls},identity,duelOrigin,duelOrigin,15,20160);
 const step=kind=>{const minutes=kind===duelRecover?60:15;advanceAdventure(state,{kind},identity,duelOrigin,duelVilla,tick+minutes,20160-tick);tick+=minutes;return state};
 return {state,identity,step};
}
test('W08.5.19b duel: only appropriate location, schedule, horizon, explicit consent and single terminal refusal',()=>{
 const {state,step}=duelFixture(0);
 for(const [loc,remaining,tick] of [[duelOrigin,1000,600],[duelVilla,1000,599],[duelVilla,1000,750],[duelVilla,164,600],[duelVilla,1000,840]])assert.ok(!adventureOptions(state,duelOrigin,loc,remaining,tick).some(x=>x.kind===duelStart));
 assert.ok(adventureOptions(state,duelOrigin,duelVilla,165,600).some(x=>x.kind===duelStart));
 assert.ok(adventureOptions(state,duelOrigin,duelVilla,165,600).some(x=>x.kind===duelDecline));
 step(duelDecline);assert.equal(state.duel.status,'declined');assert.equal(state.hero.hp,state.hero.maxHp);
 assert.throws(()=>step(duelStart),/no autorizada/);assert.throws(()=>step(duelDecline),/no autorizada/);
});
test('W08.5.19b duel: STR/DEX tactics, adaptation, guard/focus and deterministic independent actors',()=>{
 const a=duelFixture(0),b=duelFixture(0);for(const x of [a,b])x.step(duelStart);
 a.step(duelForce);b.step(duelAgile);
 const first=a.state.duel.history.at(-1),alternative=b.state.duel.history.at(-1);
 assert.equal(first.player.natural,alternative.player.natural);assert.equal(first.opponent?.natural,alternative.opponent?.natural);
 assert.equal(first.player.bonus,4);assert.equal(alternative.player.bonus,3);assert.equal(alternative.opponent.defense,first.opponent.defense+2);
 a.step(duelForce);assert.equal(a.state.duel.history.at(-1).player.defense,15);
 const g=duelFixture(0);g.step(duelStart);g.step(duelGuard);
 assert.equal(g.state.duel.history.at(-1).player,null);assert.equal(g.state.duel.history.at(-1).opponent.defense,g.state.hero.ac+4);assert.equal(g.state.duel.focus,true);
 g.step(duelForce);assert.equal(g.state.duel.history.at(-1).player.bonus,6);assert.equal(g.state.duel.focus,false);
 const same=duelFixture(0);same.step(duelStart);same.step(duelGuard);same.step(duelForce);assert.deepEqual(same.state,g.state);
});
test('W08.5.19b duel: victory, actual defeat, one-time recovery, surrender and time-bound draw',()=>{
 const a=duelFixture(1);a.step(duelStart);a.step(duelForce);assert.equal(a.state.duel.status,'won');assert.equal(a.state.duel.opponentHp,0);assert.equal(a.state.duel.history.at(-1).opponent,null);
 assert.throws(()=>a.step(duelForce),/no autorizada/);assert.throws(()=>a.step(duelStart),/no autorizada/);
 const b=duelFixture(0);b.step(duelStart);while(b.state.duel.status==='active')b.step(duelForce);
 assert.equal(b.state.duel.status,'defeated');assert.equal(b.state.hero.hp,0);assert.equal(exclusiveAdventure(b.state),true);
 assert.throws(()=>b.step(duelStart),/no autorizada/);b.step(duelRecover);assert.equal(b.state.hero.hp,1);assert.equal(b.state.duel.status,'defeated');assert.equal(exclusiveAdventure(b.state),false);assert.throws(()=>b.step(duelRecover),/no autorizada/);
 const c=duelFixture(0);c.step(duelStart);c.step(duelForce);const hp=c.state.hero.hp,other=c.state.duel.opponentHp;c.step(duelYield);assert.equal(c.state.duel.status,'yielded');assert.equal(c.state.hero.hp,hp);assert.equal(c.state.duel.opponentHp,other);
 const d=duelFixture(6);d.step(duelStart);while(d.state.duel.status==='active')d.step(duelForce);assert.equal(d.state.duel.status,'draw');assert.equal(d.state.duel.round,6);assert.ok(d.state.hero.hp>0&&d.state.duel.opponentHp>0);
});
async function reachSira(n,hero=alborHero){
 const a=await alborStart(n);await a.step(hero);
 assert.equal((await a.step({kind:duelStart})).status,'rejected');
 for(const commodityId of ['grain','water']){const v=await a.view(),q=v.options.find(o=>o.kind==='market-buy'&&o.commodityId===commodityId);
 assert.equal((await a.step({kind:'market-buy',commodityId,quantity:v.travel.routes[0].requiredSupplies[commodityId],maxUnitCopper:q.unitCopper})).status,'committed');}
 assert.equal((await a.step(travelIntent(travelVilla))).status,'committed');
 assert.equal((await a.step({kind:duelStart})).status,'rejected'); // arrival at night
 await a.step({kind:'rest-time'});
 for(let i=0;i<3;i++)await a.step({kind:'wait-hour'});
 await a.step({kind:'wait-quarter'});
 const v=await a.view();assert.equal(v.scene.minuteOfDay,600);assert.ok(v.options.some(o=>o.kind===duelStart));assert.equal(v.market,null);return a;
}
test('W08.5.19b duel: genuine controller CAS, rejection of remote/tampered/other actions, journal transfer and recovery',async()=>{
 const a=await reachSira(0),before=await a.view();
 assert.equal((await a.step({kind:duelStart,hp:999})).status,'rejected');
 assert.equal((await a.step({kind:duelStart})).status,'committed');
 let v=await a.view();assert.equal(v.adventure.duel.status,'active');assert.equal(v.adventure.duel.opponentId,'npc:sira');assert.equal(v.adventure.exclusive,true);
 assert.deepEqual(v.options.map(x=>x.kind),[duelForce,duelAgile,duelGuard,duelYield]);
 const raw=await a.storage.read();for(const x of [{kind:'wait-hour'},travelIntent(duelOrigin),{kind:duelForce,roll:20},{kind:'market-access'}])assert.equal((await a.step(x)).status,'rejected');
 await assert.rejects(commitGameplaySession(a.storage,a.identity,{kind:'wait-hour'},v.scene.revision),/duelo/);assert.equal(await a.storage.read(),raw);
 const cmd=controllerCommand(v,{kind:duelGuard}),bad={read:a.storage.read,compareAndSwap:async()=>{throw Error('disk')}};
 assert.equal((await executeCanonicalScenario(bad,a.identity,cmd)).status,'write-failed');
 const result=await Promise.all([executeCanonicalScenario(a.storage,a.identity,cmd),executeCanonicalScenario(a.storage,a.identity,cmd)]);assert.deepEqual(result.map(x=>x.status).sort(),['committed','conflict']);
 v=await a.view();assert.equal(v.adventure.duel.round,1);assert.equal(v.adventure.duel.focus,true);assert.deepEqual(v.wallet,before.wallet);
 const slots=JSON.parse(await a.storage.read());slots.primary='damaged';a.storage.replace(JSON.stringify(slots));
 const info=await canonicalArchiveInfo(await a.storage.read(),a.identity);assert.equal(info.status,'recovery');
 assert.equal((await recoverCanonicalCampaign(a.storage,a.identity,info.revision,info.token)).status,'committed');assert.equal((await a.step({kind:duelGuard})).status,'committed');
 assert.deepEqual((await a.view()).adventure,v.adventure);
 const ex=await exportCanonicalCampaign(a.storage,a.identity),archive=await canonicalArchiveInfo(ex.raw,a.identity),copy=usStorage();
 assert.equal((await importCanonicalCampaign(copy,a.identity,ex.raw,archive.token)).status,'committed');assert.deepEqual((await candidateView(copy,a.identity)).adventure,v.adventure);
 await a.step({kind:duelYield});const end=await a.view();assert.equal(end.adventure.duel.status,'yielded');assert.equal(end.adventure.exclusive,false);assert.ok(end.options.some(o=>o.kind==='wait-hour'));assert.equal((await a.step({kind:duelStart})).status,'rejected');
});
test('W08.5.19b duel: defeat is an exclusive journal state, recovery is finite and preserves the loss',async()=>{
 const a=await reachSira(13);await a.step({kind:duelStart});await a.step({kind:duelForce});await a.step({kind:duelForce});
 const v=await a.view();assert.equal(v.adventure.duel.status,'defeated');assert.equal(v.adventure.hero.hp,0);assert.deepEqual(v.options.map(x=>x.kind),[duelRecover]);
 assert.equal((await a.step({kind:'wait-hour'})).status,'rejected');assert.equal((await a.step(travelIntent(duelOrigin))).status,'rejected');
 assert.equal((await a.step({kind:duelRecover})).status,'committed');
 const after=await a.view();assert.equal(after.scene.tick,v.scene.tick+60);assert.equal(after.adventure.hero.hp,1);assert.equal(after.adventure.duel.status,'defeated');assert.equal(after.adventure.exclusive,false);assert.deepEqual(after.wallet,v.wallet);
 assert.equal((await a.step({kind:duelRecover})).status,'rejected');assert.equal((await a.step({kind:duelStart})).status,'rejected');
});

// W08.5.19c: multiactor journal, local testimony, class and consent.
const siraIntent=choiceId=>({kind:'dialogue-choice',npcId:'npc:sira',choiceId});
const siraTopic=id=>'sira-'+id+'-v1';
const siraStep=(a,id)=>a.step(siraIntent(siraTopic(id)));
async function siraContext(a){const r=await inspectGameplaySession(await a.storage.read(),a.identity);assert.equal(r.status,'ready');return gameplaySocialContext(r.session,a.identity,'npc:sira')}
test('W08.5.19c dialogue: scope, testable skills, refusal of omniscience and independent interlocutor memory',async()=>{
 const a=await reachSira(0),v=await a.view(),raw=await a.storage.read();
 assert.deepEqual(v.options.filter(x=>x.kind==='dialogue-choice').map(x=>[x.npcId,x.choiceId]),[['npc:sira',siraTopic('ask-forest')],['npc:sira',siraTopic('ask-terms')]]);
 for(const action of [siraIntent(siraTopic('clarify-source')),maelaIntent('ask-proof'),{...siraIntent(siraTopic('ask-forest')),npcId:'npc:elian'},{...siraIntent(siraTopic('ask-forest')),natural:20}])assert.equal((await a.step(action)).status,'rejected');
 assert.equal(await a.storage.read(),raw);
 assert.equal((await siraStep(a,'ask-forest')).status,'committed');
 assert.equal((await siraStep(a,'clarify-source')).status,'committed');
 let after=await a.view();assert.equal(after.dialogue[0].npcName,'Sira Neral');assert.equal(after.dialogue[0].knowledge.certainty,'testimony');
 assert.deepEqual(after.dialogue[1].check,{skill:'Persuasión',natural:3,bonus:0,total:3,dc:12,success:false});
 assert.equal(after.dialogue[1].knowledge,undefined);
 assert.equal((await siraStep(a,'clarify-source')).status,'rejected');
 assert.equal((await siraStep(a,'accept-uncertainty')).status,'committed');
 assert.equal((await siraContext(a)).relationship.trust,0);
 assert.equal((await siraStep(a,'ask-terms')).status,'committed');
 assert.equal((await siraStep(a,'respect-terms')).status,'committed');
 assert.equal((await siraStep(a,'threaten')).status,'rejected');
 after=await a.view();assert.deepEqual(after.wallet,v.wallet);assert.equal(after.market,null);
 assert.ok(!JSON.stringify(after).includes('carta de recomendación'));assert.ok(!JSON.stringify(after).includes('"trust"'));
 assert.equal((await a.step(travelIntent(duelOrigin))).status,'committed');
 while((await a.view()).scene.minuteOfDay<720)assert.equal((await a.step({kind:'wait-hour'})).status,'committed');
 assert.equal((await a.step(maelaIntent('ask-records'))).status,'committed');
 after=await a.view();assert.equal(after.dialogue.at(-1).npcName,'Maela Vard');assert.match(after.dialogue.at(-1).reply,/466/);
 assert.equal(after.dialogue.filter(x=>x.npcId==='npc:sira').length,5);
 const loaded=await inspectGameplaySession(await a.storage.read(),a.identity);
 assert.deepEqual(gameplaySocialContext(loaded.session,a.identity,'npc:maela').dialogueMemory.map(x=>x.choiceId),['ask-records']);
 assert.equal((await a.step(siraIntent(siraTopic('ask-terms')))).status,'rejected');
});
test('W08.5.19c dialogue: skill-trained hero, deterministic successful testimony and concurrent persistence',async()=>{
 const a=await reachSira(9,{...alborHero,className:'Bardo'});
 await siraStep(a,'ask-forest');const v=await a.view(),cmd=controllerCommand(v,siraIntent(siraTopic('clarify-source'))),raw=await a.storage.read();
 const bad={read:a.storage.read,compareAndSwap:async()=>{throw Error('disk')}};
 assert.equal((await executeCanonicalScenario(bad,a.identity,cmd)).status,'write-failed');assert.equal(await a.storage.read(),raw);
 const results=await Promise.all([executeCanonicalScenario(a.storage,a.identity,cmd),executeCanonicalScenario(a.storage,a.identity,cmd)]);
 assert.deepEqual(results.map(x=>x.status).sort(),['committed','conflict']);
 const after=await a.view(),exchange=after.dialogue.at(-1);
 assert.deepEqual(exchange.check,{skill:'Persuasión',natural:12,bonus:4,total:16,dc:12,success:true});
 assert.deepEqual(exchange.knowledge,{factId:'fact:incendio-cenizas',certainty:'testimony',detail:'reconstruccion-referida'});
 assert.equal((await siraContext(a)).relationship.trust,0);
 const ex=await exportCanonicalCampaign(a.storage,a.identity),info=await canonicalArchiveInfo(ex.raw,a.identity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,a.identity,ex.raw,info.token)).status,'committed');assert.deepEqual(await candidateView(target,a.identity),after);
 const slots=JSON.parse(await target.read());slots.primary='damaged';target.replace(JSON.stringify(slots));
 const rec=await canonicalArchiveInfo(await target.read(),a.identity);
 assert.equal((await recoverCanonicalCampaign(target,a.identity,rec.revision,rec.token)).status,'committed');
 const old=await candidateView(target,a.identity);assert.equal(old.dialogue.length,1);
 assert.equal((await executeCanonicalScenario(target,a.identity,controllerCommand(old,siraIntent(siraTopic('clarify-source'))))).status,'committed');
 assert.deepEqual((await candidateView(target,a.identity)).dialogue,after.dialogue);
});
test('W08.5.19c dialogue: threat has tangible consequence, guarded refusal, delayed repair and no automatic friendship',async()=>{
 const a=await reachSira(13);await siraStep(a,'ask-terms');
 assert.equal((await siraStep(a,'threaten')).status,'committed');
 let v=await a.view(),c=await siraContext(a),raw=await a.storage.read();
 assert.equal(c.relationship.unresolvedHarm,1);assert.equal(c.relationship.trust,-15);assert.equal(v.adventure.duel.refused,true);
 assert.ok(!v.options.some(o=>o.kind===duelStart));assert.equal((await a.step({kind:duelStart})).status,'rejected');
 await assert.rejects(commitGameplaySession(a.storage,a.identity,{kind:duelStart},v.scene.revision),/Sira rechaza/);
 assert.equal(await a.storage.read(),raw);
 assert.equal((await siraStep(a,'ask-forest')).status,'committed');assert.match((await a.view()).dialogue.at(-1).reply,/No te debo/);
 assert.equal((await siraStep(a,'clarify-source')).status,'rejected');
 assert.equal((await siraStep(a,'apologize')).status,'committed');
 assert.equal((await siraContext(a)).relationship.unresolvedHarm,1);
 assert.equal((await siraStep(a,'reconcile')).status,'rejected');assert.equal((await a.view()).commitments.at(-1).status,'awaiting-review');
 for(let i=0;i<3;i++)assert.equal((await a.step({kind:'rest-time'})).status,'committed');
 v=await a.view();assert.equal(v.commitments.at(-1).status,'ready');
 assert.equal((await siraStep(a,'reconcile')).status,'committed');
 v=await a.view();c=await siraContext(a);
 assert.equal(c.relationship.unresolvedHarm,0);assert.equal(c.relationship.trust,-2);assert.notEqual(c.relationship.stance,'friendly');assert.equal(v.commitments.at(-1).status,'reviewed');
 assert.equal(v.adventure.duel.refused,undefined);assert.ok(v.options.some(o=>o.kind===duelStart));
 assert.equal((await siraStep(a,'reconcile')).status,'rejected');assert.equal((await siraStep(a,'threaten')).status,'rejected');
 // Her own social events stay private to her, even after a completed day.
 const loaded=await inspectGameplaySession(await a.storage.read(),a.identity),w=unifiedWorldView(gameplayConfirmedWorld(loaded.session,a.identity));
 assert.equal(w.living.heroRelationships.find(x=>x.observerId==='npc:maela').trust,0);
 assert.ok(w.chronicle.filter(x=>x.category==='social').every(x=>x.knownBy.length===1&&x.knownBy[0]==='npc:sira'));
});
test('W08.5.19c dialogue: optional hero-independent alternatives, exact opening, no Elian while interior planned',async()=>{
 const storage=usStorage(),id={campaignId:'campaign:sira-preview',heroId:'hero:test'};
 assert.equal((await startGameplaySession(storage,id,'place:valdoria-villa')).status,'committed');
 const view=async()=>{const r=await gameplayControllerView(storage,id);assert.equal(r.status,'ready');return r.view};
 const step=async a=>executeGameplayCommand(storage,id,controllerCommand(await view(),a));
 for(const kind of ['rest-time','wait-hour','wait-hour'])assert.equal((await step({kind})).status,'committed');
 let v=await view();assert.equal(v.scene.minuteOfDay,600);
 assert.ok(!v.options.some(x=>x.npcId==='npc:elian'));
 assert.equal((await step(siraIntent(siraTopic('ask-forest')))).status,'committed');
 assert.ok(!(await view()).options.some(x=>x.choiceId===siraTopic('clarify-source')));
 assert.equal((await step(siraIntent(siraTopic('accept-uncertainty')))).status,'committed');
 for(let i=0;i<4;i++)assert.equal((await step({kind:'wait-hour'})).status,'committed');
 v=await view();assert.ok(!v.options.some(x=>x.kind==='dialogue-choice'));
 const before=await storage.read();await assert.rejects(commitGameplaySession(storage,id,siraIntent(siraTopic('ask-terms')),v.scene.revision),/no disponible/);
 assert.equal(await storage.read(),before);assert.equal(v.dialogue.length,2);
});

// W08.5.19d candidate interior: pure replay exercises boundary permutations
// without repeatedly simulating the whole economy; one real controller/transfer
// path below still validates settled purchases, CAS, world state and UI projection.
import {gameplayTravelView,gameplayDialogueView} from './gameplay-session.mjs';
const innPlace='place:ultima-lumbre',innEnter={kind:'inn-enter-v1'},innExit={kind:'inn-exit-v1'};
const elianIntent=id=>({kind:'dialogue-choice',npcId:'npc:elian',choiceId:'elian-'+id+'-v1'});
const innId={campaignId:'campaign:inn-replay',heroId:'hero:inn'};
const appendInn=(s,...actions)=>({...s,revision:s.revision+actions.length,actions:[...s.actions,...actions]});
function waitActions(minutes){
 const actions=[];for(const [kind,n] of [['rest-time',480],['wait-hour',60],['wait-quarter',15]])while(minutes>=n){actions.push({kind});minutes-=n}
 assert.equal(minutes,0);return actions;
}
function innJournalAt(minute){
 // Exactly the existing confirmed 118-hour route and six units of each good for both directions.
 const actions=[{kind:'market-buy',commodityId:'grain',quantity:6,maxUnitCopper:4},{kind:'market-buy',commodityId:'water',quantity:6,maxUnitCopper:5},{...travelIntent(travelVilla),kind:'travel-funded'}];
 const arrive=118*60+30,wait=(minute-arrive%1440+1440)%1440;
 return {version:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,...innId,locationId:localMarketPlace,revision:actions.length+waitActions(wait).length,actions:[...actions,...waitActions(wait)]};
}
const innTravel=s=>gameplayTravelView(s,innId);
const innDialogue=s=>gameplayDialogueView(s,innId);
test('W08.5.19f route: Villa–Bosque–Villa–Vado is funded, persistent and within the shared horizon',()=>{
 const start=innJournalAt(600);
 const inVilla=appendInn(start,{kind:'market-access'});
 const fundedAtVilla=appendInn(inVilla,
  {kind:'market-buy',commodityId:'grain',quantity:11,maxUnitCopper:4},
  {kind:'market-buy',commodityId:'water',quantity:11,maxUnitCopper:5});
 const outbound=innTravel(fundedAtVilla);
 assert.deepEqual(outbound.routes.map(x=>x.connectionId),['connection:val-villa-vado','connection:val-villa-bosque']);
 const forestRoute=outbound.routes[1];assert.equal(forestRoute.minutes,190*60);assert.equal(forestRoute.returnMinutes,308*60);
 assert.deepEqual(forestRoute.requiredSupplies,{grain:11,water:11});assert.equal(forestRoute.available,true);
 assert.throws(()=>innTravel(appendInn(fundedAtVilla,{kind:'travel-funded',connectionId:'connection:val-villa-bosque',toId:'place:puerto-sauce'})),/ruta de viaje no autorizada/);
 const atForest=appendInn(fundedAtVilla,{kind:'travel-funded',connectionId:'connection:val-villa-bosque',toId:'place:bosque-cenizas'});
 assert.equal(innTravel(atForest).routes[0].connectionId,'connection:val-villa-bosque');
 assert.equal(innTravel(atForest).routes[0].requiredSupplies.grain,7);
 const backToVilla=appendInn(atForest,{kind:'travel-funded',connectionId:'connection:val-villa-bosque',toId:'place:valdoria-villa'});
 assert.equal(innTravel(backToVilla).routes[0].connectionId,'connection:val-villa-vado');
 const atVado=appendInn(backToVilla,{kind:'travel-funded',connectionId:'connection:val-villa-vado',toId:'place:vado-albor'});
 const result=innTravel(atVado),journeys=result.history.slice(-3);
 assert.deepEqual(journeys.map(x=>[x.fromId,x.toId]),[['place:valdoria-villa','place:bosque-cenizas'],['place:bosque-cenizas','place:valdoria-villa'],['place:valdoria-villa','place:vado-albor']]);
 assert.equal(journeys.reduce((n,x)=>n+x.arrivedAt-x.departedAt,0),498*60);assert.equal(result.history.reduce((n,x)=>n+x.arrivedAt-x.departedAt,0),616*60);
 assert.equal(result.routes.length,1);assert.equal(result.routes[0].connectionId,'connection:val-villa-vado');
 assert.ok(result.history.at(-1).arrivedAt<=32*1440);
 assert.equal(castCanon.routes.length,0);
});

test('W08.5.19g forest: canonical wildlife signs become a one-time persisted observation without spawning encounters',()=>{
 const start=innJournalAt(600),atVilla=appendInn(start,{kind:'market-access'});
 const funded=appendInn(atVilla,{kind:'market-buy',commodityId:'grain',quantity:11,maxUnitCopper:4},{kind:'market-buy',commodityId:'water',quantity:11,maxUnitCopper:5});
 const atForest=appendInn(funded,{kind:'travel-funded',connectionId:'connection:val-villa-bosque',toId:'place:bosque-cenizas'});
 const before=innTravel(atForest);assert.equal(before.forestSurvey.available,true);assert.equal(before.discoveries.length,0);
 const surveyed=appendInn(atForest,{kind:'forest-survey-v1'}),after=innTravel(surveyed);
 assert.equal(after.forestSurvey.available,false);assert.equal(after.forestSurvey.reason,'already-recorded');assert.equal(after.discoveries.length,1);
 assert.equal(after.discoveries[0].id,'discovery:bosque-cenizas-traces-v1');assert.equal(after.discoveries[0].placeId,'place:bosque-cenizas');
 assert.deepEqual(after.discoveries[0].observations.map(x=>x.creatureId),['creature:lobo-ceniza','creature:ciervo-bruma']);
 assert.ok(after.discoveries[0].observations.every(x=>typeof x.signs==='string'&&x.signs.length>0));
 assert.throws(()=>innTravel(appendInn(surveyed,{kind:'forest-survey-v1'})),/inspección del bosque no disponible/);
 assert.equal(castCanon.routes.length,0);
});
test('W08.5.19d inn: canonical parent, opening windows, exit reservation, no teleportation, no free lodging or duplicate discovery',()=>{
 for(const [minute,available] of [[465,false],[480,true],[810,true],[825,false],[840,false],[1080,true],[1290,true],[1305,false],[1320,false]]){
  const s=innJournalAt(minute),v=innTravel(s);
  assert.equal(v.interior.action.available,available);assert.equal(v.interior.firstEnteredAt,null);
  if(!available)assert.throws(()=>innTravel(appendInn(s,innEnter)),/no disponible/);
 }
 const close=innJournalAt(810),inside=appendInn(close,innEnter),v=innTravel(inside);
 assert.equal(v.interior.inside,true);assert.equal(v.interior.actionBudget,0);assert.equal(v.routes.length,0);assert.equal(v.interior.history.length,1);
 assert.equal(innDialogue(inside).options.length,0);
 for(const a of [{kind:'wait-quarter'},elianIntent('ask-forest'),{kind:'rest-time'},{kind:'resolved-social',npcId:'npc:elian',outcome:'help'}])assert.throws(()=>innTravel(appendInn(inside,a)),/reservar la salida/);
 assert.throws(()=>innTravel(appendInn(inside,innEnter)),/no disponible/);
 const exited=appendInn(inside,innExit),out=innTravel(exited);
 assert.equal(out.interior.inside,false);assert.equal(out.interior.firstEnteredAt,v.interior.firstEnteredAt);assert.equal(out.routes[0].toId,localMarketPlace);
 assert.equal(out.interior.action.available,false);assert.equal(out.interior.history.length,2);
 assert.throws(()=>innTravel(appendInn(exited,innExit)),/no disponible/);
 const reopen=appendInn(exited,...waitActions(240),innEnter),again=innTravel(reopen);
 assert.equal(again.interior.history.length,3);assert.equal(again.interior.firstEnteredAt,v.interior.firstEnteredAt);
 assert.throws(()=>innTravel(appendInn(innJournalAt(600),{...innEnter,toId:'place:bosque-cenizas'})),/no disponible/);
 assert.throws(()=>innTravel(appendInn({...close,actions:[],revision:0},innEnter)),/no disponible/);
 assert.equal(castCanon.locations.find(p=>p.id===innPlace).availability,'planned');
});
test('W08.5.19d inn dialogue: genuine prior Sira testimony only, alternative without Sira, no private secrets or remote actions',()=>{
 const base=innJournalAt(600),noSira=appendInn(base,innEnter,elianIntent('ask-forest'));
 assert.ok(!innDialogue(noSira).options.some(o=>o.choiceId==='elian-compare-sira-v1'));
 assert.throws(()=>innDialogue(appendInn(noSira,elianIntent('compare-sira'))),/incompatible/);
 const uncertain=appendInn(noSira,elianIntent('note-uncertainty'));
 assert.equal(innDialogue(uncertain).history.at(-1).npcName,'Elian Sorel');
 assert.ok(!innDialogue(uncertain).options.some(o=>o.choiceId==='elian-note-uncertainty-v1'));
 const both=appendInn(base,siraIntent(siraTopic('ask-forest')),innEnter,elianIntent('ask-forest'));
 assert.ok(innDialogue(both).options.some(o=>o.choiceId==='elian-compare-sira-v1'));
 const compared=appendInn(both,elianIntent('compare-sira')),v=innDialogue(compared);
 assert.deepEqual(v.history.map(x=>x.npcId),['npc:sira','npc:elian','npc:elian']);
 assert.deepEqual(v.history.at(-1).knowledge,{factId:'fact:incendio-cenizas',certainty:'testimony',detail:'coincidencia-sin-verificacion-independiente'});
 assert.match(v.history.at(-1).reply,/no significa que sean dos testigos independientes/);
 assert.ok(!v.options.some(o=>o.choiceId==='elian-note-uncertainty-v1'));
 assert.ok(!JSON.stringify(v).includes('familia endeudada'));
 assert.throws(()=>innDialogue(appendInn(compared,{...elianIntent('compare-sira'),factId:'fact:incendio-cenizas'})),/no disponible/);
 assert.throws(()=>innDialogue(appendInn(base,elianIntent('ask-forest'))),/no disponible/);
 assert.throws(()=>innDialogue(appendInn(compared,siraIntent(siraTopic('ask-terms')))),/no disponible/);
 assert.throws(()=>innTravel(appendInn(compared,{...travelIntent(localMarketPlace),kind:'travel-funded'})),/ruta de viaje/);
 assert.throws(()=>innTravel(appendInn(compared,{kind:'market-access'})),/mercado/);
});
test('W08.5.19d inn dialogue: Elian refuses coercion, retains harm and repairs separately after explicit next-day visit',()=>{
 const base=appendInn(innJournalAt(600),innEnter,elianIntent('ask-hospitality'));
 const respect=appendInn(base,elianIntent('respect-hospitality'));
 assert.equal(gameplaySocialContext(respect,innId,'npc:elian').relationship.trust,0);
 assert.throws(()=>innDialogue(appendInn(respect,elianIntent('threaten-exclusion'))),/incompatible/);
 const harm=appendInn(base,elianIntent('threaten-exclusion'),elianIntent('ask-forest'),elianIntent('apologize'));
 const c=gameplaySocialContext(harm,innId,'npc:elian');
 assert.equal(c.relationship.unresolvedHarm,1);assert.equal(c.relationship.trust,-14);assert.equal(innDialogue(harm).history.at(-2).knowledge,undefined);
 assert.equal(innDialogue(harm).commitments.at(-1).status,'awaiting-review');
 assert.throws(()=>innDialogue(appendInn(harm,elianIntent('retract'))),/incompatible/);
 const day2=appendInn(harm,innExit,...waitActions(1440-90),innEnter);
 assert.equal(innDialogue(day2).commitments.at(-1).status,'ready');
 const repaired=appendInn(day2,elianIntent('retract')),r=gameplaySocialContext(repaired,innId,'npc:elian');
 assert.equal(r.relationship.unresolvedHarm,0);assert.equal(r.relationship.trust,-2);assert.equal(innDialogue(repaired).commitments.at(-1).status,'reviewed');
 assert.deepEqual(r.memory.map(x=>x.kind),['threat','apology','restitution']);
 assert.throws(()=>innDialogue(appendInn(repaired,elianIntent('retract'))),/incompatible/);
 assert.equal(innTravel(repaired).interior.history.length,3);
});
test('W08.5.19d inn: actual controller arrival, atomic entry, wallet and local choices, transfer/recovery and explicit exit',async()=>{
 const a=await reachSira(23),before=await a.view(),cmd=controllerCommand(before,innEnter),raw=await a.storage.read();
 assert.equal(before.travel.interior.action.kind,'inn-enter-v1');assert.equal(before.travel.interior.firstEnteredAt,null);
 assert.equal((await a.step({...innEnter,toId:'place:bosque-cenizas'})).status,'rejected');
 assert.equal(await a.storage.read(),raw);
 const bad={read:a.storage.read,compareAndSwap:async()=>{throw Error('disk')}};
 assert.equal((await executeCanonicalScenario(bad,a.identity,cmd)).status,'write-failed');
 const results=await Promise.all([executeCanonicalScenario(a.storage,a.identity,cmd),executeCanonicalScenario(a.storage,a.identity,cmd)]);
 assert.deepEqual(results.map(x=>x.status).sort(),['committed','conflict']);
 let v=await a.view();assert.equal(v.scene.location.id,innPlace);assert.equal(v.scene.tick,before.scene.tick+15);
 assert.equal(v.travel.interior.firstEnteredAt,v.scene.tick);assert.deepEqual(v.wallet,before.wallet);assert.equal(v.market,null);
 assert.ok(v.scene.scheduledPeople.some(n=>n.id==='npc:elian'));assert.ok(!v.scene.scheduledPeople.some(n=>n.id==='npc:sira'));
 assert.ok(!v.options.some(o=>['travel','market-access','rest-time','sira-duel-start-v1'].includes(o.kind)));
 assert.equal((await a.step(elianIntent('ask-forest'))).status,'committed');
 v=await a.view();assert.equal(v.dialogue.at(-1).npcName,'Elian Sorel');
 const ex=await exportCanonicalCampaign(a.storage,a.identity),info=await canonicalArchiveInfo(ex.raw,a.identity),target=usStorage();
 assert.equal((await importCanonicalCampaign(target,a.identity,ex.raw,info.token)).status,'committed');
 assert.deepEqual(await candidateView(target,a.identity),v);
 const slots=JSON.parse(await target.read());slots.primary='damaged';target.replace(JSON.stringify(slots));const rec=await canonicalArchiveInfo(await target.read(),a.identity);
 assert.equal((await recoverCanonicalCampaign(target,a.identity,rec.revision,rec.token)).status,'committed');
 const restored=await candidateView(target,a.identity);assert.equal(restored.scene.location.id,innPlace);assert.equal(restored.dialogue.length,0);assert.equal(restored.travel.interior.firstEnteredAt,v.travel.interior.firstEnteredAt);
 assert.equal((await a.step(innExit)).status,'committed');
 const end=await a.view();assert.equal(end.scene.location.id,travelVilla);assert.deepEqual(end.wallet,before.wallet);assert.equal(end.travel.interior.history.length,2);assert.equal(end.travel.interior.firstEnteredAt,v.travel.interior.firstEnteredAt);
 assert.ok(!end.options.some(o=>o.npcId==='npc:elian'));assert.ok(end.options.some(o=>o.kind==='travel'));
});
