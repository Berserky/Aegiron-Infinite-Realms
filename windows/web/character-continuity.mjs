// W04.4 — isolated, replayable social continuity prototype. Not connected to live saves or narration.
// Only the future authoritative world arbiter may provide completed, verified events.
import {castCanon,castIdentities} from './world-cast.mjs';
const fail=m=>{throw Error('Character continuity: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const exact=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const npcIds=new Set(castCanon.characters.map(n=>n.id));
const heroId=id=>typeof id==='string'&&/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(id);
const actionId=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(id);
const bounded=x=>Math.max(-100,Math.min(100,x));
const initial=freeze({friendly:[25,20,0],neutral:[0,0,0],hostile:[-45,-40,0],conflicted:[-5,10,0]});
// trust, affinity, fear, unresolved harm; numerical values are provisional design parameters.
const effects=freeze({help:[8,6,0,0],keptPromise:[15,8,0,0],insult:[-5,-12,0,0],betrayal:[-35,-25,5,1],threat:[-15,-12,25,1],apology:[1,4,0,0],restitution:[12,8,-5,-1]});
const keys=['id','seq','tick','observerId','subjectId','kind','evidenceId'];
const pair=(a,b)=>a+'>'+b;
const clone=o=>JSON.parse(JSON.stringify(o));
function seed(observerId,subjectId){
 const relation=castIdentities.find(n=>n.id===observerId)?.relationships.find(r=>r.targetId===subjectId);
 const [trust,affinity,fear]=initial[relation?.attitude??'neutral'];
 return {observerId,subjectId,trust,affinity,fear,unresolvedHarm:0,history:relation?.history??null,events:0,lastTick:null};
}
function participants(hero,observer,subject){
 if(!npcIds.has(observer)||!(npcIds.has(subject)||subject===hero)||observer===subject)fail('participantes inválidos');
}
function stance(r){
 if(r.trust<=-40||r.affinity<=-45)return 'hostile';
 if(r.unresolvedHarm>0||r.fear>=30)return 'guarded';
 if(r.trust>=35&&r.affinity>=25)return 'friendly';
 if(r.trust<0||r.affinity<0)return 'conflicted';
 return 'neutral';
}
function replay(s){
 if(!exact(s,['schemaVersion','canonId','canonVersion','heroId','revision','events'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!heroId(s.heroId)||!Array.isArray(s.events)||s.events.length>1000||s.revision!==s.events.length)fail('historial incompatible');
 const pairs=new Map(),seen=new Set(),evidence=new Set();
 let tick=0,seq=0;
 for(const e of s.events){
  if(!exact(e,keys)||!actionId(e.id)||seen.has(e.id)||!actionId(e.evidenceId)||e.seq!==++seq||!Number.isSafeInteger(e.tick)||e.tick<tick||!Object.hasOwn(effects,e.kind))fail('evento inválido');
  participants(s.heroId,e.observerId,e.subjectId);
  const key=pair(e.observerId,e.subjectId),proof=key+'|'+e.evidenceId;
  if(evidence.has(proof))fail('evidencia repetida');
  const r=pairs.get(key)??seed(e.observerId,e.subjectId);
  const [t,a,f,h]=effects[e.kind];
  // Apologies alone do not erase harm. Restitution needs unresolved harm.
  if(e.kind==='restitution'&&r.unresolvedHarm===0)fail('reparación sin daño pendiente');
  r.trust=bounded(r.trust+t);r.affinity=bounded(r.affinity+a);r.fear=Math.max(0,Math.min(100,r.fear+f));
  r.unresolvedHarm=Math.max(0,r.unresolvedHarm+h);r.events++;r.lastTick=e.tick;
  pairs.set(key,r);seen.add(e.id);evidence.add(proof);tick=e.tick;
 }
 return pairs;
}
export function createContinuity(hero){
 if(!heroId(hero))fail('héroe inválido');
 return freeze({schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,heroId:hero,revision:0,events:[]});
}
export function restoreContinuity(s){replay(s);return freeze(clone(s))}
export function relationshipView(s,observerId,subjectId){
 const rows=replay(s);participants(s.heroId,observerId,subjectId);
 const r=rows.get(pair(observerId,subjectId))??seed(observerId,subjectId);
 return freeze({...r,stance:r.events===0?(castIdentities.find(n=>n.id===observerId)?.relationships.find(x=>x.targetId===subjectId)?.attitude??'neutral'):stance(r)});
}
export function appendSocialEvent(s,e,expectedRevision){
 replay(s);
 if(!exact(e,keys))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  if(keys.some(k=>prior[k]!==e[k])||expectedRevision!==prior.seq-1)fail('ID de evento reutilizado');
  return {nextState:freeze(clone(s)),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 const next={...s,revision:s.revision+1,events:[...s.events,e]};
 return {nextState:restoreContinuity(next),outcome:'applied'};
}
