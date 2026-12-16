// W05.2 — isolated, replayable personal agendas. No world mutation or automatic rewards.
// Only an authoritative simulation may confirm an initiative's actual outcome.
// A proposed action, narrator text or passage of time is not evidence of success.
import {castCanon,castIdentities} from './world-cast.mjs';
import {autonomyProfiles} from './npc-autonomy.mjs';
const fail=m=>{throw Error('NPC agenda: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const integer=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const id=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(v);
const clone=o=>JSON.parse(JSON.stringify(o));
const DAY=1440, MAX_TICK=1000000000;
const plan=(npcId,goalIndex,days,steps)=>({npcId,goalIndex,days,steps});
const step=(key,actionId,description)=>({key,actionId,description});
// Editorial milestones describe preparatory work, not guaranteed completion of a life ambition.
export const agendaProfiles=freeze([
 plan('npc:maela',0,5,[step('review','audit-record','Contrastar los documentos disputados'),step('verify','audit-record','Realizar una segunda revisión independiente')]),
 plan('npc:maela',1,14,[step('draft','prepare-tribunal-case','Preparar una candidatura'),step('review','prepare-tribunal-case','Revisar el expediente de candidatura')]),
 plan('npc:taren',0,3,[step('request','request-wages','Presentar la reclamación salarial'),step('followup','request-wages','Hacer seguimiento a la reclamación')]),
 plan('npc:taren',1,20,[step('design','plan-workshop','Trazar un plan de taller'),step('budget','plan-workshop','Revisar los recursos necesarios')]),
 plan('npc:sira',0,10,[step('inspect','inspect-equipment','Identificar necesidades de equipo'),step('prioritize','inspect-equipment','Revisar prioridades de mantenimiento')]),
 plan('npc:sira',1,7,[step('review','review-contract','Examinar las condiciones de un contrato'),step('recheck','review-contract','Revisar las garantías del contrato')]),
 plan('npc:elian',0,4,[step('inventory','inventory-stores','Contabilizar las reservas'),step('request','request-supplies','Presentar una solicitud de suministros')])
]);
const key=(npcId,goalIndex)=>npcId+'#'+goalIndex;
const catalog=new Map();
for(const p of agendaProfiles){
 const identity=castIdentities.find(x=>x.id===p.npcId),profile=autonomyProfiles.find(x=>x.id===p.npcId),k=key(p.npcId,p.goalIndex);
 if(!identity||!profile||!integer(p.goalIndex,0,identity.goals.length-1)||catalog.has(k)||!integer(p.days,1,90)||!p.steps.length||new Set(p.steps.map(s=>s.key)).size!==p.steps.length||p.steps.some(s=>!profile.actions.some(a=>a.id===s.actionId&&a.goal===p.goalIndex)))fail('catálogo incompatible');
 catalog.set(k,p);
}
if(agendaProfiles.length!==castIdentities.reduce((n,x)=>n+x.goals.length,0))fail('cobertura');
const eventKeys=['id','seq','tick','npcId','goalIndex','kind','actionId','evidenceId'];
function replay(s){
 if(!exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!integer(s.startTick,0,MAX_TICK)||!Array.isArray(s.events)||s.events.length>2000||s.revision!==s.events.length)fail('historial incompatible');
 const rows=new Map(agendaProfiles.map(p=>[key(p.npcId,p.goalIndex),{npcId:p.npcId,goalIndex:p.goalIndex,cycle:1,startedAt:s.startTick,deadline:s.startTick+p.days*DAY,progress:0,attempts:0,obstacles:0,lastAttemptDay:null,status:'active'}]));
 const seen=new Set(),proofs=new Set();let last=s.startTick,seq=0;
 for(const e of s.events){
  if(!exact(e,eventKeys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!integer(e.tick,last,MAX_TICK)||!['succeeded','blocked','replan'].includes(e.kind))fail('evento inválido');
  const k=key(e.npcId,e.goalIndex),p=catalog.get(k),r=rows.get(k);
  if(!p||typeof e.npcId!=='string'||!Number.isSafeInteger(e.goalIndex))fail('objetivo desconocido');
  if(e.kind==='replan'){
   if(e.actionId!==null||r.status!=='active'||(e.tick<r.deadline&&r.obstacles<2))fail('replanificación prematura');
   r.cycle++;r.startedAt=e.tick;r.deadline=e.tick+p.days*DAY;r.progress=0;r.obstacles=0;
  }else{
   if(r.status!=='active'||e.tick>=r.deadline||e.actionId!==p.steps[r.progress]?.actionId)fail('hito no disponible');
   const day=Math.floor(e.tick/DAY);
   if(r.lastAttemptDay===day)fail('intento diario repetido');
   r.lastAttemptDay=day;r.attempts++;
   if(e.kind==='blocked')r.obstacles++;
   else{r.progress++;if(r.progress===p.steps.length)r.status='milestones-complete';}
  }
  seen.add(e.id);proofs.add(e.evidenceId);last=e.tick;
 }
 return {rows,last};
}
export function createAgendas(campaignId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[]};replay(s);return freeze(s);
}
export function restoreAgendas(s){replay(s);return freeze(clone(s))}
export function agendaView(s,npcId,tick){
 const {rows,last}=replay(s);
 if(!castIdentities.some(x=>x.id===npcId)||!integer(tick,last,MAX_TICK))fail('consulta inválida');
 return freeze(agendaProfiles.filter(p=>p.npcId===npcId).map(p=>{
  const r=rows.get(key(p.npcId,p.goalIndex)),identity=castIdentities.find(x=>x.id===npcId),status=r.status==='active'&&tick>=r.deadline?'overdue':r.status;
  return {...r,status,goal:identity.goals[p.goalIndex],totalMilestones:p.steps.length,nextMilestone:status==='active'?{...p.steps[r.progress]}:null,canReplan:r.status==='active'&&(tick>=r.deadline||r.obstacles>=2),attemptedToday:r.lastAttemptDay===Math.floor(tick/DAY)};
 }));
}
export function appendAgendaOutcome(s,e,expectedRevision){
 replay(s);
 if(!exact(e,eventKeys))fail('campos de evento');
 const previous=s.events.find(x=>x.id===e.id);
 if(previous){
  if(eventKeys.some(k=>previous[k]!==e[k])||expectedRevision!==previous.seq-1)fail('ID reutilizado');
  return {nextState:restoreAgendas(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 return {nextState:restoreAgendas({...s,revision:s.revision+1,events:[...s.events,e]}),outcome:'applied'};
}
// A filter for the existing autonomy engine: goals remain private, and no action is executed here.
export function agendaInitiatives(s,npcId,tick){
 return freeze(agendaView(s,npcId,tick).filter(r=>r.status==='active'&&!r.attemptedToday).map(r=>({goalIndex:r.goalIndex,actionId:r.nextMilestone.actionId,remainingDays:Math.ceil((r.deadline-tick)/DAY),obstacles:r.obstacles})).sort((a,b)=>a.remainingDays-b.remainingDays||a.goalIndex-b.goalIndex));
}
