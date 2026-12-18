// W08.5 temporal gameplay candidate. One authoritative journal, one CAS per action.
// Independent preview namespace; no migration of pilot or W08.4 storage records.
// Only resolved controller actions, never narrator/player-supplied durations.
import {isAdventureAction,adventureMinutes,emptyAdventure,advanceAdventure,adventureView,exclusiveAdventure} from './canonical-adventure.mjs';
import {castCanon,castIdentities} from './world-cast.mjs';
import {connections} from './world-connectivity.mjs';
import {plannedRoutine,knownFacts} from './character-life.mjs';
import {visitorSocialBoundary} from './npc-autonomy.mjs';
import {createContinuity,restoreContinuity,relationshipView} from './character-continuity.mjs';
import {commodities,economicAccounts,villageMarket,routeMerchant,playerStartingCopper} from './world-economy.mjs';
import {createEconomicSimulation,economicOpenDayView} from './economic-simulation.mjs';
import {createFactionEvolution,factionEvolutionView} from './faction-evolution.mjs';
import {factionProfiles} from './faction-membership.mjs';
import {createUnifiedWorld,advanceUnifiedWorld,emptyWorldDay,unifiedWorldView,unifiedWorldLimits} from './unified-world.mjs';
const fail=m=>{throw Error('Gameplay session: '+m)};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const copy=x=>JSON.parse(JSON.stringify(x));
const DAY=1440,MAX=unifiedWorldLimits.maxDays*DAY,MAX_ACTIONS=MAX/15;
const locations=new Map(castCanon.locations.map(p=>[p.id,p]));
const names=new Map(castIdentities.map(p=>[p.id,p]));
const cast=new Map(castCanon.characters.map(p=>[p.id,p]));
const durations=Object.freeze({'wait-quarter':15,'wait-hour':60,'rest-time':480,'resolved-dialogue':15,'dialogue-choice':15,'resolved-social':15,'market-buy':15,'market-sell':15,'market-access':15,'market-supply':15,'market-risk':15,'market-merchant':15,'faction-apply':15,'faction-withdraw':15,'faction-resign':15});
const encoder=new TextEncoder(),MAX_BYTES=500000;
// Completed facts only. No trust numbers, free-text claims, or proof IDs accepted.
const localMarkets=new Map(economicAccounts.filter(a=>a.kind==='market').map(a=>[a.placeId,a]));
const goodIds=new Set(commodities.map(g=>g.id));
const institutions=new Map(castCanon.factions.map(f=>[f.id,f]));
const profiles=new Map(factionProfiles.map(f=>[f.id,f]));
const membershipActions=Object.freeze({'faction-apply':'apply','faction-withdraw':'withdraw','faction-resign':'resign'});
const socialKinds=new Set(['help','keptPromise','insult','betrayal','threat','apology','restitution']);
function identity(x){
 if(!exact(x,['campaignId','heroId'])||typeof x.campaignId!=='string'||!/^campaign:[a-zA-Z0-9][a-zA-Z0-9:_-]{0,118}$/.test(x.campaignId)||typeof x.heroId!=='string'||!/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(x.heroId))fail('identidad inválida');
}
function present(placeId,tick){
 return castCanon.characters.filter(n=>{const p=plannedRoutine(n.id,tick%DAY);return p.placeId===placeId&&p.availability==='open';});
}
// Editorial repertoire v1: immutable, replayable intentions, not player-provided outcomes.
const maela='npc:maela',vado='place:vado-albor';
// One explicit, bidirectional candidate road. The editorial atlas remains immutable.
const villa='place:valdoria-villa',road=connections.find(x=>x.id==='connection:val-villa-vado');
if(!road||road.fromId!==villa||road.toId!==vado||road.kind!=='road'||road.mode!=='foot'||!road.bidirectional||road.closedSeasons.length||road.requirements.length!==1||road.requirements[0]!=='supplies')fail('ruta canónica incompatible');
export const candidateTravelRoutes=freeze([road.id]);
function routeFrom(placeId){
 if(placeId!==vado&&placeId!==villa)return null;
 const toId=placeId===vado?villa:vado,minutes=(placeId===vado?road.reverseHours:road.durationHours)*60;
 // Bulk sacks/barrels provision two calendar days in the new candidate rule.
 const units=Math.ceil(minutes/(2*DAY)),reverseMinutes=(placeId===vado?road.durationHours:road.reverseHours)*60;
 const reserve=placeId===vado?Math.ceil(reverseMinutes/(2*DAY)):0;
 return {connectionId:road.id,fromId:placeId,toId,destination:locations.get(toId).name,mode:road.mode,distanceKm:road.distanceKm,minutes,supplies:{grain:units,water:units},requiredSupplies:{grain:units+reserve,water:units+reserve},returnReserve:{grain:reserve,water:reserve},returnMinutes:placeId===vado?reverseMinutes:0,costCopper:0};

}
function supplyStock(purchases,sales,provisions=[]){
 const stock={grain:0,water:0};
 for(const p of purchases)if(Object.hasOwn(stock,p.payload.commodityId))stock[p.payload.commodityId]+=p.payload.quantity;
 for(const p of sales)if(Object.hasOwn(stock,p.payload.commodityId))stock[p.payload.commodityId]-=p.payload.quantity;
 for(const p of provisions)for(const k of Object.keys(stock))stock[k]-=p.payload[k];
 return stock;
}
function hasSupplies(required,stock){return Object.keys(required).every(k=>stock[k]>=required[k]);}
const maelaChoices=freeze([
 {choiceId:'ask-records',label:'Preguntar por las obras del corredor'},
 {choiceId:'ask-proof',label:'Preguntar qué pruebas admite'},
 {choiceId:'demand-falsification',label:'Pedir que falsee las cuentas'},
 {choiceId:'threaten',label:'Amenazarla para que altere los registros'},
 {choiceId:'apologize',label:'Disculparse por la amenaza'},
 {choiceId:'pledge-receipt',label:'Comprometerse a traer un recibo nuevo del mercado'},
 {choiceId:'submit-receipt',label:'Presentar el recibo de la compra comprometida'},
 {choiceId:'file-retraction',label:'Registrar por escrito la retirada de la amenaza'},
 {choiceId:'review-retraction',label:'Solicitar la revisión de la retractación registrada'}
]);
// The proof is chosen from earlier journal purchases, never from the caller.
// Each purchase is independently settled by W07 before the entire candidate journal can commit.
function promisedReceipt(history,purchases,tick){
 const pledge=history.find(x=>x.choiceId==='pledge-receipt');
 return pledge?purchases.find(p=>p.tick>pledge.tick&&p.tick<=tick&&p.payload.placeId===vado):undefined;
}
function dialogueChoices(history,relation,purchases,tick){
 const used=new Set(history.map(x=>x.choiceId)),guarded=visitorSocialBoundary(relation);
 const informed=history.some(x=>x.choiceId==='ask-proof'&&x.reply.startsWith('Fechas, cantidades'));
 const retraction=history.find(x=>x.choiceId==='file-retraction');
 return maelaChoices.filter(x=>{
  if(used.has(x.choiceId))return false;
  switch(x.choiceId){
  case 'apologize':return used.has('threaten')&&relation.unresolvedHarm>0;
  case 'pledge-receipt':return informed&&!guarded;
  case 'submit-receipt':return !guarded&&!!promisedReceipt(history,purchases,tick);
  case 'file-retraction':return used.has('threaten')&&used.has('apologize')&&relation.unresolvedHarm>0;
  case 'review-retraction':return !!retraction&&relation.unresolvedHarm>0&&Math.floor(tick/DAY)>Math.floor(retraction.tick/DAY);
  default:return true;
  }
 });
}
function resolveDialogue(a,history,relation,purchases,tick){
 const choice=dialogueChoices(history,relation,purchases,tick).find(x=>x.choiceId===a.choiceId);
 if(!choice)fail('elección de diálogo incompatible o repetida');
 const guarded=visitorSocialBoundary(relation);
 let reply,outcome=null,proofId=null;
 switch(a.choiceId){
 case 'ask-records': {
  if(guarded){reply='No discutiré registros con quien me amenaza. Retírate.';break}
  const fact=knownFacts(maela).find(k=>k.factId==='fact:reparacion-cuervo'&&k.certainty==='document');
  const record=fact&&castCanon.facts.find(f=>f.id===fact.factId);
  if(!record)fail('conocimiento canónico incompatible');
  reply='Tengo constancia en los registros de obras del año '+record.epoch+'. '+record.description+' No voy a inventar cifras que no consten aquí.';
  break;
 }
 case 'ask-proof': reply=guarded?'No te debo una audiencia. Las cuentas se examinan por escrito.':'Fechas, cantidades, firmas y recibos. Sin documentos no hay reclamación que pueda sostener.';break;
 case 'demand-falsification': reply='No. Mi firma no está en venta. Si quieres impugnar un tributo, trae pruebas.';break;
 case 'threaten': reply='He oído tu amenaza. No falsificaré nada. No confundas mi paciencia con sumisión.';outcome='threat';break;
 case 'apologize': reply='He oído tu disculpa. Eso no deshace la amenaza ni recupera mi confianza.';outcome='apology';break;
 case 'pledge-receipt': reply='Trae un recibo de una compra que hagas después de este compromiso. Compararé el registro del mercado. No te prometo ningún pago.';break;
 case 'submit-receipt': {
  const receipt=promisedReceipt(history,purchases,tick);
  if(!receipt)fail('recibo comprometido ausente');
  const good=commodities.find(g=>g.id===receipt.payload.commodityId);
  if(!good)fail('mercancía incompatible');
  reply='El registro coincide: '+receipt.payload.quantity+' de '+good.name+'. Has cumplido tu palabra. Eso es lo que puedo reconocer.';
  proofId=receipt.evidenceId;outcome='keptPromise';break;
 }
 case 'file-retraction': reply='Queda registrada tu retirada escrita de la exigencia y la amenaza. Hoy no la resolveré. Vuelve otro día; no confundas un escrito con mi perdón.';break;
 case 'review-retraction': {
  const record=history.find(x=>x.choiceId==='file-retraction');
  if(!record)fail('retractación ausente');
  proofId=record.recordId;
  reply='He revisado la retirada registrada. Doy por reparado ese agravio, no por recuperada mi confianza. Lo que hiciste sigue constando.';outcome='restitution';break;
 }
 default: fail('intención desconocida');
 }
 return {choiceId:choice.choiceId,label:choice.label,reply,outcome,proofId};
}
function actionMinutes(a,placeId,tick,origin=placeId,villageActive=false,supplyStarted=false,riskStarted=false,merchantStarted=false){
 if(a&&isAdventureAction(a.kind))return adventureMinutes(a);
 const marketAllowed=localMarkets.has(placeId)||(villageActive&&placeId===villa);
 if(a?.kind==='travel'||a?.kind==='travel-funded'){
  const route=origin===vado?routeFrom(placeId):null;
  if(!route||!exact(a,['kind','connectionId','toId'])||a.connectionId!==route.connectionId||a.toId!==route.toId)fail('ruta de viaje no autorizada');
  return route.minutes;
 }
 if(!a||!Object.hasOwn(durations,a.kind))fail('acción inválida');
 if(a.kind==='resolved-dialogue'){
  if(!exact(a,['kind','npcId'])||!present(placeId,tick).some(n=>n.id===a.npcId))fail('interlocutor no disponible');
 }else if(a.kind==='dialogue-choice'){
  if(!exact(a,['kind','npcId','choiceId'])||a.npcId!==maela||placeId!==vado||!maelaChoices.some(x=>x.choiceId===a.choiceId)||!present(placeId,tick).some(n=>n.id===a.npcId))fail('elección de diálogo no disponible');
 }else if(a.kind==='resolved-social'){
  if(!exact(a,['kind','npcId','outcome'])||!socialKinds.has(a.outcome)||!present(placeId,tick).some(n=>n.id===a.npcId))fail('consecuencia social no autorizada');
 }else if(a.kind==='market-access'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||villageActive)fail('acceso al mercado no autorizado');
 }else if(a.kind==='market-supply'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||!villageActive||supplyStarted)fail('abastecimiento no autorizado');
 }else if(a.kind==='market-risk'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||!villageActive||!supplyStarted||riskStarted)fail('riesgos del camino no autorizados');
 }else if(a.kind==='market-merchant'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||!villageActive||!supplyStarted||!riskStarted||merchantStarted)fail('operador mercantil no autorizado');
 }else if(a.kind==='market-buy'){
  if(!exact(a,['kind','commodityId','quantity','maxUnitCopper'])||!marketAllowed||!goodIds.has(a.commodityId)||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>20||!Number.isSafeInteger(a.maxUnitCopper)||a.maxUnitCopper<1||a.maxUnitCopper>10000)fail('compra local inválida');
 }else if(a.kind==='market-sell'){
  if(!exact(a,['kind','commodityId','quantity','minUnitCopper'])||!marketAllowed||!goodIds.has(a.commodityId)||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>20||!Number.isSafeInteger(a.minUnitCopper)||a.minUnitCopper<1||a.minUnitCopper>10000)fail('venta local inválida');
 }else if(Object.hasOwn(membershipActions,a.kind)){
  if(!exact(a,['kind','factionId'])||institutions.get(a.factionId)?.seatId!==placeId)fail('institución local incompatible');
 }else if(!exact(a,['kind']))fail('campos de acción no autorizados');
 return durations[a.kind];
}
function replayFacts(s,expected){
 identity(expected);
 if(!exact(s,['version','canonId','canonVersion','campaignId','heroId','locationId','revision','actions'])||s.version!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||s.campaignId!==expected.campaignId||s.heroId!==expected.heroId||!locations.has(s.locationId)||!Array.isArray(s.actions)||s.actions.length>MAX_ACTIONS||s.revision!==s.actions.length)fail('historial incompatible');
 let tick=0,placeId=s.locationId,villageActive=false,supplyStartTick=null,riskStartTick=null,merchantStartTick=null;const events=[],purchases=[],sales=[],provisions=[],marketArrivals=[],proceedings=[],dialogue=[],journeys=[],perDay=new Map(),adventure=emptyAdventure();
 for(const [i,a] of s.actions.entries()){
  const departure=tick;
  if(exclusiveAdventure(adventure)&&!isAdventureAction(a?.kind))fail("debes resolver el duelo o recuperarte antes de otra acción");
  tick+=actionMinutes(a,placeId,tick,s.locationId,villageActive,supplyStartTick!==null,riskStartTick!==null,merchantStartTick!==null);
  if(tick>MAX)fail('límite de simulación');
  if(isAdventureAction(a.kind)){
   advanceAdventure(adventure,a,expected,s.locationId,placeId,tick,MAX-departure);
  }else if(a.kind==='travel'||a.kind==='travel-funded'){
   const route=routeFrom(placeId),funded=a.kind==='travel-funded';
   const legacyUnits=Math.ceil(route.minutes/DAY),required=funded?route.requiredSupplies:{grain:legacyUnits,water:legacyUnits};
   // Old journal actions retain their historical reservation-only semantics.
   if(!hasSupplies(required,supplyStock(purchases,sales,provisions)))fail('provisiones insuficientes');
   if(funded&&tick+route.returnMinutes>MAX)fail('tiempo insuficiente para regresar');
   if(funded)provisions.push({tick:departure+1,evidenceId:'verified:gameplay-action:'+(i+1),payload:{heroId:s.heroId,...route.supplies}});
   journeys.push({connectionId:route.connectionId,fromId:placeId,toId:route.toId,departedAt:departure,arrivedAt:tick,distanceKm:route.distanceKm,mode:route.mode,consumed:funded?{...route.supplies}:{grain:0,water:0},costCopper:0});
   if(villageActive){
    if(!funded)fail('viaje histórico después de activar mercado');
    marketArrivals.push({tick,evidenceId:'verified:market-arrival:'+(i+1),payload:{heroId:s.heroId,fromId:placeId,toId:route.toId}});
   }
   placeId=route.toId;
  }else if(a.kind==='market-access'){
   marketArrivals.push({tick,evidenceId:'verified:gameplay-action:'+(i+1),payload:{heroId:s.heroId,fromId:vado,toId:villa}});
   villageActive=true;
  }else if(a.kind==='market-supply'){
   supplyStartTick=tick;
  }else if(a.kind==='market-risk'){
   riskStartTick=tick;
  }else if(a.kind==='market-merchant'){
   merchantStartTick=tick;
  }else if(a.kind==='resolved-social'){
   // Evidence is deterministic and bound to the recorded action, not supplied by the narrator.
   const seq=events.length+1;
   events.push({id:'gameplay:social:'+(i+1),seq,tick,observerId:a.npcId,subjectId:s.heroId,kind:a.outcome,evidenceId:'verified:gameplay-action:'+(i+1)});
  }else if(a.kind==='dialogue-choice'){
   const prior=restoreContinuity({...createContinuity(s.heroId),revision:events.length,events});
   const result=resolveDialogue(a,dialogue,relationshipView(prior,a.npcId,s.heroId),purchases,tick-15);
   const recordId='verified:gameplay-action:'+(i+1);
   dialogue.push({npcId:a.npcId,tick,choiceId:result.choiceId,label:result.label,reply:result.reply,recordId});
   if(result.outcome)events.push({id:'gameplay:social:'+(i+1),seq:events.length+1,tick,observerId:a.npcId,subjectId:s.heroId,kind:result.outcome,evidenceId:result.proofId?'verified:gameplay-social:'+(i+1)+':source:'+result.proofId.split(':').at(-1):recordId});
  }else if(a.kind==='market-buy'){
   purchases.push({tick,evidenceId:'verified:gameplay-action:'+(i+1),payload:{marketId:(placeId===villa?villageMarket:localMarkets.get(placeId)).id,heroId:s.heroId,placeId,commodityId:a.commodityId,quantity:a.quantity,maxUnitCopper:a.maxUnitCopper}});
  }else if(a.kind==='market-sell'){
   sales.push({tick,evidenceId:'verified:gameplay-action:'+(i+1),payload:{marketId:(placeId===villa?villageMarket:localMarkets.get(placeId)).id,heroId:s.heroId,placeId,commodityId:a.commodityId,quantity:a.quantity,minUnitCopper:a.minUnitCopper}});
  }else if(Object.hasOwn(membershipActions,a.kind)){
   const day=Math.ceil(tick/DAY),count=(perDay.get(day)??0)+1;
   if(count>12)fail('límite diario de actos institucionales');perDay.set(day,count);
   // A request/withdrawal/resignation is individual authority; never self-admission or appointment.
   proceedings.push({tick,kind:'diplomacy',payload:{kind:'power',payload:{kind:'membership',payload:{npcId:s.heroId,factionId:a.factionId,kind:membershipActions[a.kind],authority:'individual'}}},evidenceId:'verified:gameplay-action:'+(i+1)});
  }
 }
 // Reuse W04.4's relationship rules and reject impossible restitution before writing.
 const continuity=restoreContinuity({...createContinuity(s.heroId),revision:events.length,events});
  // W06 evaluates actual transitions at their completion minute before any write.
 const base=createFactionEvolution(s.campaignId,0,s.heroId);
 const institutionState={...base,revision:proceedings.length,events:proceedings.map((e,i)=>({id:'gameplay:institution:'+(i+1),seq:i+1,...e}))};
 if(proceedings.length)factionEvolutionView(institutionState,tick);
 return {tick,placeId,villageActive,supplyStartTick,riskStartTick,merchantStartTick,journeys,events,purchases,sales,provisions,marketArrivals,proceedings,dialogue,continuity,institutionState,adventure};
}
function replay(s,expected){return replayFacts(s,expected).tick}
function create(expected,locationId){
 identity(expected);
 const s={version:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,...expected,locationId,revision:0,actions:[]};
 replay(s,expected);return s;
}
function worldAt(s,tick){
 let world=createUnifiedWorld(s.campaignId,s.heroId);
 const count=Math.floor(tick/DAY);
 const {events,purchases,sales,provisions,marketArrivals,proceedings,supplyStartTick,riskStartTick,merchantStartTick}=replayFacts(s,{campaignId:s.campaignId,heroId:s.heroId});
 const days=Array.from({length:count},(_,i)=>emptyWorldDay((i+1)*DAY));
 if(supplyStartTick!==null){const day=days[Math.ceil(supplyStartTick/DAY)-1];if(day)day.economy.villageSupplyStart=true;}
 if(riskStartTick!==null){const day=days[Math.ceil(riskStartTick/DAY)-1];if(day)day.economy.villageRiskStart=true;}
 if(merchantStartTick!==null){const day=days[Math.ceil(merchantStartTick/DAY)-1];if(day)day.economy.villageMerchantStart=true;}
 // Preserve exact minutes in the session journal; publish the event into W08 at the enclosing hour.
 for(const e of events){
  const hour=Math.ceil(e.tick/60)*60,day=days[Math.ceil(hour/DAY)-1];
  if(!day)continue; // Still within the open game day.
  let frame=day.npcHours.find(f=>f.tick===hour);
  if(!frame){frame={tick:hour,signals:[],notices:[],social:[]};day.npcHours.push(frame)}
  frame.social.push({observerId:e.observerId,subjectId:e.subjectId,kind:e.kind,evidenceId:e.evidenceId});
 }
 for(const p of purchases){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.purchases??=[]).push(p);
 }
 for(const p of sales){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.sales??=[]).push(p);
 }
 for(const p of provisions){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.provisions??=[]).push(p);
 }
 for(const p of marketArrivals){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.marketArrivals??=[]).push(p);
 }
 for(const {tick:at,...e} of proceedings){
  const day=days[Math.ceil(at/DAY)-1];
  if(day)day.institutions.push(e);
 }
 for(let i=0;i<count;){
  const batch=days.slice(i,i+unifiedWorldLimits.batchDays);
  world=advanceUnifiedWorld(world,batch,i);i+=batch.length;
 }
 return world;
}
function marketAt(s,expected,world){
 const facts=replayFacts(s,expected),closedTick=world.startTick+world.revision*DAY;
 const base=createEconomicSimulation(s.campaignId,world.startTick);
 const frames=world.days.map(d=>d.economy);
 return economicOpenDayView({...base,revision:frames.length,frames},facts.purchases.filter(p=>p.tick>closedTick),facts.tick,facts.sales.filter(p=>p.tick>closedTick),facts.provisions.filter(p=>p.tick>closedTick),facts.marketArrivals.filter(p=>p.tick>closedTick));
}
function walletFrom(v,heroId){
 const player=v.economy.accounts.find(a=>a.id===heroId);
 return {copper:player?.copper??playerStartingCopper,stock:player?.stock??Object.fromEntries(commodities.map(c=>[c.id,0]))};
}
export function gameplayWalletView(s,expected){
 const tick=replay(s,expected);
 return freeze(walletFrom(marketAt(s,expected,worldAt(s,tick)),s.heroId));
}
export function gameplayMarketAccess(s,expected){
 const {placeId,villageActive,tick,supplyStartTick,riskStartTick,merchantStartTick}=replayFacts(s,expected);
 return freeze({available:localMarkets.has(placeId)||(villageActive&&placeId===villa),canAccess:s.locationId===vado&&placeId===villa&&!villageActive&&MAX-tick>=15,canSupply:s.locationId===vado&&placeId===villa&&villageActive&&supplyStartTick===null&&MAX-tick>=15,canRisk:s.locationId===vado&&placeId===villa&&villageActive&&supplyStartTick!==null&&riskStartTick===null&&MAX-tick>=15,canMerchant:s.locationId===vado&&placeId===villa&&villageActive&&supplyStartTick!==null&&riskStartTick!==null&&merchantStartTick===null&&MAX-tick>=15});
}
export function gameplayMarketView(s,expected){
 const {tick,placeId,villageActive,supplyStartTick,riskStartTick,merchantStartTick}=replayFacts(s,expected),world=worldAt(s,tick),local=placeId===villa&&villageActive?villageMarket:localMarkets.get(placeId);
 if(!local)fail('no hay mercado local');
 const v=marketAt(s,expected,world),operator=v.economy.accounts.find(a=>a.id===routeMerchant.id);
 return freeze({tick,marketId:local.id,placeId,
  wallet:walletFrom(v,s.heroId),
  ...(placeId===villa?{resupply:{enabled:supplyStartTick!==null,risksEnabled:riskStartTick!==null,merchantEnabled:merchantStartTick!==null,operator:operator?{name:routeMerchant.name,copper:operator.copper,escrowCopper:v.economy.escrowCopper,realizedProfit:v.economy.shipments.reduce((n,x)=>n+(x.merchant?.profitCopper??0),0)}:null,shipments:v.economy.shipments.filter(x=>x.toId===local.id&&x.shipmentId.startsWith('auto-villa:')).map(x=>({commodityId:x.commodityId,quantity:x.quantity,remaining:x.remaining,status:x.status,departedAt:x.departedAt,eta:x.eta,closedAt:x.closedAt,lost:x.lost,...(x.merchant?{contract:{...x.merchant}}:{}),incidents:(v.routeIncidents??[]).filter(i=>i.shipmentId===x.shipmentId).map(({shipmentId,...i})=>i)}))}}:{}),
  quotes:v.quotes.filter(q=>q.marketId===local.id),receipts:v.receipts.filter(q=>q.buyerId===s.heroId),saleReceipts:v.receipts.filter(q=>q.sellerId===s.heroId)});
}
export function gameplayInstitutionView(s,expected){
 const facts=replayFacts(s,expected),v=factionEvolutionView(facts.institutionState,facts.tick);
 // Player-facing projection: only local institutions and the hero's own membership, never hidden members.
 const nextDay=Math.ceil((facts.tick+15)/DAY);
 const remainingActs=12-facts.proceedings.filter(e=>Math.ceil(e.tick/DAY)===nextDay).length;
 return freeze({tick:facts.tick,locationId:facts.placeId,remainingActs,institutions:v.institutions.filter(f=>f.seatId===facts.placeId).map(f=>{
  const m=f.members.find(x=>x.npcId===s.heroId),p=profiles.get(f.id),status=m?.effectiveStatus??'none';
  const actions=[];
  if(f.membershipAvailable){
   if(['none','withdrawn','departed','dismissed'].includes(status))actions.push('faction-apply');
   if(status==='applicant')actions.push('faction-withdraw');
   if(['member','under-review'].includes(status))actions.push('faction-resign');
  }
  return {id:f.id,name:f.name,kind:f.kind,status:f.status,entry:p?.entry??null,exit:p?.exit??null,membershipStatus:status,changedAt:m?.changedAt??null,actions};
 })});
}
export function gameplaySessionView(s,expected){
 const {tick,placeId}=replayFacts(s,expected),world=worldAt(s,tick),view=unifiedWorldView(world),place=locations.get(placeId);
 return freeze({revision:s.revision,tick,day:Math.floor(tick/DAY)+1,minuteOfDay:tick%DAY,
  worldTick:view.tick,worldRevision:view.revision,originId:s.locationId,location:{id:place.id,name:place.name,availability:place.availability},
  playable:place.availability==='playable',
  scheduledPeople:present(place.id,tick).map(n=>({id:n.id,name:n.name,occupation:names.get(n.id).occupation})),
  // Schedules are previews at sub-day resolution. World-level social and economic facts close daily.
  remainingMinutes:MAX-tick});
}
export function gameplayAdventureView(s,expected){
 const f=replayFacts(s,expected);return freeze(adventureView(f.adventure,s.locationId,f.placeId,MAX-f.tick,f.tick));
}
// Player projection contains only heard exchanges and available intentions, not private context.
export function gameplayDialogueView(s,expected){
 const facts=replayFacts(s,expected),available=facts.placeId===vado&&MAX-facts.tick>=15&&present(facts.placeId,facts.tick).some(n=>n.id===maela);
 const options=available?dialogueChoices(facts.dialogue,relationshipView(facts.continuity,maela,s.heroId),facts.purchases,facts.tick).map(x=>({kind:'dialogue-choice',npcId:maela,...x,minutes:15})):[];
 // Only the player's own documented commitments and spoken exchanges leave the engine.
 const used=new Set(facts.dialogue.map(x=>x.choiceId)),pledge=facts.dialogue.find(x=>x.choiceId==='pledge-receipt');
 const retraction=facts.dialogue.find(x=>x.choiceId==='file-retraction');
 const commitments=[];
 if(pledge)commitments.push({kind:'receipt',status:used.has('submit-receipt')?'fulfilled':promisedReceipt(facts.dialogue,facts.purchases,facts.tick)?'ready':'awaiting-purchase'});
 if(retraction)commitments.push({kind:'retraction',status:used.has('review-retraction')?'reviewed':Math.floor(facts.tick/DAY)>Math.floor(retraction.tick/DAY)?'ready':'awaiting-review'});
 return freeze({options,history:facts.dialogue.map(({recordId,...x})=>x),commitments});
}
export function gameplayTravelView(s,expected){
 const facts=replayFacts(s,expected),route=s.locationId===vado?routeFrom(facts.placeId):null;
 const stock=supplyStock(facts.purchases,facts.sales,facts.provisions),routes=[];
 if(route){
  const supplied=hasSupplies(route.requiredSupplies,stock),withinLimit=facts.tick+route.minutes+route.returnMinutes<=MAX;
  routes.push({...route,available:supplied&&withinLimit,reason:!withinLimit?'time-limit':!supplied?'supplies':null});
 }
 return freeze({routes,history:facts.journeys.map(x=>({...x}))});
}
// Internal dialogue packet for a currently available individual, never a global player-facing feed.
export function gameplaySocialContext(s,expected,npcId){
 const facts=replayFacts(s,expected);
 if(!present(facts.placeId,facts.tick).some(n=>n.id===npcId))fail('interlocutor no disponible');
 const person=names.get(npcId),relation=relationshipView(facts.continuity,npcId,s.heroId);
 return freeze({npcId,name:cast.get(npcId).name,voice:person.voice,tick:facts.tick,
  relationship:{trust:relation.trust,affinity:relation.affinity,fear:relation.fear,unresolvedHarm:relation.unresolvedHarm,stance:relation.stance},
  knowledge:knownFacts(npcId).map(x=>({...x})),
  dialogueMemory:facts.dialogue.filter(x=>x.npcId===npcId).slice(-12).map(x=>({tick:x.tick,choiceId:x.choiceId})),
  memory:facts.events.filter(x=>x.observerId===npcId).slice(-12).map(x=>({tick:x.tick,kind:x.kind}))});
}
export function gameplayConfirmedWorld(s,expected){
 return worldAt(s,replay(s,expected));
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
 const s=JSON.parse(e.payload),facts=replayFacts(s,expected);
 const world=worldAt(s,facts.tick);
 if(facts.purchases.length||facts.sales.length||facts.provisions.length||facts.marketArrivals.length)marketAt(s,expected,world);
 return freeze(s);
}
function bundle(primary,backup){const raw=JSON.stringify({format:'aegiron.gameplay-clock',version:1,primary,backup});if(!fits(raw))fail('tamaño excesivo');return raw;}
function parseSlots(raw){
 if(!fits(raw))fail('contenedor inválido');const x=JSON.parse(raw);
 if(!exact(x,['format','version','primary','backup'])||x.format!=='aegiron.gameplay-clock'||x.version!==1||typeof x.primary!=='string'||!(x.backup===null||typeof x.backup==='string'))fail('contenedor incompatible');return x;
}
function sameAction(a,b){return !!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);}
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
  const facts=replayFacts(previous,expected);actionMinutes(a,facts.placeId,facts.tick,s.locationId,facts.villageActive,facts.supplyStartTick!==null,facts.riskStartTick!==null,facts.merchantStartTick!==null);
  return sameAction(s.actions[revision],a)?{status:'duplicate',session:s}:{status:'conflict'};
 }
 if(revision!==s.revision)return {status:'conflict'};
 // Reservation-only travel is a legacy replay operation, not a new command.
 if(a?.kind==='travel')fail('viaje histórico no autorizado para nuevas acciones');
 const {tick,placeId,villageActive,supplyStartTick,riskStartTick,merchantStartTick}=replayFacts(s,expected),minutes=actionMinutes(a,placeId,tick,s.locationId,villageActive,supplyStartTick!==null,riskStartTick!==null,merchantStartTick!==null);
 if(tick+minutes>MAX)return {status:'limit'};
 const n={...s,revision:revision+1,actions:[...s.actions,copy(a)]};
 // Validate the full derived world before committing the clock or journal.
 const world=worldAt(n,tick+minutes);
 if(n.actions.some(x=>x.kind==='market-buy'||x.kind==='market-sell'||x.kind==='travel-funded'||x.kind==='market-access'))marketAt(n,expected,world);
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

// Transfer only a verified, ready journal. A damaged backup is never propagated as valid.
export async function exportGameplaySession(raw,expected){
 const r=await inspectGameplaySession(raw,expected);
 if(r.status!=='ready')return {status:r.status};
 const slots=parseSlots(raw);
 return {status:'ready',raw:bundle(slots.primary,r.backupRevision===null?null:slots.backup),revision:r.session.revision};
}
export async function importGameplaySession(storage,expected,raw,locationId){
 const r=await inspectGameplaySession(raw,expected);
 if(r.status!=='ready'||r.session.locationId!==locationId)return {status:'rejected'};
 const exported=await exportGameplaySession(raw,expected);
 if(exported.status!=='ready')return {status:'rejected'};
 if(await storage.read()!==null)return {status:'occupied'};
 return {status:await write(storage,null,exported.raw)};
}
