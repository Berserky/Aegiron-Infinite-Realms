// W07.4 — bounded daily economic simulation. Editorial sandbox only.
// One explicit game-day frame, no wall clock, no fabricated shipments or political effects.
// Production and consumption are modeled aggregate quantities, not a population census.
import {castCanon} from './world-cast.mjs';
import {economicStockLimit,villageMarket,routeMerchant,merchantContractQuote} from './world-economy.mjs';
import {planFreight} from './trade-logistics.mjs';
import {createDynamicMarkets,appendMarketEvent,dynamicMarketView} from './dynamic-markets.mjs';
const fail=m=>{throw Error('Economic simulation: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const DAY=1440,MAX_DAYS=32;
export const regionalEconomyProfiles=freeze([
 {regionId:'region:val',production:{grain:24,wood:8},needs:{grain:6,water:3}},
 {regionId:'region:khar',production:{metal:12},needs:{grain:5,water:3}},
 {regionId:'region:leth',production:{wood:14},needs:{grain:4,water:3}},
 {regionId:'region:sar',production:{salt:16,fish:12},needs:{grain:4,water:4}},
 {regionId:'region:nam',production:{water:20},needs:{grain:5,water:6}},
 {regionId:'region:vey',production:{fish:16},needs:{grain:4,water:3}}
]);
const profiles=new Map(regionalEconomyProfiles.map(p=>[p.regionId,p]));
const frameKeys=['tick','productionFactors','freight'];
const freightKinds=['dispatch','arrive','delay','loss'];
// Candidate supply circuit: one shipment at a time, one existing road, no new goods or cash.
// Provisional shared regional stock allocation; no independent merchant payroll or tariff.
const supplyPrefix='auto-villa:',sourceMarket='market:val';
const supplyOptions=freeze({season:'summer',modes:['foot'],clearances:['supplies']});
const supplyRoute=planFreight('place:vado-albor',villageMarket.placeId,supplyOptions);
if(supplyRoute.legs.length!==1||supplyRoute.legs[0].connectionId!=='connection:val-villa-vado')fail('ruta de abastecimiento incompatible');
const supplyPolicy=freeze([{commodityId:'grain',reserve:12},{commodityId:'water',reserve:6},{commodityId:'wood',reserve:8}]);
const supplyThreshold=8,supplyTarget=12;
// Versioned deterministic risk policy. No wall clock, editable RNG, or repeated rolls.
// One assessment two game days after departure; this is not a weather simulation.
function supplyIncident(campaignId,shipmentId){
 let h=2166136261;
 for(const c of 'villa-risk-v1|'+campaignId+'|'+shipmentId){h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;}
 const roll=h%100;
 return roll<20?'flooded-road':roll<30?'damaged-packaging':null;
}
export function emptyEconomicDay(tick){return {tick,productionFactors:[],freight:[]}}
function initial(s){return {tick:s.startTick,markets:createDynamicMarkets(s.campaignId,s.startTick),days:[],villageSupplyEnabled:false,villageRiskStart:null,villageMerchantStart:null,riskAssessed:new Set(),streaks:new Map(regionalEconomyProfiles.map(p=>[p.regionId,0]))}}
function validateFrame(f,r){
 if(!exact(f,[...frameKeys,...['purchases','sales','provisions','marketArrivals','villageSupplyStart','villageRiskStart','villageMerchantStart'].filter(k=>Object.hasOwn(f,k))])||f.tick!==r.tick+DAY||!Array.isArray(f.productionFactors)||f.productionFactors.length>6||!Array.isArray(f.freight)||f.freight.length>8)fail('día incompatible');
 if(Object.hasOwn(f,'villageSupplyStart')&&(f.villageSupplyStart!==true||r.villageSupplyEnabled))fail('activación de abastecimiento inválida');
 if(Object.hasOwn(f,'villageRiskStart')&&(f.villageRiskStart!==true||r.villageRiskStart!==null||(!r.villageSupplyEnabled&&f.villageSupplyStart!==true)))fail('activación de riesgos inválida');
 if(Object.hasOwn(f,'villageMerchantStart')&&(f.villageMerchantStart!==true||r.villageMerchantStart!==null||(r.villageRiskStart===null&&f.villageRiskStart!==true)))fail('activación mercantil inválida');
 const seen=new Set();
 for(const x of f.productionFactors){
  if(!exact(x,['regionId','percent'])||!profiles.has(x.regionId)||seen.has(x.regionId)||!int(x.percent,0,100))fail('factor de producción inválido');
  seen.add(x.regionId);
 }
 for(const x of f.freight)if(!exact(x,['kind','payload','evidenceId'])||!freightKinds.includes(x.kind)||typeof x.evidenceId!=='string'||!/^verified:[a-zA-Z0-9:_-]{1,110}$/.test(x.evidenceId)||(x.kind==='dispatch'&&String(x.payload?.shipmentId).startsWith(supplyPrefix)))fail('transporte sin evidencia');
}
function applyPlayerTransactions(r,purchases,sales,endTick,provisions=[],marketArrivals=[]){
 if(!Array.isArray(purchases)||!Array.isArray(sales)||!Array.isArray(provisions)||!Array.isArray(marketArrivals)||purchases.length+sales.length+provisions.length+marketArrivals.length>96||!int(endTick,r.tick,r.tick+DAY))fail('transacciones del día inválidas');
 const rows=[];
 for(const [kind,items] of [['player-purchase',purchases],['player-sale',sales],['player-provisions',provisions],['player-market-arrival',marketArrivals]]){
  let last=r.tick;
  for(const x of items){
   if(!exact(x,['tick','payload','evidenceId'])||!int(x.tick,last,endTick)||x.tick<=r.tick||typeof x.evidenceId!=='string'||!/^verified:[a-zA-Z0-9:_-]{1,85}$/.test(x.evidenceId))fail('transacción sin evidencia o reloj inválido');
   rows.push({kind,x});last=x.tick;
  }
 }
 rows.sort((a,b)=>a.x.tick-b.x.tick);
 for(const [i,{kind,x}] of rows.entries()){
  if(i&&rows[i-1].x.tick===x.tick&&(kind!=='player-purchase'||rows[i-1].kind!=='player-purchase'))fail('transacciones simultáneas incompatibles');
  const seq=r.markets.revision+1;
  r.markets=appendMarketEvent(r.markets,{id:'sim-econ:'+seq,seq,tick:x.tick,kind,payload:x.payload,evidenceId:x.evidenceId},r.markets.revision).nextState;
 }
}
function supplyAtClose(r,tick,resource,event){
 const rows=[];
 const view=()=>dynamicMarketView(r.markets,tick).economy;
 let v=view(),destination=v.accounts.find(a=>a.id===villageMarket.id);
 if(!destination)fail('abastecimiento sin mercado de Villa');
 const record=(kind,payload,riskReason)=>{
  const evidenceId='auto-villa-proof:'+tick+':'+kind+':'+payload.shipmentId;
  if(kind==='merchant-dispatch')event(kind,payload,evidenceId);else resource(kind,payload,evidenceId);rows.push({kind,payload,evidenceId,...(riskReason?{riskReason}:{})});
 };
 // Assess only shipments dispatched since the explicit policy activation, never legacy in-transit cargo.
 for(const sh of v.shipments.filter(x=>x.shipmentId.startsWith(supplyPrefix)&&x.status==='in-transit')){
  if(r.villageRiskStart===null||sh.departedAt<r.villageRiskStart||tick<sh.departedAt+2*DAY||r.riskAssessed.has(sh.shipmentId))continue;
  r.riskAssessed.add(sh.shipmentId);
  const reason=supplyIncident(r.markets.campaignId,sh.shipmentId);
  if(reason==='flooded-road')record('delay',{shipmentId:sh.shipmentId,minutes:DAY},reason);
  if(reason==='damaged-packaging')record('loss',{shipmentId:sh.shipmentId,quantity:Math.max(1,Math.floor(sh.remaining/4))},reason);
 }
 v=view();destination=v.accounts.find(a=>a.id===villageMarket.id);
 // Delivery only at the first closing boundary at or after the canonical ETA.
 for(const sh of v.shipments.filter(x=>x.shipmentId.startsWith(supplyPrefix)&&x.status==='in-transit')){
  if(sh.eta<=tick&&destination.stock[sh.commodityId]+sh.remaining<=economicStockLimit)
   record('arrive',{shipmentId:sh.shipmentId});
 }
 v=view();destination=v.accounts.find(a=>a.id===villageMarket.id);
 if(v.shipments.some(x=>x.shipmentId.startsWith(supplyPrefix)&&x.status==='in-transit'))return rows;
 const source=v.accounts.find(a=>a.id===sourceMarket);
 for(const {commodityId,reserve} of supplyPolicy){
  // Never allocate beyond actual surplus after ordinary consumption, or count incoming goods twice.
  const inbound=v.shipments.filter(x=>x.toId===destination.id&&x.commodityId===commodityId&&x.status==='in-transit').reduce((n,x)=>n+x.remaining,0);
  const projected=destination.stock[commodityId]+inbound;
  if(projected>supplyThreshold)continue;
  const quantity=Math.min(supplyTarget-projected,Math.max(0,source.stock[commodityId]-reserve),supplyRoute.capacity);
  if(quantity<=0)continue;
  if(r.villageMerchantStart!==null){
   const market=dynamicMarketView(r.markets,tick),operator=v.accounts.find(a=>a.id===routeMerchant.id);
   const buy=market.quotes.find(q=>q.marketId===source.id&&q.commodityId===commodityId),sell=market.quotes.find(q=>q.marketId===destination.id&&q.commodityId===commodityId);
   // An autonomous merchant declines an unprofitable or unfunded offer rather than creating credit.
   let size=quantity;
   while(size>0){
    const offer=merchantContractQuote(buy.unitCopper,sell.unitCopper,size);
    if(offer.estimatedProfit>0&&offer.costCopper<=operator.copper&&offer.estimatedRevenue<=destination.copper)break;
    size--;
   }
   if(!size)continue;
   record('merchant-dispatch',{shipmentId:supplyPrefix+tick+':'+commodityId,commodityId,quantity:size});break;
  }
  record('dispatch',{shipmentId:supplyPrefix+tick+':'+commodityId,fromId:source.id,toId:destination.id,commodityId,quantity,...supplyOptions});
  break;
 }
 return rows;
}
function apply(r,f){
 validateFrame(f,r);const tick=f.tick,report=[];
 // Intraday purchases settle before closing production, freight and consumption.
 if(['purchases','sales','provisions','marketArrivals'].some(k=>Object.hasOwn(f,k)))applyPlayerTransactions(r,Object.hasOwn(f,'purchases')?f.purchases:[],Object.hasOwn(f,'sales')?f.sales:[],tick,Object.hasOwn(f,'provisions')?f.provisions:[],Object.hasOwn(f,'marketArrivals')?f.marketArrivals:[]);
 function event(kind,payload,evidenceId){
  const seq=r.markets.revision+1;
  r.markets=appendMarketEvent(r.markets,{id:'sim-econ:'+seq,seq,tick,kind,payload,evidenceId:evidenceId??'sim-econ-proof:'+seq},r.markets.revision).nextState;
 }
 const resource=(kind,payload,evidenceId)=>event('resource',{kind,payload},evidenceId);
 // Explicit verified freight events are processed before today's output and consumption.
 for(const x of f.freight)resource(x.kind,x.payload,x.evidenceId);
 const factors=new Map(f.productionFactors.map(x=>[x.regionId,x.percent]));
 for(const p of regionalEconomyProfiles){
  const suffix=p.regionId.slice(7),marketId='market:'+suffix,percent=factors.get(p.regionId)??100;
  for(const [commodityId,normal] of Object.entries(p.production)){
   const quantity=Math.floor(normal*percent/100);
   if(quantity)resource('produce',{accountId:marketId,commodityId,quantity});
  }
 }
 for(const p of regionalEconomyProfiles){
  const suffix=p.regionId.slice(7),marketId='market:'+suffix,reserveId='reserve:'+suffix;
  let requested=0,fulfilled=0,spent=0;
  for(const [commodityId,need] of Object.entries(p.needs)){
   // Buy only the shortfall for this day, limited by actual stock and treasury cash.
   const v=dynamicMarketView(r.markets,tick),reserve=v.economy.accounts.find(a=>a.id===reserveId),q=v.quotes.find(x=>x.marketId===marketId&&x.commodityId===commodityId);
   const quantity=Math.min(Math.max(0,need-reserve.stock[commodityId]),q.stock,Math.floor(reserve.copper/q.unitCopper));
   if(quantity>0){
    event('purchase',{marketId,buyerId:reserveId,commodityId,quantity,maxUnitCopper:q.unitCopper});
    spent+=quantity*q.unitCopper;
   }
   const available=reserve.stock[commodityId]+quantity;
   requested+=need;fulfilled+=Math.min(need,available);
   resource('consume',{accountId:reserveId,commodityId,quantity:need});
  }
  const unmet=requested-fulfilled,streak=unmet?r.streaks.get(p.regionId)+1:0;
  r.streaks.set(p.regionId,streak);
  report.push({regionId:p.regionId,productionPercent:factors.get(p.regionId)??100,requested,fulfilled,unmet,spent,shortageDays:streak,status:streak>=3?'crisis':unmet?'shortage':'supplied'});
 }
 if(f.villageSupplyStart===true){
  if(!dynamicMarketView(r.markets,tick).economy.accounts.some(a=>a.id===villageMarket.id))fail('abastecimiento sin mercado de Villa');
  r.villageSupplyEnabled=true;
 }
 if(f.villageRiskStart===true)r.villageRiskStart=tick;
 if(f.villageMerchantStart===true){
  event('merchant-open',{},'auto-villa-merchant-open:'+tick);r.villageMerchantStart=tick;
 }
 const resupply=r.villageSupplyEnabled?supplyAtClose(r,tick,resource,event):[];
 r.tick=tick;r.days.push({tick,regions:report,...(resupply.length?{resupply}:{})});return r;
}
function replay(s){
 if(!exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','frames'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!int(s.startTick,0,999970000)||s.startTick%DAY!==0||!Array.isArray(s.frames)||s.frames.length>MAX_DAYS||s.revision!==s.frames.length)fail('historial incompatible');
 const r=initial(s);for(const f of s.frames)apply(r,f);return r;
}
export function createEconomicSimulation(campaignId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,frames:[]};replay(s);return freeze(s);
}
export function restoreEconomicSimulation(s){replay(s);return freeze(clone(s))}
export function advanceEconomicSimulation(s,frames,expectedRevision){
 const r=replay(s);if(expectedRevision!==s.revision||!Array.isArray(frames)||frames.length<1||frames.length>7||s.revision+frames.length>MAX_DAYS)fail('límite o revisión');
 for(const f of frames)apply(r,f);
 return freeze({...s,revision:s.revision+frames.length,frames:[...clone(s.frames),...clone(frames)]});
}
export function economicSimulationView(s){
 const r=replay(s);
 return freeze({tick:r.tick,days:r.days,regions:r.days.at(-1)?.regions??[],markets:dynamicMarketView(r.markets,r.tick)});
}

// Projection of the open day. Never persists separately from the authoritative gameplay journal.
export function economicOpenDayView(s,purchases,tick,sales=[],provisions=[],marketArrivals=[]){
 const r=replay(s);
 if(!int(tick,r.tick,r.tick+DAY-1))fail('reloj intradía inválido');
 applyPlayerTransactions(r,purchases,sales,tick,provisions,marketArrivals);
 const view=dynamicMarketView(r.markets,tick);
 if(r.villageRiskStart===null)return view;
 return freeze({...view,routeIncidents:r.days.flatMap(day=>(day.resupply??[]).filter(x=>x.riskReason).map(x=>({tick:day.tick,kind:x.kind,reason:x.riskReason,...x.payload})))});
}
