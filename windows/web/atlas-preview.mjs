// W02.3 standalone atlas, deliberately isolated from campaign persistence.
import {atlasLayers,worldScope,markerKinds,scopeBounds,scopeParent,scopeTitle,cameraFor,cameraBox,panCamera,zoomCamera,scaleKm,atlasScene,selectionInfo,journeyEndpoints,previewAtlasJourney} from './atlas-view-model.mjs';
const NS='http://www.w3.org/2000/svg';
const biomeColors={alpine:'#929eaa',temperate:'#8da076',woodland:'#527b5e',coastal:'#a5ad8b',arid:'#bda16a',archipelago:'#a7ae87'};
const terrainColors={mountain:'#c7d1d6',forest:'#264f3c',plateau:'#a57a4b',wetland:'#587f7d'};
const kindNames={region:'Región',city:'Ciudad',village:'Aldea',fortress:'Fortaleza',road:'Camino',forest:'Bosque',mountain:'Montaña',cave:'Cueva',temple:'Templo',port:'Puerto',ruin:'Ruina',dungeon:'Mazmorra',sea:'Mar',interior:'Interior',other:'Lugar'};
const requirements={'supplies':'Víveres','authority-review':'Revisar permisos','flood-review':'Revisar crecidas','cold-gear':'Equipo de frío','forest-review':'Revisar acceso al bosque','expedition-review':'Preparar expedición','tide-review':'Revisar mareas','water-reserve':'Reserva de agua','vessel':'Barco','weather-review':'Revisar clima','landing-review':'Revisar desembarco','boat':'Embarcación fluvial'};
const modeNames={foot:'A pie',boat:'Río',ship:'Mar'};
const node=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const svg=(tag,attrs={},text)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
const coords=points=>points.map(p=>p.join(',')).join(' ');
const formatHours=n=>Math.floor(n/24)+' d '+n%24+' h';
// Chromium can suppress the synthesized click immediately after a captured touch drag.
// A completed primary touch tap activates directly; its eventual compatibility click is ignored.
// Mouse, keyboard, and assistive click activation remain native.
function bindActivation(control,action){
 let touch=null,lastTouch=null;
 const enabled=()=>!control.disabled&&control.getAttribute('aria-disabled')!=='true';
 control.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'||!e.isPrimary||!enabled())return;
  touch={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
 });
 control.addEventListener('pointermove',e=>{
  if(touch?.id===e.pointerId&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>10)touch.moved=true;
 });
 const cancel=e=>{if(touch?.id===e.pointerId)touch=null;};
 control.addEventListener('pointercancel',cancel);
 control.addEventListener('lostpointercapture',cancel);
 control.addEventListener('pointerup',e=>{
  const t=touch;if(!t||t.id!==e.pointerId)return;touch=null;
  const r=control.getBoundingClientRect();
  if(t.moved||!enabled()||Math.hypot(e.clientX-t.x,e.clientY-t.y)>10||e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
  lastTouch={id:e.pointerId,until:performance.now()+900};
  action();
 });
 control.addEventListener('click',e=>{
  const compatibility=e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents===true;
  if(compatibility&&lastTouch&&performance.now()<=lastTouch.until&&(e.pointerId===undefined||e.pointerId===lastTouch.id||e.sourceCapabilities?.firesTouchEvents===true))return;
  if(enabled())action();
 });
}
export function mountAtlas(root){
 const $=id=>{const n=root.querySelector('#'+id);if(!n)throw Error('Falta control de atlas '+id);return n;};
 const map=$('atlas-map'),geometry=$('atlas-geometry'),layerControls=$('atlas-layers'),journey=$('atlas-itinerary');
 let scope=worldScope,camera=cameraFor(scope),selected=null,plan=null,scene,markers=[];
 const layers=new Set(atlasLayers);
 const pointName=id=>journeyEndpoints.find(x=>x.id===id)?.name||id;
 const pointLabel=(m)=>kindNames[m.kind]||'Lugar';
 function applyCamera(){
  const box=cameraBox(camera);map.setAttribute('viewBox',box.join(' '));
  const unit=box[2]/400;
  for(const m of markers)m.node.setAttribute('transform','translate('+m.point.join(' ')+') scale('+unit+')');
  const km=scaleKm(camera);
  $('atlas-scale').textContent=km===null?'Esquema local · sin escala métrica':'Ancho visible ≈ '+Math.round(km)+' km · ×'+camera.zoom.toFixed(1);
  $('atlas-minus').disabled=camera.zoom<=1;$('atlas-plus').disabled=camera.zoom>=5;
 }
 function layerGroup(name){const g=svg('g',{'data-layer':name});if(!layers.has(name))g.setAttribute('display','none');return g;}
 function drawMap(){
  geometry.replaceChildren();markers=[];
  const clipId='atlas-scope-clip',bounds=scopeBounds(scope),defs=svg('defs'),clip=svg('clipPath',{id:clipId});
  clip.append(svg('rect',{x:bounds[0],y:bounds[1],width:bounds[2],height:bounds[3]}));defs.append(clip);geometry.append(defs);
  const base=svg('g',{'clip-path':'url(#'+clipId+')'});geometry.append(base);
  if(scene.local){
   base.append(svg('rect',{x:500,y:500,width:9000,height:9000,rx:400,fill:'#374947',stroke:'#c4a878','stroke-dasharray':'12 8',class:'atlas-outline'}));
   base.append(svg('text',{x:5000,y:8500,'text-anchor':'middle',fill:'#e1cfa7','font-size':380},'Distribución esquemática'));
  }else{
   for(const p of scene.land)base.append(svg('polygon',{points:coords(p.points),fill:biomeColors[p.biome]||'#a5ae93',stroke:'#d7c7a3',class:'atlas-outline'}));
   const terrain=layerGroup('terrain');
   for(const t of scene.terrain)terrain.append(svg('polyline',{points:coords(t.points),stroke:terrainColors[t.kind]||'#836f50','stroke-width':20,fill:'none','stroke-linecap':'round','stroke-linejoin':'round',opacity:.85,'vector-effect':'non-scaling-stroke'}));
   base.append(terrain);
   const water=layerGroup('water');for(const r of scene.water)water.append(svg('polyline',{points:coords(r.points),class:'atlas-water'}));base.append(water);
   const roads=layerGroup('routes');for(const r of scene.routes)roads.append(svg('polyline',{points:coords(r.points),class:'atlas-route','data-connection':r.id}));base.append(roads);
   const highlighted=new Set(plan?.legs.map(x=>x.connectionId)||[]);
   for(const r of scene.routes.filter(r=>highlighted.has(r.id)))base.append(svg('polyline',{points:coords(r.points),class:'atlas-highlight','data-highlight':r.id}));
  }
  for(const m of scene.markers){
   const g=svg('g',{class:'atlas-marker',role:'button',tabindex:0,'aria-label':m.name+' · '+pointLabel(m),'aria-pressed':String(selected===m.id),'data-marker':m.id});
   g.append(svg('circle',{r:11,fill:selected===m.id?'#9a6834':'#22383a',stroke:selected===m.id?'#ffdb98':'#e0c99d','stroke-width':1.2}));
   g.append(svg('text',{class:'atlas-symbol',x:0,y:4,'text-anchor':'middle','font-size':12},markerKinds[m.kind]||'●'));
   const label=svg('text',{class:'atlas-map-label',x:0,y:24,'text-anchor':'middle','font-size':11,'data-layer':'labels'},m.name);
   if(!layers.has('labels'))label.setAttribute('display','none');g.append(label);
   bindActivation(g,()=>{if(!dragged)select(m.id);});
   g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(m.id);}});
   geometry.append(g);markers.push({node:g,point:m.point});
  }
  applyCamera();
 }
 function breadcrumbs(){const chain=[];for(let s=scope;s!==null;s=scopeParent(s))chain.unshift(scopeTitle(s));$('atlas-breadcrumb').textContent=['Avarthia',...chain].join(' / ');}
 function drawList(){
  const list=$('atlas-places');list.replaceChildren();
  for(const m of scene.markers){const b=node('button',m.name+' · '+pointLabel(m));b.type='button';b.dataset.place=m.id;b.setAttribute('aria-pressed',String(selected===m.id));bindActivation(b,()=>select(m.id));list.append(b);}
  if(!scene.markers.length)list.append(node('p','No hay interiores registrados en este nivel.'));
 }
 function drawSelection(){
  const panel=$('atlas-selection'),open=$('atlas-open');panel.replaceChildren();
  if(selected===null){panel.append(node('p','Selecciona un lugar para consultar su información.'));open.disabled=true;return;}
  const v=selectionInfo(selected);panel.append(node('strong',v.name),node('p',(kindNames[v.kind]||'Lugar')+' · Planificado, no jugable'));
  if(v.hierarchy)panel.append(node('p',v.hierarchy.join(' / ')));
  panel.append(node('p','Lugares subordinados: '+v.children));
  if(v.connections!==undefined)panel.append(node('p','Conexiones previstas: '+v.connections));
  panel.append(node('p','Consultar no mueve al personaje.'));
  open.disabled=false;open.textContent=v.kind==='region'?'Abrir región':'Consultar detalle local';
 }
 function select(id){
  if(!scene.markers.some(m=>m.id===id))return;
  selected=id;drawSelection();
  for(const {node:n} of markers){const yes=n.dataset.marker===id;n.setAttribute('aria-pressed',String(yes));n.firstElementChild.setAttribute('fill',yes?'#9a6834':'#22383a');n.firstElementChild.setAttribute('stroke',yes?'#ffdb98':'#e0c99d');}
  for(const b of $('atlas-places').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.place===id));
 }
 function enter(id){resetGesture();scope=id;camera=cameraFor(id);selected=null;scene=atlasScene(id);breadcrumbs();drawList();drawSelection();drawMap();$('atlas-up').disabled=scopeParent(id)===null;}
 const changeCamera=c=>{camera=c;applyCamera();};
 function resetGesture(){const ids=[...pointers.keys()];pointers.clear();dragged=false;for(const id of ids){try{if(map.hasPointerCapture(id))map.releasePointerCapture(id);}catch{}}}
 bindActivation($('atlas-up'),()=>{const p=scopeParent(scope);if(p!==null)enter(p);});
 bindActivation($('atlas-open'),()=>{if(selected!==null)enter(selected);});
 bindActivation($('atlas-reset'),()=>{resetGesture();changeCamera(cameraFor(scope));});
 bindActivation($('atlas-minus'),()=>changeCamera(zoomCamera(camera,1/1.35)));
 bindActivation($('atlas-plus'),()=>changeCamera(zoomCamera(camera,1.35)));
 for(const input of layerControls.querySelectorAll('input'))input.addEventListener('change',()=>{if(input.checked)layers.add(input.value);else layers.delete(input.value);drawMap();});
 const relative=(x,y)=>{const r=map.getBoundingClientRect();return [Math.max(0,Math.min(1,(x-r.left)/r.width)),Math.max(0,Math.min(1,(y-r.top)/r.height))];};
 map.addEventListener('wheel',e=>{e.preventDefault();changeCamera(zoomCamera(camera,e.deltaY<0?1.15:1/1.15,relative(e.clientX,e.clientY)));},{passive:false});
 map.setAttribute('tabindex','0');
 map.addEventListener('keydown',e=>{
  if(e.target!==map)return;
  if(e.key==='+'||e.key==='='){e.preventDefault();changeCamera(zoomCamera(camera,1.35));}
  else if(e.key==='-'){e.preventDefault();changeCamera(zoomCamera(camera,1/1.35));}
  else{const d=cameraBox(camera)[2]*.12,delta={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,-d],ArrowDown:[0,d]}[e.key];if(delta){e.preventDefault();changeCamera(panCamera(camera,...delta));}}
 });
 const pointers=new Map();let dragged=false;
 const capture=id=>{try{map.setPointerCapture(id);}catch{}};
 map.addEventListener('pointerdown',e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(!pointers.size)dragged=false;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
  if(pointers.size>=2){dragged=true;for(const id of pointers.keys())capture(id);}
 });
 map.addEventListener('pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  const old=[...pointers.values()].map(v=>({x:v.x,y:v.y}));const dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;
  if(!dragged&&Math.hypot(p.x-p.startX,p.y-p.startY)>5){dragged=true;capture(e.pointerId);}
  if(!dragged)return;
  const r=map.getBoundingClientRect();
  if(pointers.size===1){const w=cameraBox(camera)[2];changeCamera(panCamera(camera,-dx*w/r.width,-dy*w/r.height));}
  else if(pointers.size===2){
   const now=[...pointers.values()],mid=a=>[(a[0].x+a[1].x)/2,(a[0].y+a[1].y)/2],dist=a=>Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y);
   const before=mid(old),after=mid(now),w=cameraBox(camera)[2];
   let next=panCamera(camera,(before[0]-after[0])*w/r.width,(before[1]-after[1])*w/r.height);
   if(dist(old)>1&&dist(now)>1)next=zoomCamera(next,dist(now)/dist(old),relative(...after));
   changeCamera(next);
  }
 });
 const finish=e=>{pointers.delete(e.pointerId);};
 window.addEventListener('blur',resetGesture);
 for(const name of ['pointerup','pointercancel'])map.addEventListener(name,finish);
 // Transferring implicit capture from a marker to the SVG emits a bubbling loss on the marker.
 // Do not discard an active drag when the SVG itself is gaining capture.
 map.addEventListener('lostpointercapture',e=>{if(e.target===map)finish(e);});
 map.addEventListener('pointerleave',e=>{if(!map.hasPointerCapture(e.pointerId))finish(e);});
 for(const id of ['atlas-from','atlas-to'])for(const p of journeyEndpoints){const o=node('option',p.name);o.value=p.id;$(id).append(o);}
 $('atlas-from').value='place:valdoria-villa';$('atlas-to').value='place:vado-albor';
 function clearPlan(){plan=null;journey.replaceChildren();drawMap();}
 bindActivation($('atlas-clear'),clearPlan);
 for(const id of ['atlas-from','atlas-to','atlas-season'])$(id).addEventListener('change',clearPlan);
 for(const input of root.querySelectorAll('.atlas-journey fieldset input'))input.addEventListener('change',clearPlan);
 bindActivation($('atlas-plan'),()=>{
  journey.replaceChildren();plan=null;
  try{
   const modes=[...root.querySelectorAll('.atlas-journey fieldset input:checked')].map(x=>x.value);
   plan=previewAtlasJourney($('atlas-from').value,$('atlas-to').value,{season:$('atlas-season').value,modes});
   if(!plan){journey.append(node('p','Sin conexión prevista con estos filtros.'));drawMap();return;}
   journey.append(node('strong',plan.distanceKm+' km · '+formatHours(plan.durationHours)),node('p','Estimación · Viaje no habilitado'));
   for(const l of plan.legs)journey.append(node('p',pointName(l.fromId)+' → '+pointName(l.toId)+' · '+modeNames[l.mode]+' · '+l.distanceKm+' km · '+formatHours(l.hours)));
   if(plan.requirements.length)journey.append(node('p','Requisitos por comprobar: '+plan.requirements.map(r=>requirements[r]||r).join(', ')));
   enter(worldScope);
  }catch(e){journey.append(node('p',e.message));drawMap();}
 });
 enter(worldScope);
 return Object.freeze({getScope:()=>scope,getCamera:()=>({...camera})});
}
const standalone=document.getElementById('atlas');if(standalone)mountAtlas(standalone);
