import {newRpg2,campaignTitle,places as rpgPlaces} from './rpg2.mjs';
import {abilities,mod,randomDie,freshCampaign,freshCharacter,newEncounter} from './engine.mjs';
export const species=['Humano','Elfo','Enano','Mediano','Dracónido','Tiefling','Gnomo','Orco','Aasimar','Goliat'];
export const classes={
'Guerrero':{die:10,order:'STR CON DEX WIS CHA INT',saves:['STR','CON'],skills:['Atletismo','Percepción'],gear:'Espada, escudo, armadura, mochila',ac:16},
'Bárbaro':{die:12,order:'STR CON DEX WIS CHA INT',saves:['STR','CON'],skills:['Atletismo','Supervivencia'],gear:'Hacha, jabalinas, mochila',ac:0},
'Bardo':{die:8,order:'CHA DEX CON WIS INT STR',saves:['DEX','CHA'],skills:['Interpretación','Persuasión'],gear:'Instrumento, estoque, armadura de cuero',ac:11,magic:true},
'Clérigo':{die:8,order:'WIS CON STR CHA DEX INT',saves:['WIS','CHA'],skills:['Medicina','Religión'],gear:'Símbolo sagrado, maza, escudo, armadura',ac:16,magic:true},
'Druida':{die:8,order:'WIS CON DEX INT CHA STR',saves:['INT','WIS'],skills:['Naturaleza','Supervivencia'],gear:'Bastón, foco druídico, armadura de cuero',ac:11,magic:true},
'Explorador':{die:10,order:'DEX WIS CON STR INT CHA',saves:['STR','DEX'],skills:['Supervivencia','Percepción'],gear:'Arco, espadas, armadura de cuero',ac:11},
'Hechicero':{die:6,order:'CHA CON DEX WIS INT STR',saves:['CON','CHA'],skills:['Arcanos','Persuasión'],gear:'Foco arcano, daga, mochila',ac:10,magic:true},
'Mago':{die:6,order:'INT CON DEX WIS CHA STR',saves:['INT','WIS'],skills:['Arcanos','Investigación'],gear:'Libro de conjuros, bastón, foco arcano',ac:10,magic:true},
'Monje':{die:8,order:'DEX WIS CON STR INT CHA',saves:['STR','DEX'],skills:['Acrobacias','Perspicacia'],gear:'Bastón, dardos, mochila',ac:0},
'Paladín':{die:10,order:'STR CHA CON WIS DEX INT',saves:['WIS','CHA'],skills:['Atletismo','Persuasión'],gear:'Espada, escudo, armadura, símbolo sagrado',ac:16},
'Pícaro':{die:8,order:'DEX CON CHA WIS INT STR',saves:['DEX','INT'],skills:['Sigilo','Juego de manos'],gear:'Dagas, ganzúas, armadura de cuero',ac:11},
'Brujo':{die:8,order:'CHA CON DEX WIS INT STR',saves:['WIS','CHA'],skills:['Arcanos','Engaño'],gear:'Foco arcano, daga, armadura de cuero',ac:11,magic:true}};
export const backgrounds=['Forastero','Soldado','Erudito','Artista','Criminal','Noble','Acólito','Artesano','Marinero','Huérfano'];
export const skin=['#e1b38f','#a96d4c','#754730','#c2af91','#7c9281','#b66d72'];
export const hair=['#27232b','#6c4232','#c8ae73','#cdd1dd','#543f66'];
export const colors=['#243c48','#5b2639','#314b35','#665032','#44365d'];
export function draft(){return {name:'',species:'Humano',className:'Guerrero',background:'Forastero',personality:'',goal:'',appearance:'',history:'',skin:0,hair:0,cloak:0,style:0,method:'standard',stats:recommend('Guerrero'),rolled:[]};}
export function recommend(className,values=[15,14,13,12,10,8]){const order=(classes[className]||classes.Guerrero).order.split(' ');return Object.fromEntries(order.map((k,i)=>[k,values[i]]));}
export function rolledStats(className,rng=randomDie){const rolls=Array.from({length:6},()=>Array.from({length:4},()=>rng(6)));const scores=rolls.map(r=>[...r].sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0)).sort((a,b)=>b-a);return {stats:recommend(className,scores),rolled:rolls};}
export function validDraft(d){return !!d.name.trim()&&d.name.length<=60&&species.includes(d.species)&&Object.hasOwn(classes,d.className)&&backgrounds.includes(d.background)&&Object.keys(abilities).every(k=>Number.isInteger(d.stats[k])&&d.stats[k]>=3&&d.stats[k]<=18)&&((d.method==='standard'&&Object.values(d.stats).sort((a,b)=>a-b).join()==='8,10,12,13,14,15')||(d.method==='dice'&&d.rolled.length===6&&Object.values(d.stats).sort((a,b)=>a-b).join()===d.rolled.map(r=>[...r].sort((a,b)=>b-a).slice(0,3).reduce((a,b)=>a+b,0)).sort((a,b)=>a-b).join()));}
export function makeCharacter(d){if(!validDraft(d))throw Error('Revisa el nombre y las estadísticas');const cl=classes[d.className],ch=freshCharacter();Object.assign(ch,{name:d.name.trim(),species:d.species,className:d.className,background:d.background,abilities:{...d.stats},skills:[...cl.skills],saves:[...cl.saves],inventory:cl.gear,gold:15,notes:[d.personality,d.goal&&'Meta: '+d.goal,d.appearance&&'Aspecto: '+d.appearance].filter(Boolean).join('\n'),spells:cl.magic?'Magia de clase · lanzamiento avanzado pendiente.':'',traits:'Nivel 1 · perfil inicial simplificado',upgradePoints:0,portrait:{skin:d.skin,hair:d.hair,cloak:d.cloak,style:d.style}});ch.maxHp=ch.hp=Math.max(1,cl.die+mod(ch.abilities.CON));ch.ac=cl.ac===0?10+mod(ch.abilities.DEX)+mod(ch.abilities[d.className==='Monje'?'WIS':'CON']):cl.ac>=16?cl.ac:cl.ac+mod(ch.abilities.DEX);return ch;}
const realms=['Valdoria','Niebla Alta','Eldermar','Las Tierras de Ceniza','Asterwyn','El Reino de los Cuervos'];
const places=['una taberna en la frontera','un puerto cubierto de niebla','un santuario abandonado','un mercado bajo la lluvia','un paso de montaña','una aldea rodeada de bosques'];
const hooks=['un mensajero desaparece dejando un sello quebrado','una extraña luz surge del bosque cada medianoche','una caravana vuelve sin sus viajeros','un mapa sin dueño cambia al tocarlo','una campana suena bajo tierra','un desconocido ofrece una recompensa por una reliquia'];
export function buildCampaign(d,rng=randomDie){const ch=makeCharacter(d),pick=a=>a[rng(6)-1],realm=pick(realms),place=pick(places),hook=pick(hooks),c=freshCampaign(ch.name+' · '+realm);c.character=ch;c.world=realm+' — fantasía medieval original';c.origin={realm,place,hook,seed:[rng(100),rng(100)].join('-')};c.memory='Origen de campaña: '+realm+'; '+place+'; conflicto inicial: '+hook+'. '+ch.notes;c.quests='Misión principal: investigar por qué '+hook+'.';c.encounter=newEncounter();c.introPending=true;c.started=true;c.gallery=[{id:'origin',title:'El comienzo de la leyenda',kind:'scene',seed:Number(c.origin.seed.split('-')[0]),caption:place+' · '+realm}];return c;}
export function openingPrompt(c){return 'Inicia ahora el capítulo I de esta campaña original en español. El personaje '+c.character.name+' es '+c.character.species+' '+c.character.className+', trasfondo '+c.character.background+'. Notas del personaje: '+c.character.notes+'. Mundo: '+c.origin.realm+'. Comienza en '+c.origin.place+'. Conflicto principal: '+c.origin.hook+'. Describe una escena inmersiva de 60 a 90 palabras, presenta una misión y una decisión abierta. No decidas acciones del jugador ni tires dados. No expliques reglas.';}
export function milestone(text){return /\b(traici[oó]n|revelaci[oó]n|artefacto legendario|jefe final|sacrificio|cap[ií]tulo|drag[oó]n|fortaleza)\b/i.test(text);}

export function imagePrompt(c,kind,scene=''){const ch=c.character;const description=[ch.name,ch.species,ch.className,ch.background,ch.notes].filter(Boolean).join(' · ').slice(0,1200);return 'AEGIRON — Infinite Realms. Genera una imagen con IA real (no SVG, no código, no una descripción textual). '+(kind==='portrait'?'Retrato oficial vertical del aventurero, de medio cuerpo, fantasía oscura cinematográfica, ilustración realista con acabado pictórico, armadura y telas detalladas, luz dramática.':'Ilustración panorámica 16:9 de una escena importante de la aventura, fantasía oscura cinematográfica, acabado pictórico realista, luz dramática. Si aparece el aventurero, conserva su rostro, vestimenta y rasgos; usa el retrato adjunto si lo proporciono.')+' Sin texto ni marcas de agua. Aventurero: '+description+(kind==='scene'?'. Mundo: '+String(c.world).slice(0,160)+'. Escena: '+String(scene).slice(0,1600):'');}
export function makeChatDraft(c,action='',promptText=''){return {id:globalThis.crypto.randomUUID(),intro:!!c.introPending,action:c.introPending?'':String(action).trim().slice(0,1000),journalCount:c.journal.length,prompt:'AEGIRON — Infinite Realms. Responde únicamente con la narración de Dungeon Master en español, sin imágenes ni encabezados técnicos. '+String(promptText).slice(0,19000)};}
export function validChatDraft(c,d){return !!d&&typeof d.prompt==='string'&&typeof d.action==='string'&&d.journalCount===c.journal.length&&d.intro===!!c.introPending&&(d.intro||!!d.action.trim());}

export function instantOpening(c){const o=c.origin||{realm:c.world,place:'un camino desconocido',hook:'un rumor inquietante'};return 'Capítulo I — '+o.realm+'\n\n'+c.character.name+' llega a '+o.place+'. Algo rompe la calma: '+o.hook+'. El destino acaba de abrir una puerta.\n\n¿Qué decides hacer?';}
export function localImagePrompt(c,kind,scene=''){const ch=c.character;return (kind==='portrait'?'masterpiece, cinematic dark fantasy, highly detailed realistic painterly half-body character portrait, dramatic chiaroscuro, intricate armor, sharp expressive eyes, ':'masterpiece, cinematic dark fantasy landscape, atmospheric dramatic lighting, highly detailed realistic illustration, ')+[ch.species,ch.className,ch.notes].filter(Boolean).join(', ').slice(0,950)+(kind==='scene'?', '+String(scene).slice(0,1100):'');}

// W00.3.1: RPG creation does not invoke the archived random-world generator.
// Character is a display/art profile; mutable rules live only in rpg2.hero.
export const RPG_PROFILE_FORMAT='rpg2-profile-v1';
export const ORIGIN_LIMITS=Object.freeze({history:6000,personality:300,goal:300,appearance:600});
export function createRpgCampaign(d){
 const full=makeCharacter(d);
 const heroOrigin={background:d.background};
 for(const [key,max] of Object.entries(ORIGIN_LIMITS)){
  const value=d[key]??'';
  if(typeof value!=='string'||value.length>max)throw Error('Texto del origen inválido: '+key);
  heroOrigin[key]=value;
 }
 const c=freshCampaign(full.name+' · '+campaignTitle);
 c.recordFormat=RPG_PROFILE_FORMAT;
 c.character={name:full.name,species:full.species,className:full.className,background:full.background,portrait:{...full.portrait},notes:[heroOrigin.personality,heroOrigin.goal&&'Meta: '+heroOrigin.goal,heroOrigin.appearance&&'Aspecto: '+heroOrigin.appearance].filter(Boolean).join('\n')};
 c.heroOrigin=heroOrigin;
 c.world='Valdoria · territorio piloto';
 c.rpg2=newRpg2(full);
 c.gallery=[{id:'origin',title:'Llegada a Valdoria',kind:'scene',seed:1,caption:rpgPlaces[c.rpg2.location].name+' · '+rpgPlaces[c.rpg2.location].description}];
 c.started=true;c.introPending=false;
 return c;
}
