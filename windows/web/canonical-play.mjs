import {canonicalScenario,openCanonicalScenarioStorage,canonicalScenarioView,startCanonicalScenario,executeCanonicalScenario} from './canonical-scenario.mjs';
import {commodities} from './world-economy.mjs';
const $=id=>document.getElementById(id);
const names=new Map(commodities.map(c=>[c.id,c.name]));
const memberships={none:'Sin afiliación',applicant:'Solicitud pendiente',member:'Miembro','under-review':'En revisión',withdrawn:'Solicitud retirada',departed:'Retirado',dismissed:'Expulsado'};
let storage=null,identity=null,view=null,busy=false;
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function button(label,fn){const n=el('button',label);n.type='button';n.onclick=fn;return n}
function message(t){$('status').textContent=t}
function clear(){view=null;$('game').hidden=true;$('start').hidden=true;$('refresh').hidden=true}
function lock(){for(const n of document.querySelectorAll('button,input'))n.disabled=busy}
async function run(fn){if(busy)return;busy=true;lock();try{await fn()}catch{clear();$('refresh').hidden=!storage;message('No se pudo validar o guardar el estado. Consulta nuevamente; no se fuerza ninguna escritura.')}finally{busy=false;lock()}}
function list(id,values,empty){$(id).replaceChildren(...(values.length?values:[empty]).map(t=>el('li',t)))}
function render(v){
 view=v;$('game').hidden=false;$('start').hidden=true;$('refresh').hidden=false;
 const s=v.scene,m=s.minuteOfDay;$('clock').textContent='Día '+s.day+' · '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 $('wallet').textContent=v.market.wallet.copper+' cobres';$('revision').textContent=String(s.revision);
 $('remaining').textContent='Tiempo restante del candidato: '+s.remainingMinutes+' minutos.';
 list('people',s.scheduledPeople.map(p=>p.name+' — '+p.occupation),'Nadie disponible en este momento.');
 list('inventory',Object.entries(v.market.wallet.stock).filter(([,q])=>q>0).map(([id,q])=>(names.get(id)||id)+': '+q),'Sin mercancías.');
 $('time-actions').replaceChildren(...v.options.filter(o=>['wait-quarter','wait-hour','rest-time'].includes(o.kind)).map(o=>button(o.label,()=>act({kind:o.kind},v))));
 $('market').replaceChildren(...v.market.quotes.map(q=>{
  const row=el('div');row.className='entry';row.append(el('h3',names.get(q.commodityId)||q.commodityId),el('p',q.unitCopper+' cobres por unidad · Existencias: '+q.stock));
  const o=v.options.find(x=>x.kind==='market-buy'&&x.commodityId===q.commodityId);
  if(o){const label=el('label','Cantidad');const n=el('input');n.type='number';n.min='1';n.max=String(o.maxQuantity);n.step='1';n.value='1';n.setAttribute('aria-label','Cantidad de '+(names.get(q.commodityId)||q.commodityId));label.append(n);
   const b=button('Comprar '+(names.get(q.commodityId)||q.commodityId),()=>{const quantity=Number(n.value);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>o.maxQuantity){message('Cantidad fuera del rango permitido.');return}act({kind:'market-buy',commodityId:o.commodityId,quantity,maxUnitCopper:o.unitCopper},v)});row.append(label,b);
  }else row.append(el('p','Compra no disponible.'));
  return row;
 }));
 $('institutions').replaceChildren(...v.institutions.map(f=>{
  const row=el('div');row.className='entry';row.dataset.faction=f.id;row.append(el('h3',f.name),el('p',memberships[f.membershipStatus]||f.membershipStatus));
  const actions=el('div');actions.className='actions';for(const o of v.options.filter(o=>o.factionId===f.id))actions.append(button(o.label,()=>act({kind:o.kind,factionId:f.id},v)));row.append(actions);return row;
 }));
 lock();
}
async function load(){
 clear();const r=await canonicalScenarioView(storage,identity);$('refresh').hidden=false;
 if(r.status==='ready'){render(r.view);message('Campaña cargada. Cada acción confirmada se guarda automáticamente.')}
 else if(r.status==='absent'){$('start').hidden=false;message('No existe esta campaña experimental. Puedes iniciarla explícitamente.')}
 else if(r.status==='recovery')message('Copia recuperable detectada. No se sobrescribe; la recuperación interactiva aún no está habilitada.');
 else message('Registro incompatible o dañado. No se ha sobrescrito.');
}
function act(action,snapshot){return run(async()=>{if(view!==snapshot)return;const r=await executeCanonicalScenario(storage,identity,{revision:snapshot.scene.revision,snapshot:snapshot.snapshot,action});await load();message(r.status==='committed'?'Acción registrada y guardada.':r.status==='conflict'?'El estado cambió. Se ha actualizado; revisa las opciones antes de repetir.':'Acción no confirmada: '+r.status)})}
async function open(){clear();if(storage)storage.close();storage=null;identity={campaignId:'campaign:'+$('campaign-id').value.trim(),heroId:'hero:'+$('hero-id').value.trim()};storage=await openCanonicalScenarioStorage(indexedDB,identity);await load();try{sessionStorage.setItem('aegiron-canonical-selection-v1',JSON.stringify([$ ('campaign-id').value,$('hero-id').value]))}catch{}}
$('identity').onsubmit=e=>{e.preventDefault();run(open)};
$('start').onclick=()=>run(async()=>{const r=await startCanonicalScenario(storage,identity,canonicalScenario.id);await load();if(r.status!=='committed')message('Inicio no confirmado: '+r.status)});
$('refresh').onclick=()=>run(load);
try{const saved=JSON.parse(sessionStorage.getItem('aegiron-canonical-selection-v1')||'null');if(Array.isArray(saved)&&saved.length===2&&saved.every(x=>typeof x==='string')){$('campaign-id').value=saved[0];$('hero-id').value=saved[1];if($('identity').checkValidity())run(open)}}catch{}
