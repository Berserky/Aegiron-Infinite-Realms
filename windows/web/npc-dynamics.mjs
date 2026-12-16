// W05.3 — bilateral NPC negotiations, isolated deterministic prototype.
// The authoritative caller supplies actual presence and scoped observations.
// A proposal, acceptance or promise never transfers resources or completes an agenda.
import {castCanon} from './world-cast.mjs';
import {plannedRoutine} from './character-life.mjs';
import {relationshipView,restoreContinuity} from './character-continuity.mjs';
import {agendaView,restoreAgendas} from './npc-agenda.mjs';
const fail=m=>{throw Error('NPC dynamics: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(v);
const clone=o=>JSON.parse(JSON.stringify(o));
// Each side has a separate motive. These are local opportunities, not scripted meetings.
export const socialOpportunities=freeze([
 {id:'repair-for-supplies',initiator:'npc:sira',recipient:'npc:elian',goals:[0,0],signal:'repair-needed',kind:'cooperate',terms:'Revisar equipo a cambio de una posible ayuda con suministros',duration:2880},
 {id:'fair-escort',initiator:'npc:elian',recipient:'npc:sira',goals:[0,1],signal:'escort-needed',kind:'cooperate',terms:'Negociar una escolta de suministros con condiciones libres y justas',duration:4320},
 {id:'scarce-supplies',initiator:'npc:sira',recipient:'npc:elian',goals:[0,0],signal:'competing-supplies',kind:'dispute',terms:'Negociar prioridades de acceso a suministros escasos',duration:1440},
 {id:'document-wages',initiator:'npc:taren',recipient:'npc:maela',goals:[0,0],signal:'wage-records',kind:'cooperate',terms:'Solicitar revisión de documentos salariales',duration:2880}
]);
const catalog=new Map(socialOpportunities.map(x=>[x.id,x]));
const MAX=1000000000;
const eventKeys=['id','seq','tick','opportunityId','actorId','kind','evidenceId'];
function replay(s){
 if(!exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>1000||s.revision!==s.events.length)fail('estado incompatible');
 const rows=new Map(),seen=new Set(),proofs=new Set();let last=s.startTick,seq=0;
 for(const e of s.events){
  if(!exact(e,eventKeys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!int(e.tick,last,MAX))fail('evento inválido');
  const p=catalog.get(e.opportunityId);if(!p)fail('oportunidad desconocida');
  const r=rows.get(p.id);
  if(e.kind==='offer'){
   if(e.actorId!==p.initiator||r)fail('oferta incompatible');
   rows.set(p.id,{opportunityId:p.id,status:'offered',offeredAt:e.tick,deadline:e.tick+p.duration,acceptedAt:null,closedAt:null});
  }else{
   if(!r||e.tick>=r.deadline)fail('negociación no disponible');
   if(e.kind==='accept'||e.kind==='decline'){
    if(r.status!=='offered'||e.actorId!==p.recipient)fail('respuesta no autorizada');
    r.status=e.kind==='accept'?'accepted':'declined';if(e.kind==='accept')r.acceptedAt=e.tick;else r.closedAt=e.tick;
   }else if(e.kind==='withdraw'){
    if(!['offered','accepted'].includes(r.status)||![p.initiator,p.recipient].includes(e.actorId)||r.status==='offered'&&e.actorId!==p.initiator)fail('retiro incompatible');
    r.status='withdrawn';r.closedAt=e.tick;
   }else if(e.kind==='fulfilled'||e.kind==='breached'){
    if(r.status!=='accepted'||![p.initiator,p.recipient].includes(e.actorId))fail('resultado sin compromiso');
    r.status=e.kind;r.closedAt=e.tick;
   }else fail('resultado desconocido');
  }
  seen.add(e.id);proofs.add(e.evidenceId);last=e.tick;
 }
 return {rows,last};
}
export function createDynamics(campaignId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[]};replay(s);return freeze(s);
}
export function restoreDynamics(s){replay(s);return freeze(clone(s))}
export function dynamicsView(s,tick){
 const {rows,last}=replay(s);if(!int(tick,last,MAX))fail('reloj incompatible');
 return freeze([...rows.values()].map(r=>({...r,status:['offered','accepted'].includes(r.status)&&tick>=r.deadline?'expired':r.status})));
}
export function appendDynamicsEvent(s,e,expectedRevision){
 replay(s);if(!exact(e,eventKeys))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  if(eventKeys.some(k=>prior[k]!==e[k])||expectedRevision!==prior.seq-1)fail('ID reutilizado');
  return {nextState:restoreDynamics(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 return {nextState:restoreDynamics({...s,revision:s.revision+1,events:[...s.events,e]}),outcome:'applied'};
}
function context(s,c){
 if(!exact(c,['tick','agendaState','socialState','presence','observations'])||!Array.isArray(c.presence)||!Array.isArray(c.observations)||c.presence.length>castCanon.characters.length||c.observations.length>32)fail('contexto');
 const current=dynamicsView(s,c.tick),agenda=restoreAgendas(c.agendaState),social=restoreContinuity(c.socialState);
 if(agenda.campaignId!==s.campaignId||agenda.startTick!==s.startTick||social.events.some(e=>e.tick>c.tick||e.tick<s.startTick))fail('campaña o reloj divergente');
 const presence=new Map();
 for(const x of c.presence){
  if(!exact(x,['npcId','placeId','energy'])||presence.has(x.npcId)||!castCanon.characters.some(n=>n.id===x.npcId)||!castCanon.locations.some(p=>p.id===x.placeId)||!int(x.energy,0,100))fail('presencia');
  presence.set(x.npcId,x);
 }
 const seen=new Map();
 for(const o of c.observations){
  if(!exact(o,['opportunityId','observerId','tick'])||!catalog.has(o.opportunityId)||!int(o.tick,Math.max(s.startTick,c.tick-1440),c.tick))fail('observación');
  const p=catalog.get(o.opportunityId),k=o.opportunityId+'|'+o.observerId;
  if(![p.initiator,p.recipient].includes(o.observerId)||seen.has(k))fail('observación ajena');
  seen.set(k,o.tick);
 }
 return {current,agenda,social,presence,seen};
}
function available(x,tick){
 if(!x||x.energy<20)return false;
 const plan=plannedRoutine(x.npcId,tick%1440);
 return plan.placeId===x.placeId&&plan.availability==='open';
}
function willing(relation){return relation.unresolvedHarm===0&&!['hostile','guarded'].includes(relation.stance)&&relation.trust>=-10&&relation.fear<30}
function activeGoal(agenda,npcId,index,tick){return agendaView(agenda,npcId,tick).some(r=>r.goalIndex===index&&r.status==='active')}
export function proposeSocialDynamics(s,c){
 const {current,agenda,social,presence,seen}=context(s,c),out=[];
 for(const p of socialOpportunities){
  const existing=current.find(x=>x.opportunityId===p.id),a=presence.get(p.initiator),b=presence.get(p.recipient);
  if(!available(a,c.tick)||!available(b,c.tick))continue;
  // A scoped observation represents a delivered message or direct encounter, not telepathy.
  // Same-location encounters are possible later; current editorial cast can correspond without travel.
  const ar=relationshipView(social,p.initiator,p.recipient),br=relationshipView(social,p.recipient,p.initiator);
  const aGoal=activeGoal(agenda,p.initiator,p.goals[0],c.tick),bGoal=activeGoal(agenda,p.recipient,p.goals[1],c.tick);
  const aKnows=seen.has(p.id+'|'+p.initiator),bKnows=seen.has(p.id+'|'+p.recipient);
  if(!existing&&aKnows&&aGoal&&willing(ar)){
   out.push({opportunityId:p.id,actorId:p.initiator,targetId:p.recipient,kind:'offer',topic:p.kind,reason:'personal-interest'});
  }else if(existing?.status==='offered'&&bKnows&&seen.get(p.id+'|'+p.recipient)>=existing.offeredAt){
   out.push({opportunityId:p.id,actorId:p.recipient,targetId:p.initiator,kind:bGoal&&willing(br)?'accept':'decline',topic:p.kind,reason:bGoal&&willing(br)?'compatible-interest':'personal-boundary'});
  }else if(existing?.status==='accepted'){
   if(aKnows&&(!aGoal||!willing(ar)))out.push({opportunityId:p.id,actorId:p.initiator,targetId:p.recipient,kind:'withdraw',topic:p.kind,reason:'changed-priorities'});
   else if(bKnows&&(!bGoal||!willing(br)))out.push({opportunityId:p.id,actorId:p.recipient,targetId:p.initiator,kind:'withdraw',topic:p.kind,reason:'changed-priorities'});
  }
 }
 // A character cannot propose two concurrent interactions in the same evaluation.
 const used=new Set();return freeze(out.filter(o=>{if(used.has(o.actorId)||used.has(o.targetId))return false;used.add(o.actorId);used.add(o.targetId);return true}));
}
