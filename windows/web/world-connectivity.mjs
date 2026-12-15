// W02.2 — planned network. Estimates are cartographic previews, NEVER travel permissions.
import {worldBible} from './world-bible.mjs';
import {worldFrame,worldPosition} from './world-atlas.mjs';
const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
const canon=worldBible.canon;
const places=new Map(canon.locations.map(p=>[p.id,p]));
const regions=new Map(canon.regions.map(r=>[r.id,r]));
const corridors=new Map(worldBible.plannedCorridors.map(c=>[c.id,c]));
const pid=s=>'place:'+s;
const anchor=id=>{const p=places.get(id);if(!p||p.parentId!==null)throw Error('Anclaje de viaje inválido: '+id);return p;};
export const transportProfiles=freeze({
 road:{mode:'foot',kmPerDay:28,detour:1.25},
 trail:{mode:'foot',kmPerDay:20,detour:1.4},
 mountain:{mode:'foot',kmPerDay:15,detour:1.55},
 river:{mode:'boat',kmPerDay:45,reverseKmPerDay:22,detour:1.3},
 sea:{mode:'ship',kmPerDay:110,detour:1.15}
});
const km=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])*worldFrame.widthKm/worldFrame.width;
const pointOk=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=10000);
const row=(id,a,b,kind,requirements,closedSeasons=[],corridorId=null,waypoints=[])=>({id:'connection:'+id,fromId:pid(a),toId:pid(b),kind,requirements,closedSeasons,corridorId,waypoints,bidirectional:true,status:'planned'});
const raw=[
 // Regional network: all surface anchors reachable in the design graph, not in the RPG.
 row('val-villa-vado','valdoria-villa','vado-albor','road',['supplies']),
 row('val-villa-bosque','valdoria-villa','bosque-cenizas','trail',['supplies']),
 row('val-bosque-puente','bosque-cenizas','puente-guardia','trail',['supplies']),
 row('val-puente-cuervo','puente-guardia','fortaleza-cuervo','road',['supplies','authority-review']),
 row('val-vado-sauce','vado-albor','puerto-sauce','road',['supplies']),
 row('val-sauce-delta','puerto-sauce','delta-tres-bocas','trail',['supplies','flood-review']),
 row('khar-kar-paso','kar-drum','paso-tres-dientes','mountain',['supplies','cold-gear'],['winter']),
 row('khar-kar-mina','kar-drum','mina-aural','mountain',['supplies','cold-gear']),
 row('khar-mina-glaciar','mina-aural','glaciar-silente','mountain',['supplies','cold-gear'],['winter']),
 row('khar-kar-brasa','kar-drum','bastion-brasa','mountain',['supplies','cold-gear']),
 row('leth-lira-bosque','liravenn','bosque-velos','trail',['supplies','forest-review']),
 row('leth-bosque-santuario','bosque-velos','santuario-ramas','trail',['supplies','forest-review']),
 row('leth-lira-vado','liravenn','vado-naciente','road',['supplies']),
 row('leth-lira-cendal','liravenn','ruinas-cendal','trail',['supplies','expedition-review']),
 row('sar-thal-puerto','thal-sar','puerto-mareas','road',['supplies']),
 row('sar-thal-salinas','thal-sar','salinas-vidrio','road',['supplies']),
 row('sar-thal-paso','thal-sar','paso-estuario','road',['supplies']),
 row('sar-puerto-cripta','puerto-mareas','cripta-faro','trail',['supplies','expedition-review','tide-review']),
 row('nam-azhar-oasis','azhar','oasis-tres-pozos','road',['supplies','water-reserve']),
 row('nam-oasis-garganta','oasis-tres-pozos','garganta-ocre','road',['supplies','water-reserve']),
 row('nam-azhar-dunas','azhar','mar-dunas','trail',['supplies','water-reserve']),
 row('nam-azhar-observatorio','azhar','observatorio-calcinado','trail',['supplies','water-reserve','expedition-review']),
 row('vey-alta-aguja','veyr-alta','puerto-aguja','road',['supplies']),
 row('vey-aguja-campanas','puerto-aguja','isla-campanas','sea',['vessel','weather-review','landing-review']),
 row('vey-aguja-arrecife','puerto-aguja','arrecife-luto','sea',['vessel','weather-review','tide-review']),
 row('vey-aguja-cueva','puerto-aguja','cueva-marea','sea',['vessel','weather-review','landing-review','tide-review']),
 // Preserve all 8 W01 corridors, including their direction labels and endpoints.
 row('c1','paso-tres-dientes','puente-guardia','mountain',['supplies','cold-gear','authority-review'],['winter'],'corridor:c1',[[4300,3000]]),
 row('c2','vado-naciente','vado-albor','river',['boat','flood-review'],[],'corridor:c2',[[5900,4652]]),
 row('c3','paso-estuario','vado-naciente','road',['supplies','authority-review'],[],'corridor:c3',[[6100,5300]]),
 row('c4','garganta-ocre','vado-albor','road',['supplies','water-reserve'],[],'corridor:c4',[[4400,6100]]),
 row('c5','salinas-vidrio','oasis-tres-pozos','road',['supplies','water-reserve','authority-review'],[],'corridor:c5',[[5900,7350]]),
 row('c6','puerto-aguja','puerto-sauce','sea',['vessel','weather-review'],[],'corridor:c6',[[2700,4800]]),
 // Long exterior sea route explicitly rounds the southern edge rather than crossing land in a straight line.
 row('c7','puerto-mareas','puerto-aguja','sea',['vessel','weather-review','supplies'],[],'corridor:c7',[[9900,6900],[9900,9850],[9700,9980],[2850,9980],[2750,6800],[2600,5000]]),
 row('c8','bastion-brasa','santuario-ramas','mountain',['supplies','cold-gear','forest-review'],['winter'],'corridor:c8',[[5900,2300]])
];
function makeConnection(r){
 const a=anchor(r.fromId),b=anchor(r.toId),p=transportProfiles[r.kind];
 if(!p||a.id===b.id||!r.waypoints.every(pointOk))throw Error('Conexión inválida '+r.id);
 const points=[worldPosition(a.id).point,...r.waypoints,worldPosition(b.id).point];
 const directKm=Math.ceil(km(points[0],points.at(-1)));
 const lineKm=points.slice(1).reduce((n,x,i)=>n+km(points[i],x),0);
 const distanceKm=Math.max(1,directKm,Math.ceil(lineKm*p.detour));
 // Calendar-hour estimates include the normal daily rest convention, not continuous movement.
 const durationHours=Math.max(1,Math.ceil(distanceKm/p.kmPerDay*24));
 const reverseHours=Math.max(1,Math.ceil(distanceKm/(p.reverseKmPerDay||p.kmPerDay)*24));
 return {...r,mode:p.mode,points,directKm,distanceKm,durationHours,reverseHours,geometryStatus:'schematic'};
}
export const connections=freeze(raw.map(makeConnection));
const byConnection=new Map(connections.map(c=>[c.id,c]));
const allowedRequirements=new Set(['supplies','authority-review','flood-review','cold-gear','forest-review','expedition-review','tide-review','water-reserve','vessel','weather-review','landing-review','boat']);
export const accessLinks=freeze(canon.locations.filter(p=>p.parentId!==null).map(p=>({
 id:'access:'+p.id.slice(6),parentId:p.parentId,childId:p.id,kind:'enter',status:'planned',requires:['present-at-parent','access-review']
})));
export function locationHierarchy(id){
 const p=places.get(id);if(!p)throw Error('Lugar desconocido: '+id);
 const chain=[];let cursor=p;
 while(cursor){chain.unshift({id:cursor.id,name:cursor.name,kind:cursor.kind});cursor=cursor.parentId===null?null:places.get(cursor.parentId);}
 const regional=[];let r=regions.get(p.regionId);while(r){regional.unshift({id:r.id,name:r.name,kind:'region'});r=r.parentId===null?null:regions.get(r.parentId);}
 return [{id:canon.canonId,name:canon.name,kind:'world'},...regional,...chain];
}
export function inspectLocation(id){
 const p=places.get(id);if(!p)throw Error('Lugar desconocido: '+id);
 return {location:p,hierarchy:locationHierarchy(id),children:canon.locations.filter(x=>x.parentId===id),connections:connections.filter(x=>x.fromId===id||x.toId===id),access:accessLinks.filter(x=>x.parentId===id||x.childId===id),canTravel:false};
}
const seasonNames=['spring','summer','autumn','winter'];
export function previewJourney(fromId,toId,{season='summer',modes=['foot','boat','ship']}={}){
 anchor(fromId);anchor(toId);
 if(!seasonNames.includes(season)||!Array.isArray(modes)||!modes.length||modes.some(x=>!['foot','boat','ship'].includes(x)))throw Error('Opciones de itinerario inválidas');
 const adjacency=new Map(canon.locations.filter(p=>p.parentId===null).map(p=>[p.id,[]]));
 for(const c of connections){
  if(!modes.includes(c.mode)||c.closedSeasons.includes(season))continue;
  adjacency.get(c.fromId).push({connectionId:c.id,fromId:c.fromId,toId:c.toId,hours:c.durationHours});
  if(c.bidirectional)adjacency.get(c.toId).push({connectionId:c.id,fromId:c.toId,toId:c.fromId,hours:c.reverseHours});
 }
 const best=new Map([[fromId,0]]),previous=new Map(),pending=new Set(adjacency.keys());
 while(pending.size){
  let here=null,hours=Infinity;for(const id of pending){const h=best.get(id)??Infinity;if(h<hours){here=id;hours=h;}}
  if(here===null)break;pending.delete(here);if(here===toId)break;
  for(const e of adjacency.get(here)){const n=hours+e.hours;if(n<(best.get(e.toId)??Infinity)){best.set(e.toId,n);previous.set(e.toId,e);}}
 }
 if(!best.has(toId))return null;
 const legs=[];let here=toId;
 while(here!==fromId){const e=previous.get(here);if(!e)throw Error('Itinerario incompleto');const c=byConnection.get(e.connectionId);legs.unshift({...e,mode:c.mode,distanceKm:c.distanceKm,requirements:[...c.requirements]});here=e.fromId;}
 return {status:'planned',canTravel:false,fromId,toId,season,legs,distanceKm:legs.reduce((n,e)=>n+e.distanceKm,0),durationHours:best.get(toId),requirements:[...new Set(legs.flatMap(e=>e.requirements))]};
}
export function validateConnectivity(){
 const ids=new Set(),edges=new Set(),coveredCorridors=new Set(),coveredPlaces=new Set();
 for(const c of connections){
  const a=anchor(c.fromId),b=anchor(c.toId);
  const pair=[a.id,b.id].sort().join('|');
  if(ids.has(c.id)||edges.has(pair)||c.status!=='planned'||c.geometryStatus!=='schematic'||c.bidirectional!==true)throw Error('Conexión duplicada o activada '+c.id);
  ids.add(c.id);edges.add(pair);coveredPlaces.add(a.id);coveredPlaces.add(b.id);
  if(c.distanceKm<c.directKm||c.directKm<=0||c.durationHours<=0||c.reverseHours<=0||!c.points.every(pointOk)||!c.requirements.length||c.requirements.some(x=>!allowedRequirements.has(x))||c.closedSeasons.some(x=>!seasonNames.includes(x)))throw Error('Coste o requisito inválido '+c.id);
  if(c.kind==='sea'&&!c.requirements.includes('vessel')||c.kind==='river'&&!c.requirements.includes('boat'))throw Error('Transporte sin requisito '+c.id);
  if(c.corridorId){const r=corridors.get(c.corridorId);if(!r||coveredCorridors.has(r.id)||r.fromId!==a.id||r.toId!==b.id||r.mode!==c.kind)throw Error('Corredor alterado '+c.id);coveredCorridors.add(r.id);}
  else if(a.regionId!==b.regionId)throw Error('Enlace interregional sin corredor '+c.id);
 }
 if(coveredCorridors.size!==corridors.size)throw Error('Corredor ausente');
 const surface=canon.locations.filter(p=>p.parentId===null);
 if(coveredPlaces.size!==surface.length||surface.some(p=>!previewJourney('place:valdoria-villa',p.id)))throw Error('Red de diseño desconectada');
 for(const x of accessLinks){const child=places.get(x.childId);if(!child||child.parentId!==x.parentId||x.status!=='planned'||coveredPlaces.has(child.id))throw Error('Acceso interior inválido');}
 return true;
}
validateConnectivity();
export const connectivitySummary=freeze({surfaceLocations:canon.locations.filter(p=>p.parentId===null).length,regionalConnections:connections.filter(c=>!c.corridorId).length,interregionalConnections:connections.filter(c=>c.corridorId).length,connections:connections.length,interiorAccess:accessLinks.length,playableConnections:0});
