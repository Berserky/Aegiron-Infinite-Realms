// W08.5 candidate: one public command boundary for the canonical preview only.
// No UI activation, narrative authority, pilot save migration or new effects.
import {validCanonicalHero,isAdventureAction} from './canonical-adventure.mjs';
import {innActionWithin,gameplayAdventureView,inspectGameplaySession,gameplaySessionView,gameplayMarketView,gameplayMarketAccess,gameplayWalletView,gameplayTravelView,gameplayInstitutionView,gameplayDialogueView,commitGameplaySession} from './gameplay-session.mjs';
const exact=(o,keys)=>!!o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const time=[['wait-quarter',15],['wait-hour',60],['rest-time',480]];
async function token(raw){
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
}
function project(s,identity,snapshot){
 const scene=gameplaySessionView(s,identity);
 const adventure=gameplayAdventureView(s,identity);
 const options=time.filter(([,minutes])=>scene.remainingMinutes>=minutes).map(([kind,minutes])=>({kind,minutes}));
 const access=gameplayMarketAccess(s,identity),market=access.available?gameplayMarketView(s,identity):null;
 if(access.canAccess)options.push({kind:'market-access',minutes:15});
 if(access.canSupply)options.push({kind:'market-supply',minutes:15});
 if(access.canRisk)options.push({kind:'market-risk',minutes:15});
 if(access.canMerchant)options.push({kind:'market-merchant',minutes:15});
 const local=gameplayInstitutionView(s,identity),dialogue=gameplayDialogueView(s,identity),travel=gameplayTravelView(s,identity);
 const wallet=market?.wallet??(travel.routes.length||travel.interior?.inside?gameplayWalletView(s,identity):null);
 if(travel.forestSurvey?.available)options.push({kind:'forest-survey-v1',minutes:travel.forestSurvey.minutes});
 if(travel.interior?.action?.available)options.push({kind:travel.interior.action.kind,minutes:travel.interior.action.minutes});
 for(const r of travel.routes)if(r.available)options.push({kind:'travel',connectionId:r.connectionId,toId:r.toId,minutes:r.minutes});
 options.push(...dialogue.options,...adventure.options);
 if(scene.remainingMinutes>=15){
  for(const p of scene.scheduledPeople)options.push({kind:'talk',npcId:p.id,minutes:15});
  if(market)for(const q of market.quotes){
   const maxQuantity=Math.min(20,q.stock,Math.floor(market.wallet.copper/q.unitCopper));
   if(maxQuantity>0)options.push({kind:'market-buy',commodityId:q.commodityId,maxQuantity,unitCopper:q.unitCopper,minutes:15});
   const maxSaleQuantity=Math.min(20,market.wallet.stock[q.commodityId]??0,q.saleCapacity);
   if(maxSaleQuantity>0)options.push({kind:'market-sell',commodityId:q.commodityId,maxQuantity:maxSaleQuantity,unitCopper:q.sellUnitCopper,minutes:15});
  }
  if(local.remainingActs>0)for(const f of local.institutions)for(const kind of f.actions)options.push({kind,factionId:f.id,minutes:15});
 }
 return freeze({mode:'preview',snapshot,scene,market,wallet,travel,institutions:local.institutions,dialogue:dialogue.history,commitments:dialogue.commitments,adventure,options:adventure.exclusive?adventure.options:travel.interior?.inside?options.filter(o=>innActionWithin(o.kind,o.minutes,travel.interior.actionBudget)):options});
}
export async function gameplayControllerView(storage,identity){
 const raw=await storage.read(),loaded=await inspectGameplaySession(raw,identity);
 if(loaded.status!=='ready')return {status:loaded.status};
 return {status:'ready',view:project(loaded.session,identity,await token(raw))};
}
function resolve(a,options){
 if(!a||typeof a.kind!=='string')return null;
 if(isAdventureAction(a.kind)&&options.some(o=>o.kind===a.kind)){
  if(a.kind==='hero-create-v1'?validCanonicalHero(a):exact(a,['kind']))return {...a};
  return null;
 }
 if(['inn-enter-v1','inn-exit-v1','forest-survey-v1'].includes(a.kind)&&exact(a,['kind'])&&options.some(o=>o.kind===a.kind))return {...a};
 if(time.some(([kind])=>kind===a.kind)&&exact(a,['kind'])&&options.some(o=>o.kind===a.kind))return {kind:a.kind};
 if(['market-access','market-supply','market-risk','market-merchant'].includes(a.kind)&&exact(a,['kind'])&&options.some(o=>o.kind===a.kind))return {...a};
 if(a.kind==='travel'&&exact(a,['kind','connectionId','toId'])&&options.some(o=>o.kind==='travel'&&o.connectionId===a.connectionId&&o.toId===a.toId))return {...a,kind:'travel-funded'};
 if(a.kind==='talk'&&exact(a,['kind','npcId'])&&options.some(o=>o.kind==='talk'&&o.npcId===a.npcId))return {kind:'resolved-dialogue',npcId:a.npcId};
 if(a.kind==='dialogue-choice'&&exact(a,['kind','npcId','choiceId'])&&options.some(o=>o.kind===a.kind&&o.npcId===a.npcId&&o.choiceId===a.choiceId))return {...a};
 if(a.kind==='market-buy'&&exact(a,['kind','commodityId','quantity','maxUnitCopper'])){
  const q=options.find(o=>o.kind===a.kind&&o.commodityId===a.commodityId);
  if(q&&Number.isSafeInteger(a.quantity)&&a.quantity>=1&&a.quantity<=q.maxQuantity&&a.maxUnitCopper===q.unitCopper)return {...a};
 }
 if(a.kind==='market-sell'&&exact(a,['kind','commodityId','quantity','minUnitCopper'])){
  const q=options.find(o=>o.kind===a.kind&&o.commodityId===a.commodityId);
  if(q&&Number.isSafeInteger(a.quantity)&&a.quantity>=1&&a.quantity<=q.maxQuantity&&a.minUnitCopper===q.unitCopper)return {...a};
 }
 if(['faction-apply','faction-withdraw','faction-resign'].includes(a.kind)&&exact(a,['kind','factionId'])&&options.some(o=>o.kind===a.kind&&o.factionId===a.factionId))return {...a};
 return null;
}
export async function executeGameplayCommand(storage,identity,command){
 if(!exact(command,['revision','snapshot','action'])||!Number.isSafeInteger(command.revision)||command.revision<0||typeof command.snapshot!=='string'||!(/^[a-f0-9]{64}$/).test(command.snapshot))return {status:'rejected'};
 const raw=await storage.read(),loaded=await inspectGameplaySession(raw,identity);
 if(loaded.status!=='ready')return {status:loaded.status};
 if(command.revision!==loaded.session.revision||command.snapshot!==await token(raw))return {status:'conflict'};
 const view=project(loaded.session,identity,command.snapshot),action=resolve(command.action,view.options);
 if(!action)return {status:'rejected'};
 // Reuse the authoritative validator and CAS against exactly the snapshot projected above.
 // A concurrent change cannot be overwritten, even if a recovery reused the revision.
 const bound={read:async()=>raw,compareAndSwap:(before,after)=>storage.compareAndSwap(before,after)};
 const result=await commitGameplaySession(bound,identity,action,command.revision);
 // Return only status, not the private journal or social facts.
 return {status:result.status};
}
