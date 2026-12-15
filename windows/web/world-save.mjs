import {createWorldState,validateWorldState} from './canon.mjs';
const fail=m=>{throw Error('World save v1: '+m)};
const exact=(o,keys)=>{if(!o||Object.getPrototypeOf(o)!==Object.prototype||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('campos incompatibles')};
const str=(s,n,empty=false)=>typeof s==='string'&&s.length<=n&&(empty||s.trim().length>0);
const id=s=>str(s,160)&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]*$/.test(s);
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const MAX=2000000;
function equal(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const k=Object.keys(a);return k.length===Object.keys(b).length&&k.every(x=>Object.hasOwn(b,x)&&equal(a[x],b[x]))}
function clone(o){const s=JSON.stringify(o);if(typeof s!=='string'||new TextEncoder().encode(s).length>MAX)fail('tamaño inválido');return JSON.parse(s)}
function heroCheck(c,h){
 exact(h,['id','name','speciesId','origin']);
 if(!id(h.id)||!str(h.name,120)||!c.species.some(s=>s.id===h.speciesId))fail('héroe inválido');
 exact(h.origin,['history','personality','goal','appearance','confirmedFactIds']);
 for(const [k,n] of Object.entries({history:6000,personality:300,goal:300,appearance:600}))if(!str(h.origin[k],n,true))fail('origen inválido');
 const ids=h.origin.confirmedFactIds;
 if(!Array.isArray(ids)||ids.length>100||new Set(ids).size!==ids.length||ids.some(x=>!c.facts.some(f=>f.id===x)))fail('referencias históricas inválidas');
}
export function validateWorldSave(c,s){
 exact(s,['format','schemaVersion','canonId','canonVersion','saveId','revision','hero','worldState','history','createdAt','updatedAt']);
 if(s.format!=='aegiron.world'||s.schemaVersion!==1||s.canonId!==c.canonId||s.canonVersion!==c.canonVersion||!id(s.saveId))fail('identidad incompatible');
 heroCheck(c,s.hero);validateWorldState(c,s.worldState);
 if(s.worldState.saveId!==s.saveId||s.revision!==s.worldState.revision)fail('identidad o revisión divergente');
 if(!date(s.createdAt)||!date(s.updatedAt)||s.updatedAt<s.createdAt)fail('fecha inválida');
 if(!Array.isArray(s.history)||s.history.length>10000||s.revision!==s.history.length)fail('historial incompatible');
 const initial=s.history.length?s.history[0]?.payload?.fromId:s.worldState.locationId;
 const replay=createWorldState(c,s.saveId,initial),seen=new Set();
 let time=s.createdAt;
 for(const e of s.history){
  exact(e,['id','seq','tick','type','actorId','targetIds','causeActionId','payload']);
  exact(e.payload,['fromId','routeId','at']);
  if(e.type!=='travel' || e.actorId!==s.hero.id || !id(e.causeActionId)||seen.has(e.causeActionId)||e.id!==s.saveId+':event:'+e.seq||e.seq!==replay.revision+1||!Array.isArray(e.targetIds)||e.targetIds.length!==1||e.payload.fromId!==replay.locationId||!date(e.payload.at)||e.payload.at<time)fail('evento inválido');
  const route=c.routes.find(r=>r.id===e.payload.routeId),to=e.targetIds[0];
  if(!route||!((route.fromId===replay.locationId&&route.toId===to)||(route.bidirectional&&route.toId===replay.locationId&&route.fromId===to)))fail('ruta inválida');
  replay.tick+=route.cost;replay.revision++;replay.locationId=to;
  if(!replay.discoveredIds.includes(to))replay.discoveredIds.push(to);
  if(e.tick!==replay.tick)fail('reloj divergente');
  seen.add(e.causeActionId);time=e.payload.at;
 }
 if(time!==s.updatedAt||!equal(replay,s.worldState))fail('estado no reproducible');
 return true;
}
export function createWorldSave(c,{saveId,startId,hero,now}){
 const s={format:'aegiron.world',schemaVersion:1,canonId:c.canonId,canonVersion:c.canonVersion,saveId,revision:0,hero:clone(hero),worldState:createWorldState(c,saveId,startId),history:[],createdAt:now,updatedAt:now};
 validateWorldSave(c,s);return s;
}
export function encodeWorldSave(c,s){validateWorldSave(c,s);const copy=clone(s);validateWorldSave(c,copy);return JSON.stringify(copy)}
export function decodeWorldSave(c,raw){if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX)fail('tamaño inválido');const s=JSON.parse(raw);validateWorldSave(c,s);return s}

 // Pure transaction: caller must persist the returned candidate before displaying success.
export function decideWorldAction(c,s,request,now){
 validateWorldSave(c,s);
 exact(request,['actionId','actorId','targetIds','params','expectedRevision']);
 exact(request.params,['type','routeId']);
 if(!id(request.actionId)||request.actorId!==s.hero.id||request.params.type!=='travel'||!Array.isArray(request.targetIds)||request.targetIds.length!==1||!Number.isSafeInteger(request.expectedRevision)||request.expectedRevision<0)fail('acción inválida');
 const previous=s.history.find(e=>e.causeActionId===request.actionId);
 if(previous){
  if(previous.actorId!==request.actorId||previous.targetIds[0]!==request.targetIds[0]||previous.payload.routeId!==request.params.routeId||previous.seq-1!==request.expectedRevision)fail('ID de acción reutilizado');
  return {nextState:clone(s),events:[],outcome:'duplicate'};
 }
 if(request.expectedRevision!==s.revision)fail('revisión obsoleta');
 if(!date(now)||now<s.updatedAt)fail('fecha inválida');
 const next=clone(s),w=next.worldState,to=request.targetIds[0],route=c.routes.find(r=>r.id===request.params.routeId);
 if(!route||!((route.fromId===w.locationId&&route.toId===to)||(route.bidirectional&&route.toId===w.locationId&&route.fromId===to)))fail('ruta inválida');
 const fromId=w.locationId;w.tick+=route.cost;w.revision++;w.locationId=to;if(!w.discoveredIds.includes(to))w.discoveredIds.push(to);
 next.revision=w.revision;next.updatedAt=now;
 const event={id:s.saveId+':event:'+w.revision,seq:w.revision,tick:w.tick,type:'travel',actorId:request.actorId,targetIds:[to],causeActionId:request.actionId,payload:{fromId,routeId:route.id,at:now}};
 next.history.push(event);validateWorldSave(c,next);encodeWorldSave(c,next);
 return {nextState:next,events:[clone(event)],outcome:'applied'};
}

// Adapter contract: compareAndSwap must atomically compare exact raw bytes and
// replace them, returning true only on durable success. No implicit migration.
export function inspectWorldSave(c,raw){
 if(raw===null)return {status:'absent'};
 try{return {status:'ready',save:decodeWorldSave(c,raw)}}catch(e){return {status:'recovery',raw,error:String(e.message||e)}}
}
export async function commitWorldAction(c,storage,request,now){
 const raw=await storage.read(),loaded=inspectWorldSave(c,raw);
 if(loaded.status!=='ready')return {status:loaded.status};
 const result=decideWorldAction(c,loaded.save,request,now);
 if(result.outcome==='duplicate')return {status:'duplicate',save:result.nextState,events:[]};
 const candidate=encodeWorldSave(c,result.nextState);
 try{
  if(await storage.compareAndSwap(raw,candidate)!==true)return {status:'conflict'};
 }catch{return {status:'write-failed'};}
 return {status:'committed',save:result.nextState,events:result.events};
}
export function importWorldSave(c,raw,existingIds){
 const save=decodeWorldSave(c,raw);
 if(!(existingIds instanceof Set))fail('registro de identidades requerido');
 if(existingIds.has(save.saveId))fail('identidad existente; no sobrescribir ni renombrar historial');
 return save;
}
