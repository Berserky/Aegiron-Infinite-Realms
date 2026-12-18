// W08.5.19a: versioned canonical hero/encounter policies. Derived only from the
// existing gameplay journal; no independent save, clock, wallet or pilot state.
import {castCanon} from './world-cast.mjs';
import {draft,classes,backgrounds,recommend,makeCharacter} from './creator.mjs';
import {abilities,skills,checkAbility,damageCharacter,attackRoll,mod,proficiency} from './engine.mjs';
import {plannedRoutine} from './character-life.mjs';

const placeId='place:vado-albor',encounterId='encounter:albor-riverbank-v1';
if(!castCanon.locations.some(p=>p.id===placeId)||!castCanon.facts.some(f=>f.id==='fact:crecida'&&f.subjectIds.includes(placeId)))throw Error('Ribera de Albor incompatible con el canon');
const species=castCanon.species.map(({id,name})=>Object.freeze({id,name}));
export const heroCreation=Object.freeze({species:Object.freeze(species),classes:Object.freeze(Object.keys(classes)),backgrounds:Object.freeze([...backgrounds])});
const exact=(o,keys)=>!!o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const fail=()=>{throw Error('Aventura: acción no autorizada o repetida')};
const policies=Object.freeze({
 'albor-survey-v1':Object.freeze({label:'Leer las huellas del agua desde terreno firme',skill:'Percepción',dc:12}),
 'albor-cross-v1':Object.freeze({label:'Trepar por la piedra antes de que ceda',skill:'Atletismo',dc:14}),
 'albor-withdraw-v1':Object.freeze({label:'Abandonar la ribera y volver a terreno seguro'})
});
export function validCanonicalHero(a){
 return exact(a,['kind','name','speciesId','className','background'])&&a.kind==='hero-create-v1'&&typeof a.name==='string'&&a.name===a.name.trim()&&a.name.length>=1&&a.name.length<=60&&!/[\u0000-\u001f\u007f]/.test(a.name)&&species.some(s=>s.id===a.speciesId)&&typeof a.className==='string'&&Object.hasOwn(classes,a.className)&&typeof a.background==='string'&&backgrounds.includes(a.background);
}
// Candidate encounter, not a change of global NPC identity, canon or equipment.
const duelPlace='place:valdoria-villa',duelId='encounter:sira-duel-v1',siraId='npc:sira',maxRounds=6;
const sira=castCanon.characters.find(n=>n.id===siraId&&n.homeId===duelPlace);
if(!sira)throw Error('Adversaria de Villa incompatible con el canon');
const duelPolicy=Object.freeze({
 'sira-duel-start-v1':Object.freeze({label:'Aceptar el desafío de práctica',minutes:15}),
 'sira-duel-decline-v1':Object.freeze({label:'Declinar el desafío sin combatir',minutes:15}),
 'sira-duel-force-v1':Object.freeze({label:'Golpe firme · Fuerza, d6',minutes:15}),
 'sira-duel-agile-v1':Object.freeze({label:'Golpe ágil · Destreza, d4, +2 defensa',minutes:15}),
 'sira-duel-guard-v1':Object.freeze({label:'Cubrirse · +4 defensa, preparar próximo golpe',minutes:15}),
 'sira-duel-yield-v1':Object.freeze({label:'Rendirse y terminar el duelo',minutes:15}),
 'sira-duel-recover-v1':Object.freeze({label:'Recobrar el sentido · 1 hora, 1 PG',minutes:60})
});
const duelOption=kind=>({kind,...duelPolicy[kind]});
const emptyDuel=()=>({status:'pending',opponentHp:12,maxOpponentHp:12,round:0,focus:false,lastStrike:null,history:[],recovered:false});
export function isAdventureAction(kind){return kind==='hero-create-v1'||Object.hasOwn(policies,kind)||Object.hasOwn(duelPolicy,kind)}
export function exclusiveAdventure(state){return state.duel.status==='active'||(state.duel.status==='defeated'&&!state.duel.recovered)}
function duelOptions(state,current,remaining,tick){
 const d=state.duel,h=state.hero;
 if(!h||current!==duelPlace)return [];
 if(d.status==='active')return remaining>=15?['sira-duel-force-v1','sira-duel-agile-v1','sira-duel-guard-v1','sira-duel-yield-v1'].map(duelOption):[];
 if(d.status==='defeated'&&!d.recovered)return remaining>=60?[duelOption('sira-duel-recover-v1')]:[];
 if(d.status!=='pending'||h.hp<=0)return [];
 const minute=tick%1440,slot=plannedRoutine(siraId,minute);
 if(slot.placeId!==duelPlace||slot.availability!=='open')return [];
 // Reserve the complete contest within her existing appointment window and
 // one recovery hour within the candidate horizon; no midnight/clock exploit.
 const options=remaining>=15&&slot.to-minute>=15?[duelOption('sira-duel-decline-v1')]:[];
 if(remaining>=15*(1+maxRounds)+60&&slot.to-minute>=15*(1+maxRounds))options.unshift(duelOption('sira-duel-start-v1'));
 return options;
}
// Independently versioned sequence per round and participant. Changing the
// action does not select another d20; only bonus, defense or damage die change.
// No use of clock, user input or random calls during replay.
function duelRng(identity,round,actor){
 let index=0;
 return sides=>{
  let h=2166136261;
  for(const c of JSON.stringify([identity.campaignId,identity.heroId,duelId,round,actor,index++,sides]))h=Math.imul(h^c.charCodeAt(0),16777619);
  const limit=Math.floor(4294967296/sides)*sides;
  for(let n=0;;n++){
   let x=(h+Math.imul(n+1,0x9e3779b9))|0;
   x=Math.imul(x^(x>>>16),0x85ebca6b);x=Math.imul(x^(x>>>13),0xc2b2ae35);x=(x^(x>>>16))>>>0;
   if(x<limit)return x%sides+1;
  }
 };
}
function strikeRecord(r,ac,applied){return {natural:r.r.values[0],bonus:r.r.bonus,total:r.r.total,defense:ac,hit:r.hit,critical:r.critical,damageDice:r.damage?.values??[],damageBonus:r.damage?.bonus??0,damage:applied}}
function advanceDuel(state,kind,identity,tick){
 const d=state.duel,h=state.hero;
 const note=(text,extra={})=>d.history.push({tick,kind,text,...extra});
 if(kind==='sira-duel-decline-v1'){d.status='declined';note('Sira acepta tu negativa y continúa con su agenda.');return}
 if(kind==='sira-duel-start-v1'){d.status='active';note('Sira acepta un duelo con armas de práctica: seis rondas como máximo. Si alguien cae o se rinde, se detiene.');return}
 if(kind==='sira-duel-yield-v1'){d.status='yielded';d.focus=false;note('Bajas el arma. Sira detiene el duelo; ambos conservan sus heridas.');return}
 if(kind==='sira-duel-recover-v1'){h.hp=1;d.recovered=true;note('Tras recibir auxilio y recobrar el sentido, puedes continuar con 1 PG. La derrota permanece registrada.');return}
 d.round++;
 const strength=kind==='sira-duel-force-v1',agile=kind==='sira-duel-agile-v1',guard=kind==='sira-duel-guard-v1';
 const stat=strength?'STR':'DEX',defense=h.ac+(guard?4:agile?2:0);
 let player=null,opponent=null;
 // Sira adapts to a repeated strike. Switching or guarding breaks the pattern.
 const opponentDefense=13+(d.lastStrike===kind&&!guard?2:0);
 if(!guard){
  const r=attackRoll(mod(h.abilities[stat])+proficiency(h.level)+(d.focus?2:0),opponentDefense,strength?6:4,mod(h.abilities[stat]),duelRng(identity,d.round,'hero'));
  const applied=Math.min(d.opponentHp,r.total);d.opponentHp-=applied;player=strikeRecord(r,opponentDefense,applied);
 }
 d.focus=guard;d.lastStrike=guard?null:kind;
 if(d.opponentHp===0){d.status='won';d.focus=false;note('Sira reconoce tu victoria y da por terminado el duelo sin heridas mortales.',{round:d.round,player,opponent,heroHp:h.hp,opponentHp:d.opponentHp});return}
 const r=attackRoll(3,defense,4,1,duelRng(identity,d.round,'sira'));
 const before=h.hp;damageCharacter(h,r.total);opponent=strikeRecord(r,defense,before-h.hp);
 if(h.hp===0)d.status='defeated';
 else if(d.round===maxRounds)d.status='draw';
 if(d.status!=='active')d.focus=false;
 note(d.status==='defeated'?'Caes derrotado. Sira detiene el combate y solicita auxilio.':d.status==='draw'?'Se cumple el límite acordado. Sira termina el duelo sin vencedor.':guard?'Te cubres y preparas un contraataque. Sira intenta superar tu defensa.':'Intercambiáis golpes. El duelo continúa.',{round:d.round,player,opponent,heroHp:h.hp,opponentHp:d.opponentHp});
}
export function adventureMinutes(a){
 if(a.kind==='hero-create-v1'?validCanonicalHero(a):Object.hasOwn(policies,a.kind)&&exact(a,['kind']))return 15;
 if(Object.hasOwn(duelPolicy,a.kind)&&exact(a,['kind']))return duelPolicy[a.kind].minutes;
 fail();
}
export function emptyAdventure(){return {hero:null,status:'unresolved',attempts:[],history:[],duel:emptyDuel()}}
function createHero(a){
 const d={...draft(),name:a.name,species:species.find(s=>s.id===a.speciesId).name,className:a.className,background:a.background,stats:recommend(a.className)};
 const ch=makeCharacter(d);
 // Existing standard-array creation and engine rules; no pilot gold, inventory,
 // spell list, location or mutable campaign. The W07 ledger remains sole wallet.
 return {name:ch.name,speciesId:a.speciesId,species:ch.species,className:ch.className,background:ch.background,level:ch.level,hp:ch.hp,maxHp:ch.maxHp,tempHp:ch.tempHp,ac:ch.ac,abilities:ch.abilities,skills:ch.skills,saves:ch.saves};
}
// Fixed versioned deterministic d20 per campaign/hero/encounter/intent. The
// caller never supplies a die or result; retries, recovery and replay use the
// same roll. This is game reproducibility, not cryptographic anti-cheat.
function die(identity,kind){
 let h=2166136261;
 for(const c of JSON.stringify([identity.campaignId,identity.heroId,encounterId,kind]))h=Math.imul(h^c.charCodeAt(0),16777619);
 // Avalanche and reject the tiny modulo-bias tail.
 for(let n=0;;n++){
  let x=(h+Math.imul(n+1,0x9e3779b9))|0;
  x=Math.imul(x^(x>>>16),0x85ebca6b);x=Math.imul(x^(x>>>13),0xc2b2ae35);x=(x^(x>>>16))>>>0;
  if(x<4294967280)return x%20+1;
 }
}
export function adventureOptions(state,origin,current,remaining,tick){
 if(origin!==placeId||remaining<15)return [];
 if(!state.hero)return [{kind:'hero-create-v1',label:'Preparar ficha de aventurero',minutes:15}];
 const duels=duelOptions(state,current,remaining,tick);
 if(exclusiveAdventure(state))return duels;
 const river=current===placeId&&state.status==='unresolved'&&state.hero.hp>0?Object.entries(policies).filter(([kind])=>!state.attempts.includes(kind)).map(([kind,p])=>({kind,...p,minutes:15})):[];
 return [...river,...duels];
}
export function advanceAdventure(state,a,identity,origin,current,tick,remainingBefore){
 const minutes=adventureMinutes(a);
 if(!adventureOptions(state,origin,current,remainingBefore,tick-minutes).some(o=>o.kind===a.kind))fail();
 if(Object.hasOwn(duelPolicy,a.kind)){advanceDuel(state,a.kind,identity,tick);return}
 if(a.kind==='hero-create-v1'){state.hero=createHero(a);return}
 const p=policies[a.kind];state.attempts.push(a.kind);
 if(a.kind==='albor-withdraw-v1'){
  state.status='withdrawn';state.history.push({tick,kind:a.kind,text:'Te retiras de la ribera. El peligro queda sin investigar.',check:null,damage:0});return;
 }
 const h=state.hero,check=checkAbility(h.abilities[skills[p.skill]],h.level,h.skills.includes(p.skill),p.dc,()=>die(identity,a.kind));
 const damage=a.kind==='albor-cross-v1'&&!check.success?2:0;
 if(damage)damageCharacter(h,damage);
 let text;
 if(check.success){state.status='resolved';text=a.kind==='albor-survey-v1'?'Lees las marcas de erosión y descubres una salida segura entre las piedras.':'Alcanzas terreno firme por la piedra antes de que se desprenda.'}
 else if(a.kind==='albor-survey-v1')text='La corriente borra las huellas. No distingues una salida segura; puedes arriesgarte a trepar o retirarte.';
 else{state.status='injured';text='La piedra cede. Te golpeas contra la orilla y consigues salir con heridas; no logras explorar el tramo.'}
 state.history.push({tick,kind:a.kind,text,check:{skill:p.skill,natural:check.values[0],bonus:check.bonus,total:check.total,dc:p.dc,success:check.success},damage});
}
export function adventureView(state,origin,current,remaining,tick){
 return {hero:state.hero,creation:state.hero?null:heroCreation,abilityLabels:{...abilities},encounter:state.hero?{id:encounterId,placeId,title:'La ribera del Albor',description:'El agua oscura golpea un tramo de piedra desprendida. Las marcas de erosión dejan entrever un paso, pero un mal apoyo puede hacerte caer. Puedes observar desde terreno firme, trepar o marcharte.',status:state.status,history:state.history}:null,duel:state.hero&&(current===duelPlace||state.duel.status!=='pending')?{id:duelId,placeId:duelPlace,opponentId:siraId,name:sira.name,description:'La escolta Sira Neral está dispuesta a medir tu técnica durante su horario de atención. Armas de práctica, sin apuesta ni obligación. Hasta seis rondas; puede haber heridas, pero se detendrá ante una caída o rendición.',maxRounds, ...state.duel}:null,exclusive:exclusiveAdventure(state),options:adventureOptions(state,origin,current,remaining,tick)};
}
