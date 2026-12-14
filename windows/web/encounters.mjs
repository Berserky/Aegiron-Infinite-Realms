// True Encounters: persistent, engine-owned objects and bounded dialogue objectives.
import {gradeOf,fullSuccess,gradeLabels} from './roleplay.mjs';
import {fixedEnemy,characterLaw} from './story.mjs';
const arr=x=>Array.isArray(x)?x:[];
const norm=x=>String(x??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
const site=(g,id)=>g.places.find(p=>p.id===id);
const person=(g,id)=>g.npcs.find(n=>n.id===id);
const present=(g,n)=>n&&n.location===g.current&&n.profile?.hp>0&&!fixedEnemy(g,n);
const turn=g=>g.society?.clock||0;
const methods={force:'Atletismo',pick:'Juego de manos',persuade:'Persuasión',deceive:'Engaño',threaten:'Intimidación'};
const chapterId=g=>g.story?.chapter||0;
export function encounters(g){
 if(g.encounters?.version!==1)g.encounters={version:1,gates:[],talks:[],events:[]};
 const s=g.encounters,a=g.story;
 if(a&&!s.gates.some(x=>x.chapter===a.chapter)){
  const target=site(g,a.objective);
  if(target){s.gates.push({id:'gate-'+a.chapter,chapter:a.chapter,dest:target.id,opened:!!target.visited||a.completed,inspected:false,methods:[],outcome:target.visited?'existing':''});
   const witness=person(g,'arc'+a.chapter+'-n1')||g.npcs.find(n=>a.cast.some(x=>x.id===n.id)&&!fixedEnemy(g,n));
   if(witness)s.talks.push({id:'witness-'+a.chapter,chapter:a.chapter,npc:witness.id,state:'new',methods:[],evidence:false,testimony:false});
  }
 }return s;
}
const gateFor=(g,id)=>encounters(g).gates.find(x=>x.id===id);
const talkFor=(g,id)=>encounters(g).talks.find(x=>x.id===id);
const near=(g,x)=>g.current!==x.dest&&site(g,g.current)?.links.includes(x.dest);
const activeGates=g=>encounters(g).gates.filter(x=>near(g,x)&&!x.opened);
const activeTalks=g=>encounters(g).talks.filter(x=>present(g,person(g,x.npc))&&!x.testimony);
function add(g,text){const s=encounters(g);s.events.push({turn:turn(g),text});s.events=s.events.slice(-80);return text;}
function gateName(g,x){return 'acceso a '+site(g,x.dest).name;}
export function routeBarrier(g,dest){return encounters(g).gates.find(x=>x.dest===dest&&!x.opened&&near(g,x))||null;}
export function gateMessage(g,x){return 'El '+gateName(g,x)+' está cerrado por una tranca. Examínalo o elige cómo abrirlo antes de viajar.';}
function witnessFor(g,x){return encounters(g).talks.find(t=>t.chapter===x.chapter);}
function actionFor(g,x,method){if(method==='inspect')return 'Examino '+gateName(g,x);if(method==='force')return 'Fuerzo '+gateName(g,x);if(method==='pick')return 'Manipulo la cerradura del '+gateName(g,x);if(method==='bypass')return 'Desmonto la tranca del '+gateName(g,x);if(method==='testimony')return 'Aplico el testimonio al '+gateName(g,x);const name=person(g,x.npc).name;return ({ask:'Pregunto a '+name+' por el acceso',show:'Muestro a '+name+' las pruebas del acceso',persuade:'Persuado a '+name+' para obtener testimonio',deceive:'Engaño a '+name+' para obtener testimonio',threaten:'Intimido a '+name+' para obtener testimonio'})[method];}
export function encounterOptions(c,npcId=null){
 const g=c.living;if(!g||!g.story)return [];const out=[];
 if(!npcId)for(const x of activeGates(g)){
  const options=[...(!x.inspected?['inspect']:[]),'force','pick',...(witnessFor(g,x)?.testimony?['testimony']:[]),...(x.methods.length>=2?['bypass']:[])];
  for(const method of options)if(!x.methods.includes(method))out.push({kind:'action',label:({inspect:'Examinar acceso',force:'Forzar tranca · d20',pick:'Manipular cerradura · d20',testimony:'Usar testimonio',bypass:'Desmontar tranca · 3 turnos'})[method]+' — '+site(g,x.dest).name,action:actionFor(g,x,method)});
 }
 for(const x of activeTalks(g).filter(t=>!npcId||t.npc===npcId)){
  const gate=encounters(g).gates.find(q=>q.chapter===x.chapter);
  const options=x.state==='new'?['ask']:x.state==='closed'?[]:['persuade','deceive','threaten'];
  if(gate?.inspected&&!x.evidence)options.push('show');
  for(const method of options)if(!x.methods.includes(method))out.push({kind:'action',label:({ask:'Preguntar por el acceso',show:'Mostrar lo descubierto',persuade:'Solicitar testimonio · d20',deceive:'Engañar para obtener testimonio · d20',threaten:'Exigir testimonio · d20'})[method]+(!npcId?' — '+person(g,x.npc).name:''),action:actionFor(g,x,method)});
 }return out;
}
export function matchEncounter(g,value){
 const t=norm(value);if(/[?;]/.test(value)||/^(no |si |quizas )/.test(t)||/\b(luego|despues)\b/.test(t))return null;
 for(const x of encounters(g).gates.filter(x=>near(g,x)))for(const m of ['inspect','force','pick','testimony','bypass'])if(t===norm(actionFor(g,x,m)))return {id:x.id,method:m,type:'gate'};
 for(const x of encounters(g).talks.filter(x=>present(g,person(g,x.npc))))for(const m of ['ask','show','persuade','deceive','threaten'])if(t===norm(actionFor(g,x,m)))return {id:x.id,method:m,type:'talk'};
 const gates=activeGates(g);if(gates.length===1){
  const x=gates[0],name=norm(site(g,x.dest).name),ref=t.includes(name)||/\b(puerta|tranca|cerradura|acceso)\b/.test(t);
  if(ref){const m=/^(?:quiero |intento )?(?:examino|examinar|inspecciono|investigo|observo)\b/.test(t)?'inspect':/^(?:quiero |intento )?(?:fuerzo|forzar|rompo|derribo|empujo)\b/.test(t)?'force':/^(?:quiero |intento )?(?:manipulo|abro|ganzuo|fuerza la cerradura)\b/.test(t)?'pick':null;if(m)return {id:x.id,method:m,type:'gate'};}
 }
 for(const x of activeTalks(g)){const n=person(g,x.npc);if(!t.includes(norm(n.name))||!/\b(acceso|testimonio|tranca|cerradura|entrada)\b/.test(t))continue;
  const m=/^(?:quiero |intento )?(?:pregunto|preguntar|hablo)\b/.test(t)?'ask':/^(?:quiero |intento )?(?:persuado|persuadir|convenzo|convencer)\b/.test(t)?'persuade':/^(?:quiero |intento )?(?:engano|mentir|miento)\b/.test(t)?'deceive':/^(?:quiero |intento )?(?:intimido|amenazo)\b/.test(t)?'threaten':/^(?:quiero |intento )?muestro\b/.test(t)?'show':null;if(m)return {id:x.id,method:m,type:'talk'};
 }return null;
}
function check(g,d){
 const x=d.type==='gate'?gateFor(g,d.id):talkFor(g,d.id);
 if(!x)throw Error('El objetivo no existe.');
 if(d.type==='gate'){
  if(!near(g,x)||x.opened)throw Error('El acceso no está disponible.');
  if(x.methods.includes(d.method))throw Error('Ya intentaste ese método en esta tranca.');
  if(!['force','pick'].includes(d.method))throw Error('Método de acceso inválido.');
  return {skill:methods[d.method],dc:x.inspected?10:15};
 }
 const n=person(g,x.npc);if(!present(g,n)||x.testimony||x.state!=='open'||x.methods.includes(d.method))throw Error('El interlocutor no acepta ese intento. Pregunta primero o presenta pruebas.');
 if(!['persuade','deceive','threaten'].includes(d.method))throw Error('Intención social inválida.');
 const posture=characterLaw(g,n)?.posture,dc=x.evidence?10:posture==='wary'||n.bond?.trust<=-20?20:15;
 return {skill:methods[d.method],dc,targetId:n.id};
}
export function encounterIntent(c,value){
 const g=c.living;if(!g?.story)return null;const d=matchEncounter(g,value);if(!d)return null;
 const x=d.type==='gate'?gateFor(g,d.id):talkFor(g,d.id);
 if(d.type==='gate'){
  if(x.opened)return {noAdvance:true,text:'El acceso ya está abierto.'};
  if(d.method==='inspect'){if(x.inspected)return {noAdvance:true,text:'Ya conoces la tranca y su mecanismo.'};x.inspected=true;return {text:add(g,'Examinas el '+gateName(g,x)+'. La tranca tiene un pasador accesible: ahora conoces su mecanismo. Puedes usar esta observación al negociar.'),turns:1};}
  if(d.method==='testimony'||d.method==='bypass'){
   if(d.method==='testimony'&&!witnessFor(g,x)?.testimony||d.method==='bypass'&&x.methods.length<2)throw Error('Aún no cumples los requisitos para ese método.');
   x.opened=true;x.outcome=d.method;return {text:add(g,'Abres el '+gateName(g,x)+'. '+(d.method==='testimony'?'El testimonio te indica cómo liberar el pasador.':'Desmontas lentamente la tranca; el mundo gana tiempo.')+' La ruta queda abierta.'),turns:d.method==='bypass'?3:1};
  }
 }else{
  const n=person(g,x.npc),gate=encounters(g).gates.find(q=>q.chapter===x.chapter);
  if(x.testimony)return {noAdvance:true,text:'Ya has registrado el testimonio de '+n.name+'.'};
  if(d.method==='ask'){if(x.state!=='new')return {noAdvance:true,text:n.name+' ya ha expuesto sus condiciones. No obtendrás más repitiendo la pregunta.'};x.state='open';return {text:add(g,n.name+' conoce el mecanismo del acceso, pero no quiere comprometerse sin garantías. Puedes solicitar su testimonio, o presentar una observación real de la tranca.'),turns:1};}
  if(d.method==='show'){if(!gate?.inspected||x.evidence)throw Error('No tienes una observación nueva del acceso que mostrar.');x.evidence=true;x.state='open';return {text:add(g,n.name+' reconoce el mecanismo que describes. Acepta escuchar una nueva petición, sin prometer colaboración.'),turns:1};}
 }
 const q=check(g,d);return {directive:{kind:'check',skill:q.skill,dc:q.dc,encounter:d},text:'El objetivo de la prueba está fijado. '+(d.type==='gate'?'Abrir el acceso.':'Obtener el testimonio de '+person(g,x.npc).name+'.')};
}
export function validateEncounter(c,p){try{const q=check(c.living,p.encounter);return q.skill===p.skill&&q.dc===p.dc&&(q.targetId||'')===(p.targetId||'');}catch{return false;}}
export function resolveEncounter(c,p,total){
 if(!validateEncounter(c,p))throw Error('El encuentro cambió o ya fue resuelto.');
 const g=c.living,d=p.encounter,x=d.type==='gate'?gateFor(g,d.id):talkFor(g,d.id),grade=gradeOf(total,p.dc),success=fullSuccess(grade);
 x.methods.push(d.method);let text,xp=0,key=null,extraTurns=grade==='criticalFailure'?1:0;
 if(d.type==='gate'){
  if(success){x.opened=true;x.outcome=d.method;xp=35;key='encounter:'+x.id;text='La tranca cede. El '+gateName(g,x)+' queda abierto de forma permanente.';}
  else{if(grade==='partial')x.inspected=true;text=grade==='partial'?'El mecanismo queda expuesto, pero el acceso continúa cerrado.':'La tranca resiste. No puedes repetir ese método.';if(x.methods.length>=2)text+=' Puedes desmontarla lentamente en tres turnos.';}
 }else{
  const n=person(g,x.npc);
  if(success){x.testimony=true;x.state='resolved';xp=25;key='encounter:'+x.id;text=n.name+' confirma cómo liberar el pasador de la tranca. Registras su testimonio; no se convierte en aliado ni te entrega otros bienes.';}
  else{x.state=x.methods.length>=2?'closed':'open';text=grade==='partial'?n.name+' vacila, pero aún no te confía el mecanismo.':n.name+' se niega a compartirlo.';if(x.state==='closed')text+=' Da la conversación por terminada; solo una observación nueva puede reabrirla.';}
 }
 const notes=[gradeLabels[grade]+' · CD '+p.dc+'.',add(g,text)];if(extraTurns)notes.push('Complicación: pierdes un turno adicional.');return {grade,success,notes,xp,rewardKey:key,extraTurns};
}
export function restoreEncounters(g,input){const x=input?.encounters;delete g.encounters;g.encounters={version:1,gates:[],talks:[],events:[]};const s=g.encounters;if(x?.version===1){
 for(const a of arr(x.gates).slice(0,30)){if(!Number.isInteger(a?.chapter)||a.chapter<1||a.chapter>30||a.id!=='gate-'+a.chapter||!site(g,a.dest)||s.gates.some(q=>q.id===a.id))continue;s.gates.push({id:a.id,chapter:a.chapter,dest:a.dest,opened:a.opened===true,inspected:a.inspected===true,methods:[...new Set(arr(a.methods).filter(k=>['force','pick'].includes(k)))],outcome:String(a.outcome||'').slice(0,30)});}
 for(const a of arr(x.talks).slice(0,30)){if(!Number.isInteger(a?.chapter)||a.id!=='witness-'+a.chapter||!person(g,a.npc)||!s.gates.some(q=>q.chapter===a.chapter)||s.talks.some(q=>q.id===a.id))continue;s.talks.push({id:a.id,chapter:a.chapter,npc:a.npc,state:['new','open','closed','resolved'].includes(a.state)?a.state:'new',methods:[...new Set(arr(a.methods).filter(k=>['persuade','deceive','threaten'].includes(k)))],evidence:a.evidence===true,testimony:a.testimony===true});}
 s.events=arr(x.events).slice(-80).filter(a=>typeof a?.text==='string').map(a=>({turn:Number.isInteger(a.turn)?a.turn:0,text:a.text.slice(0,300)}));
 }return encounters(g);}
export function encounterContext(g){const s=encounters(g);return {barriers:activeGates(g).map(x=>({destination:site(g,x.dest).name,inspected:x.inspected,attempts:x.methods})),dialogues:activeTalks(g).map(x=>({name:person(g,x.npc).name,state:x.state,evidence:x.evidence})),recent:s.events.slice(-2).map(x=>x.text)};}
export function encounterArchive(g){const s=encounters(g);return s.events.slice(-8);}
