import {canonicalScenario,openCanonicalScenarioStorage,canonicalScenarioView,startCanonicalScenario,executeCanonicalScenario,canonicalArchiveInfo,canonicalArchiveMaxBytes,exportCanonicalCampaign,importCanonicalCampaign,recoverCanonicalCampaign} from './canonical-scenario.mjs';
import {commodities} from './world-economy.mjs';
const $=id=>document.getElementById(id);
const names=new Map(commodities.map(c=>[c.id,c.name]));
const memberships={none:'Sin afiliación',applicant:'Solicitud pendiente',member:'Miembro','under-review':'En revisión',withdrawn:'Solicitud retirada',departed:'Retirado',dismissed:'Expulsado'};
let storage=null,identity=null,view=null,busy=false,pendingImport=null,recovery=null;
function el(tag,text){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
function button(label,fn){const n=el('button',label);n.type='button';n.onclick=fn;return n}
function message(t){$('status').textContent=t}
function clear(){view=null;pendingImport=null;recovery=null;$('game').hidden=true;$('start').hidden=true;$('refresh').hidden=true;$('archive-actions').hidden=true;$('archive-export').hidden=true;$('archive-import-panel').hidden=true;$('archive-import').hidden=true;$('archive-recovery-panel').hidden=true;$('archive-recovery-confirm').checked=false;$('archive-file').value='';$('archive-preview').textContent=''}
function lock(){for(const n of document.querySelectorAll('button,input,select'))n.disabled=busy;$('archive-recover').disabled=busy||!recovery||!$('archive-recovery-confirm').checked;$('archive-import').disabled=busy||!pendingImport}
async function run(fn){if(busy)return;busy=true;lock();try{await fn()}catch{clear();$('refresh').hidden=!storage;message('No se pudo validar o guardar el estado. Consulta nuevamente; no se fuerza ninguna escritura.')}finally{busy=false;lock()}}
function list(id,values,empty){$(id).replaceChildren(...(values.length?values:[empty]).map(t=>el('li',t)))}
function renderAdventure(v){
 const root=$('hero-profile'),panel=$('adventure-content'),duel=$('duel-content'),a=v.adventure;
 root.replaceChildren();panel.replaceChildren();duel.replaceChildren();
 for(const section of document.querySelectorAll('[data-outside-combat]'))section.hidden=a.exclusive;
 if(!a.hero){
  if(!v.options.some(o=>o.kind==='hero-create-v1')){root.append(el('p','No queda tiempo para preparar una ficha en este escenario.'));return}
  root.append(el('p','Vincula una ficha inicial a esta campaña. El motor asigna atributos mediante el método estándar y calcula salud y competencias según tu clase. No se importan las reglas ni el dinero del piloto.'));
  const form=el('form'),name=el('input');name.id='canonical-hero-name';name.required=true;name.maxLength=60;name.autocomplete='off';
  const field=(label,node)=>{const l=el('label',label);l.append(node);form.append(l);return node};
  const select=(id,items)=>{const n=el('select');n.id=id;for(const i of items){const opt=el('option',i.name);opt.value=i.id;n.append(opt)}return n};
  field('Nombre del héroe',name);
  const species=field('Especie',select('canonical-hero-species',a.creation.species));
  const className=field('Clase',select('canonical-hero-class',a.creation.classes.map(n=>({id:n,name:n}))));
  const background=field('Trasfondo',select('canonical-hero-background',a.creation.backgrounds.map(n=>({id:n,name:n}))));
  const submit=el('button','Preparar ficha · 15 min');submit.type='submit';submit.id='canonical-hero-create';form.append(submit);
  form.onsubmit=e=>{e.preventDefault();if(!name.value.trim()){message('Escribe el nombre de tu héroe.');return}act({kind:'hero-create-v1',name:name.value.trim(),speciesId:species.value,className:className.value,background:background.value},v)};
  root.append(form);return;
 }
 const h=a.hero,stats=el('div');stats.className='stats';
 root.append(el('h3',h.name),el('p',h.species+' · '+h.className+' · '+h.background+' · Nivel '+h.level));
 for(const [label,value] of [['Salud',h.hp+' / '+h.maxHp],['Defensa',h.ac],...Object.entries(h.abilities).map(([key,value])=>[a.abilityLabels[key],value])]){const n=el('div');n.append(el('small',label),el('strong',String(value)));stats.append(n)}
 root.append(stats,el('p','Competencias: '+h.skills.join(', ')));
 const e=a.encounter;panel.append(el('h3',e.title));
 if(e.status==='unresolved'&&v.scene.location.id!==e.placeId)panel.append(el('p','La ribera está en Vado de Albor; debes regresar para afrontarla.'));
 else if(e.status==='unresolved')panel.append(el('p',e.description));
 const status={unresolved:'Pendiente',resolved:'Paso seguro descubierto',injured:'Retirada con heridas',withdrawn:'Abandonado'};
 panel.append(el('p','Estado: '+status[e.status]));
 for(const record of e.history){const row=el('div');row.className='entry';row.append(el('p',record.text));if(record.check){const c=record.check;row.append(el('p',c.skill+' · d20 '+c.natural+(c.bonus>=0?' + '+c.bonus:' − '+Math.abs(c.bonus))+' = '+c.total+' / CD '+c.dc+' · '+(c.success?'Éxito':'Fallo')))}if(record.damage)row.append(el('p','Daño recibido: '+record.damage+' PG.'));panel.append(row)}
 const actions=el('div');actions.className='actions';
 for(const o of v.options.filter(x=>x.kind.startsWith('albor-'))){const b=button(o.label+(o.skill?' · '+o.skill+' CD '+o.dc:'')+' · 15 min',()=>act({kind:o.kind},v));b.dataset.adventure=o.kind;actions.append(b)}
 panel.append(actions);
 renderDuel(v,duel);
}
function renderDuel(v,root){
 const d=v.adventure.duel;if(!d)return;
 root.append(el('h3','Duelo con '+d.name),el('p',d.description));
 const statuses={pending:'Sin comenzar',active:'En combate',declined:'Declinado',won:'Victoria',yielded:'Rendición',defeated:'Derrota',draw:'Empate por límite de rondas'};
 root.append(el('p','Estado: '+statuses[d.status]));
 if(d.status==='pending'&&!d.refused&&!v.options.some(o=>o.kind==='sira-duel-start-v1')){
  root.append(el('p','Sira propone el duelo durante su horario de atención si quedan suficientes minutos. Puedes continuar sin combatir.'));
 }
 if(d.status!=='pending'&&d.status!=='declined'){
  const grid=el('div');grid.className='stats duel-health';
  for(const [label,hp,max] of [[v.adventure.hero.name,v.adventure.hero.hp,v.adventure.hero.maxHp],[d.name,d.opponentHp,d.maxOpponentHp]]){
   const box=el('div');box.append(el('small',label),el('strong',hp+' / '+max+' PG'));const meter=el('progress');meter.max=max;meter.value=hp;meter.setAttribute('aria-label','Salud de '+label);box.append(meter);grid.append(box);
  }
  root.append(grid,el('p','Rondas completadas: '+d.round+' / '+d.maxRounds));
 }
 if(d.status==='active'){
  root.append(el('p','Sira se adapta si repites el mismo ataque (+2 a su defensa). Alternar estrategias puede abrir oportunidades. Cubrirte prepara +2 al siguiente ataque.'));
  if(d.focus)root.append(el('p','Contraataque preparado: +2 al siguiente golpe.'));
 }
 if(d.status==='defeated')root.append(el('p',d.recovered?'Recobraste el sentido. La derrota sigue en el historial.':'Necesitas recobrar el sentido antes de volver a viajar o realizar otras acciones.'));
 const options=el('div');options.className='actions';
 for(const o of v.options.filter(x=>x.kind.startsWith('sira-duel-'))){const b=button(o.label,()=>act({kind:o.kind},v));b.dataset.duel=o.kind;options.append(b)}
 root.append(options);
 for(const r of d.history.slice().reverse()){
  const row=el('div');row.className='entry';if(r.round)row.append(el('h4','Ronda '+r.round));row.append(el('p',r.text));
  for(const [name,strike] of [['Tu ataque',r.player],[d.name,r.opponent]]){
   if(!strike)continue;
   const bonus=strike.bonus>=0?' + '+strike.bonus:' − '+Math.abs(strike.bonus);
   row.append(el('p',name+': d20 '+strike.natural+bonus+' = '+strike.total+' / defensa '+strike.defense+' · '+(strike.hit?(strike.critical?'Crítico · ':'Impacto · ')+strike.damage+' PG':'Fallo')));
  }
  if(r.round)row.append(el('p','PG tras la ronda: héroe '+r.heroHp+' · adversaria '+r.opponentHp));
  root.append(row);
 }
}
function render(v){
 view=v;$('game').hidden=false;$('start').hidden=true;$('refresh').hidden=false;
 const s=v.scene,m=s.minuteOfDay;$('clock').textContent='Día '+s.day+' · '+String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 $('location').textContent=s.location.name;$('wallet').textContent=v.wallet.copper+' cobres';$('revision').textContent=String(s.revision);
 renderAdventure(v);
 $('remaining').textContent='Tiempo restante del candidato: '+s.remainingMinutes+' minutos.';
 list('people',s.scheduledPeople.map(p=>p.name+' — '+p.occupation),'Nadie disponible en este momento.');
 const dialogue=$('dialogue-options');dialogue.replaceChildren();
 const choices=v.options.filter(o=>o.kind==='dialogue-choice');
 if(choices.length){for(const npcId of new Set(choices.map(o=>o.npcId))){const group=choices.filter(o=>o.npcId===npcId);const block=el('div');block.className='entry';block.dataset.npc=npcId;block.append(el('h3',group[0].npcName));const actions=el('div');actions.className='actions';for(const o of group){const b=button(o.label,()=>act({kind:o.kind,npcId:o.npcId,choiceId:o.choiceId},v));b.dataset.choice=o.choiceId;actions.append(b)}block.append(actions);dialogue.append(block)}}else dialogue.append(el('p','No hay nuevas opciones de diálogo en este momento.'));
 const commitmentLabels={receipt:{'awaiting-purchase':'Recibo comprometido: realiza una compra nueva en el mercado.','ready':'Recibo disponible: vuelve con Maela en su horario.','fulfilled':'Recibo presentado; compromiso cumplido.'},retraction:{'awaiting-review':'Retractación registrada: espera al día siguiente.','ready':'Retractación pendiente de revisión con Maela.','reviewed':'Retractación revisada.'},'sira-reconciliation':{'awaiting-review':'Sira pidió espacio: vuelve otro día.','ready':'Puedes hablar con Sira para retirar la exigencia.','reviewed':'Sira aceptó la retirada; no significa perdón.'},'elian-reconciliation':{'awaiting-review':'Elian pidió que vuelvas otro día a retirar la exigencia.','ready':'Puedes volver a la posada para retirar la exigencia ante Elian.','reviewed':'Elian aceptó la retirada; la confianza no se recupera automáticamente.'}};
 list('social-commitments',v.commitments.map(c=>commitmentLabels[c.kind][c.status]),'Sin compromisos documentados.');
 $('dialogue-history').replaceChildren(...(v.dialogue.length?v.dialogue.map(x=>{const row=el('div');row.className='entry';row.append(el('h4',x.label),el('p',x.npcName+': '+x.reply));if(x.check){const c=x.check;row.append(el('p',c.skill+': d20 '+c.natural+(c.bonus>=0?' + '+c.bonus:' − '+Math.abs(c.bonus))+' = '+c.total+' / CD '+c.dc+' · '+(c.success?'Éxito':'Fallo')))}if(x.knowledge)row.append(el('small','Información recibida: testimonio, no certeza.'));return row}):[el('p','Todavía no hay conversaciones registradas.')]));
 list('inventory',Object.entries(v.wallet.stock).filter(([,q])=>q>0).map(([id,q])=>(names.get(id)||id)+': '+q),'Sin mercancías.');
 $('time-actions').replaceChildren(...v.options.filter(o=>['wait-quarter','wait-hour','rest-time'].includes(o.kind)).map(o=>button(o.label,()=>act({kind:o.kind},v))));
 $('market').replaceChildren(...(v.market?v.market.quotes.map(q=>{
  const row=el('div');row.className='entry';row.append(el('h3',names.get(q.commodityId)||q.commodityId),el('p','Compra: '+q.unitCopper+' cobres · Venta: '+q.sellUnitCopper+' cobres · Existencias: '+q.stock));
  const o=v.options.find(x=>x.kind==='market-buy'&&x.commodityId===q.commodityId);
  if(o){const label=el('label','Cantidad');const n=el('input');n.type='number';n.min='1';n.max=String(o.maxQuantity);n.step='1';n.value='1';n.setAttribute('aria-label','Cantidad de '+(names.get(q.commodityId)||q.commodityId));label.append(n);
   const b=button('Comprar '+(names.get(q.commodityId)||q.commodityId),()=>{const quantity=Number(n.value);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>o.maxQuantity){message('Cantidad fuera del rango permitido.');return}act({kind:'market-buy',commodityId:o.commodityId,quantity,maxUnitCopper:o.unitCopper},v)});row.append(label,b);
  }else row.append(el('p','Compra no disponible.'));
  const sale=v.options.find(x=>x.kind==='market-sell'&&x.commodityId===q.commodityId);
  if(sale){const label=el('label','Cantidad a vender');const n=el('input');n.type='number';n.min='1';n.max=String(sale.maxQuantity);n.step='1';n.value='1';n.setAttribute('aria-label','Cantidad a vender de '+(names.get(q.commodityId)||q.commodityId));label.append(n);
   const b=button('Vender '+(names.get(q.commodityId)||q.commodityId),()=>{const quantity=Number(n.value);if(!Number.isSafeInteger(quantity)||quantity<1||quantity>sale.maxQuantity){message('Cantidad fuera del rango permitido.');return}act({kind:'market-sell',commodityId:sale.commodityId,quantity,minUnitCopper:sale.unitCopper},v)});row.append(label,b);
  }else row.append(el('p','Venta no disponible.'));
  return row;
 }):[el('p','No hay mercado habilitado en esta ubicación.') ]));
 const access=v.options.find(o=>o.kind==='market-access');
 if(access)$('market').replaceChildren(el('p','El puesto de Villa puede habilitarse con existencias y caja limitadas. Acceder cuesta 15 minutos, sin cargo monetario.'),button(access.label,()=>act({kind:access.kind},v)));
 if(v.market?.resupply){
  const supply=v.market.resupply,panel=el('div');panel.className='entry';
  panel.append(el('h3','Abastecimiento de Villa'));
  const enable=v.options.find(o=>o.kind==='market-supply');
  if(enable)panel.append(el('p','Activa este circuito experimental (15 minutos, sin cargo). El puesto pedirá existencias a Vado cuando haya excedentes, y las cargas tardarán varios días.'),button(enable.label,()=>act({kind:enable.kind},v)));
  else if(supply.enabled){
   panel.append(el('p','Circuito activo. Se evalúa al cierre de cada día, incluso si viajas a otro lugar.'));
   const risk=v.options.find(o=>o.kind==='market-risk');
   if(risk)panel.append(el('p','Puedes habilitar incidencias del camino para los nuevos despachos (15 minutos). Las cargas que ya salieron conservan sus reglas anteriores.'),button(risk.label,()=>act({kind:risk.kind},v)));
   if(supply.risksEnabled)panel.append(el('p','Incidencias activas: los nuevos envíos pueden sufrir demoras o pérdidas.'));
   const merchant=v.options.find(o=>o.kind==='market-merchant');
   if(merchant)panel.append(el('p','Porteadores del Vado puede comprar, transportar y revender el suministro con su propio capital. Solo aceptará contratos rentables según las cotizaciones actuales; una incidencia puede ocasionar pérdidas. No se cobra al héroe.'),button(merchant.label,()=>act({kind:merchant.kind},v)));
   if(supply.merchantEnabled){
    const operator=supply.operator;
    panel.append(el('p',operator?'Porteadores del Vado · Caja: '+operator.copper+' cobres · Beneficio realizado: '+operator.realizedProfit+' cobres · Pago reservado en destino: '+operator.escrowCopper+' cobres.':'Contrato activado; apertura comercial en el próximo cierre diario.'));
   }
   if(!supply.shipments.length)panel.append(el('p','Sin cargas despachadas; pendiente de cierre diario y excedentes.'));
   for(const sh of supply.shipments){
    const name=names.get(sh.commodityId)||sh.commodityId;
    const amount=sh.status==='delivered'?sh.quantity-sh.lost:sh.status==='lost'?0:sh.remaining;
    panel.append(el('p',name+' · '+amount+' de '+sh.quantity+' unidades · '+(sh.status==='delivered'?'Recibido, día '+(Math.floor(sh.closedAt/1440)+1):sh.status==='lost'?'Carga perdida':'En tránsito · llegada desde día '+(Math.floor(sh.eta/1440)+1)+', al cierre diario')));
    if(sh.contract){const c=sh.contract;panel.append(el('p','Compra: '+c.goodsCopper+' cobres · Transporte: '+c.feeCopper+' cobres · '+(c.profitCopper===null?'Venta prevista: '+c.estimatedRevenue+' cobres':'Venta real: '+c.revenueCopper+' cobres · Resultado: '+c.profitCopper+' cobres')))}
    for(const i of sh.incidents)panel.append(el('p',i.reason==='flooded-road'?'Camino anegado: demora de '+i.minutes/60+' horas.':'Embalaje dañado: '+i.quantity+' unidades perdidas.'));
   }
  }
  $('market').prepend(panel);
 }
 const travel=$('travel-options');travel.replaceChildren();
 for(const r of v.travel.routes){const row=el('div');row.className='entry';row.append(el('h3',r.destination),el('p',r.distanceKm+' km · '+r.minutes/60+' horas a pie · Provisiones: '+r.supplies.grain+' sacos de grano y '+r.supplies.water+' barriles de agua (consumo real al partir, sin peaje).'+(r.returnReserve.grain?' Lleva además '+r.returnReserve.grain+' sacos y '+r.returnReserve.water+' barriles para regresar; no dependas de las existencias del destino.':'')));if(r.available){const b=button('Viajar a '+r.destination,()=>act({kind:'travel',connectionId:r.connectionId,toId:r.toId},v));b.dataset.destination=r.toId;row.append(b)}else row.append(el('p',r.reason==='time-limit'?'No hay tiempo suficiente para este viaje y, si corresponde, el regreso.':'Provisiones insuficientes.'));travel.append(row)}
 const survey=v.travel.forestSurvey;
 if(survey){
  const panel=el('div');panel.className='entry';panel.id='forest-survey';
  panel.append(el('h3','Bosque de las Cenizas · inspección de señales'));
  panel.append(el('p',survey.available?'Puedes dedicar una hora a observar rastros sin acercarte a la fauna. La inspección no inicia encuentros.':survey.reason==='time-limit'?'No queda tiempo suficiente para inspeccionar y mantener el regreso.':survey.reason==='supplies'?'Faltan provisiones reservadas para volver a Vado.':'La inspección ya quedó registrada en esta campaña.'));
  const option=v.options.find(x=>x.kind==='forest-survey-v1');
  if(option){const b=button(option.label,()=>act({kind:option.kind},v));b.dataset.discovery=survey.discoveryId;panel.append(b)}
  travel.prepend(panel);
 }
 for(const d of v.travel.discoveries??[]){
  const panel=el('div');panel.className='entry';panel.dataset.discovery=d.id;
  panel.append(el('h3','Señales registradas en el Bosque de las Cenizas'));
  for(const observation of d.observations)panel.append(el('p',observation.signs));
  travel.prepend(panel);
 }
 const interior=v.travel.interior;
 if(interior){
  const panel=el('div');panel.className='entry';panel.id='inn-access';
  panel.append(el('h3',interior.parentName+' / '+interior.name));
  if(interior.firstEnteredAt!==null)panel.append(el('p','Descubierto · día '+(Math.floor(interior.firstEnteredAt/1440)+1)+' · visita registrada.'));
  if(interior.inside){
   panel.append(el('p','Has entrado en la sala común. Tiempo disponible antes de reservar la salida: '+interior.actionBudget+' min. Sin alojamiento ni curación automática.'));
   if(interior.actionBudget<15)panel.append(el('p','La atención termina. Debes salir antes del cierre.'));
  }else if(interior.action)panel.append(el('p','Atención de Elian: 08:00–14:00 y 18:00–22:00. Entrada y salida de 15 min cada una.'));
  const o=v.options.find(x=>x.kind===interior.action?.kind);
  if(o){const b=button(o.label,()=>act({kind:o.kind},v));b.dataset.interior=o.kind;panel.append(b)}
  else if(interior.action&&!interior.inside)panel.append(el('p','Entrada no disponible: fuera de horario o sin tiempo para salir.'));
  for(const visit of interior.history){panel.append(el('small',(visit.kind==='inn-enter-v1'?'Entrada':'Salida')+' · día '+(Math.floor(visit.arrivedAt/1440)+1)+' · minuto '+visit.arrivedAt))}
  travel.prepend(panel);
 }
 list('travel-history',v.travel.history.map(j=>'De '+j.fromId.slice(6)+' a '+j.toId.slice(6)+' · minuto '+j.arrivedAt+' · consumo: '+j.consumed.grain+' grano, '+j.consumed.water+' agua'),'Sin viajes registrados.');
 $('institutions').replaceChildren(...v.institutions.map(f=>{
  const row=el('div');row.className='entry';row.dataset.faction=f.id;row.append(el('h3',f.name),el('p',memberships[f.membershipStatus]||f.membershipStatus));
  const actions=el('div');actions.className='actions';for(const o of v.options.filter(o=>o.factionId===f.id))actions.append(button(o.label,()=>act({kind:o.kind,factionId:f.id},v)));row.append(actions);return row;
 }));
 lock();
}
async function load(){
 clear();const r=await canonicalScenarioView(storage,identity);$('refresh').hidden=false;$('archive-actions').hidden=false;
 if(r.status==='ready'){render(r.view);$('archive-export').hidden=false;message('Campaña cargada. Cada acción confirmada se guarda automáticamente.')}
 else if(r.status==='absent'){$('start').hidden=false;$('archive-import-panel').hidden=false;message('No existe esta campaña experimental. Puedes iniciarla explícitamente.')}
 else if(r.status==='recovery'){const info=await canonicalArchiveInfo(await storage.read(),identity);if(info.status==='recovery'){recovery=info;$('archive-recovery-panel').hidden=false;$('archive-recovery-info').textContent='Revisión recuperable: '+info.revision+'. Las acciones posteriores dañadas no se pueden garantizar.';message('Copia recuperable detectada. No se modifica sin tu confirmación.')}else message('El registro cambió o no pertenece al escenario. Actualiza el estado.');}
 else message('Registro incompatible o dañado. No se ha sobrescrito.');
}
function act(action,snapshot){return run(async()=>{if(view!==snapshot)return;const r=await executeCanonicalScenario(storage,identity,{revision:snapshot.scene.revision,snapshot:snapshot.snapshot,action});await load();message(r.status==='committed'?'Acción registrada y guardada.':r.status==='conflict'?'El estado cambió. Se ha actualizado; revisa las opciones antes de repetir.':'Acción no confirmada: '+r.status)})}
async function open(){clear();if(storage)storage.close();storage=null;identity={campaignId:'campaign:'+$('campaign-id').value.trim(),heroId:'hero:'+$('hero-id').value.trim()};storage=await openCanonicalScenarioStorage(indexedDB,identity);await load();try{sessionStorage.setItem('aegiron-canonical-selection-v1',JSON.stringify([$ ('campaign-id').value,$('hero-id').value]))}catch{}}
$('identity').onsubmit=e=>{e.preventDefault();run(open)};
$('start').onclick=()=>run(async()=>{const r=await startCanonicalScenario(storage,identity,canonicalScenario.id);await load();if(r.status!=='committed')message('Inicio no confirmado: '+r.status)});
$('refresh').onclick=()=>run(load);

$('archive-export').onclick=()=>run(async()=>{
 const r=await exportCanonicalCampaign(storage,identity);
 if(r.status!=='ready'){await load();message('No se exportó: '+r.status);return}
 if(typeof window.AndroidGame?.exportCampaign==='function'){
  window.AndroidGame.exportCampaign(r.raw);message('Selector de archivo solicitado. Confirma el destino en Android.');
 }else{
  const url=URL.createObjectURL(new Blob([r.raw],{type:'application/json'}));
  const a=el('a');a.href=url;a.download=identity.campaignId.slice(9)+'-avarthia-r'+r.revision+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);message('Descarga solicitada.');
 }
});
$('archive-file').onchange=()=>run(async()=>{
 pendingImport=null;$('archive-import').hidden=true;$('archive-preview').textContent='';
 const f=$('archive-file').files[0];if(!f)return;
 if(f.size>canonicalArchiveMaxBytes){$('archive-preview').textContent='Archivo demasiado grande.';return}
 const raw=await f.text(),info=await canonicalArchiveInfo(raw,identity);
 if(info.status!=='ready'){$('archive-preview').textContent='Archivo no importable: '+info.status+'. Comprueba identidad e integridad.';return}
 pendingImport={raw,token:info.token};$('archive-preview').textContent='Archivo validado · Revisión '+info.revision+'. Confirma para importar.';$('archive-import').hidden=false;
});
$('archive-import').onclick=()=>run(async()=>{
 if(!pendingImport)return;const p=pendingImport;
 const r=await importCanonicalCampaign(storage,identity,p.raw,p.token);await load();message(r.status==='committed'?'Campaña importada y guardada.':'Importación no realizada: '+r.status);
});
$('archive-recovery-confirm').onchange=lock;
$('archive-recover').onclick=()=>run(async()=>{
 if(!recovery||!$('archive-recovery-confirm').checked)return;
 const r=await recoverCanonicalCampaign(storage,identity,recovery.revision,recovery.token);await load();message(r.status==='committed'?'Copia anterior restaurada y guardada.':'Recuperación no realizada: '+r.status);
});

try{const saved=JSON.parse(sessionStorage.getItem('aegiron-canonical-selection-v1')||'null');if(Array.isArray(saved)&&saved.length===2&&saved.every(x=>typeof x==='string')){$('campaign-id').value=saved[0];$('hero-id').value=saved[1];if($('identity').checkValidity())run(open)}}catch{}
