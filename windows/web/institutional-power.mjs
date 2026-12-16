// W06.2 — institutional offices and lawful succession, isolated candidate.
// External evidence represents verified proceedings; authority labels are not authentication.
// One chronological journal coordinates membership and office transitions atomically.
import {castCanon} from './world-cast.mjs';
import {governments,beliefs,organizations} from './world-institutions.mjs';
import {createFactionMembership,appendMembershipEvent,membershipView} from './faction-membership.mjs';
const fail=m=>{throw Error('Institutional power: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const MAX=1000000000,DAY=1440;
const office=(factionId,title,method,nomination,confirmation,termDays,powers)=>({id:factionId+':office',factionId,title,method,nomination,confirmation,termDays,powers});
// The six government procedures follow the editorial constitution. Durations are provisional.
export const officeProfiles=freeze([
 office('faction:gov-val','Soberano del Albor','hereditary-confirmed','verified-heir','village-council-confirmation',null,['propose-tribute','coordinate-roads']),
 office('faction:gov-khar','Soberano de las Cumbres','houses-election','eligible-house-candidate','houses-election-result',null,['coordinate-passes','propose-supply-policy']),
 office('faction:gov-leth','Voz de los Velos','delegated-election','revocable-community-delegate','community-assembly-election',90,['propose-mediation','coordinate-community-agreements']),
 office('faction:gov-sar','Magistrado de los Estuarios','port-election','eligible-port-candidate','ports-and-trades-election',120,['propose-port-tariffs','coordinate-navigation']),
 office('faction:gov-nam','Coordinador del agua','settlement-election','settlement-delegate','water-assembly-election',90,['propose-water-allocation','coordinate-cisterns']),
 office('faction:gov-vey','Primer piloto','island-election','island-delegate','island-assembly-election',120,['propose-rescue-policy','coordinate-beacons']),
 ...beliefs.map(f=>office(f.id,'Coordinador de servicio','voluntary-consensus','voluntary-candidacy','documented-community-consent',90,['coordinate-voluntary-service'])),
 ...organizations.map(f=>office(f.id,'Representante de oficio','documented-selection','qualified-member-candidacy','documented-member-selection',90,['coordinate-organizational-work']))
]);
const offices=new Map(officeProfiles.map(x=>[x.id,x])),npcs=new Set(castCanon.characters.map(n=>n.id));
if(offices.size!==castCanon.factions.length||castCanon.factions.some(f=>!officeProfiles.some(o=>o.factionId===f.id))||governments.some(g=>!officeProfiles.some(o=>o.factionId===g.id)))fail('catálogo incompleto');
const keys=['id','seq','tick','kind','payload','evidenceId'];
function status(r,o,tick,m){
 if(!r.holderId)return 'vacant';
 if(r.termEnd!==null&&tick>=r.termEnd)return 'expired';
 const member=membershipView(m,r.holderId).find(x=>x.factionId===o.factionId);
 if(!member||['departed','dismissed','withdrawn','applicant'].includes(member.status))return 'vacant';
 if(member.status!=='member'||r.review)return 'suspended';
 return 'occupied';
}
function currentMember(m,n,f){return membershipView(m,n).some(x=>x.factionId===f&&x.status==='member')}
function settle(rows,m,tick){
 for(const [k,r] of rows){
  const o=offices.get(k),s=status(r,o,tick,m);
  if(r.holderId&&['expired','vacant'].includes(s)){r.holderId=null;r.termEnd=null;r.review=false;r.vacancyReason=s==='expired'?'term-ended':'membership-ended';}
  if(r.nomineeId&&!currentMember(m,r.nomineeId,o.factionId)){r.nomineeId=null;r.nominatedAt=null;}
 }
}
const validHero=x=>typeof x==='string'&&/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(x);
function replay(s){
 if(!(exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events','heroId'])&&validHero(s.heroId))||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>2000||s.revision!==s.events.length)fail('estado incompatible');
 let m=createFactionMembership(s.campaignId,s.startTick,s.heroId),last=s.startTick,seq=0;
 const rows=new Map(officeProfiles.map(o=>[o.id,{officeId:o.id,holderId:null,nomineeId:null,nominatedAt:null,termEnd:null,review:false,tenure:0,vacancyReason:'not-appointed'}]));
 const seen=new Set(),proofs=new Set();
 for(const e of s.events){
  if(!exact(e,keys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!int(e.tick,last,MAX))fail('evento inválido');
  settle(rows,m,e.tick);
  const p=e.payload;
  if(e.kind==='membership'){
   if(!exact(p,['npcId','factionId','kind','authority']))fail('afiliación inválida');
   m=appendMembershipEvent(m,{...p,id:e.id,seq:m.revision+1,tick:e.tick,evidenceId:e.evidenceId},m.revision).nextState;
   settle(rows,m,e.tick);
  }else{
   if(!exact(p,['officeId','npcId','procedure'])||!offices.has(p.officeId)||!npcs.has(p.npcId))fail('cargo inválido');
   const o=offices.get(p.officeId),r=rows.get(p.officeId);
   if(e.kind==='nominate'){
    if(r.holderId||r.nomineeId||!currentMember(m,p.npcId,o.factionId)||p.procedure!==o.nomination)fail('candidatura incompatible');
    r.nomineeId=p.npcId;r.nominatedAt=e.tick;
   }else if(e.kind==='confirm'){
    if(r.holderId||r.nomineeId!==p.npcId||!currentMember(m,p.npcId,o.factionId)||e.tick<=r.nominatedAt||p.procedure!==o.confirmation)fail('confirmación incompatible');
    r.holderId=p.npcId;r.nomineeId=null;r.nominatedAt=null;r.termEnd=o.termDays===null?null:e.tick+o.termDays*DAY;r.review=false;r.tenure++;r.vacancyReason=null;
   }else if(e.kind==='withdraw-nomination'){
    if(r.nomineeId!==p.npcId||p.procedure!=='candidate-withdrawal')fail('retiro inválido');
    r.nomineeId=null;r.nominatedAt=null;
   }else if(e.kind==='resign-office'){
    if(r.holderId!==p.npcId||p.procedure!=='holder-resignation')fail('renuncia inválida');
    r.holderId=null;r.termEnd=null;r.review=false;r.vacancyReason='resigned';
   }else if(e.kind==='review-office'){
    if(r.holderId!==p.npcId||r.review||p.procedure!=='documented-office-review')fail('revisión inválida');
    r.review=true;
   }else if(e.kind==='clear-office'||e.kind==='remove-office'){
    if(r.holderId!==p.npcId||!r.review||p.procedure!=='verified-review-resolution')fail('resolución sin revisión');
    r.review=false;if(e.kind==='remove-office'){r.holderId=null;r.termEnd=null;r.vacancyReason='removed';}
   }else fail('transición desconocida');
  }
  seen.add(e.id);proofs.add(e.evidenceId);last=e.tick;
 }
 return {rows,m,last};
}
export function createInstitutionalPower(campaignId,startTick=0,heroId){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[],...(heroId===undefined?{}:{heroId})};replay(s);return freeze(s);
}
export function restoreInstitutionalPower(s){replay(s);return freeze(clone(s))}
export function institutionalPowerView(s,tick){
 const {rows,m,last}=replay(s);if(!int(tick,last,MAX))fail('reloj inválido');
 settle(rows,m,tick);
 return freeze({tick,membership:m,offices:officeProfiles.map(o=>({...rows.get(o.id),profile:o,status:status(rows.get(o.id),o,tick,m)}))});
}
export function officeCanPropose(s,officeId,npcId,power,tick){
 const o=institutionalPowerView(s,tick).offices.find(x=>x.officeId===officeId);
 if(!o||!npcs.has(npcId))fail('consulta inválida');
 // This permits a proposal only, never a law, tax, resource transfer or actual appointment.
 return o.status==='occupied'&&o.holderId===npcId&&o.profile.powers.includes(power);
}
export function appendPowerEvent(s,e,expectedRevision){
 replay(s);if(!exact(e,keys))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  const equal=(a,b)=>a===b||a&&b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  if(!equal(prior,e)||expectedRevision!==prior.seq-1)fail('ID reutilizado');
  return {nextState:restoreInstitutionalPower(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 return {nextState:restoreInstitutionalPower({...s,revision:s.revision+1,events:[...s.events,e]}),outcome:'applied'};
}
