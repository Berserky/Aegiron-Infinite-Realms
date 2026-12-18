// W08.5.19a: versioned canonical hero/encounter policies. Derived only from the
// existing gameplay journal; no independent save, clock, wallet or pilot state.
import {castCanon} from './world-cast.mjs';
import {draft,classes,backgrounds,recommend,makeCharacter} from './creator.mjs';
import {abilities,skills,checkAbility,damageCharacter} from './engine.mjs';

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
export function isAdventureAction(kind){return kind==='hero-create-v1'||Object.hasOwn(policies,kind)}
export function adventureMinutes(a){
 if(a.kind==='hero-create-v1'?validCanonicalHero(a):Object.hasOwn(policies,a.kind)&&exact(a,['kind']))return 15;
 fail();
}
export function emptyAdventure(){return {hero:null,status:'unresolved',attempts:[],history:[]}}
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
export function adventureOptions(state,origin,current,remaining){
 if(origin!==placeId||remaining<15)return [];
 if(!state.hero)return [{kind:'hero-create-v1',label:'Preparar ficha de aventurero',minutes:15}];
 if(current!==placeId||state.status!=='unresolved')return [];
 return Object.entries(policies).filter(([kind])=>!state.attempts.includes(kind)).map(([kind,p])=>({kind,...p,minutes:15}));
}
export function advanceAdventure(state,a,identity,origin,current,tick){
 adventureMinutes(a);
 if(!adventureOptions(state,origin,current,15).some(o=>o.kind===a.kind))fail();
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
export function adventureView(state,origin,current,remaining){
 return {hero:state.hero,creation:state.hero?null:heroCreation,abilityLabels:{...abilities},encounter:state.hero?{id:encounterId,placeId,title:'La ribera del Albor',description:'El agua oscura golpea un tramo de piedra desprendida. Las marcas de erosión dejan entrever un paso, pero un mal apoyo puede hacerte caer. Puedes observar desde terreno firme, trepar o marcharte.',status:state.status,history:state.history}:null,options:adventureOptions(state,origin,current,remaining)};
}
