// W07.1 — finite regional reserves and atomic local exchanges, isolated candidate.
// Amounts, daily caps and copper valuations are provisional balancing parameters.
// External production/consumption evidence must be verified by a future world arbiter.
import {castCanon} from './world-cast.mjs';
import {governments} from './world-institutions.mjs';
import {planFreight} from './trade-logistics.mjs';
const fail=m=>{throw Error('World economy: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=x=>typeof x==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,127}$/.test(x);
const int=(x,a,b)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
const MAX=1000000000,DAY=1440,STOCK=1000000,COINS=100000000;
export const commodities=freeze([
 {id:'grain',name:'Grano',unit:'saco',baseCopper:8},
 {id:'wood',name:'Madera',unit:'lote',baseCopper:12},
 {id:'metal',name:'Metal',unit:'lingote',baseCopper:24},
 {id:'salt',name:'Sal',unit:'saco',baseCopper:10},
 {id:'fish',name:'Pescado',unit:'cesta',baseCopper:7},
 {id:'textile',name:'Tejidos',unit:'pieza',baseCopper:16},
 {id:'tools',name:'Herramientas',unit:'juego',baseCopper:36},
 {id:'water',name:'Agua',unit:'barril',baseCopper:5}
]);
const goods=new Map(commodities.map(g=>[g.id,g]));
// Explicit provisional starting endowment; allocated once on the first settled purchase.
export const playerStartingCopper=100;
export const economicStockLimit=STOCK;
const regionalCaps=freeze({
 'region:val':{grain:30,wood:12},'region:khar':{metal:16},
 'region:leth':{wood:18},'region:sar':{salt:20,fish:15},
 'region:nam':{water:25},'region:vey':{fish:20}
});
// Regional markets and treasuries at each canonical capital. No ownership of the whole region implied.
export const economicAccounts=freeze(governments.flatMap(g=>[
 {id:'market:'+g.regionId.slice(7),placeId:g.seatId,regionId:g.regionId,kind:'market',ownerId:null,copper:2000,stock:Object.fromEntries(commodities.map(c=>[c.id,regionalCaps[g.regionId]?.[c.id]?60:12]))},
 {id:'reserve:'+g.regionId.slice(7),placeId:g.seatId,regionId:g.regionId,kind:'reserve',ownerId:g.id,copper:1000,stock:Object.fromEntries(commodities.map(c=>[c.id,20]))}
]));
// The village stall is an explicit later subdivision, not a new genesis endowment.
export const villageMarket=freeze({id:'market:val-villa',placeId:'place:valdoria-villa',regionId:'region:val',kind:'market',ownerId:null});
// A commercial operator separate from the player, without introducing an unreviewed canon NPC.
export const routeMerchant=freeze({id:'merchant:val-villa',name:'Porteadores del Vado',placeId:'place:vado-albor',regionId:'region:val',kind:'merchant',ownerId:null});
const merchantRoute=planFreight(routeMerchant.placeId,villageMarket.placeId,{season:'summer',modes:['foot'],clearances:['supplies']});
const merchantFee=2*Math.ceil(merchantRoute.durationMinutes/DAY);
const merchantGoods=freeze({grain:12,water:6,wood:8});
export function merchantContractQuote(buyUnitCopper,destinationUnitCopper,quantity){
 if(!int(buyUnitCopper,1,10000)||!int(destinationUnitCopper,1,10000)||!int(quantity,1,merchantRoute.capacity))fail('cotización mercantil inválida');
 const sellUnitCopper=Math.min(Math.floor(destinationUnitCopper*70/100),buyUnitCopper+Math.ceil(merchantFee/quantity)+1);
 const goodsCopper=buyUnitCopper*quantity,estimatedRevenue=sellUnitCopper*quantity,costCopper=goodsCopper+merchantFee;
 return freeze({buyUnitCopper,sellUnitCopper,quantity,goodsCopper,feeCopper:merchantFee,costCopper,estimatedRevenue,estimatedProfit:estimatedRevenue-costCopper});
}
const accounts=new Map(economicAccounts.map(a=>[a.id,a]));
if(accounts.size!==12||economicAccounts.some(a=>!castCanon.locations.some(p=>p.id===a.placeId&&p.regionId===a.regionId)))fail('catálogo');
const keys=['id','seq','tick','kind','payload','evidenceId'];
const fields={
 produce:['accountId','commodityId','quantity'],
 consume:['accountId','commodityId','quantity'],
 transfer:['fromId','toId','commodityId','quantity'],
 trade:['sellerId','buyerId','commodityId','quantity','unitCopper'],
 'player-trade':['sellerId','buyerId','placeId','commodityId','quantity','unitCopper'],
 'player-sale':['sellerId','buyerId','placeId','commodityId','quantity','unitCopper'],
 'player-provisions':['heroId','grain','water'],
 'player-market-arrival':['heroId','fromId','toId'],
 'merchant-open':[],
 'merchant-dispatch':['shipmentId','commodityId','quantity','buyUnitCopper','destinationUnitCopper'],
 dispatch:['shipmentId','fromId','toId','commodityId','quantity','season','modes','clearances'],
 arrive:['shipmentId'],
 delay:['shipmentId','minutes'],
 loss:['shipmentId','quantity']
};
function account(rows,key){const a=rows.get(key);if(!a||a.kind==='player'||a.kind==='merchant')fail('cuenta desconocida o no autorizada');return a;}
function change(a,g,n){const v=a.stock[g]+n;if(!int(v,0,STOCK))fail('existencias insuficientes o límite');a.stock[g]=v;}
function cash(a,n){const v=a.copper+n;if(!int(v,0,COINS))fail('fondos insuficientes o límite');a.copper=v;}
function replay(s){
 if(!exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>3000||s.revision!==s.events.length)fail('estado incompatible');
 const rows=new Map(economicAccounts.map(a=>[a.id,clone(a)])),seen=new Set(),proofs=new Set(),produced=new Map(),shortages=[],shipments=new Map();
 function settleMerchant(sh){
  if(!sh.merchant)return;
  const m=rows.get(routeMerchant.id),dest=account(rows,sh.toId),contract=sh.merchant;
  const revenue=(sh.quantity-sh.lost)*contract.sellUnitCopper;
  cash(m,revenue);cash(dest,contract.escrowCopper-revenue);
  contract.escrowCopper=0;contract.revenueCopper=revenue;contract.profitCopper=revenue-contract.costCopper;
 }
 let last=s.startTick,seq=0,player=null;
 for(const e of s.events){
  if(!exact(e,keys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!int(e.tick,last,MAX)||!Object.hasOwn(fields,e.kind)||!exact(e.payload,fields[e.kind]))fail('evento inválido');
  const p=e.payload,g=p.commodityId,q=p.quantity;
  if(e.kind==='merchant-open'){
   const a=account(rows,'market:val');
   if(rows.has(routeMerchant.id)||!rows.has(villageMarket.id))fail('operador mercantil no disponible');
   // Once-only division of existing market cash, not additional money.
   const copper=Math.min(150,Math.floor(a.copper/10));cash(a,-copper);
   const {name,...identity}=routeMerchant;
   rows.set(routeMerchant.id,{...identity,copper,stock:Object.fromEntries(commodities.map(c=>[c.id,0]))});
  }else if(e.kind==='merchant-dispatch'){
   const m=rows.get(routeMerchant.id),a=account(rows,'market:val'),b=account(rows,villageMarket.id),carrier=account(rows,'reserve:val');
   if(!m||!id(p.shipmentId)||!p.shipmentId.startsWith('auto-villa:')||shipments.has(p.shipmentId)||!Object.hasOwn(merchantGoods,g)||!int(q,1,merchantRoute.capacity)||a.stock[g]-q<merchantGoods[g]||e.tick+merchantRoute.durationMinutes>MAX||[...shipments.values()].some(x=>x.shipmentId.startsWith('auto-villa:')&&x.status==='in-transit'))fail('despacho mercantil inválido');
   const contract=merchantContractQuote(p.buyUnitCopper,p.destinationUnitCopper,q);
   if(contract.estimatedProfit<=0||m.copper<contract.costCopper||b.copper<contract.estimatedRevenue)fail('contrato mercantil sin respaldo');
   // Merchant buys the goods, pays the route service and destination reserves the wholesale payment.
   // The escrow is held exactly once on this shipment; only delivered units earn revenue.
   cash(m,-contract.costCopper);cash(a,contract.goodsCopper);cash(carrier,contract.feeCopper);cash(b,-contract.estimatedRevenue);change(a,g,-q);
   shipments.set(p.shipmentId,{shipmentId:p.shipmentId,fromId:a.id,toId:b.id,commodityId:g,quantity:q,remaining:q,lost:0,route:merchantRoute,departedAt:e.tick,eta:e.tick+merchantRoute.durationMinutes,status:'in-transit',closedAt:null,merchant:{operatorId:m.id,...contract,escrowCopper:contract.estimatedRevenue,revenueCopper:null,profitCopper:null}});
  }else if(e.kind==='dispatch'){
   const a=account(rows,p.fromId),b=account(rows,p.toId);
   if(!id(p.shipmentId)||shipments.has(p.shipmentId)||!goods.has(g)||!int(q,1,STOCK)||a.placeId===b.placeId)fail('envío inválido');
   const route=planFreight(a.placeId,b.placeId,{season:p.season,modes:p.modes,clearances:p.clearances});
   if(q>route.capacity||e.tick+route.durationMinutes>MAX)fail('capacidad o plazo incompatible');
   change(a,g,-q);
   shipments.set(p.shipmentId,{shipmentId:p.shipmentId,fromId:a.id,toId:b.id,commodityId:g,quantity:q,remaining:q,lost:0,route,departedAt:e.tick,eta:e.tick+route.durationMinutes,status:'in-transit',closedAt:null});
  }else if(['arrive','delay','loss'].includes(e.kind)){
   const sh=shipments.get(p.shipmentId);
   if(!sh||sh.status!=='in-transit')fail('envío no disponible');
   if(e.kind==='arrive'){
    if(e.tick<sh.eta)fail('llegada prematura');
    change(account(rows,sh.toId),sh.commodityId,sh.remaining);
    sh.remaining=0;sh.status='delivered';sh.closedAt=e.tick;settleMerchant(sh);
   }else if(e.kind==='delay'){
    if(!int(p.minutes,1,30*DAY)||Math.max(sh.eta,e.tick)+p.minutes>MAX)fail('demora inválida');
    sh.eta=Math.max(sh.eta,e.tick)+p.minutes;
   }else{
    if(!int(q,1,sh.remaining))fail('pérdida inválida');
    sh.remaining-=q;sh.lost+=q;
    if(!sh.remaining){sh.status='lost';sh.closedAt=e.tick;settleMerchant(sh);}
   }
  }else if(e.kind==='player-market-arrival'){
   const capital=account(rows,'market:val'),villa=villageMarket.placeId;
   if(!player||player.id!==p.heroId||player.placeId!==p.fromId||!((p.fromId===capital.placeId&&p.toId===villa)||(p.fromId===villa&&p.toId===capital.placeId)))fail('llegada económica incompatible');
   if(!rows.has(villageMarket.id)){
    if(p.toId!==villa)fail('mercado de villa no habilitado');
    // Editorial subdivision of already accounted regional stock; no freight or currency minted.
    const stock=Object.fromEntries(commodities.map(c=>[c.id,Math.min(8,Math.floor(capital.stock[c.id]/4))]));
    const copper=Math.min(200,Math.floor(capital.copper/4));
    for(const [g,n] of Object.entries(stock))change(capital,g,-n);
    cash(capital,-copper);rows.set(villageMarket.id,{...villageMarket,stock,copper});
   }
   player.placeId=p.toId;player.regionId=capital.regionId;
  }else if(e.kind==='player-provisions'){
   if(!player||player.id!==p.heroId||!int(p.grain,1,20)||!int(p.water,1,20)||player.stock.grain<p.grain||player.stock.water<p.water)fail('provisiones del héroe sin respaldo');
   change(player,'grain',-p.grain);change(player,'water',-p.water);
  }else if(!goods.has(g)||!int(q,1,STOCK))fail('mercancía o cantidad inválida');
  else if(e.kind==='player-trade'){
   const seller=account(rows,p.sellerId);
   if(seller.kind!=='market'||seller.placeId!==p.placeId||typeof p.buyerId!=='string'||!/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(p.buyerId)||!int(p.unitCopper,1,10000))fail('compra del héroe inválida');
   if(!player){
    player={id:p.buyerId,placeId:p.placeId,regionId:seller.regionId,kind:'player',ownerId:p.buyerId,copper:playerStartingCopper,stock:Object.fromEntries(commodities.map(c=>[c.id,0]))};
    rows.set(player.id,player);
   }
   if(player.id!==p.buyerId||player.placeId!==p.placeId)fail('héroe o mercado incompatible');
   const total=q*p.unitCopper;
   if(seller.stock[g]<q||player.copper<total||seller.copper+total>COINS||player.stock[g]+q>STOCK)fail('operación sin respaldo');
   change(seller,g,-q);change(player,g,q);cash(player,-total);cash(seller,total);
  }else if(e.kind==='player-sale'){
   const buyer=account(rows,p.buyerId);
   if(!player||player.id!==p.sellerId||player.placeId!==p.placeId||buyer.kind!=='market'||buyer.placeId!==p.placeId||!int(q,1,20)||!int(p.unitCopper,1,10000))fail('venta del héroe inválida');
   const total=q*p.unitCopper;
   if(player.stock[g]<q||buyer.copper<total||player.copper+total>COINS||buyer.stock[g]+q>STOCK)fail('venta sin respaldo');
   change(player,g,-q);change(buyer,g,q);cash(buyer,-total);cash(player,total);
  }else if(e.kind==='produce'){
   const a=account(rows,p.accountId),cap=regionalCaps[a.regionId]?.[g],k=a.regionId+'|'+g+'|'+Math.floor(e.tick/DAY);
   if(a.kind!=='market'||!accounts.has(a.id)||!cap||(produced.get(k)??0)+q>cap)fail('producción regional no autorizada o excedida');
   change(a,g,q);produced.set(k,(produced.get(k)??0)+q);
  }else if(e.kind==='consume'){
   const a=account(rows,p.accountId),actual=Math.min(a.stock[g],q);
   change(a,g,-actual);
   if(actual<q)shortages.push({eventId:e.id,tick:e.tick,accountId:a.id,commodityId:g,requested:q,fulfilled:actual,unmet:q-actual});
  }else{
   const a=account(rows,e.kind==='trade'?p.sellerId:p.fromId),b=account(rows,e.kind==='trade'?p.buyerId:p.toId);
   if(a.id===b.id||a.placeId!==b.placeId)fail('intercambio local incompatible');
   if(e.kind==='trade'){
    if(!int(p.unitCopper,1,10000)||q*p.unitCopper>COINS)fail('precio inválido');
    const total=q*p.unitCopper;
    if(a.stock[g]<q||b.copper<total||a.copper+total>COINS||b.stock[g]+q>STOCK)fail('operación sin respaldo');
    change(a,g,-q);change(b,g,q);cash(b,-total);cash(a,total);
   }else{
    change(a,g,-q);change(b,g,q);
   }
  }
  seen.add(e.id);proofs.add(e.evidenceId);last=e.tick;
 }
 return {rows,shortages,shipments,last};
}
export function createEconomy(campaignId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[]};replay(s);return freeze(s);
}
export function restoreEconomy(s){replay(s);return freeze(clone(s))}
export function economyView(s,tick){
 const {rows,shortages,shipments,last}=replay(s);if(!int(tick,last,MAX))fail('reloj inválido');
 const list=[...rows.values()];
 const cargo=[...shipments.values()];
 const inTransit=Object.fromEntries(commodities.map(g=>[g.id,cargo.filter(s=>s.commodityId===g.id).reduce((n,s)=>n+s.remaining,0)]));
 const escrowCopper=cargo.reduce((n,sh)=>n+(sh.merchant?.escrowCopper??0),0);
 return freeze({tick,accounts:list,shortages,shipments:cargo,stockInTransit:inTransit,...(rows.has(routeMerchant.id)?{escrowCopper}:{}),totalCopper:list.reduce((n,a)=>n+a.copper,0)+escrowCopper,totalStock:Object.fromEntries(commodities.map(g=>[g.id,list.reduce((n,a)=>n+a.stock[g.id],0)+inTransit[g.id]]))});
}
export function appendEconomicEvent(s,e,expectedRevision){
 replay(s);if(!exact(e,keys))fail('campos de evento');
 const prior=s.events.find(x=>x.id===e.id);
 if(prior){
  const equal=(a,b)=>a===b||a&&b&&typeof a==='object'&&typeof b==='object'&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]));
  if(!equal(prior,e)||expectedRevision!==prior.seq-1)fail('ID reutilizado');
  return {nextState:restoreEconomy(s),outcome:'duplicate'};
 }
 if(expectedRevision!==s.revision)fail('revisión obsoleta');
 return {nextState:restoreEconomy({...s,revision:s.revision+1,events:[...s.events,e]}),outcome:'applied'};
}
