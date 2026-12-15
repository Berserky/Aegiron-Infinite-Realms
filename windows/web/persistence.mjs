// W00.2: local storage boundary. No canon or legacy narrative mutation.
import {restoreRpg2} from './rpg2.mjs';
import {RPG_PROFILE_FORMAT,ORIGIN_LIMITS,backgrounds} from './creator.mjs';
export const MAX_SAVE_BYTES=20_000_000;
export const utf8Bytes=s=>new TextEncoder().encode(s).length;
const object=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&x.length>0&&x.length<=160;
const own=(x,k)=>Object.hasOwn(x,k);
export function parseJson(raw){
 if(typeof raw!=='string'||!raw.length||utf8Bytes(raw)>MAX_SAVE_BYTES)throw Error('Archivo vacío, ilegible o superior a 20 MB.');
 const value=JSON.parse(raw),stack=[[value,0]];let count=0;
 while(stack.length){const [x,depth]=stack.pop();if(++count>500000||depth>96)throw Error('Estructura de archivo demasiado compleja.');if(x&&typeof x==='object')for(const v of Object.values(x))stack.push([v,depth+1]);}
 return value;
}
function equal(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const keys=Object.keys(a);return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&equal(a[k],b[k]));}
// V1 alpha save: any lossy normalization of an authoritative field is corruption,
// not a migration. The original remains exportable.
export function validatedRpg2(raw){
 const restored=restoreRpg2(raw);
 if(!equal(raw,restored))throw Error('La partida RPG contiene datos incompatibles. Conserva una copia antes de recuperar.');
 return restored;
}
export function campaignProblem(c){
 if(!object(c)||!id(c.id)||typeof c.name!=='string'||!object(c.character)||typeof c.character.name!=='string'||!Array.isArray(c.journal)||!Array.isArray(c.rolls)||typeof c.world!=='string'||typeof c.memory!=='string')return 'Estructura de campaña incompatible.';
 if(own(c,'gallery')&&(!Array.isArray(c.gallery)||c.gallery.some(x=>!object(x)||typeof x.title!=='string')))return 'Galería incompatible.';
 if(own(c,'rpg2'))try{validatedRpg2(c.rpg2);}catch(e){return e.message;}
 if(own(c,'recordFormat')){
  if(c.recordFormat!==RPG_PROFILE_FORMAT)return 'Formato de perfil desconocido.';
  if(!c.rpg2||!object(c.heroOrigin)||!backgrounds.includes(c.heroOrigin.background)||Object.keys(ORIGIN_LIMITS).some(k=>typeof c.heroOrigin[k]!=='string'||c.heroOrigin[k].length>ORIGIN_LIMITS[k]))return 'Origen de personaje incompatible.';
  if(['name','species','className'].some(k=>c.character[k]!==c.rpg2.hero[k])||c.character.background!==c.heroOrigin.background)return 'Identidad de personaje contradictoria.';
  if(['gold','hp','maxHp','level','xp','abilities','skills','inventory','ac'].some(k=>own(c.character,k)))return 'Recursos duplicados fuera del motor RPG.';
  if(['origin','living','battle','pendingRoll','pendingIntent','followPending','chatDraft'].some(k=>own(c,k))||c.introPending!==false||c.journal.length||c.rolls.length)return 'El perfil RPG contiene estado del modo retirado.';
 }
 return null;
}
export function inspectState(s){
 if(!object(s)||!Array.isArray(s.campaigns)||!s.campaigns.length||(own(s,'schemaVersion')&&s.schemaVersion!==1))throw Error('Formato de almacenamiento desconocido.');
 const seen=new Set();for(const c of s.campaigns){if(!object(c)||!id(c.id)||seen.has(c.id))throw Error('Identificadores de campaña inválidos o duplicados.');seen.add(c.id);}
 const usable=s.campaigns.filter(c=>!campaignProblem(c));
 return {usable,quarantined:s.campaigns.filter(c=>campaignProblem(c))};
}
export function loadStateSafely(read,fresh){
 let raw=null;
 try{
  raw=read();
  if(raw===null){const state=fresh();return {state,mode:'new',raw:null,error:null};}
  const state=parseJson(raw),{usable}=inspectState(state);
  if(!usable.length)throw Error('No hay campañas válidas. Exporta el archivo para recuperación.');
  // Selection is a view concern: do not write on startup.
  if(!usable.some(c=>c.id===state.active))state.active=usable[0].id;
  return {state,mode:'ready',raw:null,error:null};
 }catch(e){return {state:null,mode:'recovery',raw:typeof raw==='string'?raw:null,error:String(e.message||e)};}
}
export function serializeState(state){
 inspectState(state);
 const json=JSON.stringify(state);if(utf8Bytes(json)>MAX_SAVE_BYTES)throw Error('Límite de almacenamiento de 20 MB alcanzado.');
 return json;
}
export function exportCampaignRecord(c){
 // Export is intentionally available even for a quarantined record.
 if(!object(c)||!id(c.id))throw Error('Campaña no identificable.');
 const json=JSON.stringify({format:'aegiron.campaign',version:2,campaign:c});
 if(utf8Bytes(json)>MAX_SAVE_BYTES)throw Error('La exportación supera 20 MB.');
 return json;
}
export function importCampaignRecord(raw,existingIds,newId){
 const envelope=parseJson(raw);
 if(!object(envelope)||!((envelope.version===1&&!own(envelope,'format'))||(envelope.version===2&&envelope.format==='aegiron.campaign')))throw Error('Versión de exportación desconocida.');
 const c=envelope.campaign,problem=campaignProblem(c);if(problem)throw Error(problem);
 // Legacy fields remain opaque. Only an actual ID collision requires a new ID.
 if(existingIds.includes(c.id)){const next=newId();if(!id(next)||existingIds.includes(next))throw Error('No se pudo asignar un ID único.');c.id=next;}
 return c;
}
