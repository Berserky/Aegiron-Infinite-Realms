// W02.1: deterministic cartographic layer; not political borders or a travel engine.
import {worldBible} from './world-bible.mjs';
const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
const canon=worldBible.canon;
const regions=new Map(canon.regions.map(x=>[x.id,x])),places=new Map(canon.locations.map(x=>[x.id,x]));
export const worldFrame=freeze({id:'region:ilyr',width:10000,height:10000,widthKm:2400,north:'up',status:'editorial-scale'});
// Each land polygon is in the existing 0..10000 regional coordinates.
// Frames share a world projection; their edges are geographic design extents, not sovereignty.
export const regionFrames=freeze([
 {id:'region:khar',bounds:[3300,500,2600,2500],land:[[[0,0],[10000,0],[10000,10000],[0,10000]]],biome:'alpine'},
 {id:'region:val',bounds:[2900,3000,3000,3100],land:[[[1333,0],[10000,0],[10000,10000],[1333,10000],[800,8200],[1300,7400],[1100,5900],[500,3900],[900,1900]]],biome:'temperate'},
 {id:'region:leth',bounds:[5900,1700,2400,3600],land:[[[0,0],[6800,0],[9000,1800],[10000,4700],[8500,6900],[10000,10000],[0,10000]]],biome:'woodland'},
 {id:'region:sar',bounds:[5900,5300,4100,2600],land:[[[0,0],[5854,0],[7700,1800],[9200,3200],[8300,5900],[8700,8300],[7000,10000],[0,10000]]],biome:'coastal'},
 {id:'region:nam',bounds:[3300,6100,2600,3800],land:[[[0,0],[10000,0],[10000,4737],[9200,7600],[7200,10000],[2200,10000],[500,8000],[0,4500]]],biome:'arid'},
 {id:'region:vey',bounds:[200,3500,2400,3200],land:[
   [[700,2800],[2400,2100],[3400,3600],[3100,5100],[1600,5500],[600,4300]],
   [[3900,2200],[5600,1800],[7200,2600],[7800,3900],[6900,3900],[6100,5100],[4300,5200],[3500,3700]],
   [[1000,5900],[2800,5600],[3800,7200],[2700,8100],[1100,7400]]
 ],biome:'archipelago'}
]);
const frames=new Map(regionFrames.map(f=>[f.id,f]));
const validPoint=p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=0&&n<=10000);
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const onSegment=(p,a,b)=>Math.abs(cross(a,b,p))<1e-7&&p[0]>=Math.min(a[0],b[0])-1e-7&&p[0]<=Math.max(a[0],b[0])+1e-7&&p[1]>=Math.min(a[1],b[1])-1e-7&&p[1]<=Math.max(a[1],b[1])+1e-7;
export function inPolygon(p,poly){
 let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i];if(onSegment(p,a,b))return true;
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }return inside;
}
function segmentsIntersect(a,b,c,d){
 const p=cross(a,b,c),q=cross(a,b,d),r=cross(c,d,a),s=cross(c,d,b);
 return (p*q<0&&r*s<0)||onSegment(c,a,b)||onSegment(d,a,b)||onSegment(a,c,d)||onSegment(b,c,d);
}
export function validatePolygon(poly){
 if(!Array.isArray(poly)||poly.length<3||poly.some(p=>!validPoint(p))||new Set(poly.map(p=>p.join(','))).size!==poly.length)throw Error('Polígono inválido');
 let area=0;for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1];
  for(let j=i+1;j<poly.length;j++){if(j===i+1||(i===0&&j===poly.length-1))continue;if(segmentsIntersect(a,b,poly[j],poly[(j+1)%poly.length]))throw Error('Polígono autointersectado');}
 }if(Math.abs(area)<1)throw Error('Polígono sin superficie');return true;
}
export function toWorld(regionId,point){
 const f=frames.get(regionId);if(!f||!validPoint(point))throw Error('Proyección inválida');
 const [x,y,w,h]=f.bounds;return [x+w*point[0]/10000,y+h*point[1]/10000];
}
export function toRegion(regionId,point){
 const f=frames.get(regionId);if(!f||!validPoint(point))throw Error('Proyección inválida');
 const [x,y,w,h]=f.bounds,p=[(point[0]-x)*10000/w,(point[1]-y)*10000/h];
 if(p.some(n=>n< -1e-7||n>10000+1e-7))throw Error('Fuera de región');
 return p.map(n=>Math.max(0,Math.min(10000,n)));
}
export function worldPosition(placeId){
 const p=places.get(placeId);if(!p)throw Error('Lugar desconocido');
 // Interior coordinates are local to the parent, never falsely projected as region coordinates.
 if(p.parentId!==null){const parent=worldPosition(p.parentId);return {...parent,local:true};}
 return {point:toWorld(p.regionId,[p.x,p.y]),anchorId:p.id,local:false};
}
// Relief symbols have geographic anchors; elevations are design estimates, not gameplay stats.
export const relief=freeze([
 {id:'relief:cumbres',name:'Cordillera de Kharvorn',kind:'mountain',regionId:'region:khar',points:[[1800,1500],[4800,1100],[6800,3600],[7900,6400]],elevationM:3400},
 {id:'relief:velos',name:'Bosque de los Velos',kind:'forest',regionId:'region:leth',points:[[1800,4200],[3400,3200],[6000,2700],[6900,6900]],elevationM:600},
 {id:'relief:cenizas',name:'Bosque de las Cenizas',kind:'forest',regionId:'region:val',points:[[3500,3200],[4900,3450],[6200,4500]],elevationM:300},
 {id:'relief:ocre',name:'Meseta de Ocre',kind:'plateau',regionId:'region:nam',points:[[2000,2000],[4400,1000],[7600,4200],[4600,7900]],elevationM:900},
 {id:'relief:salinas',name:'Salinas de Vidrio',kind:'wetland',regionId:'region:sar',points:[[3600,6400],[4900,7100],[6200,8000]],elevationM:15}
]);
const at=id=>worldPosition(id).point;
// Rivers are directed from higher to lower elevation. Connections are cartographic only.
export const rivers=freeze([
 {id:'water:albor',name:'Río Albor',outlet:'western-sea',joins:null,nodes:[
  {point:at('place:glaciar-silente'),elevationM:3200},
  {point:at('place:paso-tres-dientes'),elevationM:1700},
  {point:[4400,3000],elevationM:700},
  {point:at('place:puente-guardia'),elevationM:420},
  {point:at('place:vado-albor'),elevationM:120},
  {point:at('place:delta-tres-bocas'),elevationM:0}
 ]},
 {id:'water:naciente',name:'Afluente del Naciente',outlet:null,joins:'water:albor',nodes:[
  {point:at('place:santuario-ramas'),elevationM:850},
  {point:at('place:vado-naciente'),elevationM:280},
  {point:[5900,4652],elevationM:200},
  {point:at('place:vado-albor'),elevationM:120}
 ]},
 {id:'water:estuario',name:'Río del Estuario',outlet:'eastern-sea',joins:null,nodes:[
  {point:at('place:paso-estuario'),elevationM:130},
  {point:at('place:thal-sar'),elevationM:35},
  {point:at('place:puerto-mareas'),elevationM:0}
 ]}
]);
export function validateAtlas(){
 const required=canon.regions.filter(r=>r.parentId===worldFrame.id),ids=new Set(regionFrames.map(f=>f.id));
 if(ids.size!==required.length||required.some(r=>!ids.has(r.id)))throw Error('Cobertura regional');
 for(const f of regionFrames){
  const [x,y,w,h]=f.bounds,r=regions.get(f.id);
  if(!f.bounds.every(Number.isSafeInteger)||x<0||y<0||w<=0||h<=0||x+w>10000||y+h>10000||x+w/2!==r.x||y+h/2!==r.y)throw Error('Marco regional '+f.id);
  for(const poly of f.land)validatePolygon(poly);
  for(let i=0;i<f.land.length;i++)for(let j=i+1;j<f.land.length;j++){
   const a=f.land[i],b=f.land[j];
   if(inPolygon(a[0],b)||inPolygon(b[0],a)||a.some((p,k)=>b.some((q,l)=>segmentsIntersect(p,a[(k+1)%a.length],q,b[(l+1)%b.length]))))throw Error('Islas superpuestas '+f.id);
  }
  for(const p of canon.locations.filter(p=>p.regionId===f.id&&p.parentId===null)){
   const land=f.land.some(poly=>inPolygon([p.x,p.y],poly));if(land===(p.kind==='sea'))throw Error('Anclaje tierra/agua '+p.id);
  }
 }
 for(let i=0;i<regionFrames.length;i++)for(let j=i+1;j<regionFrames.length;j++){
  const [x,y,w,h]=regionFrames[i].bounds,[a,b,c,d]=regionFrames[j].bounds;
  if(Math.min(x+w,a+c)>Math.max(x,a)&&Math.min(y+h,b+d)>Math.max(y,b))throw Error('Marcos regionales superpuestos');
 }
 for(const r of relief){const f=frames.get(r.regionId);if(!f||!r.points.every(p=>validPoint(p)&&f.land.some(poly=>inPolygon(p,poly)))||!Number.isSafeInteger(r.elevationM)||r.elevationM<0)throw Error('Relieve inválido '+r.id);}
 const water=new Map(rivers.map(r=>[r.id,r]));if(water.size!==rivers.length)throw Error('Río duplicado');
 for(const r of rivers){
  if(r.nodes.length<2||r.nodes.some((n,i)=>!validPoint(n.point)||!Number.isSafeInteger(n.elevationM)||n.elevationM<0||(i>0&&n.elevationM>r.nodes[i-1].elevationM)))throw Error('Cuenca inválida '+r.id);
  const last=r.nodes.at(-1);
  if(r.joins){const target=water.get(r.joins);if(!target||target===r||r.outlet!==null||!target.nodes.some(n=>n.point.join(',')===last.point.join(',')&&n.elevationM===last.elevationM))throw Error('Confluencia inválida');}
  else if(!['western-sea','eastern-sea'].includes(r.outlet)||last.elevationM!==0)throw Error('Desembocadura inválida');
  const seen=new Set();let current=r;while(current.joins){if(seen.has(current.id))throw Error('Cuenca cíclica');seen.add(current.id);current=water.get(current.joins);if(!current)throw Error('Cuenca desconocida');}
 }
 return true;
}
validateAtlas();
export const atlasSummary=freeze({regions:regionFrames.length,landPolygons:regionFrames.reduce((n,f)=>n+f.land.length,0),locations:canon.locations.length,regionalAnchors:canon.locations.filter(p=>p.parentId===null).length,interiors:canon.locations.filter(p=>p.parentId!==null).length,relief:relief.length,rivers:rivers.length,playableRoutes:canon.routes.length});
