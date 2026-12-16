// W08.5 temporal gameplay candidate. One authoritative journal, one CAS per action.
// Independent preview namespace; no migration of pilot or W08.4 storage records.
// Only resolved controller actions, never narrator/player-supplied durations.
import {castCanon,castIdentities} from './world-cast.mjs';
import {plannedRoutine} from './character-life.mjs';
import {createUnifiedWorld,advanceUnifiedWorld,emptyWorldDay,unifiedWorldView,unifiedWorldLimits} from './unified-world.mjs';
const fail=m=>{throw Error('Gameplay session: '+m)};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const copy=x=>JSON.parse(JSON.stringify(x));
const DAY=1440,MAX=unifiedWorldLimits.maxDays*DAY,MAX_ACTIONS=MAX/15;
const locations=new Map(castCanon.locations.map(p=>[p.id,p]));
const names=new Map(castIdentities.map(p=>[p.id,p]));
const cast=new Map(castCanon.characters.map(p=>[p.id,p]));
const durations=Object.freeze({'wait-quarter':15,'wait-hour':60,'rest-time':480,'resolved-dialogue':15});
const encoder=new TextEncoder(),MAX_BYTES=500000;
function identity(x){
 if(!exact(x,['campaignId','heroId'])||typeof x.campaignId!=='string'||!/^campaign:[a-zA-Z0-9][a-zA-Z0-9:_-]{0,118}$/.test(x.campaignId)||typeof x.heroId!=='string'||!/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(x.heroId))fail('identidad inválida');
}
function present(placeId,tick){
 return castCanon.characters.filter(n=>{const p=plannedRoutine(n.id,tick%DAY);return p.placeId===placeId&&p.availability==='open';});
}
function actionMinutes(a,placeId,tick){
 if(!a||!Object.hasOwn(durations,a.kind))fail('acción inválida');
 if(a.kind==='resolved-dialogue'){
  if(!exact(a,['kind','npcId'])||!present(placeId,tick).some(n=>n.id===a.npcId))fail('interlocutor no disponible');
 }else if(!exact(a,['kind']))fail('campos de acción no autorizados');
 return durations[a.kind];
}
function replay(s,expected){
 identity(expected);
 if(!exact(s,['version','canonId','canonVersion','campaignId','heroId','locationId','revision','actions'])||s.version!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||s.campaignId!==expected.campaignId||s.heroId!==expected.heroId||!locations.has(s.locationId)||!Array.isArray(s.actions)||s.actions.length>MAX_ACTIONS||s.revision!==s.actions.length)fail('historial incompatible');
 let tick=0;
 for(const a of s.actions){
  tick+=actionMinutes(a,s.locationId,tick);
  if(tick>MAX)fail('límite de simulación');
 }
 return tick;
}
function create(expected,locationId){
 identity(expected);
 const s={version:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,...expected,locationId,revision:0,actions:[]};
 replay(s,expected);return s;
}
function worldAt(s,tick){
 let world=createUnifiedWorld(s.campaignId,s.heroId);
 const count=Math.floor(tick/DAY);
 for(let i=0;i<count;){
  const days=Array.from({length:Math.min(unifiedWorldLimits.batchDays,count-i)},(_,j)=>emptyWorldDay((i+j+1)*DAY));
  world=advanceUnifiedWorld(world,days,i);i+=days.length;
 }
 return world;
}
export function gameplaySessionView(s,expected){
 const tick=replay(s,expected),world=worldAt(s,tick),view=unifiedWorldView(world),place=locations.get(s.locationId);
 return freeze({revision:s.revision,tick,day:Math.floor(tick/DAY)+1,minuteOfDay:tick%DAY,
  worldTick:view.tick,worldRevision:view.revision,location:{id:place.id,name:place.name,availability:place.availability},
  playable:place.availability==='playable',
  scheduledPeople:present(place.id,tick).map(n=>({id:n.id,name:n.name,occupation:names.get(n.id).occupation})),
  // Schedules are previews at sub-day resolution. Social/economic facts are confirmed only at the day boundary.
  remainingMinutes:MAX-tick});
}
function fits(s){return typeof s==='string'&&s.length<=MAX_BYTES&&encoder.encode(s).length<=MAX_BYTES}
async function digest(payload){
 if(!fits(payload)||!globalThis.crypto?.subtle)fail('integridad no disponible');
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',encoder.encode(payload))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function encode(s,expected){
 replay(s,expected);const payload=JSON.stringify(s);
 return JSON.stringify({payload,checksum:await digest(payload)});
}
async function decode(raw,expected){
 if(!fits(raw))fail('registro inválido');
 const e=JSON.parse(raw);
 if(!exact(e,['payload','checksum'])||typeof e.payload!=='string'||e.checksum!==await digest(e.payload))fail('integridad inválida');
 const s=JSON.parse(e.payload);replay(s,expected);return freeze(s);
}
function bundle(primary,backup){const raw=JSON.stringify({format:'aegiron.gameplay-clock',version:1,primary,backup});if(!fits(raw))fail('tamaño excesivo');return raw;}
function parseSlots(raw){
 if(!fits(raw))fail('contenedor inválido');const x=JSON.parse(raw);
 if(!exact(x,['format','version','primary','backup'])||x.format!=='aegiron.gameplay-clock'||x.version!==1||typeof x.primary!=='string'||!(x.backup===null||typeof x.backup==='string'))fail('contenedor incompatible');return x;
}
function sameAction(a,b){return a?.kind===b?.kind&&a?.npcId===b?.npcId&&Object.keys(a??{}).length===Object.keys(b??{}).length;}
function prefix(a,b){return a.locationId===b.locationId&&a.revision===b.revision-1&&a.actions.every((x,i)=>sameAction(x,b.actions[i]));}
export async function inspectGameplaySession(raw,expected){
 identity(expected);if(raw===null)return {status:'absent'};
 let x;try{x=parseSlots(raw)}catch{return {status:'unrecoverable'};}
 let p=null,b=null;try{p=await decode(x.primary,expected)}catch{}
 if(x.backup!==null)try{b=await decode(x.backup,expected)}catch{}
 if(p)return {status:'ready',session:p,backupRevision:b&&prefix(b,p)?b.revision:null};
 return b?{status:'recovery',session:b,backupRevision:b.revision}:{status:'unrecoverable'};
}
async function write(storage,before,after){
 try{return await storage.compareAndSwap(before,after)===true?'committed':'conflict'}catch{return 'write-failed'}
}
export async function startGameplaySession(storage,expected,locationId){
 const s=create(expected,locationId);worldAt(s,0);
 const raw=await storage.read();if(raw!==null)return {status:'occupied'};
 const status=await write(storage,raw,bundle(await encode(s,expected),null));return status==='committed'?{status,session:freeze(s)}:{status};
}
export async function commitGameplaySession(storage,expected,a,revision){
 if(!Number.isSafeInteger(revision)||revision<0)fail('revisión inválida');
 const raw=await storage.read(),loaded=await inspectGameplaySession(raw,expected);
 if(loaded.status!=='ready')return {status:loaded.status};
 const s=loaded.session;
 // Validate the exact retry at the original time and never apply it twice.
 if(revision<s.revision){
  const previous={...s,revision,actions:s.actions.slice(0,revision)};
  actionMinutes(a,s.locationId,replay(previous,expected));
  return sameAction(s.actions[revision],a)?{status:'duplicate',session:s}:{status:'conflict'};
 }
 if(revision!==s.revision)return {status:'conflict'};
 const tick=replay(s,expected),minutes=actionMinutes(a,s.locationId,tick);
 if(tick+minutes>MAX)return {status:'limit'};
 const n={...s,revision:revision+1,actions:[...s.actions,copy(a)]};
 // Validate the full derived world before committing the clock or journal.
 worldAt(n,tick+minutes);
 const status=await write(storage,raw,bundle(await encode(n,expected),parseSlots(raw).primary));
 return status==='committed'?{status,session:freeze(n)}:{status};
}
export async function recoverGameplaySession(storage,expected,revision,confirmedRaw){
 if(!Number.isSafeInteger(revision)||revision<0||typeof confirmedRaw!=='string')fail('confirmación requerida');
 const raw=await storage.read();if(raw!==confirmedRaw)return {status:'conflict'};
 const loaded=await inspectGameplaySession(raw,expected);
 if(loaded.status!=='recovery')return {status:loaded.status==='ready'?'not-required':loaded.status};
 if(loaded.backupRevision!==revision)return {status:'conflict'};
 const status=await write(storage,raw,bundle(parseSlots(raw).backup,null));
 return status==='committed'?{status,session:loaded.session}:{status};
}
