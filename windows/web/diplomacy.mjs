// W06.3 — diplomatic journal, isolated from production gameplay.
// A representative can propose only within their office's competence.
// Ratification evidence must come from a future authoritative world arbiter.
import {castCanon} from './world-cast.mjs';
import {relations} from './world-institutions.mjs';
import {createInstitutionalPower,appendPowerEvent,officeCanPropose} from './institutional-power.mjs';
const fail=m=>{throw Error('Diplomacy: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const MAX=1000000000,DAY=1440;
const powers=freeze({'faction:gov-val':'coordinate-roads','faction:gov-khar':'coordinate-passes','faction:gov-leth':'coordinate-community-agreements','faction:gov-sar':'coordinate-navigation','faction:gov-nam':'coordinate-cisterns','faction:gov-vey':'coordinate-beacons'});
const baseline=freeze({trade:15,cooperation:30,tension:-25,competition:-10});
const treaties=['corridor-cooperation','dispute-mediation'];
const catalog=new Map(relations.map(r=>[r.id,r]));
export const diplomaticProfiles=freeze(relations.map(r=>({...r,initialTrust:baseline[r.stance]})));
const keys=['id','seq','tick','kind','payload','evidenceId'];
const treatyFields=['treatyId','relationId','factionId','npcId','type'];
const incidentEffects=freeze({'verified-cooperation':8,'verified-dispute':-12,'verified-breach':-25});
const bound=x=>Math.max(-100,Math.min(100,x));
function eligible(power,p,tick){
 if(!officeCanPropose(power,p.factionId+':office',p.npcId,powers[p.factionId],tick))fail('representación no autorizada');
}
function settle(rows,tick){
 for(const t of rows.values())if(['proposed','accepted','active'].includes(t.status)&&tick>=t.deadline){t.status='expired';t.closedAt=t.deadline;}
}
const validHero=x=>typeof x==='string'&&/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(x);
function replay(s){
 if(!(exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events','heroId'])&&validHero(s.heroId))||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>2000||s.revision!==s.events.length)fail('estado incompatible');
 let power=createInstitutionalPower(s.campaignId,s.startTick,s.heroId),last=s.startTick,seq=0;
 const trust=new Map(diplomaticProfiles.map(r=>[r.id,r.initialTrust])),rows=new Map(),seen=new Set(),proofs=new Set();
 for(const e of s.events){
  if(!exact(e,keys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!int(e.tick,last,MAX))fail('evento inválido');
  settle(rows,e.tick);const p=e.payload;
  if(e.kind==='power'){
   if(!exact(p,['kind','payload']))fail('poder inválido');
   power=appendPowerEvent(power,{id:e.id,seq:power.revision+1,tick:e.tick,kind:p.kind,payload:p.payload,evidenceId:e.evidenceId},power.revision).nextState;
  }else if(e.kind==='incident'){
   if(!exact(p,['relationId','type'])||!catalog.has(p.relationId)||!Object.hasOwn(incidentEffects,p.type))fail('incidente inválido');
   trust.set(p.relationId,bound(trust.get(p.relationId)+incidentEffects[p.type]));
  }else{
   if(!exact(p,treatyFields)||!id(p.treatyId)||!catalog.has(p.relationId)||!treaties.includes(p.type))fail('tratado inválido');
   const r=catalog.get(p.relationId),t=rows.get(p.treatyId);
   if(![r.a,r.b].includes(p.factionId))fail('parte ajena');
   eligible(power,p,e.tick);
   if(e.kind==='propose'){
    if(t||[...rows.values()].some(x=>x.relationId===r.id&&x.type===p.type&&['proposed','accepted','active'].includes(x.status)))fail('tratado duplicado');
    rows.set(p.treatyId,{treatyId:p.treatyId,relationId:r.id,type:p.type,proposer:p.factionId,recipient:p.factionId===r.a?r.b:r.a,status:'proposed',proposedAt:e.tick,acceptedAt:null,ratifications:[],deadline:e.tick+7*DAY,closedAt:null});
   }else{
    if(!t||t.relationId!==r.id||t.type!==p.type)fail('tratado inexistente');
    if(e.kind==='accept'||e.kind==='reject'){
     if(t.status!=='proposed'||p.factionId!==t.recipient||e.tick<=t.proposedAt)fail('respuesta incompatible');
     t.status=e.kind==='accept'?'accepted':'rejected';
     if(e.kind==='accept')t.acceptedAt=e.tick;else t.closedAt=e.tick;
    }else if(e.kind==='ratify'){
     if(t.status!=='accepted'||e.tick<=t.acceptedAt||t.ratifications.includes(p.factionId))fail('ratificación incompatible');
     t.ratifications.push(p.factionId);
     if(t.ratifications.length===2){t.status='active';t.deadline=e.tick+30*DAY;trust.set(r.id,bound(trust.get(r.id)+8));}
    }else if(e.kind==='withdraw'){
     if(!['proposed','accepted','active'].includes(t.status)||t.status==='proposed'&&p.factionId!==t.proposer)fail('retiro incompatible');
     t.status='withdrawn';t.closedAt=e.tick;
    }else fail('transición desconocida');
   }
  }
  seen.add(e.id);proofs.add(e.evidenceId);last=e.tick;
 }
 return {power,trust,rows,last};
}
export function createDiplomacy(campaignId,startTick=0,heroId){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[],...(heroId===undefined?{}:{heroId})};replay(s);return freeze(s);
}
export function restoreDiplomacy(s){replay(s);return freeze(clone(s))}
export function diplomacyView(s,tick){
 const {power,trust,rows,last}=replay(s);if(!int(tick,last,MAX))fail('reloj inválido');settle(rows,tick);
 return freeze({tick,power,relations:diplomaticProfiles.map(r=>({...r,trust:trust.get(r.id),attitude:trust.get(r.id)<=-50?'hostile':trust.get(r.id)<0?'tense':trust.get(r.id)>=40?'cooperative':'pragmatic'})),treaties:[...rows.values()]});
}
export function appendDiplomaticEvent(s,e,expectedRevision){
 replay(s);if(!exact(e,keys))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  const equal=(a,b)=>a===b||a&&b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  if(!equal(prior,e)||expectedRevision!==prior.seq-1)fail('ID reutilizado');
  return {nextState:restoreDiplomacy(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 return {nextState:restoreDiplomacy({...s,revision:s.revision+1,events:[...s.events,e]}),outcome:'applied'};
}
