// W05.1 — deterministic NPC decision proposals, never executed by this module.
// Observations must be supplied by a future authoritative simulation, not narrator/user text.
// Agenda state, resources, location, and world effects remain owned by the caller.
import {castCanon,castIdentities} from './world-cast.mjs';
import {plannedRoutine} from './character-life.mjs';
import {relationshipView} from './character-continuity.mjs';
const fail=m=>{throw Error('NPC autonomy: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const token=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(x);
const tags=['disputed-record','wages-due','unsafe-work','fair-contract','coercive-contract','low-stores','urgent-guest','regional-supply-report'];
// A typed repertoire connects each possible initiative to one of the individual's actual goals.
// These are intents (review, ask, refuse, prepare), not guaranteed outcomes or resource transfers.
const a=(id,goal,signal,base,effort,requires=[],blocks=[])=>({id,goal,signal,base,effort,requires,blocks});
export const autonomyProfiles=freeze([
 {id:'npc:maela',actions:[a('audit-record',0,'disputed-record',55,2,['disputed-record']),a('prepare-tribunal-case',1,null,24,2),a('review-supply-shortfall',0,'regional-supply-report',60,1,['regional-supply-report'])]},
 {id:'npc:taren',actions:[a('request-wages',0,'wages-due',54,2,['wages-due']),a('halt-unsafe-work',0,'unsafe-work',90,1,['unsafe-work']),a('plan-workshop',1,null,24,2,[],['unsafe-work'])]},
 {id:'npc:sira',actions:[a('inspect-equipment',0,null,24,1),a('review-contract',1,'fair-contract',52,2,['fair-contract'],['coercive-contract']),a('refuse-coercion',1,'coercive-contract',92,1,['coercive-contract'])]},
 {id:'npc:elian',actions:[a('inventory-stores',0,null,24,1),a('request-supplies',0,'low-stores',55,2,['low-stores']),a('offer-guest-assistance',0,'urgent-guest',75,1,['urgent-guest'])]}
]);
const idSet=new Set(castCanon.characters.map(x=>x.id));
export function validateAutonomyProfiles(profiles){
 if(!Array.isArray(profiles)||profiles.length!==castIdentities.length)fail('cobertura');
 const seen=new Set();
 for(const p of profiles){
  if(!exact(p,['id','actions'])||!idSet.has(p.id)||seen.has(p.id)||!Array.isArray(p.actions)||p.actions.length<2||p.actions.length>16)fail('perfil');
  seen.add(p.id);
  const identity=castIdentities.find(x=>x.id===p.id),ids=new Set();
  for(const x of p.actions){
   if(!exact(x,['id','goal','signal','base','effort','requires','blocks'])||!token(x.id)||ids.has(x.id)||!int(x.goal,0,identity.goals.length-1)||!int(x.base,1,100)||!int(x.effort,1,5)||!(x.signal===null||tags.includes(x.signal)))fail('acción');
   for(const list of [x.requires,x.blocks])if(!Array.isArray(list)||new Set(list).size!==list.length||!list.every(t=>tags.includes(t)))fail('condición');
   if(x.requires.some(t=>x.blocks.includes(t))||x.signal!==null&&!x.requires.includes(x.signal))fail('condiciones contradictorias');
   ids.add(x.id);
  }
 }
 return true;
}
validateAutonomyProfiles(autonomyProfiles);
const allowed=freeze({'npc:maela':['disputed-record','regional-supply-report'],'npc:taren':['wages-due','unsafe-work'],'npc:sira':['fair-contract','coercive-contract'],'npc:elian':['low-stores','urgent-guest']});
function checkInput(i){
 if(!exact(i,['npcId','tick','placeId','energy','observations','completedToday','socialState','visitorId'])||!idSet.has(i.npcId)||!int(i.tick,0,Number.MAX_SAFE_INTEGER)||!int(i.energy,0,100)||!Array.isArray(i.observations)||i.observations.length>16||!Array.isArray(i.completedToday)||i.completedToday.length>16)fail('contexto');
 if(!castCanon.locations.some(p=>p.id===i.placeId))fail('ubicación');
 const profile=autonomyProfiles.find(p=>p.id===i.npcId),seen=new Set();
 for(const o of i.observations){
  if(!exact(o,['tag','observedTick','observerId'])||o.observerId!==i.npcId||!allowed[i.npcId].includes(o.tag)||seen.has(o.tag)||!int(o.observedTick,Math.max(0,i.tick-1440),i.tick))fail('observación incompatible');
  seen.add(o.tag);
 }
 if(new Set(i.completedToday).size!==i.completedToday.length||i.completedToday.some(x=>!profile.actions.some(a=>a.id===x)))fail('acciones completadas');
 if((i.socialState===null)!==(i.visitorId===null))fail('contexto social');
 return profile;
}
// Shared visitor boundary: an existing grievance or guarded/hostile stance is not bypassed by ordinary dialogue.
export function visitorSocialBoundary(relation){return relation.unresolvedHarm>0||relation.stance==='hostile'||relation.stance==='guarded'}
export function proposeNpcDecision(i){
 const profile=checkInput(i),routine=plannedRoutine(i.npcId,i.tick%1440);
 const output=(kind,reason,action=null)=>freeze({npcId:i.npcId,tick:i.tick,kind,reason,action});
 // Do not teleport a character merely because their editorial schedule changed.
 if(i.placeId!==routine.placeId)return output('defer','location-mismatch');
 // Verify relationship against continuity only when the caller supplied a known visitor.
 const relation=i.socialState===null?null:relationshipView(i.socialState,i.npcId,i.visitorId);
 if(i.energy<15||routine.availability==='rest')return output('rest','recovery');
 const signals=new Set(i.observations.map(o=>o.tag));
 const candidates=profile.actions.filter(a=>!i.completedToday.includes(a.id)&&a.effort*10<=i.energy&&a.requires.every(t=>signals.has(t))&&!a.blocks.some(t=>signals.has(t)));
 // Privacy and existing work are respected; critical safety and refusal can interrupt busy periods,
 // but no visitor can use a social score to override rest, privacy, geography or personal boundaries.
 const urgent=new Set(['halt-unsafe-work','refuse-coercion','offer-guest-assistance']);
 const eligible=candidates.filter(a=>routine.availability==='open'||routine.availability==='busy'&&urgent.has(a.id));
 if(eligible.length){
  const sorted=eligible.slice().sort((a,b)=>b.base-a.base||(a.id<b.id?-1:a.id>b.id?1:0));
  const chosen=sorted[0],identity=castIdentities.find(n=>n.id===i.npcId);
  return output('initiative','personal-goal',{id:chosen.id,goal:identity.goals[chosen.goal],effort:chosen.effort,placeId:i.placeId});
 }
 if(relation&&routine.availability==='open'){
  if(visitorSocialBoundary(relation))return output('decline','relationship-boundary');
  return output('listen','available');
 }
 return output('routine',routine.availability);
}
