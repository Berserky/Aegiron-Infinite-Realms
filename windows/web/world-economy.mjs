// W07.1 — finite regional reserves and atomic local exchanges, isolated candidate.
// Amounts, daily caps and copper valuations are provisional balancing parameters.
// External production/consumption evidence must be verified by a future world arbiter.
import {castCanon} from './world-cast.mjs';
import {governments} from './world-institutions.mjs';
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
const accounts=new Map(economicAccounts.map(a=>[a.id,a]));
if(accounts.size!==12||economicAccounts.some(a=>!castCanon.locations.some(p=>p.id===a.placeId&&p.regionId===a.regionId)))fail('catálogo');
const keys=['id','seq','tick','kind','payload','evidenceId'];
const fields={
 produce:['accountId','commodityId','quantity'],
 consume:['accountId','commodityId','quantity'],
 transfer:['fromId','toId','commodityId','quantity'],
 trade:['sellerId','buyerId','commodityId','quantity','unitCopper']
};
function account(rows,key){const a=rows.get(key);if(!a)fail('cuenta desconocida');return a;}
function change(a,g,n){const v=a.stock[g]+n;if(!int(v,0,STOCK))fail('existencias insuficientes o límite');a.stock[g]=v;}
function cash(a,n){const v=a.copper+n;if(!int(v,0,COINS))fail('fondos insuficientes o límite');a.copper=v;}
function replay(s){
 if(!exact(s,['schemaVersion','canonId','canonVersion','campaignId','startTick','revision','events'])||s.schemaVersion!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||!id(s.campaignId)||!int(s.startTick,0,MAX)||!Array.isArray(s.events)||s.events.length>3000||s.revision!==s.events.length)fail('estado incompatible');
 const rows=new Map(economicAccounts.map(a=>[a.id,clone(a)])),seen=new Set(),proofs=new Set(),produced=new Map(),shortages=[];
 let last=s.startTick,seq=0;
 for(const e of s.events){
  if(!exact(e,keys)||!id(e.id)||seen.has(e.id)||!id(e.evidenceId)||proofs.has(e.evidenceId)||e.seq!==++seq||!int(e.tick,last,MAX)||!Object.hasOwn(fields,e.kind)||!exact(e.payload,fields[e.kind]))fail('evento inválido');
  const p=e.payload,g=p.commodityId,q=p.quantity;
  if(!goods.has(g)||!int(q,1,STOCK))fail('mercancía o cantidad inválida');
  if(e.kind==='produce'){
   const a=account(rows,p.accountId),cap=regionalCaps[a.regionId]?.[g],k=a.regionId+'|'+g+'|'+Math.floor(e.tick/DAY);
   if(a.kind!=='market'||!cap||(produced.get(k)??0)+q>cap)fail('producción regional no autorizada o excedida');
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
 return {rows,shortages,last};
}
export function createEconomy(campaignId,startTick=0){
 const s={schemaVersion:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,campaignId,startTick,revision:0,events:[]};replay(s);return freeze(s);
}
export function restoreEconomy(s){replay(s);return freeze(clone(s))}
export function economyView(s,tick){
 const {rows,shortages,last}=replay(s);if(!int(tick,last,MAX))fail('reloj inválido');
 const list=[...rows.values()];
 return freeze({tick,accounts:list,shortages,totalCopper:list.reduce((n,a)=>n+a.copper,0),totalStock:Object.fromEntries(commodities.map(g=>[g.id,list.reduce((n,a)=>n+a.stock[g.id],0)]))});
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
