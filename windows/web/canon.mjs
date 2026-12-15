// W00.4 — Canon contract v1. No editorial lore or prototype migration.
const fail=msg=>{throw Error('Canon v1: '+msg);};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&(Object.getPrototypeOf(x)===Object.prototype||Object.getPrototypeOf(x)===null);
const own=(o,k)=>Object.hasOwn(o,k);
const integer=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const text=(x,max=300)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const slug=(x,prefix)=>typeof x==='string'&&x.length<=80&&new RegExp('^'+prefix+':[a-z0-9]+(?:-[a-z0-9]+)*$').test(x);
function exact(x,keys,label){if(!obj(x)||Object.keys(x).length!==keys.length||keys.some(k=>!own(x,k)))fail(label+' tiene campos desconocidos o ausentes');}
function list(x,max,label){if(!Array.isArray(x)||x.length>max)fail(label+' no es una lista válida');}
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
const groups={regions:'region',locations:'place',routes:'route',species:'species',factions:'faction',characters:'npc',facts:'fact'};
const locationKinds=['city','village','fortress','road','forest','mountain','cave','dungeon','temple','port','interior','ruin','camp','sea','other'];
const compiled=new WeakMap();
export function compileCanon(raw){
 exact(raw,['schemaVersion','canonId','canonVersion','name','startEpoch','regions','locations','routes','species','factions','characters','facts'],'catálogo');
 if(raw.schemaVersion!==1||!slug(raw.canonId,'world')||!integer(raw.canonVersion,1,1000000)||!text(raw.name,120)||!integer(raw.startEpoch,-1000000,1000000))fail('identidad, versión o época incompatible');
 const index=new Map();
 for(const [group,prefix] of Object.entries(groups)){
  list(raw[group],20000,group);
  for(const r of raw[group]){
   if(!obj(r)||!slug(r.id,prefix)||index.has(r.id))fail('ID inválido o duplicado en '+group);
   index.set(r.id,{group,r});
  }
 }
 const ref=(id,group,label)=>{const entry=index.get(id);if(!entry||(group&&entry.group!==group))fail('referencia inválida: '+label+' '+id);return entry.r;};
 const label=(r)=>{if(!text(r.name,120))fail('nombre inválido: '+r.id);};
 for(const r of raw.regions){exact(r,['id','name','parentId','x','y'],'región');label(r);if(r.parentId!==null)ref(r.parentId,'regions',r.id);if(!integer(r.x,0,10000)||!integer(r.y,0,10000))fail('coordenadas: '+r.id);}
 for(const r of raw.locations){
  exact(r,['id','name','regionId','parentId','kind','availability','x','y'],'lugar');label(r);ref(r.regionId,'regions',r.id);
  if(r.parentId!==null){const p=ref(r.parentId,'locations',r.id);if(p.regionId!==r.regionId||r.availability==='playable'&&p.availability!=='playable')fail('parent incompatible: '+r.id);}
  if(!locationKinds.includes(r.kind)||!['playable','planned'].includes(r.availability)||!integer(r.x,0,10000)||!integer(r.y,0,10000))fail('tipo, acceso o coordenadas: '+r.id);
 }
 // Each hierarchy is checked iteratively, with memoized completed branches.
 for(const group of ['regions','locations']){
  const done=new Set();
  for(const r of raw[group]){
   let id=r.id;const path=new Set();
   while(id!==null&&!done.has(id)){if(path.has(id))fail('jerarquía cíclica: '+id);path.add(id);id=ref(id,group,id).parentId;}
   for(const node of path)done.add(node);
  }
 }
 const edges=new Set();
 for(const r of raw.routes){
  exact(r,['id','fromId','toId','bidirectional','cost'],'ruta');
  const a=ref(r.fromId,'locations',r.id),b=ref(r.toId,'locations',r.id);
  if(a===b||a.availability!=='playable'||b.availability!=='playable'||typeof r.bidirectional!=='boolean'||!integer(r.cost,1,100000))fail('ruta no transitable: '+r.id);
  const add=(x,y)=>{const key=x+'>'+y;if(edges.has(key))fail('ruta duplicada: '+key);edges.add(key);};add(a.id,b.id);if(r.bidirectional)add(b.id,a.id);
 }
 for(const r of raw.species){exact(r,['id','name'],'especie');label(r);}
 for(const r of raw.factions){
  exact(r,['id','name','kind','seatId','leaderId'],'facción');label(r);
  if(!['kingdom','guild','order','house','company','cult','other'].includes(r.kind))fail('tipo de facción: '+r.id);
  if(r.seatId!==null)ref(r.seatId,'locations',r.id);
  if(r.leaderId!==null){const leader=ref(r.leaderId,'characters',r.id);if(leader.factionId!==r.id)fail('líder sin afiliación coherente: '+r.id);}
 }
 for(const r of raw.characters){
  exact(r,['id','name','tier','speciesId','homeId','factionId'],'personaje');label(r);
  if(!['A','B','C'].includes(r.tier))fail('categoría de personaje: '+r.id);
  ref(r.speciesId,'species',r.id);ref(r.homeId,'locations',r.id);if(r.factionId!==null)ref(r.factionId,'factions',r.id);
 }
 for(const r of raw.facts){
  exact(r,['id','epoch','subjectIds','description'],'hecho');
  if(!integer(r.epoch,-1000000,raw.startEpoch)||!text(r.description,4000))fail('hecho fuera de cronología: '+r.id);
  list(r.subjectIds,100,r.id);if(!r.subjectIds.length||new Set(r.subjectIds).size!==r.subjectIds.length)fail('sujetos del hecho: '+r.id);
  for(const id of r.subjectIds){ref(id,null,r.id);if(index.get(id).group==='facts')fail('hecho referido como sujeto: '+r.id);}
 }
 // Clone first so an editor cannot mutate a validated catalog through its input.
 const canon=freeze(JSON.parse(JSON.stringify(raw)));
 const byId=new Map(Object.keys(groups).flatMap(g=>canon[g].map(r=>[r.id,{group:g,r}])));
 compiled.set(canon,byId);
 return canon;
}
function lookup(canon,id,group){const idx=compiled.get(canon);if(!idx)fail('catálogo no compilado');const item=idx.get(id);if(!item||item.group!==group)fail('referencia de estado inválida: '+id);return item.r;}
function playable(canon,id){const p=lookup(canon,id,'locations');if(p.availability!=='playable')fail('lugar todavía no jugable: '+id);return p;}
export function createWorldState(canon,saveId,startId){
 playable(canon,startId);
 const s={schemaVersion:1,canonId:canon.canonId,canonVersion:canon.canonVersion,saveId,tick:0,revision:0,locationId:startId,discoveredIds:[startId],npcOverrides:{},factionOverrides:{}};
 validateWorldState(canon,s);return s;
}
// Minimal per-save overlay. No simulation or event reducer until W03/W05/W11.
export function validateWorldState(canon,s){
 exact(s,['schemaVersion','canonId','canonVersion','saveId','tick','revision','locationId','discoveredIds','npcOverrides','factionOverrides'],'estado');
 if(s.schemaVersion!==1||s.canonId!==canon.canonId||s.canonVersion!==canon.canonVersion||!text(s.saveId,160)||!integer(s.tick,0,Number.MAX_SAFE_INTEGER)||!integer(s.revision,0,Number.MAX_SAFE_INTEGER))fail('estado o versión incompatible; requiere migración explícita');
 playable(canon,s.locationId);list(s.discoveredIds,20000,'descubrimientos');
 if(new Set(s.discoveredIds).size!==s.discoveredIds.length||!s.discoveredIds.includes(s.locationId))fail('descubrimientos incompatibles');
 for(const id of s.discoveredIds)playable(canon,id);
 if(!obj(s.npcOverrides)||!obj(s.factionOverrides))fail('overrides inválidos');
 for(const [id,v] of Object.entries(s.npcOverrides)){lookup(canon,id,'characters');exact(v,['locationId','alive'],id);playable(canon,v.locationId);if(typeof v.alive!=='boolean')fail('estado vital: '+id);}
 for(const [id,v] of Object.entries(s.factionOverrides)){lookup(canon,id,'factions');exact(v,['status'],id);if(!['active','divided','dissolved'].includes(v.status))fail('estado de facción: '+id);}
 return true;
}
