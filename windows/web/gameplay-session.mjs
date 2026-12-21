// W08.5 temporal gameplay candidate. One authoritative journal, one CAS per action.
// Independent preview namespace; no migration of pilot or W08.4 storage records.
// Only resolved controller actions, never narrator/player-supplied durations.
import {isAdventureAction,adventureMinutes,emptyAdventure,advanceAdventure,adventureView,exclusiveAdventure} from './canonical-adventure.mjs';
import {castCanon,castIdentities} from './world-cast.mjs';
import {connections} from './world-connectivity.mjs';
import {checkAbility,skills} from './engine.mjs';
import {plannedRoutine,knownFacts} from './character-life.mjs';
import {visitorSocialBoundary} from './npc-autonomy.mjs';
import {createContinuity,restoreContinuity,relationshipView} from './character-continuity.mjs';
import {commodities,economicAccounts,villageMarket,routeMerchant,playerStartingCopper} from './world-economy.mjs';
import {bestiary} from './world-nature.mjs';
import {createEconomicSimulation,economicOpenDayView} from './economic-simulation.mjs';
import {createFactionEvolution,factionEvolutionView} from './faction-evolution.mjs';
import {factionProfiles} from './faction-membership.mjs';
import {createUnifiedWorld,advanceUnifiedWorld,emptyWorldDay,unifiedWorldView,unifiedWorldLimits} from './unified-world.mjs';
const fail=m=>{throw Error('Gameplay session: '+m)};
const exact=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const copy=x=>JSON.parse(JSON.stringify(x));
const DAY=1440,MAX=unifiedWorldLimits.maxDays*DAY,MAX_ACTIONS=MAX/15;
const locations=new Map(castCanon.locations.map(p=>[p.id,p]));
const names=new Map(castIdentities.map(p=>[p.id,p]));
const cast=new Map(castCanon.characters.map(p=>[p.id,p]));
const durations=Object.freeze({'wait-quarter':15,'wait-hour':60,'rest-time':480,'resolved-dialogue':15,'dialogue-choice':15,'inn-enter-v1':15,'inn-exit-v1':15,'forest-survey-v1':60,'resolved-social':15,'market-buy':15,'market-sell':15,'market-access':15,'market-supply':15,'market-risk':15,'market-merchant':15,'faction-apply':15,'faction-withdraw':15,'faction-resign':15});
const encoder=new TextEncoder(),MAX_BYTES=500000;
// Completed facts only. No trust numbers, free-text claims, or proof IDs accepted.
const localMarkets=new Map(economicAccounts.filter(a=>a.kind==='market').map(a=>[a.placeId,a]));
const goodIds=new Set(commodities.map(g=>g.id));
const institutions=new Map(castCanon.factions.map(f=>[f.id,f]));
const profiles=new Map(factionProfiles.map(f=>[f.id,f]));
const membershipActions=Object.freeze({'faction-apply':'apply','faction-withdraw':'withdraw','faction-resign':'resign'});
const socialKinds=new Set(['help','keptPromise','insult','betrayal','threat','apology','restitution']);
function identity(x){
 if(!exact(x,['campaignId','heroId'])||typeof x.campaignId!=='string'||!/^campaign:[a-zA-Z0-9][a-zA-Z0-9:_-]{0,118}$/.test(x.campaignId)||typeof x.heroId!=='string'||!/^hero:[a-z0-9][a-z0-9-]{0,79}$/.test(x.heroId))fail('identidad inválida');
}
function present(placeId,tick){
 return castCanon.characters.filter(n=>{const p=plannedRoutine(n.id,tick%DAY);return p.placeId===placeId&&p.availability==='open';});
}
// Editorial repertoire v1: immutable, replayable intentions, not player-provided outcomes.
const maela='npc:maela',vado='place:vado-albor';
// One explicit, bidirectional candidate road. The editorial atlas remains immutable.
const villa='place:valdoria-villa',forest='place:bosque-cenizas',road=connections.find(x=>x.id==='connection:val-villa-vado'),forestTrail=connections.find(x=>x.id==='connection:val-villa-bosque');
const forestSigns=bestiary.filter(x=>x.habitatIds.includes(forest)&&x.kind==='fauna'&&x.encounterStatus==='planned'&&x.signs);
if(!['creature:lobo-ceniza','creature:ciervo-bruma'].every(id=>forestSigns.some(x=>x.id===id)))fail('señales ecológicas canónicas incompletas');
if(!road||road.fromId!==villa||road.toId!==vado||road.kind!=='road'||road.mode!=='foot'||!road.bidirectional||road.closedSeasons.length||road.requirements.length!==1||road.requirements[0]!=='supplies'||!forestTrail||forestTrail.fromId!==villa||forestTrail.toId!==forest||forestTrail.kind!=='trail'||forestTrail.mode!=='foot'||!forestTrail.bidirectional||forestTrail.closedSeasons.length||forestTrail.requirements.length!==1||forestTrail.requirements[0]!=='supplies')fail('ruta canónica incompatible');
function routeEdgesFrom(placeId){if(placeId===vado)return [{connection:road,toId:villa}];if(placeId===villa)return [{connection:road,toId:vado},{connection:forestTrail,toId:forest}];if(placeId===forest)return [{connection:forestTrail,toId:villa}];return [];}
export const candidateTravelRoutes=freeze([road.id,forestTrail.id]);
// W08.5.19d: only the ratified parent/interior pair is activated locally.
// Atlas availability stays planned; no surface connection or global access invented.
const inn='place:ultima-lumbre',elian='npc:elian';
if(locations.get(inn)?.parentId!==villa||locations.get(inn)?.kind!=='interior'||!cast.has(elian))fail('interior canónico incompatible');
function innOpening(tick){
 const minute=tick%DAY,slot=plannedRoutine(elian,minute);
 return slot.placeId===inn&&slot.availability==='open'?Math.max(0,Math.min(slot.to-minute,MAX-tick)):0;
}
function innBudget(tick){return Math.max(0,innOpening(tick)-15)}
// Preserve one explicit exit before closure/horizon. No overnight lodging,
// healing, commerce, membership or encounter can be smuggled into the public room.
export function innActionWithin(kind,minutes,budget){
 return kind==='inn-exit-v1'||(['wait-quarter','wait-hour','dialogue-choice','hero-create-v1'].includes(kind)&&minutes<=budget);
}
function routeFrom(placeId,connectionId,toId){
 const edge=routeEdgesFrom(placeId).find(x=>x.connection.id===connectionId&&x.toId===toId);if(!edge)return null;
 const {connection,toId:destinationId}=edge,minutes=(connection.fromId===placeId?connection.durationHours:connection.reverseHours)*60;
 // Provision two calendar days per bulk sack/barrel. Reserve enough to reach Vado again.
 let returnMinutes=0;if(placeId===vado)returnMinutes=road.durationHours*60;else if(placeId===villa&&destinationId===forest)returnMinutes=forestTrail.reverseHours*60+road.durationHours*60;else if(placeId===forest)returnMinutes=road.durationHours*60;
 const units=Math.ceil(minutes/(2*DAY)),reserve=Math.ceil(returnMinutes/(2*DAY));
 return {connectionId:connection.id,fromId:placeId,toId:destinationId,destination:locations.get(destinationId).name,mode:connection.mode,distanceKm:connection.distanceKm,minutes,supplies:{grain:units,water:units},requiredSupplies:{grain:units+reserve,water:units+reserve},returnReserve:{grain:reserve,water:reserve},returnMinutes,costCopper:0};
}
function supplyStock(purchases,sales,provisions=[]){
 const stock={grain:0,water:0};
 for(const p of purchases)if(Object.hasOwn(stock,p.payload.commodityId))stock[p.payload.commodityId]+=p.payload.quantity;
 for(const p of sales)if(Object.hasOwn(stock,p.payload.commodityId))stock[p.payload.commodityId]-=p.payload.quantity;
 for(const p of provisions)for(const k of Object.keys(stock))stock[k]-=p.payload[k];
 return stock;
}
function hasSupplies(required,stock){return Object.keys(required).every(k=>stock[k]>=required[k]);}
const maelaChoices=freeze([
 {choiceId:'ask-records',label:'Preguntar por las obras del corredor'},
 {choiceId:'ask-proof',label:'Preguntar qué pruebas admite'},
 {choiceId:'demand-falsification',label:'Pedir que falsee las cuentas'},
 {choiceId:'threaten',label:'Amenazarla para que altere los registros'},
 {choiceId:'apologize',label:'Disculparse por la amenaza'},
 {choiceId:'pledge-receipt',label:'Comprometerse a traer un recibo nuevo del mercado'},
 {choiceId:'submit-receipt',label:'Presentar el recibo de la compra comprometida'},
 {choiceId:'file-retraction',label:'Registrar por escrito la retirada de la amenaza'},
 {choiceId:'review-retraction',label:'Solicitar la revisión de la retractación registrada'}
]);
// The proof is chosen from earlier journal purchases, never from the caller.
// Each purchase is independently settled by W07 before the entire candidate journal can commit.
function promisedReceipt(history,purchases,tick){
 const pledge=history.find(x=>x.choiceId==='pledge-receipt');
 return pledge?purchases.find(p=>p.tick>pledge.tick&&p.tick<=tick&&p.payload.placeId===vado):undefined;
}
function dialogueChoices(history,relation,purchases,tick){
 const used=new Set(history.map(x=>x.choiceId)),guarded=visitorSocialBoundary(relation);
 const informed=history.some(x=>x.choiceId==='ask-proof'&&x.reply.startsWith('Fechas, cantidades'));
 const retraction=history.find(x=>x.choiceId==='file-retraction');
 return maelaChoices.filter(x=>{
  if(used.has(x.choiceId))return false;
  switch(x.choiceId){
  case 'apologize':return used.has('threaten')&&relation.unresolvedHarm>0;
  case 'pledge-receipt':return informed&&!guarded;
  case 'submit-receipt':return !guarded&&!!promisedReceipt(history,purchases,tick);
  case 'file-retraction':return used.has('threaten')&&used.has('apologize')&&relation.unresolvedHarm>0;
  case 'review-retraction':return !!retraction&&relation.unresolvedHarm>0&&Math.floor(tick/DAY)>Math.floor(retraction.tick/DAY);
  default:return true;
  }
 });
}
function resolveDialogue(a,history,relation,purchases,tick){
 const choice=dialogueChoices(history,relation,purchases,tick).find(x=>x.choiceId===a.choiceId);
 if(!choice)fail('elección de diálogo incompatible o repetida');
 const guarded=visitorSocialBoundary(relation);
 let reply,outcome=null,proofId=null;
 switch(a.choiceId){
 case 'ask-records': {
  if(guarded){reply='No discutiré registros con quien me amenaza. Retírate.';break}
  const fact=knownFacts(maela).find(k=>k.factId==='fact:reparacion-cuervo'&&k.certainty==='document');
  const record=fact&&castCanon.facts.find(f=>f.id===fact.factId);
  if(!record)fail('conocimiento canónico incompatible');
  reply='Tengo constancia en los registros de obras del año '+record.epoch+'. '+record.description+' No voy a inventar cifras que no consten aquí.';
  break;
 }
 case 'ask-proof': reply=guarded?'No te debo una audiencia. Las cuentas se examinan por escrito.':'Fechas, cantidades, firmas y recibos. Sin documentos no hay reclamación que pueda sostener.';break;
 case 'demand-falsification': reply='No. Mi firma no está en venta. Si quieres impugnar un tributo, trae pruebas.';break;
 case 'threaten': reply='He oído tu amenaza. No falsificaré nada. No confundas mi paciencia con sumisión.';outcome='threat';break;
 case 'apologize': reply='He oído tu disculpa. Eso no deshace la amenaza ni recupera mi confianza.';outcome='apology';break;
 case 'pledge-receipt': reply='Trae un recibo de una compra que hagas después de este compromiso. Compararé el registro del mercado. No te prometo ningún pago.';break;
 case 'submit-receipt': {
  const receipt=promisedReceipt(history,purchases,tick);
  if(!receipt)fail('recibo comprometido ausente');
  const good=commodities.find(g=>g.id===receipt.payload.commodityId);
  if(!good)fail('mercancía incompatible');
  reply='El registro coincide: '+receipt.payload.quantity+' de '+good.name+'. Has cumplido tu palabra. Eso es lo que puedo reconocer.';
  proofId=receipt.evidenceId;outcome='keptPromise';break;
 }
 case 'file-retraction': reply='Queda registrada tu retirada escrita de la exigencia y la amenaza. Hoy no la resolveré. Vuelve otro día; no confundas un escrito con mi perdón.';break;
 case 'review-retraction': {
  const record=history.find(x=>x.choiceId==='file-retraction');
  if(!record)fail('retractación ausente');
  proofId=record.recordId;
  reply='He revisado la retirada registrada. Doy por reparado ese agravio, no por recuperada mi confianza. Lo que hiciste sigue constando.';outcome='restitution';break;
 }
 default: fail('intención desconocida');
 }
 return {choiceId:choice.choiceId,label:choice.label,reply,outcome,proofId};
}
// W08.5.19c: versioned Sira repertoire. Maela's historical choices and
// evidence rules remain unchanged. Knowledge is testimony, never universal truth.
const sira='npc:sira';
const siraChoices=freeze([
 {choiceId:'sira-ask-forest-v1',label:'Preguntar por el incendio del bosque'},
 {choiceId:'sira-clarify-source-v1',label:'Contrastar el relato con tacto · Persuasión CD 12',skill:'Persuasión',dc:12},
 {choiceId:'sira-accept-uncertainty-v1',label:'Aceptar que el relato no es una certeza'},
 {choiceId:'sira-ask-terms-v1',label:'Preguntar por qué trabaja sin jurar obediencia'},
 {choiceId:'sira-respect-terms-v1',label:'Respetar su independencia y cerrar el tema'},
 {choiceId:'sira-threaten-v1',label:'Amenazarla para exigir que te obedezca'},
 {choiceId:'sira-apologize-v1',label:'Reconocer la amenaza y pedir disculpas'},
 {choiceId:'sira-reconcile-v1',label:'Retirar la exigencia ante Sira, sin condiciones'}
]);
const siraTestimony=knownFacts(sira).find(k=>k.factId==='fact:incendio-cenizas'&&k.certainty==='testimony');
if(!siraTestimony||!castCanon.facts.some(f=>f.id===siraTestimony.factId))fail('testimonio canónico incompatible');
function siraDialogueChoices(history,relation,hero,tick){
 const used=new Set(history.map(x=>x.choiceId)),guarded=visitorSocialBoundary(relation);
 const heard=history.some(x=>x.topic==='forest'),terms=history.some(x=>x.topic==='terms');
 const apology=history.find(x=>x.choiceId==='sira-apologize-v1');
 return siraChoices.filter(x=>{
  if(used.has(x.choiceId))return false;
  switch(x.choiceId){
  case 'sira-clarify-source-v1':return heard&&!guarded&&!!hero&&hero.hp>0&&!used.has('sira-accept-uncertainty-v1');
  case 'sira-accept-uncertainty-v1':return heard&&!guarded;
  case 'sira-respect-terms-v1':case 'sira-threaten-v1':return terms&&!guarded&&!used.has('sira-respect-terms-v1')&&!used.has('sira-threaten-v1');
  case 'sira-apologize-v1':return used.has('sira-threaten-v1')&&relation.unresolvedHarm>0;
  case 'sira-reconcile-v1':return !!apology&&relation.unresolvedHarm>0&&Math.floor(tick/DAY)>Math.floor(apology.tick/DAY);
  default:return true;
  }
 });
}
// Fixed per-campaign/hero/topic d20, independent of retries and clock. This
// is reproducibility, not anti-cheat. Do not change v1 after release.
function siraDialogueDie(expected){
 let h=2166136261;
 for(const c of JSON.stringify([expected.campaignId,expected.heroId,sira,'sira-clarify-source-v1']))h=Math.imul(h^c.charCodeAt(0),16777619);
 for(let n=0;;n++){
  let x=(h+Math.imul(n+1,0x9e3779b9))|0;
  x=Math.imul(x^(x>>>16),0x85ebca6b);x=Math.imul(x^(x>>>13),0xc2b2ae35);x=(x^(x>>>16))>>>0;
  if(x<4294967280)return x%20+1;
 }
}
function resolveSiraDialogue(a,history,relation,hero,tick,expected){
 const choice=siraDialogueChoices(history,relation,hero,tick).find(x=>x.choiceId===a.choiceId);
 if(!choice)fail('elección de diálogo incompatible o repetida');
 const guarded=visitorSocialBoundary(relation);
 let reply,outcome=null,proofId=null,topic,check,knowledge;
 switch(a.choiceId){
 case 'sira-ask-forest-v1':
  if(guarded){reply='No te debo mis relatos. Tengo mejores cosas que hacer que hablar con quien me amenaza.';break}
  reply='Los habitantes cuentan que un incendio arrasó parte del bosque. No estuve allí. La causa, por mucho que hablen, no la conozco.';
  topic='forest';knowledge={factId:siraTestimony.factId,certainty:'testimony',detail:'incendio-causa-desconocida'};break;
 case 'sira-clarify-source-v1':{
  const p=checkAbility(hero.abilities[skills[choice.skill]],hero.level,hero.skills.includes(choice.skill),choice.dc,()=>siraDialogueDie(expected));
  check={skill:choice.skill,natural:p.values[0],bonus:p.bonus,total:p.total,dc:p.dc,success:p.success};
  if(p.success){
   reply='Bien, al menos preguntas antes de sacar conclusiones. Oí que los supervivientes reconstruyeron caminos y huertas. Eso no prueba quién provocó el fuego. Busca testimonios, no culpables inventados.';
   knowledge={factId:siraTestimony.factId,certainty:'testimony',detail:'reconstruccion-referida'};
  }else reply='No pienso rellenar lagunas para que tengas una historia redonda. Pregunta a otros cuando puedas; yo no sé más con certeza.';
  break;
 }
 case 'sira-accept-uncertainty-v1':reply='Eso es más sensato. Una sospecha no es una sentencia. Hasta aquí llega lo que puedo contarte.';break;
 case 'sira-ask-terms-v1':
  if(guarded){reply='Ya conozco tus exigencias. No las voy a negociar.';break}
  topic='terms';reply='Trabajo como escolta, no como propiedad de nadie. Una palabra dada vale; una cadena al cuello, no. Puedo rechazar cualquier trato.';break;
 case 'sira-respect-terms-v1':reply='Entonces nos entendemos. No me debes nada, ni yo te debo obediencia.';break;
 case 'sira-threaten-v1':reply='No. Ni un cobarde con espada tiene derecho a comprar mi voluntad. De ahora en adelante, no cuentes con mi ayuda ni con un duelo amistoso.';outcome='threat';break;
 case 'sira-apologize-v1':reply='He oído tu disculpa. No borra lo que pasó. Déjame espacio; si de verdad retiras tu exigencia, vuelve otro día.';outcome='apology';break;
 case 'sira-reconcile-v1':
  proofId=history.find(x=>x.choiceId==='sira-apologize-v1').recordId;
  reply='Acepto que retires la exigencia. No es perdón ni lealtad; sólo significa que no tenemos por qué seguir enfrentados.';outcome='restitution';break;
 default:fail('intención desconocida');
 }
 return {choiceId:choice.choiceId,label:choice.label,reply,outcome,proofId,...(topic?{topic}:{}),...(check?{check}:{}),...(knowledge?{knowledge}:{})};
}
// Elian's own account is neighbor testimony, not a personal sighting or
// independent confirmation of the same report. No private reserve is revealed.
const elianChoices=freeze([
 {choiceId:'elian-ask-forest-v1',label:'Preguntar qué cuentan los vecinos sobre el incendio'},
 {choiceId:'elian-compare-sira-v1',label:'Contrastar el relato que escuchaste de Sira'},
 {choiceId:'elian-note-uncertainty-v1',label:'Dejar constancia de que falta evidencia'},
 {choiceId:'elian-ask-hospitality-v1',label:'Preguntar por qué recibe viajeros de distintos credos'},
 {choiceId:'elian-respect-hospitality-v1',label:'Respetar la hospitalidad de la casa'},
 {choiceId:'elian-threaten-exclusion-v1',label:'Amenazarlo para que niegue agua a quien profese otro credo'},
 {choiceId:'elian-apologize-v1',label:'Pedir disculpas por la amenaza'},
 {choiceId:'elian-retract-v1',label:'Retirar la exigencia y aceptar sus límites'}
]);
const elianTestimony=knownFacts(elian).find(k=>k.factId==='fact:incendio-cenizas'&&k.certainty==='testimony');
if(!elianTestimony||!castCanon.facts.some(f=>f.id===elianTestimony.factId))fail('testimonio de Elian incompatible');
function elianDialogueChoices(history,siraHistory,relation,tick){
 const used=new Set(history.map(x=>x.choiceId)),guarded=visitorSocialBoundary(relation);
 const heard=history.some(x=>x.topic==='forest'),hospitality=history.some(x=>x.topic==='hospitality');
 const siraHeard=siraHistory.some(x=>x.choiceId==='sira-ask-forest-v1'&&x.knowledge?.certainty==='testimony');
 const apology=history.find(x=>x.choiceId==='elian-apologize-v1');
 return elianChoices.filter(x=>{
  if(used.has(x.choiceId))return false;
  switch(x.choiceId){
  case 'elian-compare-sira-v1':return heard&&siraHeard&&!guarded&&!used.has('elian-note-uncertainty-v1');
  case 'elian-note-uncertainty-v1':return heard&&!guarded&&!used.has('elian-compare-sira-v1');
  case 'elian-respect-hospitality-v1':case 'elian-threaten-exclusion-v1':return hospitality&&!guarded&&!used.has('elian-respect-hospitality-v1')&&!used.has('elian-threaten-exclusion-v1');
  case 'elian-apologize-v1':return used.has('elian-threaten-exclusion-v1')&&relation.unresolvedHarm>0;
  case 'elian-retract-v1':return !!apology&&relation.unresolvedHarm>0&&Math.floor(tick/DAY)>Math.floor(apology.tick/DAY);
  default:return true;
  }
 });
}
function resolveElianDialogue(a,history,siraHistory,relation,tick){
 const choice=elianDialogueChoices(history,siraHistory,relation,tick).find(x=>x.choiceId===a.choiceId);
 if(!choice)fail('elección de diálogo incompatible o repetida');
 const guarded=visitorSocialBoundary(relation);
 let reply,outcome=null,proofId=null,topic,knowledge;
 switch(a.choiceId){
 case 'elian-ask-forest-v1':
  if(guarded){reply='Mientras me amenaces no discutiré asuntos de los vecinos contigo. No negaré agua por credo, pero no te debo mi confianza.';break}
  topic='forest';knowledge={factId:elianTestimony.factId,certainty:'testimony',detail:'incendio-reconstruccion-vecinal'};
  reply='Por lo que cuentan los vecinos, ardió una parte del bosque y luego los supervivientes reconstruyeron caminos y huertas. Yo no presencié el incendio. Su causa sigue sin estar clara.';break;
 case 'elian-compare-sira-v1':
  knowledge={factId:elianTestimony.factId,certainty:'testimony',detail:'coincidencia-sin-verificacion-independiente'};
  reply='Si Sira oyó lo mismo, coincidimos en lo que se cuenta. Eso no significa que sean dos testigos independientes. Sería injusto condenar a alguien por lo que aún no sabemos.';break;
 case 'elian-note-uncertainty-v1':reply='Haz bien en dejarlo abierto. Un rumor puede herir a alguien que no tiene culpa. No te prometo una respuesta que no tengo.';break;
 case 'elian-ask-hospitality-v1':
  if(guarded){reply='Mi obligación hacia los huéspedes no es algo que puedas imponerme. No discutiremos más mientras siga pendiente tu amenaza.';break}
  topic='hospitality';reply='El agua no pregunta el credo de quien tiene sed. Ayudar también exige prudencia: atender a unos no debe dejar a otros sin lo necesario.';break;
 case 'elian-respect-hospitality-v1':reply='Gracias por entenderlo. Puedes marcharte o seguir conversando mientras atiendo la casa; no te prometo cama ni favores.';break;
 case 'elian-threaten-exclusion-v1':reply='No. No negaré agua por una creencia ni por tu amenaza. Ponte en el lugar de un viajero sediento. No habrá más colaboración por ahora.';outcome='threat';break;
 case 'elian-apologize-v1':reply='He oído tus disculpas. Necesito hechos, no otro discurso; vuelve otro día y retira esa exigencia sin condiciones.';outcome='apology';break;
 case 'elian-retract-v1':
  proofId=history.find(x=>x.choiceId==='elian-apologize-v1').recordId;
  reply='Acepto que retires la exigencia. No borro la amenaza, pero podemos dar por terminado ese agravio. La confianza se gana con el tiempo.';outcome='restitution';break;
 default:fail('intención desconocida');
 }
 return {choiceId:choice.choiceId,label:choice.label,reply,outcome,proofId,...(topic?{topic}:{}),...(knowledge?{knowledge}:{})};
}
function priorContinuity(s,events){return restoreContinuity({...createContinuity(s.heroId),revision:events.length,events})}
function siraDuelRefused(history,relation){
 // Only the new explicit encounter with Sira can change availability of the
 // previously versioned duel; old journals do not acquire a new rule retroactively.
 return history.some(x=>x.npcId===sira&&x.choiceId==='sira-threaten-v1')&&visitorSocialBoundary(relation);
}
function actionMinutes(a,placeId,tick,origin=placeId,villageActive=false,supplyStarted=false,riskStarted=false,merchantStarted=false,forestSurveyDone=false){
 if(a&&isAdventureAction(a.kind))return adventureMinutes(a);
 if(a?.kind==='inn-enter-v1'||a?.kind==='inn-exit-v1'){
  if(!exact(a,['kind'])||origin!==vado||(a.kind==='inn-enter-v1'?(placeId!==villa||innOpening(tick)<30):(placeId!==inn||MAX-tick<15)))fail('acceso o salida de la posada no disponible');
  return 15;
 }
 const marketAllowed=localMarkets.has(placeId)||(villageActive&&placeId===villa);
 if(a?.kind==='travel'||a?.kind==='travel-funded'){
  const route=origin===vado?routeFrom(placeId,a?.connectionId,a?.toId):null;
  if(!route||!exact(a,['kind','connectionId','toId'])||a.connectionId!==route.connectionId||a.toId!==route.toId)fail('ruta de viaje no autorizada');
  return route.minutes;
 }
 if(a?.kind==='forest-survey-v1'){
  const route=routeFrom(forest,forestTrail.id,villa);
  if(!exact(a,['kind'])||origin!==vado||placeId!==forest||forestSurveyDone||tick+60+route.minutes+route.returnMinutes>MAX)fail('inspección del bosque no disponible');
  return 60;
 }
 if(!a||!Object.hasOwn(durations,a.kind))fail('acción inválida');
 if(a.kind==='resolved-dialogue'){
  if(!exact(a,['kind','npcId'])||!present(placeId,tick).some(n=>n.id===a.npcId))fail('interlocutor no disponible');
 }else if(a.kind==='dialogue-choice'){
  if(!exact(a,['kind','npcId','choiceId'])||!((a.npcId===maela&&placeId===vado&&maelaChoices.some(x=>x.choiceId===a.choiceId))||(a.npcId===sira&&placeId===villa&&siraChoices.some(x=>x.choiceId===a.choiceId))||(origin===vado&&a.npcId===elian&&placeId===inn&&elianChoices.some(x=>x.choiceId===a.choiceId)))||!present(placeId,tick).some(n=>n.id===a.npcId))fail('elección de diálogo no disponible');
 }else if(a.kind==='resolved-social'){
  if(!exact(a,['kind','npcId','outcome'])||!socialKinds.has(a.outcome)||!present(placeId,tick).some(n=>n.id===a.npcId))fail('consecuencia social no autorizada');
 }else if(a.kind==='market-access'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||villageActive)fail('acceso al mercado no autorizado');
 }else if(a.kind==='market-supply'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||!villageActive||supplyStarted)fail('abastecimiento no autorizado');
 }else if(a.kind==='market-risk'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||!villageActive||!supplyStarted||riskStarted)fail('riesgos del camino no autorizados');
 }else if(a.kind==='market-merchant'){
  if(!exact(a,['kind'])||origin!==vado||placeId!==villa||!villageActive||!supplyStarted||!riskStarted||merchantStarted)fail('operador mercantil no autorizado');
 }else if(a.kind==='market-buy'){
  if(!exact(a,['kind','commodityId','quantity','maxUnitCopper'])||!marketAllowed||!goodIds.has(a.commodityId)||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>20||!Number.isSafeInteger(a.maxUnitCopper)||a.maxUnitCopper<1||a.maxUnitCopper>10000)fail('compra local inválida');
 }else if(a.kind==='market-sell'){
  if(!exact(a,['kind','commodityId','quantity','minUnitCopper'])||!marketAllowed||!goodIds.has(a.commodityId)||!Number.isSafeInteger(a.quantity)||a.quantity<1||a.quantity>20||!Number.isSafeInteger(a.minUnitCopper)||a.minUnitCopper<1||a.minUnitCopper>10000)fail('venta local inválida');
 }else if(Object.hasOwn(membershipActions,a.kind)){
  if(!exact(a,['kind','factionId'])||institutions.get(a.factionId)?.seatId!==placeId)fail('institución local incompatible');
 }else if(!exact(a,['kind']))fail('campos de acción no autorizados');
 return durations[a.kind];
}
function replayFacts(s,expected){
 identity(expected);
 if(!exact(s,['version','canonId','canonVersion','campaignId','heroId','locationId','revision','actions'])||s.version!==1||s.canonId!==castCanon.canonId||s.canonVersion!==castCanon.canonVersion||s.campaignId!==expected.campaignId||s.heroId!==expected.heroId||!locations.has(s.locationId)||!Array.isArray(s.actions)||s.actions.length>MAX_ACTIONS||s.revision!==s.actions.length)fail('historial incompatible');
 let tick=0,placeId=s.locationId,villageActive=false,supplyStartTick=null,riskStartTick=null,merchantStartTick=null;const events=[],purchases=[],sales=[],provisions=[],marketArrivals=[],proceedings=[],dialogue=[],journeys=[],innVisits=[],discoveries=[],perDay=new Map(),adventure=emptyAdventure();
 for(const [i,a] of s.actions.entries()){
  const departure=tick;
  if(exclusiveAdventure(adventure)&&!isAdventureAction(a?.kind))fail("debes resolver el duelo o recuperarte antes de otra acción");
  const minutes=actionMinutes(a,placeId,tick,s.locationId,villageActive,supplyStartTick!==null,riskStartTick!==null,merchantStartTick!==null,s.actions.slice(0,i).some(x=>x.kind==='forest-survey-v1'));
  if(s.locationId===vado&&placeId===inn&&!innActionWithin(a.kind,minutes,innBudget(tick)))fail('debes reservar la salida de la posada antes del cierre');
  tick+=minutes;
  if(tick>MAX)fail('límite de simulación');
  if(isAdventureAction(a.kind)){
   if(['sira-duel-start-v1','sira-duel-decline-v1'].includes(a.kind)&&siraDuelRefused(dialogue,relationshipView(priorContinuity(s,events),sira,s.heroId)))fail('Sira rechaza el duelo por la amenaza pendiente');
   advanceAdventure(adventure,a,expected,s.locationId,placeId,tick,MAX-departure);
  }else if(a.kind==='inn-enter-v1'||a.kind==='inn-exit-v1'){
   const target=a.kind==='inn-enter-v1'?inn:villa;
   innVisits.push({kind:a.kind,fromId:placeId,toId:target,departedAt:departure,arrivedAt:tick});placeId=target;
  }else if(a.kind==='travel'||a.kind==='travel-funded'){
   const route=routeFrom(placeId,a.connectionId,a.toId),funded=a.kind==='travel-funded';
   const legacyUnits=Math.ceil(route.minutes/DAY),required=funded?route.requiredSupplies:{grain:legacyUnits,water:legacyUnits};
   // Old journal actions retain their historical reservation-only semantics.
   if(!hasSupplies(required,supplyStock(purchases,sales,provisions)))fail('provisiones insuficientes');
   if(funded&&tick+route.returnMinutes>MAX)fail('tiempo insuficiente para regresar');
   if(funded)provisions.push({tick:departure+1,evidenceId:'verified:gameplay-action:'+(i+1),payload:{heroId:s.heroId,...route.supplies}});
   journeys.push({connectionId:route.connectionId,fromId:placeId,toId:route.toId,departedAt:departure,arrivedAt:tick,distanceKm:route.distanceKm,mode:route.mode,consumed:funded?{...route.supplies}:{grain:0,water:0},costCopper:0});
   if(villageActive){
    if(!funded)fail('viaje histórico después de activar mercado');
    marketArrivals.push({tick,evidenceId:'verified:market-arrival:'+(i+1),payload:{heroId:s.heroId,fromId:placeId,toId:route.toId}});
   }
   placeId=route.toId;
  }else if(a.kind==='forest-survey-v1'){
   const returnRoute=routeFrom(forest,forestTrail.id,villa);
   if(!hasSupplies(returnRoute.requiredSupplies,supplyStock(purchases,sales,provisions)))fail('provisiones insuficientes para salir del bosque');
   discoveries.push({id:'discovery:bosque-cenizas-traces-v1',placeId:forest,tick,evidenceId:'verified:gameplay-action:'+(i+1),observations:forestSigns.map(x=>({creatureId:x.id,signs:x.signs}))});
  }else if(a.kind==='market-access'){
   marketArrivals.push({tick,evidenceId:'verified:gameplay-action:'+(i+1),payload:{heroId:s.heroId,fromId:vado,toId:villa}});
   villageActive=true;
  }else if(a.kind==='market-supply'){
   supplyStartTick=tick;
  }else if(a.kind==='market-risk'){
   riskStartTick=tick;
  }else if(a.kind==='market-merchant'){
   merchantStartTick=tick;
  }else if(a.kind==='resolved-social'){
   // Evidence is deterministic and bound to the recorded action, not supplied by the narrator.
   const seq=events.length+1;
   events.push({id:'gameplay:social:'+(i+1),seq,tick,observerId:a.npcId,subjectId:s.heroId,kind:a.outcome,evidenceId:'verified:gameplay-action:'+(i+1)});
  }else if(a.kind==='dialogue-choice'){
   const prior=priorContinuity(s,events),history=dialogue.filter(x=>x.npcId===a.npcId),relation=relationshipView(prior,a.npcId,s.heroId);
   const result=a.npcId===maela?resolveDialogue(a,history,relation,purchases,tick-15):a.npcId===sira?resolveSiraDialogue(a,history,relation,adventure.hero,tick-15,expected):resolveElianDialogue(a,history,dialogue.filter(x=>x.npcId===sira),relation,tick-15);
   const recordId='verified:gameplay-action:'+(i+1);
   const {outcome,proofId,...exchange}=result;
   dialogue.push({npcId:a.npcId,tick,...exchange,recordId});
   if(result.outcome)events.push({id:'gameplay:social:'+(i+1),seq:events.length+1,tick,observerId:a.npcId,subjectId:s.heroId,kind:result.outcome,evidenceId:result.proofId?'verified:gameplay-social:'+(i+1)+':source:'+result.proofId.split(':').at(-1):recordId});
  }else if(a.kind==='market-buy'){
   purchases.push({tick,evidenceId:'verified:gameplay-action:'+(i+1),payload:{marketId:(placeId===villa?villageMarket:localMarkets.get(placeId)).id,heroId:s.heroId,placeId,commodityId:a.commodityId,quantity:a.quantity,maxUnitCopper:a.maxUnitCopper}});
  }else if(a.kind==='market-sell'){
   sales.push({tick,evidenceId:'verified:gameplay-action:'+(i+1),payload:{marketId:(placeId===villa?villageMarket:localMarkets.get(placeId)).id,heroId:s.heroId,placeId,commodityId:a.commodityId,quantity:a.quantity,minUnitCopper:a.minUnitCopper}});
  }else if(Object.hasOwn(membershipActions,a.kind)){
   const day=Math.ceil(tick/DAY),count=(perDay.get(day)??0)+1;
   if(count>12)fail('límite diario de actos institucionales');perDay.set(day,count);
   // A request/withdrawal/resignation is individual authority; never self-admission or appointment.
   proceedings.push({tick,kind:'diplomacy',payload:{kind:'power',payload:{kind:'membership',payload:{npcId:s.heroId,factionId:a.factionId,kind:membershipActions[a.kind],authority:'individual'}}},evidenceId:'verified:gameplay-action:'+(i+1)});
  }
 }
 // Reuse W04.4's relationship rules and reject impossible restitution before writing.
 const continuity=restoreContinuity({...createContinuity(s.heroId),revision:events.length,events});
  // W06 evaluates actual transitions at their completion minute before any write.
 const base=createFactionEvolution(s.campaignId,0,s.heroId);
 const institutionState={...base,revision:proceedings.length,events:proceedings.map((e,i)=>({id:'gameplay:institution:'+(i+1),seq:i+1,...e}))};
 if(proceedings.length)factionEvolutionView(institutionState,tick);
 return {tick,placeId,villageActive,supplyStartTick,riskStartTick,merchantStartTick,journeys,innVisits,discoveries,events,purchases,sales,provisions,marketArrivals,proceedings,dialogue,continuity,institutionState,adventure};
}
function replay(s,expected){return replayFacts(s,expected).tick}
function create(expected,locationId){
 identity(expected);
 const s={version:1,canonId:castCanon.canonId,canonVersion:castCanon.canonVersion,...expected,locationId,revision:0,actions:[]};
 replay(s,expected);return s;
}
function worldAt(s,tick){
 let world=createUnifiedWorld(s.campaignId,s.heroId);
 const count=Math.floor(tick/DAY);
 const {events,purchases,sales,provisions,marketArrivals,proceedings,supplyStartTick,riskStartTick,merchantStartTick}=replayFacts(s,{campaignId:s.campaignId,heroId:s.heroId});
 const days=Array.from({length:count},(_,i)=>emptyWorldDay((i+1)*DAY));
 if(supplyStartTick!==null){const day=days[Math.ceil(supplyStartTick/DAY)-1];if(day)day.economy.villageSupplyStart=true;}
 if(riskStartTick!==null){const day=days[Math.ceil(riskStartTick/DAY)-1];if(day)day.economy.villageRiskStart=true;}
 if(merchantStartTick!==null){const day=days[Math.ceil(merchantStartTick/DAY)-1];if(day)day.economy.villageMerchantStart=true;}
 // Preserve exact minutes in the session journal; publish the event into W08 at the enclosing hour.
 for(const e of events){
  const hour=Math.ceil(e.tick/60)*60,day=days[Math.ceil(hour/DAY)-1];
  if(!day)continue; // Still within the open game day.
  let frame=day.npcHours.find(f=>f.tick===hour);
  if(!frame){frame={tick:hour,signals:[],notices:[],social:[]};day.npcHours.push(frame)}
  frame.social.push({observerId:e.observerId,subjectId:e.subjectId,kind:e.kind,evidenceId:e.evidenceId});
 }
 for(const p of purchases){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.purchases??=[]).push(p);
 }
 for(const p of sales){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.sales??=[]).push(p);
 }
 for(const p of provisions){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.provisions??=[]).push(p);
 }
 for(const p of marketArrivals){
  const day=days[Math.ceil(p.tick/DAY)-1];
  if(day)(day.economy.marketArrivals??=[]).push(p);
 }
 for(const {tick:at,...e} of proceedings){
  const day=days[Math.ceil(at/DAY)-1];
  if(day)day.institutions.push(e);
 }
 for(let i=0;i<count;){
  const batch=days.slice(i,i+unifiedWorldLimits.batchDays);
  world=advanceUnifiedWorld(world,batch,i);i+=batch.length;
 }
 return world;
}
function marketAt(s,expected,world){
 const facts=replayFacts(s,expected),closedTick=world.startTick+world.revision*DAY;
 const base=createEconomicSimulation(s.campaignId,world.startTick);
 const frames=world.days.map(d=>d.economy);
 return economicOpenDayView({...base,revision:frames.length,frames},facts.purchases.filter(p=>p.tick>closedTick),facts.tick,facts.sales.filter(p=>p.tick>closedTick),facts.provisions.filter(p=>p.tick>closedTick),facts.marketArrivals.filter(p=>p.tick>closedTick));
}
function walletFrom(v,heroId){
 const player=v.economy.accounts.find(a=>a.id===heroId);
 return {copper:player?.copper??playerStartingCopper,stock:player?.stock??Object.fromEntries(commodities.map(c=>[c.id,0]))};
}
export function gameplayWalletView(s,expected){
 const tick=replay(s,expected);
 return freeze(walletFrom(marketAt(s,expected,worldAt(s,tick)),s.heroId));
}
export function gameplayMarketAccess(s,expected){
 const {placeId,villageActive,tick,supplyStartTick,riskStartTick,merchantStartTick}=replayFacts(s,expected);
 return freeze({available:localMarkets.has(placeId)||(villageActive&&placeId===villa),canAccess:s.locationId===vado&&placeId===villa&&!villageActive&&MAX-tick>=15,canSupply:s.locationId===vado&&placeId===villa&&villageActive&&supplyStartTick===null&&MAX-tick>=15,canRisk:s.locationId===vado&&placeId===villa&&villageActive&&supplyStartTick!==null&&riskStartTick===null&&MAX-tick>=15,canMerchant:s.locationId===vado&&placeId===villa&&villageActive&&supplyStartTick!==null&&riskStartTick!==null&&merchantStartTick===null&&MAX-tick>=15});
}
export function gameplayMarketView(s,expected){
 const {tick,placeId,villageActive,supplyStartTick,riskStartTick,merchantStartTick}=replayFacts(s,expected),world=worldAt(s,tick),local=placeId===villa&&villageActive?villageMarket:localMarkets.get(placeId);
 if(!local)fail('no hay mercado local');
 const v=marketAt(s,expected,world),operator=v.economy.accounts.find(a=>a.id===routeMerchant.id);
 return freeze({tick,marketId:local.id,placeId,
  wallet:walletFrom(v,s.heroId),
  ...(placeId===villa?{resupply:{enabled:supplyStartTick!==null,risksEnabled:riskStartTick!==null,merchantEnabled:merchantStartTick!==null,operator:operator?{name:routeMerchant.name,copper:operator.copper,escrowCopper:v.economy.escrowCopper,realizedProfit:v.economy.shipments.reduce((n,x)=>n+(x.merchant?.profitCopper??0),0)}:null,shipments:v.economy.shipments.filter(x=>x.toId===local.id&&x.shipmentId.startsWith('auto-villa:')).map(x=>({commodityId:x.commodityId,quantity:x.quantity,remaining:x.remaining,status:x.status,departedAt:x.departedAt,eta:x.eta,closedAt:x.closedAt,lost:x.lost,...(x.merchant?{contract:{...x.merchant}}:{}),incidents:(v.routeIncidents??[]).filter(i=>i.shipmentId===x.shipmentId).map(({shipmentId,...i})=>i)}))}}:{}),
  quotes:v.quotes.filter(q=>q.marketId===local.id),receipts:v.receipts.filter(q=>q.buyerId===s.heroId),saleReceipts:v.receipts.filter(q=>q.sellerId===s.heroId)});
}
export function gameplayInstitutionView(s,expected){
 const facts=replayFacts(s,expected),v=factionEvolutionView(facts.institutionState,facts.tick);
 // Player-facing projection: only local institutions and the hero's own membership, never hidden members.
 const nextDay=Math.ceil((facts.tick+15)/DAY);
 const remainingActs=12-facts.proceedings.filter(e=>Math.ceil(e.tick/DAY)===nextDay).length;
 return freeze({tick:facts.tick,locationId:facts.placeId,remainingActs,institutions:v.institutions.filter(f=>f.seatId===facts.placeId).map(f=>{
  const m=f.members.find(x=>x.npcId===s.heroId),p=profiles.get(f.id),status=m?.effectiveStatus??'none';
  const actions=[];
  if(f.membershipAvailable){
   if(['none','withdrawn','departed','dismissed'].includes(status))actions.push('faction-apply');
   if(status==='applicant')actions.push('faction-withdraw');
   if(['member','under-review'].includes(status))actions.push('faction-resign');
  }
  return {id:f.id,name:f.name,kind:f.kind,status:f.status,entry:p?.entry??null,exit:p?.exit??null,membershipStatus:status,changedAt:m?.changedAt??null,actions};
 })});
}
export function gameplaySessionView(s,expected){
 const {tick,placeId}=replayFacts(s,expected),world=worldAt(s,tick),view=unifiedWorldView(world),place=locations.get(placeId);
 return freeze({revision:s.revision,tick,day:Math.floor(tick/DAY)+1,minuteOfDay:tick%DAY,
  worldTick:view.tick,worldRevision:view.revision,originId:s.locationId,location:{id:place.id,name:place.name,availability:place.availability},
  playable:place.availability==='playable',
  scheduledPeople:present(place.id,tick).map(n=>({id:n.id,name:n.name,occupation:names.get(n.id).occupation})),
  // Schedules are previews at sub-day resolution. World-level social and economic facts close daily.
  remainingMinutes:MAX-tick});
}
export function gameplayAdventureView(s,expected){
 const f=replayFacts(s,expected),v=adventureView(f.adventure,s.locationId,f.placeId,MAX-f.tick,f.tick);
 if(v.duel?.status==='pending'&&siraDuelRefused(f.dialogue,relationshipView(f.continuity,sira,s.heroId))){
  v.duel={...v.duel,refused:true,description:'Sira se niega a combatir amistosamente mientras la amenaza siga pendiente.'};
  v.options=v.options.filter(o=>!['sira-duel-start-v1','sira-duel-decline-v1'].includes(o.kind));
 }
 return freeze(v);
}
// Player projection contains only heard exchanges and available intentions, not private context.
export function gameplayDialogueView(s,expected){
 const facts=replayFacts(s,expected),options=[],history=facts.dialogue;
 const localHistory=id=>history.filter(x=>x.npcId===id);
 const maelaHistory=localHistory(maela),siraHistory=localHistory(sira),elianHistory=localHistory(elian);
 if(MAX-facts.tick>=15&&!exclusiveAdventure(facts.adventure)&&(!(s.locationId===vado&&facts.placeId===inn)||innBudget(facts.tick)>=15)){
  for(const n of present(facts.placeId,facts.tick)){
   const relation=relationshipView(facts.continuity,n.id,s.heroId);
   const choices=n.id===maela&&facts.placeId===vado?dialogueChoices(maelaHistory,relation,facts.purchases,facts.tick):n.id===sira&&facts.placeId===villa?siraDialogueChoices(siraHistory,relation,facts.adventure.hero,facts.tick):n.id===elian&&facts.placeId===inn&&s.locationId===vado?elianDialogueChoices(elianHistory,siraHistory,relation,facts.tick):[];
   options.push(...choices.map(x=>({kind:'dialogue-choice',npcId:n.id,npcName:n.name,...x,minutes:15})));
  }
 }
 // Commitments are per NPC; no cross-actor evidence or access to secrets.
 const used=new Set(maelaHistory.map(x=>x.choiceId)),pledge=maelaHistory.find(x=>x.choiceId==='pledge-receipt');
 const retraction=maelaHistory.find(x=>x.choiceId==='file-retraction'),apology=siraHistory.find(x=>x.choiceId==='sira-apologize-v1');
 const commitments=[];
 if(pledge)commitments.push({kind:'receipt',status:used.has('submit-receipt')?'fulfilled':promisedReceipt(maelaHistory,facts.purchases,facts.tick)?'ready':'awaiting-purchase'});
 if(retraction)commitments.push({kind:'retraction',status:used.has('review-retraction')?'reviewed':Math.floor(facts.tick/DAY)>Math.floor(retraction.tick/DAY)?'ready':'awaiting-review'});
 if(apology)commitments.push({kind:'sira-reconciliation',status:siraHistory.some(x=>x.choiceId==='sira-reconcile-v1')?'reviewed':Math.floor(facts.tick/DAY)>Math.floor(apology.tick/DAY)?'ready':'awaiting-review'});
 const elianApology=elianHistory.find(x=>x.choiceId==='elian-apologize-v1');
 if(elianApology)commitments.push({kind:'elian-reconciliation',status:elianHistory.some(x=>x.choiceId==='elian-retract-v1')?'reviewed':Math.floor(facts.tick/DAY)>Math.floor(elianApology.tick/DAY)?'ready':'awaiting-review'});
 return freeze({options,history:history.map(({recordId,topic,...x})=>({...x,npcName:cast.get(x.npcId).name})),commitments});
}
export function gameplayTravelView(s,expected){
 const facts=replayFacts(s,expected),edges=s.locationId===vado?routeEdgesFrom(facts.placeId):[];
 const stock=supplyStock(facts.purchases,facts.sales,facts.provisions),routes=[];
 for(const edge of edges){const route=routeFrom(facts.placeId,edge.connection.id,edge.toId),supplied=hasSupplies(route.requiredSupplies,stock),withinLimit=facts.tick+route.minutes+route.returnMinutes<=MAX;routes.push({...route,available:supplied&&withinLimit,reason:!withinLimit?'time-limit':!supplied?'supplies':null});}
 const inside=facts.placeId===inn,atVilla=facts.placeId===villa,atForest=facts.placeId===forest,forestReturn=atForest?routeFrom(forest,forestTrail.id,villa):null;
 const forestSurvey=atForest?{available:!facts.discoveries.length&&hasSupplies(forestReturn.requiredSupplies,stock)&&facts.tick+60+forestReturn.minutes+forestReturn.returnMinutes<=MAX,minutes:60,discoveryId:'discovery:bosque-cenizas-traces-v1',reason:facts.discoveries.length?'already-recorded':!hasSupplies(forestReturn.requiredSupplies,stock)?'supplies':facts.tick+60+forestReturn.minutes+forestReturn.returnMinutes>MAX?'time-limit':null}:null;
 const interior=s.locationId===vado&&(inside||atVilla||facts.innVisits.length)?{id:inn,name:locations.get(inn).name,parentId:villa,parentName:locations.get(villa).name,inside,firstEnteredAt:facts.innVisits.find(x=>x.kind==='inn-enter-v1')?.arrivedAt??null,history:facts.innVisits.map(x=>({...x})),actionBudget:inside?innBudget(facts.tick):null,action:inside?{kind:'inn-exit-v1',minutes:15,available:MAX-facts.tick>=15}:atVilla?{kind:'inn-enter-v1',minutes:15,available:innOpening(facts.tick)>=30,reason:innOpening(facts.tick)>=30?null:'closed-or-insufficient-time'}:null}:null;
 return freeze({routes,history:facts.journeys.map(x=>({...x})),discoveries:facts.discoveries.map(x=>({...x,observations:x.observations.map(y=>({...y}))})),...(forestSurvey?{forestSurvey}:{}),...(interior?{interior}:{})});
}
// Internal dialogue packet for a currently available individual, never a global player-facing feed.
export function gameplaySocialContext(s,expected,npcId){
 const facts=replayFacts(s,expected);
 if(!present(facts.placeId,facts.tick).some(n=>n.id===npcId))fail('interlocutor no disponible');
 const person=names.get(npcId),relation=relationshipView(facts.continuity,npcId,s.heroId);
 return freeze({npcId,name:cast.get(npcId).name,voice:person.voice,tick:facts.tick,
  relationship:{trust:relation.trust,affinity:relation.affinity,fear:relation.fear,unresolvedHarm:relation.unresolvedHarm,stance:relation.stance},
  knowledge:knownFacts(npcId).map(x=>({...x})),
  dialogueMemory:facts.dialogue.filter(x=>x.npcId===npcId).slice(-12).map(x=>({tick:x.tick,choiceId:x.choiceId})),
  memory:facts.events.filter(x=>x.observerId===npcId).slice(-12).map(x=>({tick:x.tick,kind:x.kind}))});
}
export function gameplayConfirmedWorld(s,expected){
 return worldAt(s,replay(s,expected));
}
function fits(s){return typeof s==='string'&&s.length<=MAX_BYTES&&encoder.encode(s).length<=MAX_BYTES}
async function digest(payload){
 if(!fits(payload)||!globalThis.crypto?.subtle)fail('integridad no disponible');
 return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',encoder.encode(payload))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function encode(s,expected){
 replay(s,expected);const payload=JSON.stringify(s);
 return JSON.stringify({payload,checksum:await digest(payload)});
}
async function decode(raw,expected){
 if(!fits(raw))fail('registro inválido');
 const e=JSON.parse(raw);
 if(!exact(e,['payload','checksum'])||typeof e.payload!=='string'||e.checksum!==await digest(e.payload))fail('integridad inválida');
 const s=JSON.parse(e.payload),facts=replayFacts(s,expected);
 const world=worldAt(s,facts.tick);
 if(facts.purchases.length||facts.sales.length||facts.provisions.length||facts.marketArrivals.length)marketAt(s,expected,world);
 return freeze(s);
}
function bundle(primary,backup){const raw=JSON.stringify({format:'aegiron.gameplay-clock',version:1,primary,backup});if(!fits(raw))fail('tamaño excesivo');return raw;}
function parseSlots(raw){
 if(!fits(raw))fail('contenedor inválido');const x=JSON.parse(raw);
 if(!exact(x,['format','version','primary','backup'])||x.format!=='aegiron.gameplay-clock'||x.version!==1||typeof x.primary!=='string'||!(x.backup===null||typeof x.backup==='string'))fail('contenedor incompatible');return x;
}
function sameAction(a,b){return !!a&&!!b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);}
function prefix(a,b){return a.locationId===b.locationId&&a.revision===b.revision-1&&a.actions.every((x,i)=>sameAction(x,b.actions[i]));}
export async function inspectGameplaySession(raw,expected){
 identity(expected);if(raw===null)return {status:'absent'};
 let x;try{x=parseSlots(raw)}catch{return {status:'unrecoverable'};}
 let p=null,b=null;try{p=await decode(x.primary,expected)}catch{}
 if(x.backup!==null)try{b=await decode(x.backup,expected)}catch{}
 if(p)return {status:'ready',session:p,backupRevision:b&&prefix(b,p)?b.revision:null};
 return b?{status:'recovery',session:b,backupRevision:b.revision}:{status:'unrecoverable'};
}
async function write(storage,before,after){
 try{return await storage.compareAndSwap(before,after)===true?'committed':'conflict'}catch{return 'write-failed'}
}
export async function startGameplaySession(storage,expected,locationId){
 const s=create(expected,locationId);worldAt(s,0);
 const raw=await storage.read();if(raw!==null)return {status:'occupied'};
 const status=await write(storage,raw,bundle(await encode(s,expected),null));return status==='committed'?{status,session:freeze(s)}:{status};
}
export async function commitGameplaySession(storage,expected,a,revision){
 if(!Number.isSafeInteger(revision)||revision<0)fail('revisión inválida');
 const raw=await storage.read(),loaded=await inspectGameplaySession(raw,expected);
 if(loaded.status!=='ready')return {status:loaded.status};
 const s=loaded.session;
 // Validate the exact retry at the original time and never apply it twice.
 if(revision<s.revision){
  const previous={...s,revision,actions:s.actions.slice(0,revision)};
  const facts=replayFacts(previous,expected);actionMinutes(a,facts.placeId,facts.tick,s.locationId,facts.villageActive,facts.supplyStartTick!==null,facts.riskStartTick!==null,facts.merchantStartTick!==null,facts.discoveries.length>0);
  return sameAction(s.actions[revision],a)?{status:'duplicate',session:s}:{status:'conflict'};
 }
 if(revision!==s.revision)return {status:'conflict'};
 // Reservation-only travel is a legacy replay operation, not a new command.
 if(a?.kind==='travel')fail('viaje histórico no autorizado para nuevas acciones');
 const {tick,placeId,villageActive,supplyStartTick,riskStartTick,merchantStartTick,discoveries}=replayFacts(s,expected),minutes=actionMinutes(a,placeId,tick,s.locationId,villageActive,supplyStartTick!==null,riskStartTick!==null,merchantStartTick!==null,discoveries.length>0);
 if(tick+minutes>MAX)return {status:'limit'};
 const n={...s,revision:revision+1,actions:[...s.actions,copy(a)]};
 // Validate the full derived world before committing the clock or journal.
 const world=worldAt(n,tick+minutes);
 if(n.actions.some(x=>x.kind==='market-buy'||x.kind==='market-sell'||x.kind==='travel-funded'||x.kind==='market-access'))marketAt(n,expected,world);
 const status=await write(storage,raw,bundle(await encode(n,expected),parseSlots(raw).primary));
 return status==='committed'?{status,session:freeze(n)}:{status};
}
export async function recoverGameplaySession(storage,expected,revision,confirmedRaw){
 if(!Number.isSafeInteger(revision)||revision<0||typeof confirmedRaw!=='string')fail('confirmación requerida');
 const raw=await storage.read();if(raw!==confirmedRaw)return {status:'conflict'};
 const loaded=await inspectGameplaySession(raw,expected);
 if(loaded.status!=='recovery')return {status:loaded.status==='ready'?'not-required':loaded.status};
 if(loaded.backupRevision!==revision)return {status:'conflict'};
 const status=await write(storage,raw,bundle(parseSlots(raw).backup,null));
 return status==='committed'?{status,session:loaded.session}:{status};
}

// Transfer only a verified, ready journal. A damaged backup is never propagated as valid.
export async function exportGameplaySession(raw,expected){
 const r=await inspectGameplaySession(raw,expected);
 if(r.status!=='ready')return {status:r.status};
 const slots=parseSlots(raw);
 return {status:'ready',raw:bundle(slots.primary,r.backupRevision===null?null:slots.backup),revision:r.session.revision};
}
export async function importGameplaySession(storage,expected,raw,locationId){
 const r=await inspectGameplaySession(raw,expected);
 if(r.status!=='ready'||r.session.locationId!==locationId)return {status:'rejected'};
 const exported=await exportGameplaySession(raw,expected);
 if(exported.status!=='ready')return {status:'rejected'};
 if(await storage.read()!==null)return {status:'occupied'};
 return {status:await write(storage,null,exported.raw)};
}
