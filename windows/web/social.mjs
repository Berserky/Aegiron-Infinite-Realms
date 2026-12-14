import {fixedEnemy,characterLaw,clampBond} from './story.mjs';
import {recordSocietyEvent} from './society.mjs';
// Authoritative local social rules. No remote score mutation or extra inference.
import {mod,proficiency} from './engine.mjs';
const str=(v,n=160)=>typeof v==='string'?v.trim().slice(0,n):'';
const arr=v=>Array.isArray(v)?v:[];
const num=(v,lo,hi,d=0)=>Number.isFinite(v)?Math.max(lo,Math.min(hi,Math.trunc(v))):d;
const fold=v=>str(v,2000).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const words=v=>fold(v).match(/[\p{L}\p{N}]+/gu)?.join(' ')||'';
export const axes=['affinity','trust','respect','fear'];
const attributes=['STR','DEX','CON','INT','WIS','CHA'];
const jobs={
 civilian:{label:'Civil',level:1,a:[10,10,10,10,11,10],die:6,armor:0,weapon:4,traits:'Prudente; valora su seguridad'},
 merchant:{label:'Comerciante',level:1,a:[9,11,10,12,12,14],die:6,armor:0,weapon:4,traits:'Pragmático; valora el intercambio justo'},
 traveler:{label:'Viajero',level:2,a:[11,14,12,11,13,11],die:8,armor:2,weapon:6,traits:'Independiente; valora la cooperación'},
 guard:{label:'Guardia',level:2,a:[14,12,14,10,12,10],die:8,armor:4,weapon:6,traits:'Disciplinado; protege el orden'},
 mercenary:{label:'Mercenario',level:3,a:[15,13,14,10,11,11],die:10,armor:3,weapon:8,traits:'Profesional; valora el pago y la palabra'},
 outlaw:{label:'Forajido',level:2,a:[12,15,12,10,11,10],die:8,armor:2,weapon:6,traits:'Desconfiado; valora la discreción'},
 scholar:{label:'Erudito',level:2,a:[8,10,10,16,13,12],die:6,armor:0,weapon:4,traits:'Curioso; valora el conocimiento'}
};
function role(n){const t=fold(n.description+' '+n.name);if(/taberner|mercader|comerci|herrero/.test(t))return 'merchant';if(/guardia|soldado|capitan/.test(t))return 'guard';if(/mercenari|guerrero/.test(t))return 'mercenary';if(/bandido|ladron|forajid/.test(t))return 'outlaw';if(/mago|erudito|sabio|escriba/.test(t))return 'scholar';if(/viajer|explorador|cazador/.test(t))return 'traveler';return 'civilian';}
function profile(n,prior){const type=Object.hasOwn(jobs,prior?.role)?prior.role:role(n),j=jobs[type];const ability=Object.fromEntries(attributes.map((k,i)=>[k,j.a[i]]));const hp=Math.max(1,j.die+mod(ability.CON)+(j.level-1)*(Math.floor(j.die/2)+1+mod(ability.CON)));return {role:type,level:j.level,abilities:ability,maxHp:hp,hp:num(prior?.hp,0,hp,hp),ac:10+mod(ability.DEX)+j.armor,attack:mod(ability.STR)+proficiency(j.level),damageSides:j.weapon,damageBonus:mod(ability.STR),traits:j.traits,goal:str(prior?.goal,160)||str(n.goal,160)||'Proteger sus intereses y continuar su vida.'};}
export function socialWorld(g){if(!g)return null;if(!g.social||g.social.version!==1)g.social={version:1,regions:[],events:[]};const s=g.social;if(!Array.isArray(s.regions))s.regions=[];if(!Array.isArray(s.events))s.events=[];for(const n of g.npcs||[]){if(!n.profile||!n.bond){n.profile=profile(n,n.profile);n.bond={affinity:0,trust:0,respect:0,fear:0,met:false};}}return s;}
export function restoreSocial(g,input){g.social={version:1,regions:[],events:[]};for(const n of g.npcs){const old=arr(input?.npcs).find(x=>x.id===n.id&&words(x.name)===words(n.name));n.profile=profile(n,old?.profile);n.bond={affinity:num(old?.bond?.affinity,-100,100),trust:num(old?.bond?.trust,-100,100),respect:num(old?.bond?.respect,-100,100),fear:num(old?.bond?.fear,0,100),met:old?.bond?.met===true};}const ids=new Set(g.places.map(p=>p.id));for(const x of arr(input?.social?.regions).slice(0,150)){if(!ids.has(x.place)||g.social.regions.some(r=>r.place===x.place))continue;g.social.regions.push({place:x.place,aid:num(x.aid,0,100),crime:num(x.crime,0,100),menace:num(x.menace,0,100),service:num(x.service,0,100)});}g.social.events=arr(input?.social?.events).slice(-160).filter(x=>ids.has(x?.place)&&typeof x.key==='string'&&typeof x.kind==='string').map(x=>({key:str(x.key,220),kind:str(x.kind,40),place:x.place,target:str(x.target,80),reason:str(x.reason,180),public:x.public===true,delta:Object.fromEntries(axes.map(k=>[k,num(x.delta?.[k],-25,25)]))}));return g.social;}
export function disposition(n){const b=n.bond||{};if(n.profile?.hp===0)return 'Incapacitado';if(!b.met)return 'Desconocido';if(b.affinity<=-45||b.trust<=-50)return 'Enemigo';if(b.fear>=40)return 'Temeroso';if(b.trust>=50&&b.affinity>=45)return 'Aliado';if(b.trust>=25&&b.affinity>=20)return 'Amigo';if(b.affinity<=-15||b.trust<=-15)return 'Desconfiado';if(b.respect>=30)return 'Respetuoso';return 'Conocido';}
export function reputation(g,place=g.current){const s=socialWorld(g);const r=s.regions.find(x=>x.place===place)||{place,aid:0,crime:0,menace:0,service:0};const tags=[];if(r.aid>=30)tags.push('Héroe');else if(r.aid>=10)tags.push('Benefactor');if(r.crime>=20)tags.push('Criminal');if(r.menace>=30)tags.push('Villano temido');else if(r.menace>=10)tags.push('Intimidante');if(r.service>=15)tags.push('Mercenario');return {...r,tags:tags.length?tags:['Sin reputación notable']};}
export function presentNpc(g,name){if(!g||!words(name))return null;const v=words(name);return g.npcs.find(n=>n.location===g.current&&(n.id===name||words(n.name)===v))||null;}
export function actionNpc(g,action){if(!g)return null;const v=' '+words(action)+' ';const found=g.npcs.filter(n=>n.location===g.current&&v.includes(' '+words(n.name)+' '));return found.length===1?found[0]:null;}
const effects={
 meet:{affinity:0,trust:0,respect:0,fear:0},
 persuade:{affinity:3,trust:4,respect:2,fear:0},
 refused:{affinity:-1,trust:-2,respect:0,fear:0},
 deceive:{affinity:0,trust:0,respect:0,fear:0},
 exposed:{affinity:-8,trust:-15,respect:-4,fear:0},
 intimidate:{affinity:-8,trust:-6,respect:2,fear:14},
 threatFailed:{affinity:-5,trust:-5,respect:-3,fear:2},
 help:{affinity:10,trust:8,respect:5,fear:-4},
 insult:{affinity:-8,trust:-4,respect:-3,fear:0},
 apology:{affinity:3,trust:3,respect:1,fear:-2},
 betrayal:{affinity:-20,trust:-25,respect:-8,fear:3},
 paidService:{affinity:3,trust:5,respect:5,fear:0},
 assault:{affinity:-22,trust:-25,respect:-6,fear:10},
 victory:{affinity:-8,trust:-5,respect:8,fear:14},
 theftSeen:{affinity:-12,trust:-20,respect:-5,fear:0}
};
export function socialEvent(g,n,kind,reason,key,isPublic=false){const s=socialWorld(g),effect=effects[kind];if(!effect||!n||!g.npcs.includes(n)||n.location!==g.current)return null;const unique=str(key,220);if(!unique||s.events.some(e=>e.key===unique))return null;const b=n.bond,delta={};for(const a of axes){const prev=b[a];b[a]=num(prev+effect[a],a==='fear'?0:-100,100);delta[a]=b[a]-prev;}clampBond(g,n);b.met=true;if(isPublic){let r=s.regions.find(x=>x.place===g.current);if(!r){r={place:g.current,aid:0,crime:0,menace:0,service:0};s.regions.push(r);}const v={help:{aid:10},paidService:{service:8},assault:{crime:12,menace:10},theftSeen:{crime:10},betrayal:{crime:8,menace:4},intimidate:{menace:5},insult:{menace:2}}[kind]||{};for(const k of Object.keys(v))r[k]=num(r[k]+v[k],0,100);}
 const e={key:unique,kind,place:g.current,target:n.id,reason:str(reason,180),public:!!isPublic,delta};s.events.push(e);s.events=s.events.slice(-160);recordSocietyEvent(g,e);return e;}
export function socialDifficulty(g,n,skill,base=15){if(!n||!['Persuasión','Engaño','Intimidación','Perspicacia'].includes(skill))return base;socialWorld(g);const b=n.bond,p=n.profile.abilities;let offset=0;if(skill==='Persuasión')offset=b.trust>=25&&b.affinity>=15?-5:b.trust<=-20||b.affinity<=-25?5:0;if(skill==='Engaño'||skill==='Perspicacia')offset=mod(p.WIS)>=2?5:0;if(skill==='Intimidación')offset=b.fear>=25?-5:b.respect>=35&&b.fear<10?5:0;return num(base+offset,10,20,15);}
export function resolveSocialCheck(c,p,success){const g=c.living;if(!g)return null;const n=presentNpc(g,p.targetId)||actionNpc(g,p.action);if(!n)return null;if(fixedEnemy(g,n)&&['Persuasión','Engaño'].includes(p.skill))return null;const kind=p.skill==='Persuasión'?(success?'persuade':'refused'):p.skill==='Engaño'?(success?'deceive':'exposed'):p.skill==='Intimidación'?(success?'intimidate':'threatFailed'):null;if(!kind)return null;return socialEvent(g,n,kind,p.action,'check:'+kind+':'+n.id+':'+(characterLaw(g,n)?Math.floor((g.society?.clock||0)/12):words(p.action).slice(0,120)),false);}
export function narrativeSocial(g,reply,action,resolved=false,arrival=false){if(!g||arrival)return [];socialWorld(g);const out=[],t=words(action),negative=/\b(no quiero|no voy a|no intento|sin intentar|si puedo|si pudiera)\b/.test(t);if(negative)return out;
 // Only an accepted, completed scene may award effects. For a resolved roll, only witnessed theft uses a proposal.
 const rules={help:/\b(ayudo|ayudar|salvo|salvar|protejo|proteger|rescato|rescatar|curo|curar)\b/,insult:/\b(insulto|insultar|ofendo|ofender|humillo|humillar)\b/,apology:/\b(disculpo|disculpas|perdon|perdona)\b/,betrayal:/\b(traiciono|traicionar|traicion)\b/,paidService:/\b(entrego|cumplo|completo|termino|finalizo)\b/,theftSeen:/\b(robo|robar|hurto|hurtar|sustraigo)\b/};
 for(const x of arr(reply?.social).slice(0,2)){if(!x||!Object.hasOwn(rules,x.kind)||!rules[x.kind].test(t))continue;if(g.story&&['help','paidService'].includes(x.kind))continue;if(resolved&&x.kind!=='theftSeen'||!resolved&&x.kind==='theftSeen')continue;const n=presentNpc(g,x.target);if(!n||!words(reply.text).includes(words(n.name))||!actionNpc(g,action)||actionNpc(g,action).id!==n.id)continue;if(n.profile.hp===0&&x.kind!=='help')continue;const witness=arr(x.witnesses).some(w=>{const other=presentNpc(g,w);return other&&other.id!==n.id&&words(reply.text).includes(words(other.name));});const key='scene:'+x.kind+':'+n.id+':'+t.slice(0,120);const event=socialEvent(g,n,x.kind,action,key,witness);if(event)out.push(event);}
 const n=actionNpc(g,action);if(n&&!n.bond.met){const event=socialEvent(g,n,'meet',action,'meet:'+n.id,false);if(event)out.push(event);}return out;}
export function npcEnemy(n){const p=n?.profile;if(!p)return null;return {name:n.name,hp:p.maxHp,ac:p.ac,attack:p.attack,damageSides:p.damageSides,damageBonus:p.damageBonus,xp:25*p.level,initiative:mod(p.abilities.DEX)};}
export function socialSummary(g,n){socialWorld(g);return {id:n.id,name:n.name,role:jobs[n.profile.role].label,disposition:disposition(n),...n.bond,traits:n.profile.traits,goal:n.profile.goal,level:n.profile.level,hp:n.profile.hp,cha:n.profile.abilities.CHA};}
export function socialLabel(n){return jobs[n.profile.role]?.label||'Civil';}
