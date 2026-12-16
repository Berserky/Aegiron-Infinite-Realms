// W06.1 — faction identity and membership ledger, isolated from live play.
// Events require verified acts from a future authoritative institutional arbiter.
// A request is not membership, an accusation is not proof, and membership is not loyalty.
import {castCanon} from './world-cast.mjs';
import {governments,beliefs,organizations} from './world-institutions.mjs';
const fail=m=>{throw Error('Faction membership: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const MAX=1000000000;
export const factionProfiles=freeze([
 ...governments.map(f=>({id:f.id,kind:'government',regions:[f.regionId],entry:'lawful-appointment',exit:'lawful-release',authority:f.checks,objective:f.objective})),
 ...beliefs.map(f=>({id:f.id,kind:'faith',regions:[...f.regionIds],entry:'voluntary-declaration',exit:'voluntary-departure',authority:'consent-only',objective:f.practice})),
 ...organizations.map(f=>({id:f.id,kind:'organization',regions:[...f.regionIds],entry:f.entry,exit:f.exit,authority:'documented-institutional-review',objective:f.purpose}))
]);
const factions=new Map(factionProfiles.map(f=>[f.id,f]));
const people=new Map(castCanon.characters.map(n=>[n.id,n]));
if(factions.size!==castCanon.factions.length||castCanon.factions.some(f=>!factions.has(f.id)))fail('catálogo incompatible');
const key=(n,f)=>n+'|'+f;
const fields=['id','seq','tick','npcId','factionId','kind','evidenceId','authority'];
const allowedAuthority=freeze({apply:'individual',admit:'institution',withdraw:'individual',resign:'individual',release:'institution',review:'institution',dismiss:'institution',clear:'institution'});
const validHero=x=>typeof x==='string'&&/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(x);
function replay(s){
 if(!(exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events','heroId'])&&validHero(s.heroId))||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>2000||s.revision!==s.events.length)fail('estado incompatible');
 const rows=new Map(),seen=new Set(),proofs=new Set();
 for(const n of people.values())if(n.factionId!==null)rows.set(key(n.id,n.factionId),{npcId:n.id,factionId:n.factionId,status:'member',origin:'canon',changedAt:s.startTick});
 let last=s.startTick,seq=0;
 for(const e of s.events){
  if(!exact(e,fields)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!int(e.tick,last,MAX)||!(people.has(e.npcId)||e.npcId===s.heroId&&validHero(s.heroId))||!factions.has(e.factionId)||!Object.hasOwn(allowedAuthority,e.kind)||e.authority!==allowedAuthority[e.kind])fail('evento inválido');
  const f=factions.get(e.factionId),k=key(e.npcId,e.factionId),r=rows.get(k),status=r?.status??'none';
  let next;
  switch(e.kind){
   case 'apply':
    if(!['none','withdrawn','departed','dismissed'].includes(status))fail('solicitud incompatible');
    next=f.kind==='faith'?'member':'applicant';break;
   case 'admit':
    if(f.kind==='faith'||status!=='applicant')fail('admisión sin solicitud');
    // Do not invent simultaneous government offices; other affiliations are independent.
    if(f.kind==='government'&&[...rows.values()].some(x=>x.npcId===e.npcId&&x.factionId!==f.id&&factions.get(x.factionId).kind==='government'&&['member','under-review','resignation-pending'].includes(x.status)))fail('oficios gubernamentales incompatibles');
    next='member';break;
   case 'withdraw':
    if(status!=='applicant')fail('retiro sin solicitud');next='withdrawn';break;
   case 'resign':
    if(!['member','under-review'].includes(status))fail('renuncia incompatible');
    next=f.kind==='government'?'resignation-pending':'departed';break;
   case 'release':
    if(f.kind!=='government'||status!=='resignation-pending')fail('liberación incompatible');next='departed';break;
   case 'review':
    if(f.kind==='faith'||status!=='member')fail('revisión incompatible');next='under-review';break;
   case 'clear':
    if(status!=='under-review')fail('revisión inexistente');next='member';break;
   case 'dismiss':
    if(f.kind==='faith'||status!=='under-review')fail('expulsión sin procedimiento');next='dismissed';break;
   default:fail('evento desconocido');
  }
  rows.set(k,{npcId:e.npcId,factionId:e.factionId,status:next,origin:r?.origin??'event',changedAt:e.tick});
  seen.add(e.id);proofs.add(e.evidenceId);last=e.tick;
 }
 return {rows,last};
}
export function createFactionMembership(campaignId,startTick=0,heroId){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[],...(heroId===undefined?{}:{heroId})};replay(s);return freeze(s);
}
export function restoreFactionMembership(s){replay(s);return freeze(clone(s))}
export function membershipView(s,npcId){
 const {rows}=replay(s);if(!(people.has(npcId)||npcId===s.heroId&&validHero(s.heroId)))fail('personaje desconocido');
 return freeze([...rows.values()].filter(r=>r.npcId===npcId).map(r=>({...r})));
}
export function factionView(s,factionId){
 const {rows}=replay(s);const f=factions.get(factionId);if(!f)fail('facción desconocida');
 const members=[...rows.values()].filter(r=>r.factionId===factionId);
 return freeze({profile:f,members,activeCount:members.filter(r=>['member','under-review','resignation-pending'].includes(r.status)).length,leaderId:null});
}
export function appendMembershipEvent(s,e,expectedRevision){
 replay(s);if(!exact(e,fields))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  if(fields.some(k=>prior[k]!==e[k])||expectedRevision!==prior.seq-1)fail('ID reutilizado');
  return {nextState:restoreFactionMembership(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 return {nextState:restoreFactionMembership({...s,revision:s.revision+1,events:[...s.events,e]}),outcome:'applied'};
}
