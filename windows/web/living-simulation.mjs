// W05.4 — bounded, deterministic living-world sandbox.
// One hour of GAME time per frame; no real-time timer, cloud request or production-save mutation.
// The journal is authoritative for this sandbox only. External observations must be verified by the caller.
import {castCanon} from './world-cast.mjs';
import {plannedRoutine} from './character-life.mjs';
import {createContinuity,appendSocialEvent,relationshipView} from './character-continuity.mjs';
import {createAgendas,agendaView,agendaInitiatives,appendAgendaOutcome} from './npc-agenda.mjs';
import {autonomyProfiles,proposeNpcDecision} from './npc-autonomy.mjs';
import {createDynamics,dynamicsView,appendDynamicsEvent,proposeSocialDynamics,socialOpportunities} from './npc-dynamics.mjs';
const fail=m=>{throw Error('Living simulation: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const clone=o=>JSON.parse(JSON.stringify(o));
const HOUR=60,DAY=1440,MAX=32*24;
const npcs=castCanon.characters;
const byId=new Map(npcs.map(n=>[n.id,n]));
const byOpportunity=new Map(socialOpportunities.map(p=>[p.id,p]));
const permitted=new Map(autonomyProfiles.map(p=>[p.id,new Set(p.actions.flatMap(a=>a.requires))]));
const preparatory=new Set(['prepare-tribunal-case','plan-workshop','inspect-equipment','inventory-stores']);
const urgent=new Set(['halt-unsafe-work','refuse-coercion','offer-guest-assistance']);
const frameKeys=['tick','signals','notices','social'];
const hasNpc=x=>byId.has(x);
const textId=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,100}$/.test(x);
export function emptyLivingFrame(tick){return {tick,signals:[],notices:[],social:[]}}
function initial(s){
 return {tick:s.startTick,day:Math.floor(s.startTick/DAY),agenda:createAgendas(s.campaignId,s.startTick),social:createContinuity(s.heroId),dynamics:createDynamics(s.campaignId,s.startTick),people:npcs.map(n=>({npcId:n.id,placeId:plannedRoutine(n.id,s.startTick%DAY).placeId,energy:80,attempted:[]})),lastActions:[],consequenceActions:[]};
}
function validateFrame(f,r){
 if(!exact(f,frameKeys)||f.tick!==r.tick+HOUR||!Array.isArray(f.signals)||f.signals.length>28||!Array.isArray(f.notices)||f.notices.length>8||!Array.isArray(f.social)||f.social.length>8)fail('frame inválido');
 const signals=new Set(),notices=new Set();
 for(const x of f.signals){
  if(!exact(x,['npcId','tag'])||!permitted.get(x.npcId)?.has(x.tag)||signals.has(x.npcId+'|'+x.tag))fail('señal no autorizada');
  signals.add(x.npcId+'|'+x.tag);
 }
 for(const n of f.notices){
  const p=byOpportunity.get(n?.opportunityId),k=n?.opportunityId+'|'+n?.observerId;
  if(!exact(n,['opportunityId','observerId'])||!p||![p.initiator,p.recipient].includes(n.observerId)||notices.has(k))fail('aviso inválido');
  notices.add(k);
  if(n.observerId===p.recipient&&!dynamicsView(r.dynamics,r.tick).some(x=>x.opportunityId===p.id&&['offered','accepted'].includes(x.status)))fail('aviso sin oferta previa');
 }
 for(const e of f.social)if(!exact(e,['observerId','subjectId','kind','evidenceId'])||!hasNpc(e.observerId)||!textId(e.evidenceId))fail('evidencia social inválida');
}
function applyFrame(r,f){
 validateFrame(f,r);const tick=f.tick,day=Math.floor(tick/DAY);
 r.lastActions=[];
 if(day!==r.day){for(const p of r.people)p.attempted=[];r.day=day;}
 // Sandbox local schedules model only home and its immediate interiors; no inter-settlement travel.
 for(const p of r.people){
  const plan=plannedRoutine(p.npcId,tick%DAY);p.placeId=plan.placeId;
  if(plan.availability==='rest'||p.energy<15)p.energy=Math.min(100,p.energy+12);
 }
 for(const e of f.social){
  const seq=r.social.revision+1;
  r.social=appendSocialEvent(r.social,{...e,id:'sim:social:'+seq,seq,tick},r.social.revision).nextState;
 }
 for(const p of r.people){
  for(const g of agendaView(r.agenda,p.npcId,tick)){
   if(!g.canReplan||g.attemptedToday||plannedRoutine(p.npcId,tick%DAY).availability!=='open'||p.energy<20)continue;
   const seq=r.agenda.revision+1;
   r.agenda=appendAgendaOutcome(r.agenda,{id:'sim:agenda:'+seq,seq,tick,npcId:p.npcId,goalIndex:g.goalIndex,kind:'replan',actionId:null,evidenceId:'sim:plan:'+seq},r.agenda.revision).nextState;
   r.lastActions.push({npcId:p.npcId,kind:'replan',goalIndex:g.goalIndex});
  }
 }
 const notices=new Map(f.notices.map(n=>[n.opportunityId+'|'+n.observerId,{...n,tick}]));
 // Local correspondence is delivered after one hour only within the same home settlement.
 // Distant offers require an explicit verified notice; no imaginary intercity courier.
 for(const d of dynamicsView(r.dynamics,tick)){
  const p=byOpportunity.get(d.opportunityId);
  if(d.status==='offered'&&tick>=d.offeredAt+HOUR&&byId.get(p.initiator).homeId===byId.get(p.recipient).homeId)notices.set(p.id+'|'+p.recipient,{opportunityId:p.id,observerId:p.recipient,tick});
 }
 const presence=r.people.map(p=>({npcId:p.npcId,placeId:p.placeId,energy:p.energy}));
 const occupied=new Set();
 const socialProposals=proposeSocialDynamics(r.dynamics,{tick,agendaState:r.agenda,socialState:r.social,presence,observations:[...notices.values()]});
 for(const d of socialProposals){
  const seq=r.dynamics.revision+1;
  r.dynamics=appendDynamicsEvent(r.dynamics,{id:'sim:dynamics:'+seq,seq,tick,opportunityId:d.opportunityId,actorId:d.actorId,kind:d.kind,evidenceId:'sim:dialogue:'+seq},r.dynamics.revision).nextState;
  occupied.add(d.actorId);occupied.add(d.targetId);
  for(const p of r.people.filter(x=>occupied.has(x.npcId)&&[d.actorId,d.targetId].includes(x.npcId)))p.energy=Math.max(0,p.energy-5);
  r.lastActions.push({npcId:d.actorId,kind:d.kind,targetId:d.targetId,opportunityId:d.opportunityId});
 }
 for(const p of r.people){
  if(occupied.has(p.npcId))continue;
  const candidates=agendaInitiatives(r.agenda,p.npcId,tick);
  const ids=new Set(candidates.map(a=>a.actionId)),profile=autonomyProfiles.find(x=>x.id===p.npcId);
  const excluded=profile.actions.filter(a=>!ids.has(a.id)&&!urgent.has(a.id)&&a.id!=='review-supply-shortfall').map(a=>a.id);
  const decision=proposeNpcDecision({npcId:p.npcId,tick,placeId:p.placeId,energy:p.energy,observations:f.signals.filter(x=>x.npcId===p.npcId).map(x=>({tag:x.tag,observerId:p.npcId,observedTick:tick})),completedToday:[...new Set([...p.attempted,...excluded])],socialState:null,visitorId:null});
  if(decision.kind!=='initiative')continue;
  const a=decision.action,goal=candidates.find(x=>x.actionId===a.id);
  p.attempted.push(a.id);p.energy=Math.max(0,p.energy-a.effort*10);
  // Only private preparatory tasks can resolve here. Contracts, pay, supplies and external effects cannot.
  const resolved=preparatory.has(a.id)&&!!goal;
  if(resolved){
   const seq=r.agenda.revision+1;
   r.agenda=appendAgendaOutcome(r.agenda,{id:'sim:agenda:'+seq,seq,tick,npcId:p.npcId,goalIndex:goal.goalIndex,kind:'succeeded',actionId:a.id,evidenceId:'sim:prep:'+seq},r.agenda.revision).nextState;
  }
  r.lastActions.push({npcId:p.npcId,kind:resolved?'prepared':'requires-resolution',actionId:a.id});
  if(a.id==='review-supply-shortfall')r.consequenceActions.push({tick,npcId:p.npcId,actionId:a.id,kind:'requires-resolution'});
 }
 r.tick=tick;return r;
}
function replay(s){
 if(!exact(s,['schemaVersion','canonId','canonVersion','campaignId','heroId','startTick','revision','frames'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!int(s.startTick,0,999950000)||s.startTick%HOUR!==0||!Array.isArray(s.frames)||s.frames.length>MAX||s.revision!==s.frames.length)fail('historial incompatible');
 const r=initial(s);for(const f of s.frames)applyFrame(r,f);return r;
}
export function createLivingSimulation(campaignId,heroId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,heroId,startTick,revision:0,frames:[]};replay(s);return freeze(s);
}
export function restoreLivingSimulation(s){replay(s);return freeze(clone(s))}
export function advanceLivingSimulation(s,frames,expectedRevision){
 const r=replay(s);
 if(expectedRevision!==s.revision||!Array.isArray(frames)||frames.length<1||frames.length>24||s.revision+frames.length>MAX)fail('límite o revisión');
 for(const f of frames)applyFrame(r,f);
 return freeze({...s,revision:s.revision+frames.length,frames:[...clone(s.frames),...clone(frames)]});
}
export function livingSimulationView(s){
 const r=replay(s);
 return freeze({tick:r.tick,day:r.day,people:r.people.map(p=>({...p,agendas:agendaView(r.agenda,p.npcId,r.tick)})),agreements:dynamicsView(r.dynamics,r.tick),lastActions:r.lastActions,consequenceActions:r.consequenceActions,heroRelationships:npcs.map(n=>relationshipView(r.social,n.id,s.heroId)),relationships:npcs.flatMap(a=>npcs.filter(b=>b.id!==a.id).map(b=>relationshipView(r.social,a.id,b.id)))});
}
