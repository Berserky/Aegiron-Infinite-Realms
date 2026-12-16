// W04.3 editorial schedules and scoped knowledge. Not a gameplay simulation or authorization service.
import {castCanon,castIdentities} from './world-cast.mjs';
const fail=m=>{throw Error('Character life: '+m)};
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const text=x=>typeof x==='string'&&x.trim().length>0&&x.length<=240;
const token=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(x);
export function compileLife(c,identities,records){
 if(!Array.isArray(records)||records.length!==identities.length)fail('cobertura');
 const ids=new Set(),result=[];
 for(const r of records){
  if(!exact(r,['id','routine','disclosures']))fail('campos');
  const npc=c.characters.find(n=>n.id===r.id),identity=identities.find(n=>n.id===r.id);
  if(!npc||!identity||ids.has(r.id))fail('identidad');
  ids.add(r.id);
  if(!Array.isArray(r.routine)||r.routine.length<3||r.routine.length>24)fail('rutina');
  let cursor=0;
  for(const s of r.routine){
   if(!exact(s,['from','to','placeId','activity','availability'])||s.from!==cursor||!Number.isInteger(s.to)||s.to<=cursor||s.to>1440||!text(s.activity)||!['open','busy','private','rest'].includes(s.availability))fail('horario incompleto o superpuesto');
   const place=c.locations.find(p=>p.id===s.placeId);
   if(!place||(place.id!==npc.homeId&&place.parentId!==npc.homeId))fail('desplazamiento no autorizado');
   cursor=s.to;
  }
  if(cursor!==1440||!r.routine.some(s=>s.availability==='rest')||!r.routine.some(s=>s.availability==='open'))fail('ciclo incompleto');
  if(!Array.isArray(r.disclosures)||r.disclosures.length!==identity.secrets.length)fail('cobertura de secretos');
  const secretIds=new Set();
  for(const d of r.disclosures){
   if(!exact(d,['secretId','requires'])||!identity.secrets.some(s=>s.id===d.secretId)||secretIds.has(d.secretId)||!Array.isArray(d.requires)||d.requires.length<2||d.requires.length>8||!d.requires.every(token)||new Set(d.requires).size!==d.requires.length)fail('condiciones de revelación');
   secretIds.add(d.secretId);
  }
  result.push(JSON.parse(JSON.stringify(r)));
 }
 return freeze(result);
}
const slot=(from,to,placeId,activity,availability)=>({from,to,placeId,activity,availability});
const v='place:valdoria-villa',l='place:ultima-lumbre',a='place:vado-albor',p='place:puente-guardia';
export const lifeRecords=compileLife(castCanon,castIdentities,[
 {id:'npc:maela',routine:[slot(0,360,a,'Descansa','rest'),slot(360,480,a,'Organiza recibos privados','private'),slot(480,720,a,'Contrasta libros de tributos','busy'),slot(720,900,a,'Escucha reclamaciones documentadas','open'),slot(900,1140,a,'Redacta observaciones','busy'),slot(1140,1440,a,'Cena y descansa','rest')],disclosures:[{secretId:'dorso',requires:['document-protection','private-conversation']}]},
 {id:'npc:taren',routine:[slot(0,300,p,'Descansa','rest'),slot(300,720,p,'Inspecciona apoyos y supervisa cuadrilla','busy'),slot(720,840,p,'Come y escucha a los trabajadores','open'),slot(840,1080,p,'Repara herramientas','busy'),slot(1080,1260,p,'Revisa pagos en privado','private'),slot(1260,1440,p,'Descansa','rest')],disclosures:[{secretId:'anticipo',requires:['private-conversation','debt-discussion']}]},
 {id:'npc:sira',routine:[slot(0,420,v,'Descansa','rest'),slot(420,600,v,'Revisa y cuida su equipo','busy'),slot(600,840,v,'Examina posibles contratos','open'),slot(840,1080,v,'Practica y prepara suministros','busy'),slot(1080,1260,v,'Escribe correspondencia','private'),slot(1260,1440,v,'Descansa','rest')],disclosures:[{secretId:'carta',requires:['autonomy-respected','sustained-trust']}]},
 {id:'npc:elian',routine:[slot(0,300,v,'Descansa','rest'),slot(300,480,l,'Cuenta provisiones','private'),slot(480,840,l,'Recibe viajeros y sirve comida','open'),slot(840,1080,l,'Organiza suministros','busy'),slot(1080,1320,l,'Atiende a huéspedes','open'),slot(1320,1440,v,'Descansa','rest')],disclosures:[{secretId:'reserva',requires:['earned-trust','discretion-confirmed']}]}
]);
const find=(id)=>{const r=lifeRecords.find(n=>n.id===id);if(!r)fail('identidad desconocida');return r};
// A schedule is a plan, never proof of presence, arrival or a forced NPC action.
export function plannedRoutine(id,minute){
 if(!Number.isInteger(minute)||minute<0||minute>=1440)fail('minuto');
 return find(id).routine.find(s=>minute>=s.from&&minute<s.to);
}
// Read the individual's declared knowledge only; do not join unrelated facts or secrets.
export function knownFacts(id){
 find(id);
 return freeze(castIdentities.find(n=>n.id===id).knowledge.map(k=>({...k})));
}
// Editorial predicate only: callers cannot turn user text into trusted evidence.
export function meetsDisclosurePlan(id,secretId,verifiedEvidence){
 const d=find(id).disclosures.find(x=>x.secretId===secretId);
 if(!d||!Array.isArray(verifiedEvidence)||!verifiedEvidence.every(token))return false;
 return d.requires.every(k=>verifiedEvidence.includes(k));
}
