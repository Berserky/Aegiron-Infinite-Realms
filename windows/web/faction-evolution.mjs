// W06.4 — institutional lifecycle, isolated candidate.
// Verified external proceedings are required. No territorial transfer or automatic member recruitment.
import {castCanon} from './world-cast.mjs';
import {factionProfiles,membershipView} from './faction-membership.mjs';
import {createDiplomacy,appendDiplomaticEvent,diplomacyView,diplomaticProfiles} from './diplomacy.mjs';
import {institutionalPowerView} from './institutional-power.mjs';
const fail=m=>{throw Error('Faction evolution: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const label=x=>typeof x==='string'&&x.trim()===x&&x.length>=3&&x.length<=120;
const MAX=1000000000;
const canonical=new Map(factionProfiles.map(f=>[f.id,f]));
const people=new Set(castCanon.characters.map(n=>n.id));
const places=new Map(castCanon.locations.map(p=>[p.id,p]));
const keys=['id','seq','tick','kind','payload','evidenceId'];
const initial=()=>new Map(castCanon.factions.map(f=>[f.id,{id:f.id,name:f.name,kind:canonical.get(f.id).kind,seatId:f.seatId,objective:canonical.get(f.id).objective,status:'active',origin:'canon',parentId:null,founders:[],charterVersion:1,createdAt:null,closedAt:null,closureReason:null}]));
function active(rows,f){const r=rows.get(f);if(!r||r.status!=='active')fail('institución inactiva');return r;}
function checkDiplomaticTarget(rows,p){
 if(!exact(p,['kind','payload']))fail('diplomacia inválida');
 const q=p.payload;
 if(p.kind==='power'){
  if(!exact(q,['kind','payload']))fail('poder inválido');
  const r=q.payload;
  if(q.kind==='membership')active(rows,r?.factionId);
  else{if(typeof r?.officeId!=='string'||!r.officeId.endsWith(':office'))fail('cargo inválido');active(rows,r.officeId.slice(0,-7));}
 }else{
  const rel=diplomaticProfiles.find(x=>x.id===q?.relationId);
  if(!rel)fail('relación desconocida');
  active(rows,rel.a);active(rows,rel.b);
 }
}
const validHero=x=>typeof x==='string'&&/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(x);
function replay(s){
 if(!(exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events','heroId'])&&validHero(s.heroId))||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>1000||s.revision!==s.events.length)fail('estado incompatible');
 let diplomacy=createDiplomacy(s.campaignId,s.startTick,s.heroId),last=s.startTick,seq=0;
 const rows=initial(),seen=new Set(),proofs=new Set(),closedTreaties=new Map(),closedOffices=new Map();
 for(const e of s.events){
  if(!exact(e,keys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!int(e.tick,last,MAX))fail('evento inválido');
  const p=e.payload;
  if(e.kind==='diplomacy'){
   checkDiplomaticTarget(rows,p);
   diplomacy=appendDiplomaticEvent(diplomacy,{id:e.id,seq:diplomacy.revision+1,tick:e.tick,kind:p.kind,payload:p.payload,evidenceId:e.evidenceId},diplomacy.revision).nextState;
  }else if(e.kind==='found'||e.kind==='split'){
   if(!exact(p,['factionId','name','seatId','objective','founders','parentId','procedure'])||typeof p.factionId!=='string'||!/^faction:new-[a-z0-9][a-z0-9-]{0,59}$/.test(p.factionId)||rows.has(p.factionId)||!label(p.name)||!label(p.objective)||!places.has(p.seatId)||!Array.isArray(p.founders)||p.founders.length<2||p.founders.length>people.size||new Set(p.founders).size!==p.founders.length||p.founders.some(n=>!people.has(n)))fail('fundación inválida');
   if([...rows.values()].some(x=>x.status==='active'&&x.name.toLowerCase()===p.name.toLowerCase()))fail('nombre ocupado');
   if(e.kind==='found'){
    if(p.parentId!==null||p.procedure!=='verified-founding-consent')fail('consentimiento incompatible');
   }else{
    const parent=active(rows,p.parentId);
    if(parent.kind!=='organization'||parent.origin!=='canon'||p.procedure!=='verified-secession-consent')fail('escisión incompatible');
    const m=institutionalPowerView(diplomacyView(diplomacy,e.tick).power,e.tick).membership;
    if(!p.founders.every(n=>membershipView(m,n).some(x=>x.factionId===parent.id&&x.status==='member')))fail('fundadores ajenos');
   }
   rows.set(p.factionId,{id:p.factionId,name:p.name,kind:'organization',seatId:p.seatId,objective:p.objective,status:'active',origin:e.kind,parentId:p.parentId,founders:[...p.founders],charterVersion:1,createdAt:e.tick,closedAt:null,closureReason:null});
  }else if(e.kind==='reform'){
   if(!exact(p,['factionId','objective','procedure'])||!label(p.objective)||p.procedure!=='verified-charter-amendment')fail('reforma inválida');
   const r=active(rows,p.factionId);
   if(r.objective===p.objective)fail('reforma vacía');
   r.objective=p.objective;r.charterVersion++;
  }else if(e.kind==='dissolve'||e.kind==='collapse'){
   if(!exact(p,['factionId','procedure','reason'])||!label(p.reason)||p.procedure!==(e.kind==='dissolve'?'verified-dissolution-resolution':'verified-institutional-failure'))fail('cierre inválido');
   const r=active(rows,p.factionId);
   // Closure is distinct from geographical conquest, and does not make historical treaties disappear.
   const d=diplomacyView(diplomacy,e.tick);
   for(const o of institutionalPowerView(d.power,e.tick).offices.filter(o=>o.profile.factionId===r.id))closedOffices.set(o.officeId,o.holderId);
   for(const t of d.treaties){
    const rel=diplomaticProfiles.find(x=>x.id===t.relationId);
    if([rel.a,rel.b].includes(r.id)&&['proposed','accepted','active'].includes(t.status)&&!closedTreaties.has(t.treatyId))closedTreaties.set(t.treatyId,e.tick);
   }
   r.status=e.kind==='dissolve'?'dissolved':'collapsed';r.closedAt=e.tick;r.closureReason=p.reason;
  }else fail('transición desconocida');
  seen.add(e.id);proofs.add(e.evidenceId);last=e.tick;
 }
 return {rows,diplomacy,closedTreaties,closedOffices,last};
}
export function createFactionEvolution(campaignId,startTick=0,heroId){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[],...(heroId===undefined?{}:{heroId})};replay(s);return freeze(s);
}
export function restoreFactionEvolution(s){replay(s);return freeze(clone(s))}
export function factionEvolutionView(s,tick){
 const {rows,diplomacy,closedTreaties,closedOffices,last}=replay(s);if(!int(tick,last,MAX))fail('reloj inválido');
 const d=diplomacyView(diplomacy,tick),power=institutionalPowerView(d.power,tick);
 const institutions=[...rows.values()].map(r=>{
  const members=r.origin==='canon'?[...people,...(s.heroId?[s.heroId]:[])].flatMap(n=>membershipView(power.membership,n).filter(m=>m.factionId===r.id)):[];
  return {...r,members:members.map(m=>({...m,effectiveStatus:r.status==='active'?m.status:'institution-closed'})),membershipAvailable:r.origin==='canon'&&r.status==='active'};
 });
 return freeze({tick,institutions,offices:power.offices.map(o=>rows.get(o.profile.factionId).status==='active'?o:{...o,historicalHolderId:closedOffices.get(o.officeId),holderId:null,nomineeId:null,status:'institution-closed'}),relations:d.relations.map(r=>({...r,available:rows.get(r.a).status==='active'&&rows.get(r.b).status==='active'})),treaties:d.treaties.map(t=>closedTreaties.has(t.treatyId)?{...t,status:'institution-closed',closedAt:closedTreaties.get(t.treatyId)}:t)});
}
export function appendEvolutionEvent(s,e,expectedRevision){
 replay(s);if(!exact(e,keys))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  const equal=(a,b)=>a===b||a&&b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  if(!equal(prior,e)||expectedRevision!==prior.seq-1)fail('ID reutilizado');
  return {nextState:restoreFactionEvolution(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 return {nextState:restoreFactionEvolution({...s,revision:s.revision+1,events:[...s.events,e]}),outcome:'applied'};
}
