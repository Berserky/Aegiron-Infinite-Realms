// Chronicle Director: validated campaign blueprints, bounded dispositions, mandatory danger and categorized intents.
// Authoritative state is local. AI may propose a blueprint, never edit a committed map or resolve a roll.
const arr=v=>Array.isArray(v)?v:[];
const clean=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
const norm=v=>clean(v,1200).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
const roles=['civilian','merchant','traveler','guard','mercenary','outlaw','scholar'];
const postures=['reserved','wary','friendly','hostile','fanatic'];
const kinds=['settlement','road','dungeon'];
const beasts=['bandido','lobo','esqueleto','goblin','arana','espectro']; // level-one starter encounters use the existing bestiary.
const get=(g,id)=>g.places.find(p=>p.id===id);
const npc=(g,id)=>g.npcs.find(n=>n.id===id);
const err=()=>{throw Error('El plan de campaña no cumple el formato o sus conexiones. Reintenta la preparación.');};
const required=(v,n)=>{const t=clean(v,n);if(!t)err();return t;};
export function blueprint(raw,existing=null){
 let x;try{x=typeof raw==='string'?JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'')):raw;}catch{err();}
 if(!x||!Array.isArray(x.places)||x.places.length!==4||!Array.isArray(x.people)||x.people.length!==4)err();
 const places=x.places.map((p,i)=>{if(p?.id!=='p'+i||!kinds.includes(p.kind)||!Array.isArray(p.links)||p.links.some(k=>!/^p[0-3]$/.test(k)||k===p.id))err();if(p.threat!==undefined&&p.threat!==null&&!beasts.includes(p.threat))err();return {id:p.id,name:required(p.name,80),description:required(p.description,200),kind:p.kind,links:[...new Set(p.links)],threat:p.threat||null};});
 if(places[0].kind!=='settlement'||places[0].threat||places[3].threat||places[3].kind!=='dungeon'||!places.slice(1,3).some(p=>p.threat))err();
 if(new Set(places.map(p=>norm(p.name))).size!==4||places.some(p=>existing?.places.some(q=>norm(q.name)===norm(p.name))))err();
 for(const p of places)for(const k of p.links){const q=places.find(v=>v.id===k);if(!q.links.includes(p.id))q.links.push(p.id);}
 const reached=new Set(['p0']);for(let i=0;i<4;i++)for(const p of places)if(reached.has(p.id))for(const k of p.links)reached.add(k);if(reached.size!==4)err();
 const people=x.people.map((n,i)=>{if(n?.id!=='n'+i||!places.some(p=>p.id===n.place)||!roles.includes(n.role)||!postures.includes(n.posture))err();return {id:n.id,name:required(n.name,60),place:n.place,role:n.role,posture:n.posture,description:required(n.description,150),personality:required(n.personality,90),goal:required(n.goal,120),boundary:required(n.boundary,100)};});
 if(new Set(people.map(n=>norm(n.name))).size!==4||people.some(n=>existing?.npcs.some(q=>norm(q.name)===norm(n.name))))err();
 if(people[3].posture!=='fanatic'||people[3].place!=='p3'||!['outlaw','mercenary','guard','scholar'].includes(people[3].role)||people.slice(0,3).some(n=>['hostile','fanatic'].includes(n.posture)&&n.place==='p0')||!people.slice(0,3).some(n=>n.place==='p0'&&n.posture==='wary')||!people.some(n=>n.place==='p0'&&n.role==='merchant'))err();
 return {title:required(x.title,90),realm:required(x.realm,70),conflict:required(x.conflict,180),opening:required(x.opening,850),places,people};
}
const bondFor={reserved:{trust:-10,affinity:-5},wary:{trust:-25,affinity:-10},friendly:{trust:5,affinity:5},hostile:{trust:-55,affinity:-50},fanatic:{trust:-80,affinity:-70}};
export function storyRequest(c,continuation=false){const g=c.living,s=g?.story;return JSON.stringify({protocol:'campaign-blueprint-v1',mode:continuation?'continuation':'new',seed:clean(c.origin?.seed,80)+'-'+crypto.randomUUID(),hero:{name:c.character.name,className:c.character.className,background:c.character.background,notes:clean(c.character.notes,450)},prior:continuation?{title:s.title,conflict:s.conflict,history:s.history.slice(-4),lastEvents:arr(c.journal).slice(-8).map(x=>clean(x.text,160)),knownPlaces:g.places.slice(-25).map(p=>p.name),knownPeople:g.npcs.slice(-25).map(n=>n.name),location:get(g,g.current)?.name}:null});}
export function installBlueprint(c,b,continuation=false){
 const old=c.living,prior=continuation?old?.story:null;if(continuation&&(!prior?.completed||old.places.length>146||old.npcs.length>246||prior.chapter>=30))err();
 const prefix='arc'+(prior?prior.chapter+1:1)+'-',map=k=>prefix+k,from=old?.current;
 const places=b.places.map(p=>({id:map(p.id),name:p.name,description:p.description,visited:!continuation&&p.id==='p0',links:p.links.map(map)})),people=b.people.map(n=>({id:map(n.id),name:n.name,description:n.description,location:map(n.place),goal:n.goal,profile:{role:n.role},relationship:'Desconocido'}));
 const cast=b.people.map(n=>({id:map(n.id),posture:n.posture,personality:n.personality,goal:n.goal,boundary:n.boundary}));
 const threats=b.places.filter(p=>p.threat).map(p=>({place:map(p.id),enemy:p.threat,cleared:false}));
 const history=prior?[...prior.history,{chapter:prior.chapter,title:prior.title,conflict:prior.conflict,outcome:'Antagonista derrotado y pruebas confirmadas',villain:npc(old,prior.villain)?.name||'Rival',place:get(old,prior.objective)?.name||'',turn:old.society?.clock||0}].slice(-30):[];
 const s={version:1,chapter:prior?prior.chapter+1:1,title:b.title,conflict:b.conflict,cast:[...(prior?.cast||[]),...cast],threats:[...(prior?.threats||[]),...threats],villain:map('n3'),objective:map('p3'),completed:false,proof:false,history,retreatFrom:null};
 if(continuation){old.places.push(...places);old.npcs.push(...people);get(old,from).links.push(map('p0'));places[0].links.push(from);old.story=s;old.choices=[];old.quests.push({title:b.title,detail:b.conflict});}
 else c.living={version:1,current:map('p0'),needsAnchor:false,places,npcs:people,quests:[{title:b.title,detail:b.conflict}],choices:[],story:s};
 c.world=continuation?c.world:b.realm+' — fantasía medieval oscura';c.origin={...c.origin,realm:continuation?c.origin.realm:b.realm,place:b.places[0].name,hook:b.conflict};c.quests=b.title+' · '+b.conflict;
 return {story:s,places:b.places.map(p=>({id:map(p.id),kind:p.kind})),people:cast,opening:continuation?'Un nuevo rumor llega desde '+b.places[0].name+'. '+b.conflict+' El camino queda registrado en el atlas.':b.opening};
}
export function initializeCast(g,installed){for(const x of installed.people){const n=npc(g,x.id);if(!n?.bond)continue;Object.assign(n.bond,bondFor[x.posture]);n.bond.met=false;}for(const p of installed.places){const site=g.civilization?.sites.find(q=>q.id===p.id);if(site)site.kind=p.kind;}for(const x of installed.people){const n=npc(g,x.id),m=g.intelligence?.minds.find(q=>q.npc===x.id);if(m){m.temperament=x.personality;m.desire=x.goal;m.voice=x.personality;m.fear=x.boundary;}if(n?.profile)n.profile.goal=x.goal;}}
export function restoreStory(g,input){const x=input?.story;if(x?.version!==1||!npc(g,x.villain)||!get(g,x.objective)||!clean(x.title,90))return null;const cast=arr(x.cast).slice(0,120).filter(a=>npc(g,a?.id)&&postures.includes(a.posture)).filter((a,i,list)=>list.findIndex(b=>b.id===a.id)===i).map(a=>({id:a.id,posture:a.posture,personality:clean(a.personality,90),goal:clean(a.goal,120),boundary:clean(a.boundary,100)}));
 if(!cast.some(a=>a.id===x.villain&&a.posture==='fanatic'))return null;g.story={version:1,chapter:Number.isInteger(x.chapter)?Math.max(1,Math.min(30,x.chapter)):1,title:clean(x.title,90),conflict:clean(x.conflict,180),cast,threats:arr(x.threats).slice(0,90).filter(t=>get(g,t?.place)&&beasts.includes(t.enemy)).filter((t,i,list)=>list.findIndex(q=>q.place===t.place)===i).map(t=>({place:t.place,enemy:t.enemy,cleared:t.cleared===true,...(Array.isArray(t.formation)&&t.formation.length>=2&&t.formation.length<=3&&['bandido','lobo','goblin'].includes(t.enemy)&&t.formation.every(h=>Number.isInteger(h)&&h>=0&&h<=(t.enemy==='goblin'?9:11))?{formation:t.formation}:{} )})),villain:x.villain,objective:x.objective,proof:x.proof===true,completed:x.completed===true&&x.proof===true&&npc(g,x.villain).profile?.hp===0,history:arr(x.history).slice(-30).filter(a=>clean(a?.title)).map(a=>({chapter:Number.isInteger(a.chapter)?a.chapter:1,title:clean(a.title,90),conflict:clean(a.conflict,180),outcome:clean(a.outcome,100),villain:clean(a.villain,60),place:clean(a.place,80),turn:Number.isInteger(a.turn)?a.turn:0})),retreatFrom:get(g,x.retreatFrom)?x.retreatFrom:null};return g.story;}
export function characterLaw(g,n){return g?.story?.cast.find(x=>x.id===n?.id)||null;}
export function fixedEnemy(g,n){return ['hostile','fanatic'].includes(characterLaw(g,n)?.posture);}
export function clampBond(g,n){if(fixedEnemy(g,n)){n.bond.trust=Math.min(-35,n.bond.trust);n.bond.affinity=Math.min(-45,n.bond.affinity);}else if(characterLaw(g,n)&&n.bond.trust>60&&n.bond.affinity<20)n.bond.trust=60;}
export function encounterHere(c){const g=c.living,s=g?.story;if(!s||!c.character.hp)return null;const foe=g.npcs.find(n=>n.location===g.current&&n.profile?.hp>0&&fixedEnemy(g,n));if(foe)return {kind:'battle',enemy:'rival',target:foe.name,forced:true};const threat=s.threats.find(t=>t.place===g.current&&!t.cleared);if(!threat)return null;const count=Array.isArray(threat.formation)?threat.formation.length:['bandido','lobo','goblin'].includes(threat.enemy)&&(c.character.level>=3||g.society?.party?.some(id=>g.npcs.some(n=>n.id===id&&n.location===g.current&&n.profile?.hp>0)))?Math.min(3,2+Number(c.character.level>=6)):0;return {kind:'battle',enemy:threat.enemy,target:'',forced:true,...(count>=2?{group:count}:{})};}
export function storyVictory(c){const g=c.living,s=g?.story,b=c.battle;if(!s||!b||b.hp!==0)return '';if(b.npcId===s.villain)return 'El antagonista ha sido derrotado. Investiga el recinto para obtener las pruebas del conflicto.';const t=s.threats.find(t=>t.place===g.current&&!t.cleared&&t.enemy===b.kind);if(t){if(t.formation?.some(h=>h>0))return '';t.cleared=true;return 'La amenaza registrada de este lugar queda neutralizada.';}return '';}
export const proofAction='Investigo las pruebas del conflicto';
export function proofAvailable(c){const g=c.living,s=g?.story;return !!s&&!s.completed&&g.current===s.objective&&npc(g,s.villain)?.profile?.hp===0;}
export function storyCheck(c,p,success){const s=c.living?.story;if(!s||!proofAvailable(c)||norm(p.action)!==norm(proofAction)||p.skill!=='Investigación'||p.dc!==15)return '';if(!success)return 'No logras reunir pruebas suficientes. El conflicto sigue abierto; puedes intentarlo de nuevo.';s.proof=s.completed=true;return 'Conflicto resuelto: '+s.title+'. El mundo conserva sus consecuencias. Puedes iniciar una nueva campaña narrativa en este mismo universo.';}
export function storyContext(c){const g=c.living,s=g?.story;if(!s)return null;return {chapter:s.chapter,title:s.title,conflict:s.conflict,complete:s.completed,goal:s.completed?'Conflicto resuelto':npc(g,s.villain)?.profile?.hp===0?'Encontrar pruebas':'Investigar el conflicto; el antagonista no cede por palabras',people:g.npcs.filter(n=>n.location===g.current&&n.profile?.hp>0).slice(0,4).map(n=>{const x=characterLaw(g,n);return x?{name:n.name,posture:x.posture,personality:x.personality,goal:x.goal,boundary:x.boundary}:null;}).filter(Boolean),history:s.history.slice(-2).map(x=>({title:x.title,outcome:x.outcome})),threat:encounterHere(c)?.enemy||null};}
export function directedIntent(c,action){const g=c.living,t=norm(action);if(!g||/[?;]/.test(action)||/\b(no|nunca|si|quizas|luego|despues)\b/.test(t)||/^(pregunto|preguntar|quiero saber|hablo de|le pregunto)\b/.test(t))return null;
 if(proofAvailable(c)&&t===norm(proofAction))return {kind:'check',skill:'Investigación',dc:15};
 const named=g.npcs.filter(n=>n.location===g.current&&n.profile?.hp>0&&(' '+t+' ').includes(' '+norm(n.name)+' '));const n=named.length===1?named[0]:null;
 const patterns=[[/^(?:quiero |intento )?(?:persuado|persuadir|convenzo|convencer|negocio|negociar|trato de convencer|pido ayuda|pedir ayuda)\b/,'Persuasión'],[/^(?:quiero |intento )?(?:engano|enganar|miento|mentir)\b/,'Engaño'],[/^(?:quiero |intento )?(?:intimido|intimidar|amenazo|amenazar)\b/,'Intimidación'],[/^(?:quiero |intento )?(?:analizo sus intenciones|leo sus intenciones|averiguo sus intenciones|observo a)\b/,'Perspicacia'],[/^(?:quiero |intento )?(?:investigo|investigar|examino|examinar|registro|registrar|busco pistas|buscar pistas)\b/,'Investigación'],[/^(?:quiero |intento )?(?:escucho|escuchar|vigilo|vigilar|observo el entorno)\b/,'Percepción'],[/^(?:quiero |intento )?(?:me escondo|esconderme|avanzo sigilosamente|me oculto)\b/,'Sigilo'],[/^(?:quiero |intento )?(?:trepo|trepar|escalo|escalar|fuerzo la puerta|forzar la puerta)\b/,'Atletismo'],[/^(?:quiero |intento )?(?:rastrear|rastreo|busco huellas|buscar huellas)\b/,'Supervivencia'],[/^(?:quiero |intento )?(?:domo|domar|amanso|amansar|calmo al animal)\b/,'Trato con animales']];
 for(const [re,skill] of patterns)if(re.test(t)){if(['Persuasión','Engaño','Intimidación','Perspicacia'].includes(skill)&&!n)return null;return {kind:'check',skill,dc:15,...(n?{target:n.name}:{})};}return null;}
export function quickGroups(c){const g=c.living;if(!g)return [];const here=get(g,g.current),present=g.npcs.filter(n=>n.location===g.current&&n.profile?.hp>0&&!fixedEnemy(g,n)).slice(0,8),groups=[{id:'talk',label:'Hablar',icon:'◈',options:present.map(n=>({kind:'person',label:n.name,target:n.id}))},{id:'investigate',label:'Investigar',icon:'⌕',options:[{kind:'skill',label:'Buscar pistas',skill:'Investigación',dc:15,action:'Investigo el entorno en busca de pistas'},{kind:'skill',label:'Observar y escuchar',skill:'Percepción',dc:15,action:'Observo el entorno'},{kind:'skill',label:'Buscar huellas',skill:'Supervivencia',dc:15,action:'Rastreo huellas'},...(proofAvailable(c)?[{kind:'skill',label:'Confirmar pruebas del conflicto',skill:'Investigación',dc:15,action:proofAction}]:[])]},{id:'travel',label:'Viajar',icon:'➜',options:arr(here?.links).map(k=>({kind:'travel',label:get(g,k)?.name||k,destination:k,action:'Viajo a '+get(g,k)?.name}))},{id:'act',label:'Actuar',icon:'⚔',options:[{kind:'skill',label:'Moverme sigilosamente',skill:'Sigilo',dc:15,action:'Me escondo y avanzo con sigilo'},{kind:'action',label:'Explorar nuevos caminos',action:'Exploro nuevos caminos'},{kind:'action',label:'Esperar',action:'Espero un turno'},{kind:'action',label:'Descanso corto',action:'Descanso corto'}]}];return groups.filter(x=>x.options.length);}
export function talkOptions(g,id){const n=npc(g,id);if(!n||n.location!==g.current||!n.profile?.hp||fixedEnemy(g,n))return [];return [{kind:'action',label:'Conversar',action:'Hablo con '+n.name},{kind:'action',label:'Preguntar por rumores',action:'Pregunto a '+n.name+' por rumores'},{kind:'skill',label:'Persuadir para obtener información',skill:'Persuasión',dc:15,action:'Intento persuadir a '+n.name+' para que comparta información útil',target:n.name},{kind:'skill',label:'Engañar para ocultar mis intenciones',skill:'Engaño',dc:15,action:'Intento engañar a '+n.name+' sobre mis intenciones',target:n.name},{kind:'skill',label:'Intimidar para obtener respuestas',skill:'Intimidación',dc:15,action:'Intento intimidar a '+n.name+' para obtener respuestas',target:n.name},{kind:'skill',label:'Leer intenciones',skill:'Perspicacia',dc:15,action:'Analizo sus intenciones de '+n.name,target:n.name}];}

// The model writes creative content; the engine owns structural constraints.
// Accept old strict blueprints, or compile the compact content-only contract.
// Never fabricate missing story text or commit a partially decoded response.
export function compileBlueprint(raw,existing=null){
 let x=raw;
 if(typeof x==='string'){
  const v=x.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\s*\x60{3}$/,'');
  try{x=JSON.parse(v);}catch{throw Error('La respuesta de la IA no contiene JSON completo.');}
 }
 if(x?.blueprint&&typeof x.blueprint==='object')x=x.blueprint;
 try{return blueprint(x,existing);}catch{}
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('La IA no devolvió una campaña estructurada.');
 if(!Array.isArray(x.places)||x.places.length!==4)throw Error('La IA debe describir cuatro lugares.');
 if(!Array.isArray(x.people)||x.people.length!==4)throw Error('La IA debe describir cuatro personajes.');
 const need=(v,n,label)=>{const q=clean(v,n);if(!q)throw Error('Falta '+label+' en la campaña generada.');return q;};
 const data={title:need(x.title,90,'el título'),realm:need(x.realm,70,'el reino'),conflict:need(x.conflict,180,'el conflicto'),opening:need(x.opening,850,'el prólogo'),places:[],people:[]};
 // Positional compact contract: safe settlement, dangerous road, intermediate location, antagonist stronghold.
 // A valid full legacy map is accepted above, otherwise enforce a connected route.
 const aliases={wolf:'lobo',bandit:'bandido',skeleton:'esqueleto',spider:'arana',specter:'espectro',goblin:'goblin',trasgo:'goblin'};
 const enemy=v=>{const k=norm(v),n=aliases[k]||k;return beasts.includes(n)?n:null;};
 const threat=enemy(x.places[1]?.threat)||enemy(x.threat)||'bandido';
 for(const [i,p] of x.places.entries()){
  const kind=i===0?'settlement':i===3?'dungeon':i===2&&kinds.includes(p?.kind)?p.kind:'road';
  data.places.push({id:'p'+i,name:need(p?.name,80,'el nombre del lugar '+(i+1)),description:need(p?.description,200,'la descripción del lugar '+(i+1)),kind,links:[...(i>0?['p'+(i-1)]:[]),...(i<3?['p'+(i+1)]:[])],threat:i===1?threat:i===2?enemy(p?.threat):null});
 }
 for(const [i,n] of x.people.entries()){
  const role=i===0?'merchant':i===3?( ['outlaw','mercenary','guard','scholar'].includes(n?.role)?n.role:'outlaw'):(roles.includes(n?.role)?n.role:i===1?'guard':'traveler');
  const posture=i===0?'wary':i===3?'fanatic':(i===1?['reserved','wary','friendly']:postures).includes(n?.posture)?n.posture:i===1?'reserved':'friendly';
  data.people.push({id:'n'+i,name:need(n?.name,60,'el nombre del personaje '+(i+1)),place:i<2?'p0':i===2?'p2':'p3',role,posture,description:need(n?.description,150,'el oficio del personaje '+(i+1)),personality:need(n?.personality,90,'la personalidad del personaje '+(i+1)),goal:need(n?.goal,120,'el objetivo del personaje '+(i+1)),boundary:need(n?.boundary,100,'el límite del personaje '+(i+1))});
 }
 if(new Set(data.places.map(p=>norm(p.name))).size!==4||data.places.some(p=>existing?.places.some(q=>norm(q.name)===norm(p.name))))throw Error('Los lugares tienen nombres repetidos; se necesitan nombres originales.');
 if(new Set(data.people.map(n=>norm(n.name))).size!==4||data.people.some(n=>existing?.npcs.some(q=>norm(q.name)===norm(n.name))))throw Error('Los personajes tienen nombres repetidos; se necesitan nombres originales.');
 return blueprint(data,existing);
}
export async function prepareBlueprint(request,existing=null,options={}){
 // At most two inference calls, only retry structural rejection, not quota/network errors.
 for(let attempt=0;attempt<2;attempt++){
  if(options.cancelled?.())throw Error('Preparación cancelada');
  options.onAttempt?.(attempt);
  const raw=await request(attempt);
  if(options.cancelled?.())throw Error('Preparación cancelada');
  try{return compileBlueprint(raw,existing);}catch(e){if(attempt===1)throw Error('Cloudflare no entregó una campaña válida tras dos intentos. '+e.message);options.onReject?.(e.message);}
 }
}
