// True Roleplay: local trial ledger, persistent evidence, individual resistance and campaign pressure.
import {skills} from './engine.mjs';
import {characterLaw,fixedEnemy,proofAction} from './story.mjs';
const arr=v=>Array.isArray(v)?v:[];
const clean=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
const norm=v=>clean(v,1000).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const int=(v,a,b,d=a)=>Number.isInteger(v)?Math.max(a,Math.min(b,v)):d;
const clock=g=>g.society?.clock||0;
const chapter=g=>g.story?.chapter||0;
const place=(g,id)=>g.places.find(p=>p.id===id);
const npc=(g,id)=>g.npcs.find(n=>n.id===id);
const alive=(g,n)=>n&&n.location===g.current&&n.profile?.hp>0;
const socialSkills=['Persuasión','Engaño','Intimidación','Perspicacia'];
const discoverySkills=['Investigación','Percepción','Supervivencia','Historia','Naturaleza','Arcanos','Religión'];
const states=['criticalFailure','failure','partial','success','exceptional'];
export const gradeLabels={criticalFailure:'Fallo crítico',failure:'Fallo',partial:'Éxito parcial',success:'Éxito',exceptional:'Éxito excepcional'};
export function gradeOf(total,dc){return total<=dc-10?'criticalFailure':total<dc-4?'failure':total<dc?'partial':total<dc+5?'success':'exceptional';}
export const fullSuccess=grade=>grade==='success'||grade==='exceptional';
const fresh=g=>({version:1,lastTick:clock(g),chapter:chapter(g),pressure:0,campaigns:[],scopes:[],findings:[],minds:[],history:[]});
export function roleplay(g){if(!g)return null;if(g.roleplay?.version!==1)g.roleplay=fresh(g);if(!Array.isArray(g.roleplay.campaigns))g.roleplay.campaigns=[];return g.roleplay;}
function mind(g,n,create=true){const s=roleplay(g);let m=s.minds.find(x=>x.id===n.id);if(!m&&create){m={id:n.id,suspicion:0,memories:[]};s.minds.push(m);}return m;}
function record(s,g,text){s.history.push({turn:clock(g),text:clean(text,240)});s.history=s.history.slice(-100);}
function scopeKey(p){return JSON.stringify([p.chapter,p.place,p.targetId||'',p.family]);}
function familyFor(skill){if(skill==='Perspicacia')return 'insight';if(socialSkills.includes(skill))return 'influence';if(discoverySkills.includes(skill))return 'discovery';if(['Atletismo','Acrobacias'].includes(skill))return 'physical';if(['Sigilo','Juego de manos'].includes(skill))return 'stealth';return skill==='Trato con animales'?'animal':skill==='Medicina'?'medicine':'other';}
function targetFor(g,action,target){const t=' '+norm(action)+' ';const matches=g.npcs.filter(n=>alive(g,n)&&t.includes(' '+norm(n.name)+' '));if(target){const n=g.npcs.find(n=>alive(g,n)&&(n.id===target||norm(n.name)===norm(target)));if(!n||matches.length&&(!matches.includes(n)||matches.length>1))throw Error('El objetivo no está presente o no es inequívoco.');return n;}return matches.length===1?matches[0]:null;}
export function planTrial(c,skill,action,target=''){
 const g=c.living;if(!g||!Object.hasOwn(skills,skill))return null;if(norm(action)===norm(proofAction))return null;const s=roleplay(g),family=familyFor(skill),n=targetFor(g,action,target);
 if(socialSkills.includes(skill)&&!n)throw Error('Elige a un interlocutor presente para esta prueba.');
 if(n&&fixedEnemy(g,n)&&['influence','insight'].includes(family))throw Error('Este enemigo no acepta negociar mientras exista la amenaza.');
 if(family==='animal'&&g.story?.threats.some(x=>x.place===g.current&&!x.cleared))throw Error('Una bestia hostil no puede domesticarse durante un ataque.');
 const p={chapter:chapter(g),place:g.current,targetId:n?.id||'',family,method:skill},key=scopeKey(p),old=s.scopes.find(x=>x.key===key);
 if(old?.done)throw Error('Ya resolviste este objetivo aquí. Busca otro objetivo o continúa tu aventura.');
 if(old?.methods.includes(skill))throw Error('Ya intentaste este método. Prueba un enfoque diferente; repetirlo no cambia el resultado.');
 if(old?.methods.length>=2)throw Error('Agotaste los enfoques disponibles para este objetivo. Explora otra vía.');
 if(!old&&s.scopes.length>=2000)throw Error('El registro de objetivos de esta campaña alcanzó su límite.');
 const m=n&&mind(g,n,false),law=n&&characterLaw(g,n);
 const resistance=n&&family==='influence'?(m?.suspicion>=30||law?.posture==='wary'&&skill==='Engaño'?5:0):0;
 return {...p,key,resistance};
}
export function validTrial(c,p){const g=c.living,t=p?.trial;if(!g||!t||!Object.hasOwn(skills,p.skill))return false;try{const x=planTrial(c,p.skill,p.action,p.targetId||'');return !!x&&x.key===t.key&&x.method===t.method&&x.resistance===t.resistance;}catch{return false;}}
function evidence(g,t,grade){
 const s=roleplay(g),here=place(g,t.place),n=t.targetId&&npc(g,t.targetId);if(!here)return null;
 let facts=[];
 if(t.family==='discovery'){
  if(t.method==='Supervivencia'){const route=here.links.map(id=>place(g,id)).find(p=>p&&!p.visited)||here.links.map(id=>place(g,id)).find(Boolean);if(route)facts.push('Ruta registrada: '+here.name+' conecta con '+route.name+'.');}
  if(here.description)facts.push('Observación del lugar: '+clean(here.description,180));
  const route=here.links.map(id=>place(g,id)).find(Boolean);if(route)facts.push('Conexión comprobable: '+route.name+'.');
 }else if(t.family==='insight'&&n){
  const law=characterLaw(g,n);facts.push(n.name+' muestra una actitud '+(law?.posture==='wary'?'desconfiada':law?.posture==='reserved'?'reservada':law?.posture==='friendly'?'receptiva':n.bond?.trust<0?'distante':'prudente')+'.');
  if(grade==='exceptional'&&law?.personality)facts.push('Rasgo observado: '+clean(law.personality,90)+'.');
 }else if(t.family==='influence'&&n){
  const route=here.links.map(id=>place(g,id)).find(p=>p&&!p.visited)||here.links.map(id=>place(g,id)).find(Boolean);
  if(t.method==='Persuasión'&&route)facts.push(n.name+' confirma que existe una ruta hacia '+route.name+'.');
  else if(t.method==='Persuasión'&&here.description)facts.push(n.name+' confirma un detalle local: '+clean(here.description,140));
  // Deceit/intimidation can buy attention, not force cooperation or knowledge.
 }
 const unique=[...new Set(facts)].filter(v=>!s.findings.some(f=>f.place===here.id&&f.text===v&&f.confirmed));
 const fact=unique[0];if(!fact)return null;
 let f=s.findings.find(x=>x.place===here.id&&x.text===fact);
 if(!f){if(s.findings.length>=600)return null;f={id:'finding-'+(s.findings.length+1),place:here.id,targetId:n?.id||'',text:fact,confirmed:false,turn:clock(g)};s.findings.push(f);}
 const newlyConfirmed=fullSuccess(grade)&&!f.confirmed;if(newlyConfirmed)f.confirmed=true;
 return {finding:f,newlyConfirmed};
}
export function resolveTrial(c,p,total){
 if(!validTrial(c,p))throw Error('La prueba cambió de contexto. No se puede resolver de nuevo.');
 const g=c.living,s=roleplay(g),t=p.trial,grade=gradeOf(total,p.dc),success=fullSuccess(grade);
 let scope=s.scopes.find(x=>x.key===t.key);if(!scope){scope={key:t.key,chapter:t.chapter,place:t.place,targetId:t.targetId,family:t.family,methods:[],done:false};s.scopes.push(scope);}
 scope.methods.push(p.skill);scope.done=success||scope.methods.length>=2;
 const notes=[gradeLabels[grade]+' · CD '+p.dc+'.'];let xp=0,rewardKey=null,extraTurns=grade==='criticalFailure'?1:0;
 const n=t.targetId&&npc(g,t.targetId);
 if(n&&socialSkills.includes(p.skill)){
  const m=mind(g,n);const delta=grade==='criticalFailure'?20:grade==='failure'?10:grade==='partial'?4:p.skill==='Engaño'?3:p.skill==='Intimidación'?8:-3;
  m.suspicion=int(m.suspicion+delta,0,100);
  m.memories.push({turn:clock(g),method:p.skill,grade,action:clean(p.action,160)});m.memories=m.memories.slice(-16);
  notes.push(success?(p.skill==='Perspicacia'?'Interpretas señales de su conducta, no sus pensamientos.':'Concesión limitada: '+n.name+' mantiene su voluntad y sus límites; no se compromete a entregar bienes, acceso, amistad ni servicios.'):(grade==='partial'?'No acepta tu petición; deja una apertura para otro enfoque.':n.name+' no concede lo solicitado y recuerda tu intento.'));
  if(m.suspicion>=30)notes.push(n.name+' sospecha de tus intenciones; futuras influencias pueden ser más difíciles.');
 }
 if(success||grade==='partial'){
  const e=evidence(g,t,grade);if(e){notes.push((e.finding.confirmed?'Pista confirmada: ':'Indicio sin confirmar: ')+e.finding.text);if(e.newlyConfirmed){xp=25;rewardKey='roleplay:'+e.finding.id;}}
  else if(!n)notes.push(success?'Superas el intento, sin descubrir un hecho nuevo ni obtener bienes.':'Avanzas parcialmente, sin completar el objetivo.');
 }else if(!n)notes.push('No logras el objetivo ni consigues una pista.');
 if(extraTurns)notes.push('Complicación: pierdes un turno adicional.');
 if(!scope.done)notes.push('Puedes probar otro método, pero no repetir este.');
 record(s,g,notes.join(' '));return {grade,success,notes,xp,rewardKey,extraTurns};
}
export function roleplayTick(g,turn){
 const s=roleplay(g);if(!Number.isInteger(turn)||turn<=s.lastTick)return;
 const old=s.lastTick;s.lastTick=turn;campaignTick(g,turn);if(s.chapter!==chapter(g)){s.chapter=chapter(g);s.pressure=0;return;}
 if(!g.story||g.story.completed||npc(g,g.story.villain)?.profile?.hp===0||Math.floor(old/6)===Math.floor(turn/6))return;
 const previous=s.pressure;s.pressure=Math.min(100,s.pressure+5);if(s.pressure>previous&&Math.floor(previous/25)<Math.floor(s.pressure/25)){
  const site=g.civilization?.sites.find(p=>p.id===g.story.objective),realm=g.civilization?.realms.find(r=>r.id===site?.control);
  if(realm)realm.stability=Math.max(0,realm.stability-2);
  record(s,g,'El conflicto se agrava; el tiempo favorece al antagonista.'+(realm?' La estabilidad del territorio disminuye.':''));
 }
}
export function restoreRoleplay(g,input){
 const x=input?.roleplay;delete g.roleplay;const s=roleplay(g);if(x?.version!==1)return s;
 s.lastTick=int(x.lastTick,0,clock(g),clock(g));s.chapter=int(x.chapter,0,30,chapter(g));s.pressure=int(x.pressure,0,100);
 for(const q of arr(x.scopes).slice(0,2000)){if(!place(g,q?.place)||q.targetId&&!npc(g,q.targetId)||!Number.isInteger(q.chapter)||q.chapter<0||q.chapter>30)continue;const methods=[...new Set(arr(q.methods).filter(k=>Object.hasOwn(skills,k)&&familyFor(k)===q.family))].slice(0,2);if(!methods.length)continue;const t={chapter:q.chapter,place:q.place,targetId:q.targetId||'',family:q.family,methods,done:q.done===true||methods.length>=2};t.key=scopeKey(t);if(!s.scopes.some(a=>a.key===t.key))s.scopes.push(t);}
 for(const f of arr(x.findings).slice(0,600)){if(!place(g,f?.place)||!clean(f.text,240)||f.targetId&&!npc(g,f.targetId)||s.findings.some(a=>a.place===f.place&&a.text===f.text))continue;s.findings.push({id:'finding-'+(s.findings.length+1),place:f.place,targetId:f.targetId||'',text:clean(f.text,240),confirmed:f.confirmed===true,turn:int(f.turn,0,clock(g))});}
 for(const m of arr(x.minds).slice(0,250)){if(!npc(g,m?.id)||s.minds.some(a=>a.id===m.id))continue;s.minds.push({id:m.id,suspicion:int(m.suspicion,0,100),memories:arr(m.memories).slice(-16).filter(a=>states.includes(a?.grade)&&socialSkills.includes(a.method)).map(a=>({turn:int(a.turn,0,clock(g)),method:a.method,grade:a.grade,action:clean(a.action,160)}))});}
 restoreCampaigns(g,s,x.campaigns);s.history=arr(x.history).slice(-100).filter(a=>clean(a?.text,240)).map(a=>({turn:int(a.turn,0,clock(g)),text:clean(a.text,240)}));return s;
}
export function roleplayContext(g){const s=roleplay(g);return {pressure:s.pressure,campaign:campaignContext(g),known:s.findings.filter(x=>x.place===g.current).slice(-3).map(x=>({text:x.text,confirmed:x.confirmed})),people:g.npcs.filter(n=>alive(g,n)).slice(0,3).map(n=>{const m=mind(g,n,false);return {name:n.name,suspicion:m?.suspicion||0,memory:m?.memories.slice(-2).map(a=>({action:a.action,grade:a.grade}))||[]};}),recent:s.history.slice(-2).map(x=>x.text)};}
export function roleplayView(g){const s=roleplay(g);return {pressure:s.pressure,findings:s.findings.map(f=>({...f,location:place(g,f.place)?.name||'Lugar conocido'})),history:s.history.slice(-8)};}
export function roleplayMind(g,n){const m=mind(g,n,false);if(!m)return null;return {suspicious:m.suspicion>=30,memories:m.memories.slice(-4).map(a=>({action:a.action,grade:gradeLabels[a.grade]}))};}
export function enemyStrategy(c,e){const b=c.battle;if(!c.living?.story||!b||!e||b.hp<=0)return 'attack';const n=b.npcId&&npc(c.living,b.npcId);if(!b.defendedOnce&&b.hp<=Math.ceil(e.hp/2)&&!fixedEnemy(c.living,n)&&(b.kind==='bandido'||['guard','mercenary'].includes(n?.profile?.role)))return 'guard';if(b.kind==='lobo'&&c.character.hp<=Math.floor(c.character.maxHp/2))return 'press';return 'attack';}

/* Living Campaigns: deterministic chapter-local fronts and a limited relief opportunity.
   Existing stories migrate at current world time, not with retroactive penalties. */
const frontLabels=['Contenido','Presión sobre suministros','Red de influencia','Dominio consolidado'];
const frontSite=g=>g.civilization?.sites.find(x=>x.id===g.story?.objective);
function frontRealm(g,id){return g.civilization?.realms.find(r=>r.id===id);}
function frontSettlement(g){const prefix='arc'+g.story.chapter+'-';return g.civilization?.sites.find(x=>x.id===prefix+'p0'&&place(g,x.id))||g.civilization?.sites.find(x=>x.id.startsWith(prefix)&&x.kind==='settlement'&&place(g,x.id))||g.civilization?.sites.find(x=>x.kind==='settlement'&&x.control===frontSite(g)?.control&&place(g,x.id));}
function frontEvent(f,turn,text){f.events.push({turn,text:clean(text,200)});f.events=f.events.slice(-8);}
function front(g,turn=clock(g)){if(!g?.story)return null;const s=roleplay(g);let f=s.campaigns.find(x=>x.chapter===g.story.chapter);if(!f){for(const prior of s.campaigns)if(g.story.history?.some(h=>h.chapter===prior.chapter)){prior.status='resolved';if(['locked','open'].includes(prior.relief.state))prior.relief.state='closed';}const site=frontSettlement(g),realm=frontSite(g)?.control||site?.control||null;f={chapter:g.story.chapter,title:g.story.title,start:turn,lastTick:turn,stage:0,status:g.story.completed?'resolved':npc(g,g.story.villain)?.profile?.hp===0?'stopped':'active',realm,settlement:site?.id||null,relief:{state:'locked',due:turn+12},events:[]};s.campaigns.push(f);}return f;}
function changeFrontRealm(g,f,wealth,stability){const r=frontRealm(g,f.realm);if(r){r.wealth=int(r.wealth+wealth,0,100);r.stability=int(r.stability+stability,0,100);}}
export function campaignTick(g,turn){if(!g?.story||!Number.isInteger(turn)||turn<0)return;const f=front(g,turn);if(turn<f.lastTick)return;const advanced=turn>f.lastTick;f.lastTick=turn;
 if(g.story.completed||npc(g,g.story.villain)?.profile?.hp===0){const status=g.story.completed?'resolved':'stopped';if(f.status!==status){f.status=status; if(['locked','open'].includes(f.relief.state))f.relief.state='closed';frontEvent(f,turn,status==='resolved'?'Conflicto resuelto. El territorio conserva las consecuencias de lo ocurrido.':'El antagonista cae. Sus planes se detienen; aún faltan pruebas.');}return;}
 if(!advanced||f.status!=='active')return;
 const elapsed=turn-f.start,ant=npc(g,g.story.villain)?.name||'El antagonista',site=place(g,f.settlement)?.name||'la región';
 if(f.stage<1&&elapsed>=6){f.stage=1;changeFrontRealm(g,f,-4,-2);if(f.settlement)f.relief.state='open';else f.relief.state='closed';frontEvent(f,turn,ant+' presiona las rutas de suministro. '+site+' necesita ayuda antes del turno '+f.relief.due+'.');}
 if(f.stage<2&&elapsed>=12){f.stage=2;changeFrontRealm(g,f,-3,-4);frontEvent(f,turn,ant+' amplía su red de influencia. La estabilidad regional cae.');}
 if(f.relief.state==='open'&&turn>f.relief.due){f.relief.state='expired';changeFrontRealm(g,f,-3,-3);frontEvent(f,turn,'La oportunidad de socorrer a '+site+' expiró. La escasez causa pérdidas adicionales.');}
 if(f.stage<3&&elapsed>=18){f.stage=3;changeFrontRealm(g,f,-5,-6);frontEvent(f,turn,ant+' consolida su influencia. El conflicto aún puede resolverse, pero el daño regional permanece.');}}
export function campaignView(g){const f=front(g);if(f)campaignTick(g,clock(g));if(!f)return null;const r=frontRealm(g,f.realm),site=place(g,f.settlement);return {chapter:f.chapter,title:f.title,status:f.status,stage:f.stage,label:frontLabels[f.stage],elapsed:Math.max(0,clock(g)-f.start),next:f.status==='active'&&f.stage<3?Math.max(0,f.start+(f.stage+1)*6-clock(g)):null,relief:f.relief.state,remaining:Math.max(0,f.relief.due-clock(g)),settlement:site?.name||'',realm:r?.name||'',events:f.events.slice(-4),archive:roleplay(g).campaigns.filter(x=>x.chapter!==f.chapter).slice(-3).map(x=>({title:x.title,status:x.status,stage:frontLabels[x.stage]}))};}
function campaignContext(g){const v=campaignView(g);return v?{stage:v.label,status:v.status,next:v.next,relief:v.relief,remaining:v.remaining,settlement:v.settlement,recent:v.events.at(-1)?.text||''}:null;}
export function campaignActions(g){const f=front(g);return f?.status==='active'&&f.relief.state==='open'&&g.current===f.settlement&&clock(g)<=f.relief.due?[{kind:'action',label:'Socorrer al asentamiento · 5 PO',action:'Aporto 5 monedas de oro para los suministros'}]:[];}
export function campaignCommand(c,action){if(norm(action)!==norm('Aporto 5 monedas de oro para los suministros'))return null;const g=c.living,f=front(g),deny=text=>({text,noAdvance:true});if(!f||!campaignActions(g).length)return deny('No hay una oportunidad de ayuda disponible aquí. Consulta la crónica del conflicto.');if(!Number.isInteger(c.character.gold)||c.character.gold<5)return deny('Necesitas 5 monedas de oro para financiar los suministros.');c.character.gold-=5;f.relief.state='fulfilled';changeFrontRealm(g,f,3,4);const text='Financias suministros para '+place(g,f.settlement).name+'. La ayuda mejora su estabilidad; la amenaza principal sigue activa.';frontEvent(f,clock(g),text);return {text};}
function restoreCampaigns(g,s,raw){for(const x of arr(raw).slice(0,30)){if(!Number.isInteger(x?.chapter)||x.chapter<1||x.chapter>(g.story?.chapter||0)||s.campaigns.some(f=>f.chapter===x.chapter)||!Number.isInteger(x.start)||x.start<0||x.start>clock(g)||x.relief?.due!==x.start+12)continue;const stage=int(x.stage,0,3);const status=['active','stopped','resolved'].includes(x.status)?x.status:'active';s.campaigns.push({chapter:x.chapter,title:clean(x.title,90),start:x.start,lastTick:int(x.lastTick,x.start,clock(g),clock(g)),stage,status,realm:frontRealm(g,x.realm)?x.realm:null,settlement:place(g,x.settlement)?x.settlement:null,relief:{state:['locked','open','fulfilled','expired','closed'].includes(x.relief?.state)?x.relief.state:'closed',due:x.start+12},events:arr(x.events).slice(-8).filter(e=>clean(e?.text,200)).map(e=>({turn:int(e.turn,0,clock(g)),text:clean(e.text,200)}))});}}
