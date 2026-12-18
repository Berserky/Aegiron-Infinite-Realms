// W08.1 — one campaign journal and synchronized day boundary.
// Experimental composition; no production save, background execution or narrator authority.
// Cross-domain consequences must be explicitly implemented, not inferred by the coordinator.
import {castCanon} from './world-cast.mjs';
import {buildChronicle,npcChronicle} from './world-chronicles.mjs';
import {deriveAuditNotice,deriveRegionalPriorities,regionalShortageSignal} from './world-consequences.mjs';
import {createLivingSimulation,emptyLivingFrame,livingSimulationView} from './living-simulation.mjs';
import {createEconomicSimulation,emptyEconomicDay,economicSimulationView} from './economic-simulation.mjs';
import {createFactionEvolution,factionEvolutionView} from './faction-evolution.mjs';
const fail=m=>{throw Error('Unified world: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const DAY=1440,HOUR=60,MAX_DAYS=14;
const keys=['schemaVersion','canonId','canonVersion','campaignId','heroId','startTick','revision','days'];
export const unifiedWorldLimits=freeze({maxDays:MAX_DAYS,batchDays:3,hoursPerDay:24});
export function emptyWorldDay(tick){return {tick,npcHours:[],economy:emptyEconomicDay(tick),institutions:[]}}
function envelope(s){
 if(!exact(s,keys)||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!int(s.startTick,0,999970000)||s.startTick%DAY!==0||!Array.isArray(s.days)||s.days.length>MAX_DAYS||s.revision!==s.days.length)fail('historial incompatible');
}
function compose(s){
 envelope(s);
 const living=createLivingSimulation(s.campaignId,s.heroId,s.startTick),economic=createEconomicSimulation(s.campaignId,s.startTick),factions=createFactionEvolution(s.campaignId,s.startTick,s.heroId);
 const hours=[],days=[],events=[],proofs=new Set();let tick=s.startTick;
 function proof(x){
  if(typeof x!=='string'||!/^verified:[a-zA-Z0-9:_-]{1,85}$/.test(x)||proofs.has(x))fail('evidencia externa inválida o duplicada');
  proofs.add(x);
 }
 for(const d of s.days){
  if(!exact(d,['tick','npcHours','economy','institutions'])||d.tick!==tick+DAY||!Array.isArray(d.npcHours)||d.npcHours.length>24||!Array.isArray(d.institutions)||d.institutions.length>12||!d.economy||!exact(d.economy,['tick','productionFactors','freight',...['purchases','sales','provisions','marketArrivals','villageSupplyStart','villageRiskStart','villageMerchantStart'].filter(k=>Object.hasOwn(d.economy,k))])||d.economy.tick!==d.tick||!Array.isArray(d.economy.freight))fail('día incompatible');
  const overrides=new Map();
  for(const f of d.npcHours){
   if(!exact(f,['tick','signals','notices','social'])||!int(f.tick,tick+HOUR,d.tick)||f.tick%HOUR!==0||overrides.has(f.tick)||!Array.isArray(f.social))fail('hora incompatible');
   if(Array.isArray(f.signals)&&f.signals.some(x=>x?.tag===regionalShortageSignal))fail('señal reservada al motor');
   for(const e of f.social)proof(e?.evidenceId);
   overrides.set(f.tick,f);
  }
  for(let h=tick+HOUR;h<=d.tick;h+=HOUR)hours.push(overrides.get(h)??emptyLivingFrame(h));
  for(const x of d.economy.freight)proof(x?.evidenceId);
  let transactionCount=0;
  for(const kind of ['purchases','sales','provisions','marketArrivals'])if(Object.hasOwn(d.economy,kind)){
   const rows=d.economy[kind];
   if(!Array.isArray(rows)||(transactionCount+=rows.length)>96)fail('transacciones inválidas');
   for(const x of rows){if(x?.payload?.heroId!==s.heroId)fail(kind==='purchases'?'comprador ajeno a la campaña':kind==='sales'?'vendedor ajeno a la campaña':kind==='provisions'?'consumo de héroe ajeno a la campaña':'llegada de héroe ajeno a la campaña');proof(x?.evidenceId);}
  }
  days.push(d.economy);
  // Political proceedings take effect at the close of the game day in recorded order.
  for(const e of d.institutions){
   if(!exact(e,['kind','payload','evidenceId']))fail('acto institucional inválido');
   proof(e.evidenceId);const seq=events.length+1;
   events.push({id:'unified:institution:'+seq,seq,tick:d.tick,...e});
  }
  tick=d.tick;
 }
 // Child views replay and validate their own domain rules; only the parent day journal is stored.
 const e=economicSimulationView({...economic,revision:days.length,frames:days});
 const f=factionEvolutionView({...factions,revision:events.length,events},tick);
 const notices=[];
 for(const report of e.days){
  if(report.tick+DAY>tick||!report.regions.some(r=>r.regionId==='region:val'&&r.unmet>0))continue;
  const priorEvents=events.filter(x=>x.tick<=report.tick);
  const previousInstitutions=factionEvolutionView({...factions,revision:priorEvents.length,events:priorEvents},report.tick);
  const notice=deriveAuditNotice(report,previousInstitutions);
  if(notice){
   const index=(notice.tick-s.startTick)/HOUR-1,frame=hours[index];
   hours[index]={...frame,signals:[...frame.signals,notice.signal]};
   notices.push(notice);
  }
 }
 const l=livingSimulationView({...living,revision:hours.length,frames:hours});
 const consequences={notices,priorities:deriveRegionalPriorities(e.days.at(-1),f),npcInitiatives:l.consequenceActions};
 if(l.tick!==tick||e.tick!==tick||f.tick!==tick)fail('relojes divergentes');
 return freeze({campaignId:s.campaignId,heroId:s.heroId,tick,revision:s.revision,living:l,economy:e,institutions:f,consequences,chronicle:buildChronicle(s,e,f,consequences)});
}
export function createUnifiedWorld(campaignId,heroId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,heroId,startTick,revision:0,days:[]};compose(s);return freeze(s);
}
export function restoreUnifiedWorld(s){compose(s);return freeze(clone(s))}
export function unifiedWorldView(s){return compose(s)}
export function unifiedNpcChronicle(s,npcId,options){return npcChronicle(compose(s).chronicle,npcId,options)}
export function advanceUnifiedWorld(s,days,expectedRevision){
 envelope(s);
 if(expectedRevision!==s.revision||!Array.isArray(days)||days.length<1||days.length>unifiedWorldLimits.batchDays||s.revision+days.length>MAX_DAYS)fail('límite o revisión');
 const n={...s,revision:s.revision+days.length,days:[...clone(s.days),...clone(days)]};
 compose(n);return freeze(n);
}
