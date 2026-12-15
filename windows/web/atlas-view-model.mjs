// W02.3 — pure view model, no DOM, no save or gameplay writes.
import {worldBible} from './world-bible.mjs';
import {worldFrame,regionFrames,relief,rivers,toWorld,worldPosition} from './world-atlas.mjs';
import {connections,inspectLocation,previewJourney} from './world-connectivity.mjs';
const canon=worldBible.canon,places=new Map(canon.locations.map(x=>[x.id,x])),regions=new Map(canon.regions.map(x=>[x.id,x]));
const frames=new Map(regionFrames.map(x=>[x.id,x]));
export const atlasLayers=Object.freeze(['terrain','water','routes','labels']);
export const worldScope='region:ilyr';
export const markerKinds=Object.freeze({city:'◆',village:'⌂',fortress:'▣',road:'◇',forest:'♣',mountain:'▲',cave:'◒',temple:'✦',port:'⚓',ruin:'▥',dungeon:'▧',sea:'≈',interior:'▤',other:'●',region:'◎'});
export function scopeBounds(id){
 if(id===worldScope)return [0,0,worldFrame.width,worldFrame.height];
 if(frames.has(id))return [...frames.get(id).bounds];
 if(places.has(id))return [0,0,10000,10000];
 throw Error('Ámbito desconocido');
}
export function scopeParent(id){
 if(id===worldScope)return null;
 if(frames.has(id))return worldScope;
 const p=places.get(id);if(!p)throw Error('Ámbito desconocido');return p.parentId||p.regionId;
}
export function scopeTitle(id){if(regions.has(id))return regions.get(id).name;if(places.has(id))return places.get(id).name;throw Error('Ámbito desconocido');}
const base=id=>{const [x,y,w,h]=scopeBounds(id),size=Math.max(w,h);return {cx:x+w/2,cy:y+h/2,size};};
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function cameraFor(id){const b=base(id);return {scopeId:id,cx:b.cx,cy:b.cy,zoom:1};}
function normalize(c){
 const b=base(c.scopeId);if(![c.cx,c.cy,c.zoom].every(Number.isFinite))throw Error('Cámara inválida');
 const zoom=clamp(c.zoom,1,5),room=b.size/2-b.size/(2*zoom);
 return {scopeId:c.scopeId,cx:clamp(c.cx,b.cx-room,b.cx+room),cy:clamp(c.cy,b.cy-room,b.cy+room),zoom};
}
export function cameraBox(c){const v=normalize(c),size=base(v.scopeId).size/v.zoom;return [v.cx-size/2,v.cy-size/2,size,size];}
export function panCamera(c,dx,dy){return normalize({...c,cx:c.cx+dx,cy:c.cy+dy});}
export function zoomCamera(c,factor,anchor=[.5,.5]){
 if(!Number.isFinite(factor)||factor<=0||!Array.isArray(anchor)||anchor.length!==2||anchor.some(n=>!Number.isFinite(n)||n<0||n>1))throw Error('Zoom inválido');
 const v=normalize(c),[x,y,w]=cameraBox(v),zoom=clamp(v.zoom*factor,1,5),size=base(v.scopeId).size/zoom;
 return normalize({...v,zoom,cx:x+w*anchor[0]+size*(.5-anchor[0]),cy:y+w*anchor[1]+size*(.5-anchor[1])});
}
export function scaleKm(c){return places.has(c.scopeId)?null:cameraBox(c)[2]*worldFrame.widthKm/worldFrame.width;}
export function atlasScene(id){
 scopeBounds(id);
 if(places.has(id)){
  const p=places.get(id);return {scopeId:id,title:p.name,local:true,land:[],terrain:[],water:[],routes:[],markers:canon.locations.filter(x=>x.parentId===id).map(x=>({id:x.id,name:x.name,kind:x.kind,point:[x.x,x.y],status:x.availability}))};
 }
 const fs=id===worldScope?regionFrames:regionFrames.filter(f=>f.id===id);
 const visible=new Set(fs.map(f=>f.id));
 const markers=id===worldScope?fs.map(f=>({id:f.id,name:regions.get(f.id).name,kind:'region',point:[regions.get(f.id).x,regions.get(f.id).y],status:'planned'})):canon.locations.filter(p=>p.regionId===id&&p.parentId===null).map(p=>({id:p.id,name:p.name,kind:p.kind,point:worldPosition(p.id).point,status:p.availability}));
 return {scopeId:id,title:scopeTitle(id),local:false,land:fs.flatMap(f=>f.land.map(poly=>({regionId:f.id,biome:f.biome,points:poly.map(p=>toWorld(f.id,p))}))),terrain:relief.filter(r=>visible.has(r.regionId)).map(r=>({...r,points:r.points.map(p=>toWorld(r.regionId,p))})),water:rivers.map(r=>({id:r.id,name:r.name,points:r.nodes.map(n=>n.point)})),routes:connections.filter(c=>id===worldScope||visible.has(places.get(c.fromId).regionId)||visible.has(places.get(c.toId).regionId)),markers};
}
export function selectionInfo(id){
 if(regions.has(id))return {id,name:scopeTitle(id),kind:'region',status:'planned',children:canon.locations.filter(p=>p.regionId===id&&p.parentId===null).length,canTravel:false};
 const info=inspectLocation(id);return {id,name:info.location.name,kind:info.location.kind,status:info.location.availability,children:info.children.length,connections:info.connections.length,hierarchy:info.hierarchy.map(x=>x.name),canTravel:false};
}
export const journeyEndpoints=Object.freeze(canon.locations.filter(p=>p.parentId===null).map(p=>Object.freeze({id:p.id,name:p.name})));
export const previewAtlasJourney=previewJourney;
