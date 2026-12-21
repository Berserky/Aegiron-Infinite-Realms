// W08.5: explicit canonical local scenario candidate; NOT a global atlas activation.
// Uses the existing journal and controller, not a second gameplay engine.
import {isAdventureAction} from './canonical-adventure.mjs';
import {castCanon} from './world-cast.mjs';
import {openWorldStorage} from './world-storage.mjs';
import {startGameplaySession,inspectGameplaySession,exportGameplaySession,importGameplaySession,recoverGameplaySession,candidateTravelRoutes} from './gameplay-session.mjs';
import {gameplayControllerView,executeGameplayCommand} from './gameplay-controller.mjs';

const placeId='place:vado-albor';
const place=castCanon.locations.find(p=>p.id===placeId);
if(!place||place.kind!=='city'||place.parentId!==null)throw Error('Escenario canónico incompatible');
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const labels=Object.freeze({'wait-quarter':'Esperar 15 minutos','wait-hour':'Esperar una hora','rest-time':'Dejar pasar ocho horas (sin curación)','dialogue-choice':'Dialogar','inn-enter-v1':'Entrar en La Última Lumbre','inn-exit-v1':'Salir a Villa de Valdoria','forest-survey-v1':'Inspeccionar señales del bosque','market-buy':'Comprar mercancía','market-sell':'Vender mercancía','market-access':'Acceder al mercado de Villa','market-supply':'Activar abastecimiento del puesto','market-risk':'Activar incidencias en los próximos envíos','market-merchant':'Contratar a Porteadores del Vado','travel':'Viajar','faction-apply':'Solicitar ingreso','faction-withdraw':'Retirar solicitud','faction-resign':'Renunciar'});
export const canonicalScenario=freeze({id:'scenario:vado-albor-local-v1',placeId,canonVersion:castCanon.canonVersion,name:place.name,status:'candidate',description:'Vado de Albor, Villa de Valdoria y el sendero al Bosque de las Cenizas: un territorio experimental. Prepara tu héroe, explora la ribera, conversa con Maela, Sira y Elian en la posada La Última Lumbre y decide si tomar el sendero, inspeccionando rastros sin iniciar encuentros y reservando provisiones para volver a Vado. Las decisiones y sus consecuencias quedan en esta campaña; el comercio es opcional.',capabilities:['time','market-buy','market-sell','local-membership','maela-dialogue','candidate-travel','village-supply','village-route-risk','village-merchant','canonical-hero-v1','albor-riverbank-v1','sira-duel-v1','sira-dialogue-v1','inn-interior-v1','elian-dialogue-v1','forest-survey-v1'],routes:candidateTravelRoutes});
export function canonicalScenarioStorageKey(identity){
 if(!identity||Object.getPrototypeOf(identity)!==Object.prototype||Object.keys(identity).length!==2||!Object.hasOwn(identity,'campaignId')||!Object.hasOwn(identity,'heroId')||typeof identity.campaignId!=='string'||!/^campaign:[a-zA-Z0-9][a-zA-Z0-9:_-]{0,118}$/.test(identity.campaignId)||typeof identity.heroId!=='string'||!/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(identity.heroId))throw Error('Identidad de escenario inválida');
 // Campaign key, not hero key: another hero cannot open a second journal for the same campaign.
 return 'scenario-vado-v1:'+identity.campaignId;
}
export function openCanonicalScenarioStorage(factory,identity){
 return openWorldStorage(factory,canonicalScenarioStorageKey(identity));
}
export async function startCanonicalScenario(storage,identity,scenarioId){
 canonicalScenarioStorageKey(identity);
 if(scenarioId!==canonicalScenario.id)return {status:'rejected'};
 const r=await startGameplaySession(storage,identity,placeId);
 return {status:r.status};
}
function allowed(option){return !!option&&(Object.hasOwn(labels,option.kind)||isAdventureAction(option.kind))}
export async function canonicalScenarioView(storage,identity){
 canonicalScenarioStorageKey(identity);
 const r=await gameplayControllerView(storage,identity);
 if(r.status!=='ready')return {status:r.status};
 const v=r.view;
 if(v.scene.originId!==placeId)return {status:'incompatible'};
 // A local candidate may be used by the future candidate UI. The atlas remains planned.
 // Only structured local dialogue is authorized; generic talk remains excluded.
 return {status:'ready',view:freeze({mode:'canonical-candidate',scenario:canonicalScenario,snapshot:v.snapshot,scene:v.scene,market:v.market,wallet:v.wallet,travel:v.travel,institutions:v.institutions,dialogue:v.dialogue,commitments:v.commitments,adventure:v.adventure,options:v.options.filter(allowed).map(o=>({...o,label:o.kind==='dialogue-choice'||isAdventureAction(o.kind)?o.label:labels[o.kind]}))})};
}
export async function executeCanonicalScenario(storage,identity,command){
 canonicalScenarioStorageKey(identity);
 if(!command||!allowed(command.action))return {status:'rejected'};
 const r=await canonicalScenarioView(storage,identity);
 if(r.status!=='ready')return {status:r.status};
 if(command.snapshot!==r.view.snapshot||command.revision!==r.view.scene.revision)return {status:'conflict'};
 // Controller revalidates snapshot, exact command fields and context, then journal CAS.
 return executeGameplayCommand(storage,identity,command);
}

// Archive v1 is the original bounded journal container, not a second save schema.
// The checksum detects corruption; it is not a signature or anti-cheat mechanism.
export const canonicalArchiveMaxBytes=500000;
const scenarioActions=new Set([...Object.keys(labels),'travel-funded']);
function compatible(s){return s.locationId===placeId&&s.actions.every(a=>(scenarioActions.has(a.kind)||isAdventureAction(a.kind)))}
async function archiveToken(raw){return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('')}
export async function canonicalArchiveInfo(raw,identity){
 canonicalScenarioStorageKey(identity);
 const r=await inspectGameplaySession(raw,identity);
 if(!['ready','recovery'].includes(r.status))return {status:r.status};
 if(!compatible(r.session))return {status:'incompatible'};
 return {status:r.status,revision:r.session.revision,backupRevision:r.backupRevision,token:await archiveToken(raw)};
}
export async function exportCanonicalCampaign(storage,identity){
 const raw=await storage.read(),r=await canonicalArchiveInfo(raw,identity);
 if(r.status!=='ready')return {status:r.status};
 return exportGameplaySession(raw,identity);
}
export async function importCanonicalCampaign(storage,identity,raw,confirmedToken){
 const r=await canonicalArchiveInfo(raw,identity);
 if(r.status!=='ready'||r.token!==confirmedToken)return {status:'rejected'};
 return importGameplaySession(storage,identity,raw,placeId);
}
export async function recoverCanonicalCampaign(storage,identity,revision,confirmedToken){
 const raw=await storage.read(),r=await canonicalArchiveInfo(raw,identity);
 if(r.status!=='recovery')return {status:r.status==='ready'?'not-required':r.status};
 if(r.revision!==revision||r.token!==confirmedToken)return {status:'conflict'};
 return {status:(await recoverGameplaySession(storage,identity,revision,raw)).status};
}
