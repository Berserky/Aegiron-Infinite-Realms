// W07.2 — deterministic market pricing on the finite economic ledger.
// Not connected to live play. Verified consumption and production must come from the world arbiter.
// No speculative demand events: only actual consumption, shortages and completed purchases.
import {castCanon} from './world-cast.mjs';
import {commodities,economicAccounts,villageMarket,economicStockLimit,createEconomy,economyView,appendEconomicEvent} from './world-economy.mjs';
const fail=m=>{throw Error('Dynamic markets: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const MAX=1000000000,DAY=1440;
const goods=new Map(commodities.map(g=>[g.id,g]));
const markets=economicAccounts.filter(a=>a.kind==='market');
const marketById=new Map([...markets,villageMarket].map(a=>[a.id,a]));
const accounts=new Map(economicAccounts.map(a=>[a.id,a]));
const target=40;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const keys=['id','seq','tick','kind','payload','evidenceId'];
// Seven-day rolling pressure; local demand is bounded and ages out without inventing future sales.
// Prices between 50% and 400% of base (rounded to whole copper); no floating point currency.
function quote(economy,marketId,commodityId,tick,view){
 const market=marketById.get(marketId),good=goods.get(commodityId);
 if(!market||!good)fail('mercado o mercancía desconocidos');
 const v=view??economyView(economy,tick),account=v.accounts.find(a=>a.id===marketId);
 if(!account)fail('mercado aún no habilitado');const stock=account.stock[commodityId];
 const recent=economy.events.filter(e=>e.tick>tick-7*DAY&&e.tick<=tick&&e.payload.commodityId===commodityId);
 let demand=0;
 for(const e of recent){
  const p=e.payload;
  if(e.kind==='consume'&&accounts.get(p.accountId)?.regionId===market.regionId)demand+=p.quantity;
  if(['trade','player-trade'].includes(e.kind)&&p.sellerId===marketId||e.kind==='merchant-dispatch'&&marketId==='market:val')demand+=p.quantity;
 }
 const pressure=clamp(Math.floor(demand*100/target),0,100);
 const inventoryFactor=clamp(200-Math.floor(stock*100/target),50,300);
 // Stock zero remains a quote, not an offer: no purchase can settle without goods.
 const unitCopper=Math.max(1,Math.ceil(good.baseCopper*clamp(inventoryFactor+pressure,50,400)/100));
 // Conservative liquidation policy across candidate markets; merchant arbitrage is not yet enabled.
 const sellUnitCopper=Math.min(Math.ceil(good.baseCopper/2)-1,Math.max(1,Math.floor(unitCopper*60/100)));
 const saleCapacity=Math.max(0,Math.min(economicStockLimit-stock,Math.floor(account.copper/sellUnitCopper)));
 return {marketId,commodityId,tick,stock,demand,unitCopper,available:stock>0,sellUnitCopper,saleCapacity};
}
// Only module-owned, deeply frozen journals are eligible for reuse. Foreign/JSON
// snapshots always undergo a full replay; the cache is neither persisted nor authoritative.
const verifiedMarkets=new WeakMap();
function remember(s,r){const next=freeze(s);verifiedMarkets.set(next,r);return next;}
function replay(s){
 if(verifiedMarkets.has(s))return verifiedMarkets.get(s);
 if(!exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>2000||s.revision!==s.events.length)fail('estado incompatible');
 let r={economy:createEconomy(s.campaignId,s.startTick),last:s.startTick,seq:0,seen:new Set(),proofs:new Set(),receipts:[]};
 for(const e of s.events)r=applyMarketEvent(r,e);
 return r;
}
function applyMarketEvent(r,e){
 let {economy,last,seq}=r;
 const {seen,proofs}=r,receipts=[...r.receipts];
 if(!exact(e,keys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==seq+1||!int(e.tick,last,MAX))fail('evento inválido');
  let kind,payload;
  if(e.kind==='resource'){
   if(!exact(e.payload,['kind','payload'])||!['produce','consume','transfer','dispatch','arrive','delay','loss'].includes(e.payload.kind))fail('operación de recursos inválida');
   ({kind,payload}=e.payload);
  }else if(e.kind==='merchant-open'){
   if(!exact(e.payload,[]))fail('apertura mercantil inválida');
   kind=e.kind;payload={};
  }else if(e.kind==='merchant-dispatch'){
   const p=e.payload;
   if(!exact(p,['shipmentId','commodityId','quantity'])||!id(p.shipmentId)||!int(p.quantity,1,1000))fail('envío mercantil inválido');
   // Prices are derived from actual live quotes; the caller supplies no price, fee or capital.
   const buy=quote(economy,'market:val',p.commodityId,e.tick),sell=quote(economy,villageMarket.id,p.commodityId,e.tick);
   kind=e.kind;payload={...p,buyUnitCopper:buy.unitCopper,destinationUnitCopper:sell.unitCopper};
  }else if(e.kind==='purchase'){
   const p=e.payload;
   if(!exact(p,['marketId','buyerId','commodityId','quantity','maxUnitCopper'])||!int(p.quantity,1,1000000)||!int(p.maxUnitCopper,1,10000))fail('compra inválida');
   const q=quote(economy,p.marketId,p.commodityId,e.tick);
   if(q.unitCopper>p.maxUnitCopper||q.stock<p.quantity)fail('cotización no disponible');
   // The ledger validates cash, inventory and co-location; caller cannot choose the settlement price.
   kind='trade';payload={sellerId:p.marketId,buyerId:p.buyerId,commodityId:p.commodityId,quantity:p.quantity,unitCopper:q.unitCopper};
   receipts.push({eventId:e.id,tick:e.tick,...payload,totalCopper:p.quantity*q.unitCopper});
  }else if(e.kind==='player-purchase'){
   const p=e.payload;
   if(!exact(p,['marketId','heroId','placeId','commodityId','quantity','maxUnitCopper'])||!int(p.quantity,1,20)||!int(p.maxUnitCopper,1,10000)||marketById.get(p.marketId)?.placeId!==p.placeId)fail('compra del héroe inválida');
   const q=quote(economy,p.marketId,p.commodityId,e.tick);
   if(q.unitCopper>p.maxUnitCopper||q.stock<p.quantity)fail('cotización no disponible');
   kind='player-trade';payload={sellerId:p.marketId,buyerId:p.heroId,placeId:p.placeId,commodityId:p.commodityId,quantity:p.quantity,unitCopper:q.unitCopper};
   receipts.push({eventId:e.id,evidenceId:e.evidenceId,tick:e.tick,...payload,totalCopper:p.quantity*q.unitCopper});
  }else if(e.kind==='player-sale'){
   const p=e.payload;
   if(!exact(p,['marketId','heroId','placeId','commodityId','quantity','minUnitCopper'])||!int(p.quantity,1,20)||!int(p.minUnitCopper,1,10000)||marketById.get(p.marketId)?.placeId!==p.placeId)fail('venta del héroe inválida');
   const q=quote(economy,p.marketId,p.commodityId,e.tick);
   if(q.sellUnitCopper<p.minUnitCopper||q.saleCapacity<p.quantity)fail('recompra no disponible');
   kind='player-sale';payload={sellerId:p.heroId,buyerId:p.marketId,placeId:p.placeId,commodityId:p.commodityId,quantity:p.quantity,unitCopper:q.sellUnitCopper};
   receipts.push({eventId:e.id,evidenceId:e.evidenceId,tick:e.tick,...payload,totalCopper:p.quantity*q.sellUnitCopper});
  }else if(e.kind==='player-market-arrival'){
   if(!exact(e.payload,['heroId','fromId','toId']))fail('llegada económica inválida');
   kind='player-market-arrival';payload=e.payload;
  }else if(e.kind==='player-provisions'){
   const p=e.payload;
   if(!exact(p,['heroId','grain','water']))fail('consumo del héroe inválido');
   kind='player-provisions';payload=p;
  }else fail('transición desconocida');
  economy=appendEconomicEvent(economy,{id:e.id,seq:economy.revision+1,tick:e.tick,kind,payload,evidenceId:e.evidenceId},economy.revision).nextState;
 // The prior cached projection may be used by another branch or retry. Never mutate it.
 return {economy,last:e.tick,seq:e.seq,seen:new Set([...seen,e.id]),proofs:new Set([...proofs,e.evidenceId]),receipts};
}
export function createDynamicMarkets(campaignId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[]};return remember(s,replay(s));
}
export function restoreDynamicMarkets(s){
 const r=replay(s);
 // The derived state is independent of caller-owned mutable event objects.
 return remember(clone(s),r);
}
export function marketQuote(s,marketId,commodityId,tick){
 const {economy,last}=replay(s);if(!int(tick,last,MAX))fail('reloj inválido');return freeze(quote(economy,marketId,commodityId,tick));
}
export function dynamicMarketView(s,tick){
 const {economy,last,receipts}=replay(s);if(!int(tick,last,MAX))fail('reloj inválido');
 const v=economyView(economy,tick);
 return freeze({tick,economy:v,quotes:v.accounts.filter(a=>a.kind==='market').flatMap(m=>commodities.map(g=>quote(economy,m.id,g.id,tick,v))),receipts});
}
export function appendMarketEvent(s,e,expectedRevision){
 const r=replay(s);if(!exact(e,keys))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  const equal=(a,b)=>a===b||a&&b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  if(!equal(prior,e)||expectedRevision!==prior.seq-1)fail('ID reutilizado');
  return {nextState:restoreDynamicMarkets(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 if(s.revision>=2000)fail('estado incompatible');
 const next=applyMarketEvent(r,e);
 // A foreign journal may be mutable. Copy it before owning the new snapshot.
 const base=verifiedMarkets.has(s)?s:clone(s);
 return {nextState:remember({...base,revision:base.revision+1,events:[...base.events,clone(e)]},next),outcome:'applied'};
}
