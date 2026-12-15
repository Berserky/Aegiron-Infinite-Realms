// AEGIRON RPG 2.0 foundation. Authored world + deterministic action graph.
// Legacy campaign, cloud narrative and new chapter state are intentionally isolated.
import {skills,mod,proficiency,checkAbility,attackRoll,randomDie} from './engine.mjs';
export const campaignTitle='Las cenizas de Valdoria';
export const places=Object.freeze({
 village:{name:'Villa de Valdoria',description:'Los vecinos esconden sus últimas reservas. La capitana exige tributos para mantener abierta la ruta del norte.',links:['inn','woods','bridge'],people:['mira','captain']},
 inn:{name:'La Última Lumbre',description:'Un tablón de contratos y dos viajeros esperan junto al fuego. El olor de pan apenas disimula la tensión.',links:['village'],people:['elyra','kael']},
 woods:{name:'Bosque de las Cenizas',description:'Un cargamento abandonado yace entre los árboles. Huellas y marcas señalan una senda hacia la fortaleza.',links:['village','bridge'],people:[]},
 bridge:{name:'Puente de la Guardia',description:'Una patrulla controla el paso. Un acceso lateral se pierde entre las rocas.',links:['village','woods','fort'],people:['guard']},
 fort:{name:'Fortaleza del Cuervo',description:'En la sala del consejo reposan los registros del tributo. El futuro del valle depende de lo que hagas con ellos.',links:['bridge'],people:['captain']}
});
export const people=Object.freeze({
 mira:{name:'Mira',role:'Sanadora',bio:'Protege a los vecinos y necesita suministros.',home:'village'},
 captain:{name:'Serah',role:'Capitana',bio:'Defiende la frontera, pero teme perder el control.',home:'village'},
 elyra:{name:'Elyra',role:'Mercenaria',bio:'Valora la protección de inocentes; no tolera el abuso.',home:'inn',companion:true},
 kael:{name:'Kael',role:'Explorador',bio:'Busca independencia y una paga justa; conoce los senderos.',home:'inn',companion:true},
 guard:{name:'Toren',role:'Guardia',bio:'Cumple órdenes, aunque duda del tributo.',home:'bridge'}
});
const bools=['helped','rumor','trail','ledger','permit','side','gate','guardDefeated','supplies','rested','paidKael','offerHeard','captainPledge'];
const checks=['trail','inspect','convince','sneak','force','persuadeElyra','bargain'];
const endings=['public','pact','relief'];
const clone=x=>JSON.parse(JSON.stringify(x));
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const int=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
const clean=(s,n)=>typeof s==='string'?s.slice(0,n):'';
export function newRpg2(character){
 if(!character?.name)throw Error('Primero crea un personaje.');
 return {version:1,revision:0,turn:0,location:'village',hero:{name:clean(character.name,80),className:clean(character.className,60),species:clean(character.species,60),level:1,hp:Math.max(1,Math.min(24,Number(character.maxHp)||10)),maxHp:Math.max(1,Math.min(24,Number(character.maxHp)||10)),gold:20,abilities:Object.fromEntries(['STR','DEX','CON','INT','WIS','CHA'].map(k=>[k,clamp(Math.trunc(Number(character.abilities?.[k])||10),1,20)])),skills:[...new Set((Array.isArray(character.skills)?character.skills:[]).filter(k=>Object.hasOwn(skills,k)))]},flags:Object.fromEntries(bools.map(k=>[k,false])),attempts:[],relations:{mira:0,captain:0,elyra:0,kael:0,guard:0},companions:[],departed:[],visited:['village'],ending:null,battle:null,guardHp:11,log:[{turn:0,text:'Valdoria te recibe bajo un cielo gris. Elige a quién escuchar; nadie conoce toda la verdad.'}],rolls:[]};
}
export function restoreRpg2(raw){
 if(!raw||raw.version!==1||!Object.hasOwn(places,raw.location)||!int(raw.turn,0,1000000)||!int(raw.revision,0,1000000)||raw.revision!==raw.turn)throw Error('Partida RPG 2.0 inválida.');
 const h=raw.hero;if(!h||!clean(h.name,80)||!int(h.maxHp,1,24)||!int(h.hp,0,h.maxHp)||!int(h.gold,0,1000000)||h.level!==1||!['STR','DEX','CON','INT','WIS','CHA'].every(k=>int(h.abilities?.[k],1,20)))throw Error('Ficha RPG 2.0 inválida.');
 const s=newRpg2(h);s.hero.hp=h.hp;s.hero.gold=h.gold;s.hero.maxHp=h.maxHp;s.hero.hp=h.hp;s.turn=raw.turn;s.revision=raw.revision;s.location=raw.location;
 for(const k of bools)s.flags[k]=raw.flags?.[k]===true;
 s.attempts=[...new Set((Array.isArray(raw.attempts)?raw.attempts:[]).filter(x=>checks.includes(x)))];
 for(const k of Object.keys(people))s.relations[k]=int(raw.relations?.[k],-100,100)?raw.relations[k]:0;
 s.departed=[...new Set((Array.isArray(raw.departed)?raw.departed:[]).filter(k=>people[k]?.companion))];
 s.companions=[...new Set((Array.isArray(raw.companions)?raw.companions:[]).filter(k=>people[k]?.companion&&!s.departed.includes(k)))].slice(0,2);
 s.visited=[...new Set((Array.isArray(raw.visited)?raw.visited:[]).filter(k=>Object.hasOwn(places,k)).concat(s.location))];
 s.ending=endings.includes(raw.ending)?raw.ending:null;s.guardHp=int(raw.guardHp,0,11)?raw.guardHp:11;if((s.location==='fort'&&!s.flags.gate)||(s.ending&&(!s.flags.ledger||s.location!=='fort'))||(s.flags.guardDefeated&&(!s.flags.gate||s.guardHp!==0)))throw Error('Progreso RPG 2.0 incompatible.');
 if(raw.battle){if(s.location!=='bridge'||s.flags.gate||s.ending||!int(raw.battle.hp,1,11)||!int(raw.battle.round,1,1000000))throw Error('Combate RPG 2.0 inválido.');s.battle={hp:raw.battle.hp,round:raw.battle.round};s.guardHp=s.battle.hp;}
 s.log=(Array.isArray(raw.log)?raw.log:[]).filter(x=>int(x?.turn,0,s.turn)&&typeof x.text==='string').slice(-100).map(x=>({turn:x.turn,text:clean(x.text,400)}));
 s.rolls=(Array.isArray(raw.rolls)?raw.rolls:[]).filter(x=>int(x?.natural,1,20)&&int(x.total,-10,40)&&int(x.dc,1,30)&&typeof x.label==='string').slice(-60).map(x=>({label:clean(x.label,80),natural:x.natural,total:x.total,dc:x.dc}));
 return s;
}
export function presentPeople(s){return [...new Set([...places[s.location].people.filter(k=>!s.departed.includes(k)&&!(k==='guard'&&s.flags.guardDefeated)&&!(k==='captain'&&s.location==='village'&&s.flags.gate)),...s.companions])];}
const action=(id,label,group,extra={})=>({id,label,group,...extra});
const test=(id,label,skill,dc,group='Explorar')=>action(id,label,group,{skill,dc});
export function available(s){
 if(s.ending||s.hero.hp<=0)return [];
 if(s.battle)return [action('attack','Atacar','Combate'),action('defend','Defenderse y buscar apertura','Combate'),action('flee','Retirarse al bosque','Combate')];
 const f=s.flags,h=s.hero,options=[];
 for(const p of places[s.location].links)if(p!=='fort'||f.gate)options.push(action('go:'+p,'Viajar a '+places[p].name,'Viajar'));
 for(const k of presentPeople(s)){
  if(k==='mira'){if(!f.rumor)options.push(action('rumor','Preguntar por el tributo','mira'));if(!f.helped&&h.gold>=5)options.push(action('aid','Comprar suministros para los vecinos · 5 PO','mira'));if(f.supplies&&!f.helped)options.push(action('returnSupplies','Entregar el cargamento recuperado','mira'));}
  if(k==='captain'&&s.location==='village'&&!f.permit){if(!f.offerHeard)options.push(action('offer','Escuchar la propuesta de la capitana','captain'));else options.push(action('pledge','Prometer una investigación reservada a cambio de un salvoconducto','captain'));}
  if(k==='elyra'&&!s.companions.includes(k)){options.push(action('elyraTalk','Preguntar por su objetivo','elyra'));options.push(action('recruitElyra','Invitarla a viajar contigo','elyra'));if(!s.attempts.includes('persuadeElyra'))options.push(test('persuadeElyra','Explicar por qué protegerás a los vecinos','Persuasión',15,'elyra'));}
  if(k==='kael'&&!s.companions.includes(k)){options.push(action('kaelTalk','Preguntar por los senderos','kael'));options.push(action('recruitKael','Proponer una alianza','kael'));if(!f.paidKael&&h.gold>=7)options.push(action('hireKael','Ofrecer un contrato · 7 PO','kael'));}
  if(s.companions.includes(k))options.push(action('dismiss:'+k,'Despedir a '+people[k].name,k));
  if(k==='guard'&&!f.gate){if(!s.attempts.includes('convince'))options.push(test('convince','Negociar el paso','Persuasión',15,k));if(f.permit)options.push(action('showPermit','Mostrar el salvoconducto',k));if(h.gold>=10)options.push(action('bribe','Ofrecer 10 PO por el paso',k));options.push(action('fight','Desafiar a Toren',k));}
 }
 if(s.location==='woods'){
  if(!s.attempts.includes('trail'))options.push(test('trail','Rastrear el cargamento','Supervivencia',12));
  if(!s.attempts.includes('inspect'))options.push(test('inspect','Inspeccionar el carro','Investigación',12));
  if(f.trail&&!f.supplies)options.push(action('recover','Recuperar los suministros','Explorar'));
 }
 if(s.location==='bridge'&&!f.gate){
  if(f.side&&!s.attempts.includes('sneak'))options.push(test('sneak','Infiltrarse por la senda lateral','Sigilo',12));
  if(!s.attempts.includes('force'))options.push(test('force','Forzar el acceso lateral','Atletismo',15));
  if(s.companions.includes('kael')&&f.side)options.push(action('guide','Pedir a Kael que guíe el rodeo','Explorar'));
  if(/mago|hechicero|brujo/i.test(h.className)&&!s.attempts.includes('bargain'))options.push(test('bargain','[Clase] Distraer con magia','Arcanos',12));
 }
 if(s.location==='inn'&&!f.rested&&h.hp<h.maxHp&&h.gold>=2)options.push(action('rest','Descansar · 2 PO','Descanso'));
 if(s.location==='fort'){if(!f.ledger)options.push(action('ledger','Leer los registros del tributo','Explorar'));if(f.ledger){options.push(action('end:public','Exponer los registros al consejo','Decisión final'));options.push(action('end:pact','Acordar una reforma con Serah','Decisión final'));if(f.helped)options.push(action('end:relief','Entregar el control de las reservas a los vecinos','Decisión final'));}}
 return options;
}
const relation=(s,k,n)=>{s.relations[k]=clamp(s.relations[k]+n,-100,100);};
const log=(s,text)=>{s.log.push({turn:s.turn,text:clean(text,400)});s.log=s.log.slice(-100);};
function enroll(s,k){if(s.companions.includes(k)||s.departed.includes(k))throw Error('Compañero no disponible.');s.companions.push(k);}
function skillRoll(s,a,rng){const r=checkAbility(s.hero.abilities[skills[a.skill]],s.hero.level,s.hero.skills.includes(a.skill),a.dc,rng);s.rolls.push({label:a.skill,natural:r.values[0],total:r.total,dc:a.dc});s.rolls=s.rolls.slice(-60);s.attempts.push(a.id);return r.success;}
function companionConsequences(s,id){if(['bribe','end:pact'].includes(id)&&s.companions.includes('elyra')){relation(s,'elyra',-35);if(s.relations.elyra<0){s.companions=s.companions.filter(k=>k!=='elyra');s.departed.push('elyra');log(s,'Elyra abandona el grupo: no comparte tu decisión.');}}}
export function execute(s,id,expectedRevision,rng=randomDie){
 if(expectedRevision!==s.revision)throw Error('La situación cambió. Elige una acción actual.');
 const a=available(s).find(x=>x.id===id);if(!a)throw Error('Esta acción ya no está disponible.');
 const n=clone(s),f=n.flags,h=n.hero;n.turn++;n.revision++;let result='';
 if(id.startsWith('go:')){n.location=id.slice(3);if(!n.visited.includes(n.location))n.visited.push(n.location);result=places[n.location].description;}
 else if(id.startsWith('dismiss:')){const k=id.slice(8);n.companions=n.companions.filter(x=>x!==k);result=people[k].name+' se despide y regresa a su lugar habitual.';}
 else if(id.startsWith('end:')){n.ending=id.slice(4);result={public:'El consejo conoce las pruebas. Serah pierde el monopolio del tributo; el valle debe negociar su futuro.',pact:'Serah conserva el mando a cambio de limitar el tributo. Hay orden, pero parte de la población desconfía.',relief:'Los vecinos recuperan la administración de las reservas. La defensa depende ahora de su cooperación.'}[n.ending];if(f.captainPledge&&n.ending!=='pact'){relation(n,'captain',-40);result+=' Serah considera que rompiste tu palabra; tu relación con ella se deteriora.';}}
 else if(a.skill){const ok=skillRoll(n,a,rng);switch(id){
 case 'trail':if(ok){f.trail=f.side=true;}result=ok?'Las huellas revelan el cargamento y una senda lateral.':'Pierdes el rastro entre la ceniza.';break;
 case 'inspect':if(ok){f.trail=f.side=true;}result=ok?'Las marcas del carro revelan la ruta oculta y las cajas de suministros.':'Las marcas son ilegibles; puedes probar otro método.';break;
 case 'persuadeElyra':if(ok)relation(n,'elyra',25);result=ok?'Elyra reconoce tu compromiso. «Quizá podamos viajar juntos».':'Elyra mantiene sus reservas.';break;
 default:if(ok)f.gate=true;result=ok?'Superas el control y el paso a la fortaleza queda abierto.':'El método falla; el paso sigue cerrado. Prueba otra vía.';
 }}
 else switch(id){
 case 'rumor':f.rumor=true;result='Mira: «Las reservas se llevaron al bosque. Los registros del fuerte dirán quién se beneficia». ';break;
 case 'aid':h.gold-=5;f.helped=true;relation(n,'mira',30);relation(n,'elyra',25);result='Mira recibe los suministros. La noticia mejora tu reputación entre quienes protegen el valle.';break;
 case 'returnSupplies':f.helped=true;relation(n,'mira',30);relation(n,'elyra',25);result='Devuelves las reservas recuperadas. Mira organiza su distribución.';break;
 case 'offer':f.offerHeard=true;result='Serah: «Inspecciona los registros, pero promete no exponerlos públicamente antes de hablar conmigo. A cambio tendrás un salvoconducto». Puedes aceptar o buscar otra vía.';break;
 case 'pledge':f.permit=f.captainPledge=true;relation(n,'captain',15);result='Aceptas el acuerdo reservado. Serah te entrega el salvoconducto; romper tu palabra tendrá consecuencias.';break;
 case 'elyraTalk':result='Elyra: «No sigo a quien sacrifica inocentes. Demuéstrame que puedo confiar en ti». ';break;
 case 'kaelTalk':f.side=true;result='Kael: «El puente no es la única entrada. Hay una senda entre las rocas». ';break;
 case 'recruitElyra':if(n.relations.elyra>=25){enroll(n,'elyra');result='Elyra acepta acompañarte por voluntad propia.';}else result='Elyra rechaza tu propuesta. Necesita una razón para confiar.';break;
 case 'recruitKael':if(f.paidKael||f.trail){enroll(n,'kael');result='Kael acepta la alianza: quiere participar en una expedición que tenga sentido.';}else result='Kael rechaza viajar sin un objetivo concreto o un contrato.';break;
 case 'hireKael':h.gold-=7;f.paidKael=true;enroll(n,'kael');result='Kael acepta el contrato y se incorpora al grupo.';break;
 case 'recover':f.supplies=true;result='Recuperas las cajas. Puedes entregarlas a Mira.';break;
 case 'showPermit':case 'guide':f.gate=true;result=id==='guide'?'Kael encuentra una ruta segura; evitas a la patrulla.':'Toren verifica el sello y permite el paso.';break;
 case 'bribe':h.gold-=10;f.gate=true;relation(n,'guard',-10);result='Toren acepta las monedas y desvía la mirada. La corrupción queda registrada.';break;
 case 'fight':n.battle={hp:n.guardHp,round:1};result='Toren desenvaina su espada. El combate se resuelve por turnos.';break;
 case 'flee':n.battle=null;n.location='woods';if(!n.visited.includes('woods'))n.visited.push('woods');result='Te retiras al bosque. El guardia conserva el control del puente.';break;
 case 'attack':case 'defend':{const b=n.battle;let damage=0;if(id==='attack'){const p=attackRoll(mod(h.abilities.STR)+proficiency(h.level),12,8,mod(h.abilities.STR),rng);damage=p.total;if(n.companions.length)damage+=1;b.hp=Math.max(0,b.hp-damage);n.guardHp=b.hp;}if(b.hp===0){f.gate=f.guardDefeated=true;n.guardHp=0;n.battle=null;result='Derrotas al guardia. La ruta se abre; la violencia queda registrada.';relation(n,'elyra',-10);}else{const e=attackRoll(3,id==='defend'?16:12,6,1,rng);h.hp=Math.max(0,h.hp-e.total);b.round++;result='Ronda '+(b.round-1)+': infliges '+damage+' de daño, recibes '+e.total+'. '+(h.hp?'El combate continúa.':'Caes derrotado.');}break;}
 case 'rest':h.gold-=2;h.hp=h.maxHp;f.rested=true;result='Descansas y recuperas los PG. La habitación queda pagada.';break;
 case 'ledger':f.ledger=true;result='Los registros prueban que parte del tributo se desvía a reservas privadas. Debes decidir qué hacer con esta evidencia.';break;
 default:throw Error('Acción sin resolución.');
 }
 log(n,result);companionConsequences(n,id);return {state:n,result};
}
export function view(s){return {title:campaignTitle,place:places[s.location],people:presentPeople(s).map(k=>({id:k,...people[k],relation:s.relations[k],joined:s.companions.includes(k)})),actions:available(s),objective:s.ending?'Campaña concluida':s.flags.ledger?'Decidir el futuro del valle':s.flags.gate?'Investigar los registros de la fortaleza':'Acceder a la fortaleza por el método que prefieras'};}
