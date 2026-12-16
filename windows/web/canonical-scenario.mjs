// W08.5: explicit canonical local scenario candidate; NOT a global atlas activation.
// Uses the existing journal and controller, not a second gameplay engine.
import {castCanon} from './world-cast.mjs';
import {openWorldStorage} from './world-storage.mjs';
import {startGameplaySession} from './gameplay-session.mjs';
import {gameplayControllerView,executeGameplayCommand} from './gameplay-controller.mjs';

const placeId='place:vado-albor';
const place=castCanon.locations.find(p=>p.id===placeId);
if(!place||place.kind!=='city'||place.parentId!==null)throw Error('Escenario canónico incompatible');
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const labels=Object.freeze({'wait-quarter':'Esperar 15 minutos','wait-hour':'Esperar una hora','rest-time':'Dejar pasar ocho horas (sin curación)','market-buy':'Comprar mercancía','faction-apply':'Solicitar ingreso','faction-withdraw':'Retirar solicitud','faction-resign':'Renunciar'});
export const canonicalScenario=freeze({id:'scenario:vado-albor-local-v1',placeId,canonVersion:castCanon.canonVersion,name:place.name,status:'candidate',description:'El mercado de Vado de Albor permite adquirir provisiones y consultar las instituciones locales. Sus habitantes tienen horarios propios. Las decisiones económicas e institucionales se registran en esta campaña.',capabilities:['time','market-buy','local-membership'],routes:[]});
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
function allowed(option){return !!option&&Object.hasOwn(labels,option.kind)}
export async function canonicalScenarioView(storage,identity){
 canonicalScenarioStorageKey(identity);
 const r=await gameplayControllerView(storage,identity);
 if(r.status!=='ready')return {status:r.status};
 const v=r.view;
 if(v.scene.location.id!==placeId)return {status:'incompatible'};
 // A local candidate may be used by the future candidate UI. The atlas remains planned.
 // Do not advertise talk until real dialogue resolution exists; rest is time only.
 return {status:'ready',view:freeze({mode:'canonical-candidate',scenario:canonicalScenario,snapshot:v.snapshot,scene:v.scene,market:v.market,institutions:v.institutions,options:v.options.filter(allowed).map(o=>({...o,label:labels[o.kind]}))})};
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
