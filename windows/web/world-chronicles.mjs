// W08.3 — reconstructable chronicles, never an omniscient NPC prompt.
// Internal projection from validated unified-world inputs and domain views.
// Known events are deliberately conservative: only modeled recipients/observers.
import {castCanon} from './world-cast.mjs';
import {deriveRegionalPriorities} from './world-consequences.mjs';
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const clone=o=>JSON.parse(JSON.stringify(o));
const people=new Set(castCanon.characters.map(n=>n.id));
const places=new Map(castCanon.locations.map(p=>[p.id,p]));
const regionOf=n=>places.get(castCanon.characters.find(x=>x.id===n)?.homeId)?.regionId??null;
const institutionMap=new Map(castCanon.factions.map(f=>[f.id,f]));
const regionForFaction=f=>places.get(institutionMap.get(f)?.seatId)?.regionId??null;
const fail=m=>{throw Error('World chronicles: '+m)};
// Called only after all domain journals have been validated. Internal record, not a player-visible feed.
export function buildChronicle(s,economy,institutions,consequences){
 const records=[],seen=new Set(),lastStatus=new Map();
 function add(r){
  if(seen.has(r.id)||r.tick<=s.startTick||r.tick>s.startTick+s.revision*1440||r.causes.some(c=>!seen.has(c)))fail('referencia cronológica inválida');
  seen.add(r.id);records.push(r);
 }
 const record=(id,tick,category,kind,regionId,participants,knownBy,causes,details,status='occurred')=>({id,tick,category,kind,regionId,participants,knownBy,causes,details,status});
 // Day reports are processed before downstream notices, so cause IDs always exist.
 for(const day of economy.days){
  for(const r of day.regions){
   const before=lastStatus.get(r.regionId)??'supplied';
   if(r.productionPercent!==100)add(record('production:'+r.regionId+':'+day.tick,day.tick,'economy','production-reduction',r.regionId,[],[],[],{percent:r.productionPercent}));
   if(r.unmet>0)add(record('supply:'+r.regionId+':'+day.tick,day.tick,'economy','supply-shortfall',r.regionId,[],[],[],{unmet:r.unmet,requested:r.requested,fulfilled:r.fulfilled,shortageDays:r.shortageDays,severity:r.status}));
   if(r.status==='supplied'&&before!=='supplied')add(record('recovery:'+r.regionId+':'+day.tick,day.tick,'economy','supply-recovery',r.regionId,[],[],[],{previousStatus:before}));
   lastStatus.set(r.regionId,r.status);
  }
 }
 for(const d of s.days){
  for(const h of d.npcHours)for(const x of h.social){
   // The observer knows their own interaction; the subject need not know an observer's assessment.
   add(record('social:'+x.evidenceId,h.tick,'social',x.kind,null,[x.observerId,x.subjectId],[x.observerId],[],{evidenceId:x.evidenceId,subjectId:x.subjectId}));
  }
  if(d.economy.villageMerchantStart===true)add(record('merchant-open:'+d.tick,d.tick,'commerce','merchant-open','region:val',[],[],[],{operatorId:'merchant:val-villa'}));
  const derivedFreight=economy.days.find(day=>day.tick===d.tick)?.resupply??[];
  for(const x of [...d.economy.freight,...derivedFreight]){
   const sh=economy.markets.economy.shipments.find(y=>y.shipmentId===x.payload.shipmentId);
   if(!sh)fail('carga sin historial');
   const destination=economy.markets.economy.accounts.find(a=>a.id===sh.toId);
   const origin=economy.markets.economy.accounts.find(a=>a.id===sh.fromId);
   const cause=x.riskReason||sh.merchant&&['arrive','loss'].includes(x.kind)?['freight:auto-villa-proof:'+sh.departedAt+':'+(sh.merchant?'merchant-dispatch':'dispatch')+':'+sh.shipmentId]:[];
   add(record('freight:'+x.evidenceId,d.tick,'freight',x.kind,['dispatch','merchant-dispatch'].includes(x.kind)||x.riskReason?origin.regionId:x.kind==='arrive'?destination.regionId:null,[],[],cause,{shipmentId:sh.shipmentId,commodityId:sh.commodityId,action:clone(x.payload),evidenceId:x.evidenceId,...(x.riskReason?{riskReason:x.riskReason}:{}),...(sh.merchant&&x.kind==='merchant-dispatch'?{operatorId:sh.merchant.operatorId,costCopper:sh.merchant.costCopper,feeCopper:sh.merchant.feeCopper,escrowCopper:sh.merchant.estimatedRevenue}:{}),...(sh.merchant&&sh.closedAt===d.tick&&(x.kind==='arrive'&&sh.status==='delivered'||x.kind==='loss'&&sh.status==='lost')?{revenueCopper:sh.merchant.revenueCopper,profitCopper:sh.merchant.profitCopper}:{})}));
  }
  for(const x of d.economy.purchases??[]){
   const receipt=economy.markets.receipts.find(y=>y.evidenceId===x.evidenceId);
   if(!receipt)fail('compra sin recibo');
   const regionId=places.get(receipt.placeId)?.regionId??null;
   add(record('purchase:'+x.evidenceId,x.tick,'commerce','player-purchase',regionId,[receipt.buyerId],[],[],{marketId:receipt.sellerId,commodityId:receipt.commodityId,quantity:receipt.quantity,unitCopper:receipt.unitCopper,totalCopper:receipt.totalCopper}));
  }
  for(const x of d.economy.sales??[]){
   const receipt=economy.markets.receipts.find(y=>y.evidenceId===x.evidenceId);
   if(!receipt||receipt.sellerId!==x.payload.heroId)fail('venta sin recibo');
   const regionId=places.get(receipt.placeId)?.regionId??null;
   add(record('sale:'+x.evidenceId,x.tick,'commerce','player-sale',regionId,[receipt.sellerId],[],[],{marketId:receipt.buyerId,commodityId:receipt.commodityId,quantity:receipt.quantity,unitCopper:receipt.unitCopper,totalCopper:receipt.totalCopper}));
  }
  for(const x of d.economy.provisions??[]){
   add(record('provisions:'+x.evidenceId,x.tick,'economy','player-provisions',null,[x.payload.heroId],[],[],{grain:x.payload.grain,water:x.payload.water}));
  }
  for(const x of d.economy.marketArrivals??[]){
   add(record('market-arrival:'+x.evidenceId,x.tick,'commerce','player-market-arrival','region:val',[x.payload.heroId],[],[],{fromId:x.payload.fromId,toId:x.payload.toId}));
  }
  for(const x of d.institutions){
   const p=x.payload;
   // Never infer a historical region from a faction's later seat or from a final snapshot.
   const f=p.factionId??(p.kind==='power'?p.payload?.payload?.factionId??p.payload?.payload?.officeId?.replace(/:office$/,''):p.payload?.factionId)??null;
   add(record('institution:'+x.evidenceId,d.tick,'institution',x.kind,regionForFaction(f),[],[],[],{action:clone(p),evidenceId:x.evidenceId}));
  }
 }
 for(const n of consequences.notices){
  const cause='supply:'+n.regionId+':'+n.sourceTick,source=records.find(r=>r.id===cause);
  if(!source)fail('aviso sin informe');
  add(record('notice:'+n.signal.npcId+':'+n.tick,n.tick,'knowledge','audit-report-received',n.regionId,[n.signal.npcId],[n.signal.npcId],[cause],{sourceTick:n.sourceTick,...source.details}));
 }
 for(const a of consequences.npcInitiatives){
  const cause='notice:'+a.npcId+':'+a.tick;
  if(!seen.has(cause))fail('iniciativa sin aviso');
  add(record('initiative:'+a.npcId+':'+a.tick,a.tick,'initiative',a.actionId,regionOf(a.npcId),[a.npcId],[a.npcId],[cause],{requiresResolution:true},'proposed'));
 }
 // Canonical governments cannot reopen in this version; historical active status is
 // reconstructed from their closure timestamp, never from the current status alone.
 for(const day of economy.days){
  const historical={institutions:institutions.institutions.map(f=>({...f,status:f.closedAt!==null&&f.closedAt>day.tick?'active':f.status}))};
  for(const p of deriveRegionalPriorities(day,historical))add(record('priority:'+p.id,p.sourceTick,'priority',p.kind,p.regionId,[],[],[p.id],{factionId:p.factionId,severity:p.severity,unmet:p.unmet,assignment:p.status},'proposed'));
 }
 records.sort((a,b)=>a.tick-b.tick); // stable causal ordering within a tick
 return freeze(records);
}
export function npcChronicle(records,npcId,{since=0,until=1000000000,limit=40}={}){
 if(!people.has(npcId)||!Number.isSafeInteger(since)||!Number.isSafeInteger(until)||since<0||until<since||until>1000000000||!Number.isSafeInteger(limit)||limit<1||limit>100||!Array.isArray(records))fail('consulta inválida');
 // No transitive cause lookup: an observer receives only their own scoped record.
 return freeze(records.filter(r=>r.tick>=since&&r.tick<=until&&r.knownBy.includes(npcId)).slice(-limit).map(r=>({id:r.id,tick:r.tick,category:r.category,kind:r.kind,regionId:r.regionId,status:r.status,details:clone(r.details)})));
}
