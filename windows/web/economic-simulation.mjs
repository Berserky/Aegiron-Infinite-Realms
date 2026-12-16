// W07.4 — bounded daily economic simulation. Editorial sandbox only.
// One explicit game-day frame, no wall clock, no fabricated shipments or political effects.
// Production and consumption are modeled aggregate quantities, not a population census.
import {castCanon} from './world-cast.mjs';
import {createDynamicMarkets,appendMarketEvent,dynamicMarketView} from './dynamic-markets.mjs';
const fail=m=>{throw Error('Economic simulation: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const DAY=1440,MAX_DAYS=14;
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
export function emptyEconomicDay(tick){return {tick,productionFactors:[],freight:[]}}
function initial(s){return {tick:s.startTick,markets:createDynamicMarkets(s.campaignId,s.startTick),days:[],streaks:new Map(regionalEconomyProfiles.map(p=>[p.regionId,0]))}}
function validateFrame(f,r){
 if(!exact(f,[...frameKeys,...['purchases','sales','provisions','marketArrivals'].filter(k=>Object.hasOwn(f,k))])||f.tick!==r.tick+DAY||!Array.isArray(f.productionFactors)||f.productionFactors.length>6||!Array.isArray(f.freight)||f.freight.length>8)fail('día incompatible');
 const seen=new Set();
 for(const x of f.productionFactors){
  if(!exact(x,['regionId','percent'])||!profiles.has(x.regionId)||seen.has(x.regionId)||!int(x.percent,0,100))fail('factor de producción inválido');
  seen.add(x.regionId);
 }
 for(const x of f.freight)if(!exact(x,['kind','payload','evidenceId'])||!freightKinds.includes(x.kind)||typeof x.evidenceId!=='string'||!/^verified:[a-zA-Z0-9:_-]{1,110}$/.test(x.evidenceId))fail('transporte sin evidencia');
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
 r.tick=tick;r.days.push({tick,regions:report});return r;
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
 return dynamicMarketView(r.markets,tick);
}
