// W01.2 editorial candidate, not a running simulation. Roles are not populated NPCs.
import {geography,plannedCorridors} from './world-geography.mjs';
import {compileCanon} from './canon.mjs';
const deepFreeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;};
export const governments=deepFreeze([
  {
    "id": "faction:gov-val",
    "name": "Corona del Albor",
    "kind": "kingdom",
    "seatId": "place:vado-albor",
    "leaderId": null,
    "regionId": "region:val",
    "system": "Monarquía pactada",
    "succession": "Corona hereditaria confirmada por el consejo de villas; regencia si no hay sucesor apto.",
    "checks": "Consejo de villas y tribunal de cuentas; tributos sujetos a cartas locales.",
    "exports": "Grano, madera, puentes y mercados",
    "imports": "Metal y sal",
    "objective": "Reparar vías sin arruinar a las aldeas",
    "tension": "La corona desea ingresos previsibles; las villas exigen revisar peajes.",
    "originFactId": "fact:reparacion-cuervo",
    "officeStatus": "undetailed"
  },
  {
    "id": "faction:gov-khar",
    "name": "Corona de las Cumbres",
    "kind": "kingdom",
    "seatId": "place:kar-drum",
    "leaderId": null,
    "regionId": "region:khar",
    "system": "Monarquía electiva de casas",
    "succession": "Las casas reconocidas eligen a un soberano de entre candidatos elegibles; interregno custodiado por el consejo.",
    "checks": "Consejo de casas y juramento de mantenimiento de pasos.",
    "exports": "Mineral, metal trabajado y piedra",
    "imports": "Grano, madera y combustible",
    "objective": "Mantener abiertos los pasos y asegurar abastecimiento",
    "tension": "Mineros y casas discrepan sobre seguridad y coste de las rutas.",
    "originFactId": "fact:cierre-sendas",
    "officeStatus": "undetailed"
  },
  {
    "id": "faction:gov-leth",
    "name": "Confederación de los Velos",
    "kind": "other",
    "seatId": "place:liravenn",
    "leaderId": null,
    "regionId": "region:leth",
    "system": "Confederación de comunidades",
    "succession": "Delegados revocables de comunidades eligen una voz temporal; las comunidades retienen sus atribuciones.",
    "checks": "Asamblea de comunidades y mediación; las concesiones de tala requieren acuerdos locales.",
    "exports": "Madera regulada, plantas, conocimiento",
    "imports": "Herramientas y sal",
    "objective": "Proteger cuencas y sostener el intercambio",
    "tension": "Poblaciones de frontera quieren comercio; custodios temen perder el bosque.",
    "originFactId": "fact:cendal-antiguo",
    "officeStatus": "undetailed"
  },
  {
    "id": "faction:gov-sar",
    "name": "Liga de los Estuarios",
    "kind": "other",
    "seatId": "place:thal-sar",
    "leaderId": null,
    "regionId": "region:sar",
    "system": "República portuaria",
    "succession": "Consejo de puertos y representantes de oficios elige magistrados por mandato limitado.",
    "checks": "Auditoría de tarifas, apelación de comerciantes y límites a mandatos.",
    "exports": "Sal, pescado, barcos y comercio",
    "imports": "Madera, grano y metal",
    "objective": "Garantizar navegación y crédito portuario",
    "tension": "Armadores favorecen tarifas altas; tripulaciones y pequeños puertos reclaman acceso.",
    "originFactId": "fact:noche-faros",
    "officeStatus": "undetailed"
  },
  {
    "id": "faction:gov-nam",
    "name": "Pacto de los Tres Pozos",
    "kind": "other",
    "seatId": "place:azhar",
    "leaderId": null,
    "regionId": "region:nam",
    "system": "Federación de oasis",
    "succession": "Delegados de asentamientos eligen coordinador del agua; no existe derecho hereditario automático sobre el cargo.",
    "checks": "Asamblea del agua; revisión de turnos y arbitraje en sequía.",
    "exports": "Tejidos, vidrio, servicios caravaneros",
    "imports": "Grano, herramientas y madera",
    "objective": "Sostener reservas y acceso equitativo a pozos",
    "tension": "Caravanas y comunidades agrícolas compiten por agua escasa.",
    "originFactId": "fact:pactos-agua",
    "officeStatus": "undetailed"
  },
  {
    "id": "faction:gov-vey",
    "name": "Concordato de las Islas",
    "kind": "other",
    "seatId": "place:veyr-alta",
    "leaderId": null,
    "regionId": "region:vey",
    "system": "Concejo insular",
    "succession": "Concejos de islas designan delegados; el primer piloto es elegido por mandato limitado.",
    "checks": "Asamblea insular y revisión de decisiones de fondeo y rescate.",
    "exports": "Pesca, navegación y reparación naval",
    "imports": "Grano, metal y madera",
    "objective": "Mantener faros, rescates y puertos accesibles",
    "tension": "Islas menores temen el predominio de los grandes fondeaderos.",
    "originFactId": "fact:primeros-puertos",
    "officeStatus": "undetailed"
  }
]);
export const cultures=deepFreeze([
  {
    "id": "culture:val",
    "regionId": "region:val",
    "name": "Alboriana",
    "customs": "Ferias de cosecha, juramentos ante testigos y reparación comunal de diques.",
    "values": "Hospitalidad de camino y debates sobre tributos.",
    "plurality": "Agricultores, comerciantes, nobles y migrantes discrepan sobre obligaciones.",
    "exclusive": false
  },
  {
    "id": "culture:khar",
    "regionId": "region:khar",
    "name": "De las Cumbres",
    "customs": "Marcas de taller, cantos de trabajo y refugios de invierno.",
    "values": "Prestigio por mantener herramientas y caminos.",
    "plurality": "Casas, mineros y artesanos no comparten necesariamente prioridades.",
    "exclusive": false
  },
  {
    "id": "culture:leth",
    "regionId": "region:leth",
    "name": "De los Velos",
    "customs": "Asambleas vecinales, archivos de semillas y aprendizaje de senderos.",
    "values": "Cuidado del agua y transmisión de conocimientos.",
    "plurality": "Los habitantes de frontera negocian prácticas distintas de las comunidades del interior.",
    "exclusive": false
  },
  {
    "id": "culture:sar",
    "regionId": "region:sar",
    "name": "Estuarina",
    "customs": "Registros de carga, festividades de faros y aprendizaje marítimo.",
    "values": "Contratos escritos y reputación profesional.",
    "plurality": "Tripulaciones, armadores y familias de salineros tienen intereses diferentes.",
    "exclusive": false
  },
  {
    "id": "culture:nam",
    "regionId": "region:nam",
    "name": "De las Cuencas",
    "customs": "Hospitalidad medida por reservas, pactos de agua y relatos de caravana.",
    "values": "Responsabilidad por los pozos y reparación de cisternas.",
    "plurality": "Cada oasis interpreta las reglas de reparto de forma distinta.",
    "exclusive": false
  },
  {
    "id": "culture:vey",
    "regionId": "region:vey",
    "name": "Insular de Veyra",
    "customs": "Memoriales de marineros, escuelas de pilotaje y redes de rescate.",
    "values": "Reciprocidad entre tripulaciones y comunidades.",
    "plurality": "Pescadores, pilotos y mercaderes discuten acceso a fondeaderos.",
    "exclusive": false
  }
]);
export const beliefs=deepFreeze([
  {
    "id": "faction:faith-lumbre",
    "name": "Custodios de la Lumbre",
    "kind": "order",
    "seatId": "place:valdoria-villa",
    "leaderId": null,
    "regionIds": [
      "region:val",
      "region:khar"
    ],
    "belief": "El hogar y la hospitalidad son obligaciones sagradas para sus fieles.",
    "practice": "Vigilia del fuego y ayuda comunitaria.",
    "debate": "Austeros y hospederos discrepan sobre el uso de donaciones.",
    "truthStatus": "belief",
    "membership": "voluntary"
  },
  {
    "id": "faction:faith-raices",
    "name": "Tradición de las Raíces",
    "kind": "order",
    "seatId": "place:santuario-ramas",
    "leaderId": null,
    "regionIds": [
      "region:leth",
      "region:val"
    ],
    "belief": "La continuidad entre generaciones y la tierra orienta la vida ritual.",
    "practice": "Memoria de ancestros y protección de manantiales.",
    "debate": "Algunos interpretan los relatos literalmente; otros como metáforas.",
    "truthStatus": "belief",
    "membership": "voluntary"
  },
  {
    "id": "faction:faith-faros",
    "name": "Vigías del Horizonte",
    "kind": "order",
    "seatId": "place:puerto-mareas",
    "leaderId": null,
    "regionIds": [
      "region:sar",
      "region:vey"
    ],
    "belief": "El deber de guiar al viajero importa incluso cuando no se comparte su credo.",
    "practice": "Encender luces y recordar a desaparecidos.",
    "debate": "Disputan si los santuarios deben cobrar por sostener faros.",
    "truthStatus": "belief",
    "membership": "voluntary"
  },
  {
    "id": "faction:faith-cuencos",
    "name": "Camino de los Cuencos",
    "kind": "order",
    "seatId": "place:oasis-tres-pozos",
    "leaderId": null,
    "regionIds": [
      "region:nam",
      "region:sar"
    ],
    "belief": "El agua compartida implica responsabilidad moral, no propiedad divina demostrada.",
    "practice": "Distribución ritual y mantenimiento de cisternas.",
    "debate": "Difieren sobre cuánto puede exigirse a viajeros y comerciantes.",
    "truthStatus": "belief",
    "membership": "voluntary"
  },
  {
    "id": "faction:faith-silencio",
    "name": "Escuela del Silencio",
    "kind": "order",
    "seatId": "place:kar-drum",
    "leaderId": null,
    "regionIds": [
      "region:khar",
      "region:leth"
    ],
    "belief": "El conocimiento exige examen, disciplina y aceptar lo desconocido.",
    "practice": "Estudio, retiro y contraste de testimonios.",
    "debate": "Los estudiosos discuten el papel de la fe y la observación.",
    "truthStatus": "belief",
    "membership": "voluntary"
  }
]);
export const organizations=deepFreeze([
  {
    "id": "faction:org-puentes",
    "name": "Hermandad de Puentes y Caminos",
    "kind": "guild",
    "seatId": "place:puente-guardia",
    "leaderId": null,
    "regionIds": [
      "region:val",
      "region:khar"
    ],
    "purpose": "Mantenimiento de rutas y refugios",
    "resources": "Cuotas de servicio, herramientas y cuadrillas",
    "entry": "Aprendizaje y evaluación de oficio",
    "exit": "Suspensión por abandono probado; apelación interna",
    "tension": "Disputa con recaudadores por el destino del peaje"
  },
  {
    "id": "faction:org-forja",
    "name": "Liga del Yunque",
    "kind": "guild",
    "seatId": "place:kar-drum",
    "leaderId": null,
    "regionIds": [
      "region:khar",
      "region:val"
    ],
    "purpose": "Estándares de metal y seguridad minera",
    "resources": "Talleres, mineral y artesanos",
    "entry": "Patrocinio de taller y prueba técnica",
    "exit": "Renuncia o expulsión por fraude con revisión",
    "tension": "Maestros frente a aprendices por acceso a talleres"
  },
  {
    "id": "faction:org-senderos",
    "name": "Círculo de Senderistas",
    "kind": "guild",
    "seatId": "place:liravenn",
    "leaderId": null,
    "regionIds": [
      "region:leth",
      "region:val"
    ],
    "purpose": "Cartografía, guías y tránsito responsable",
    "resources": "Mapas, guías y refugios",
    "entry": "Prueba de orientación y referencias",
    "exit": "Renuncia o revisión por poner viajeros en peligro",
    "tension": "Acceso comercial frente a conservación de senderos"
  },
  {
    "id": "faction:org-sal",
    "name": "Compañía de la Sal y el Viento",
    "kind": "company",
    "seatId": "place:thal-sar",
    "leaderId": null,
    "regionIds": [
      "region:sar",
      "region:vey"
    ],
    "purpose": "Transporte de sal y mercancías",
    "resources": "Barcos, almacenes y crédito",
    "entry": "Contrato negociado y garantías",
    "exit": "Salida por liquidación de contrato; sanción por incumplimiento probado",
    "tension": "Armadores y tripulantes discuten reparto de beneficios"
  },
  {
    "id": "faction:org-caravana",
    "name": "Hermandad de la Senda de Ocre",
    "kind": "guild",
    "seatId": "place:azhar",
    "leaderId": null,
    "regionIds": [
      "region:nam",
      "region:sar",
      "region:val"
    ],
    "purpose": "Escolta de caravanas y abastecimiento",
    "resources": "Animales, reservas y guías",
    "entry": "Prueba de ruta y pacto de servicio",
    "exit": "Retiro o arbitraje por daños y deudas",
    "tension": "Rutas rentables frente a obligaciones de auxilio"
  },
  {
    "id": "faction:org-pilotos",
    "name": "Gremio de Pilotos de Aguja",
    "kind": "guild",
    "seatId": "place:puerto-aguja",
    "leaderId": null,
    "regionIds": [
      "region:vey",
      "region:sar",
      "region:val"
    ],
    "purpose": "Pilotaje, rescate y mantenimiento náutico",
    "resources": "Cartas, embarcaciones y cuotas",
    "entry": "Examen práctico y aprendizaje",
    "exit": "Revocación por negligencia demostrada con apelación",
    "tension": "Rescate gratuito frente a financiación de flotas"
  },
  {
    "id": "faction:org-archivo",
    "name": "Colegio de las Cartas",
    "kind": "order",
    "seatId": "place:vado-albor",
    "leaderId": null,
    "regionIds": [
      "region:val",
      "region:leth",
      "region:khar"
    ],
    "purpose": "Custodiar contratos, mapas y testimonios",
    "resources": "Archivos, copistas y patronazgo",
    "entry": "Lectura, copia y examen de fuentes",
    "exit": "Salida voluntaria o revisión por falsificación",
    "tension": "Patronos buscan censurar registros incómodos"
  },
  {
    "id": "faction:org-umbral",
    "name": "La Red del Umbral",
    "kind": "company",
    "seatId": "place:puerto-sauce",
    "leaderId": null,
    "regionIds": [
      "region:val",
      "region:vey"
    ],
    "purpose": "Intermediación clandestina y contrabando de mercancías",
    "resources": "Contactos, almacenes ocultos y crédito",
    "entry": "Referencias personales y pacto de silencio",
    "exit": "Salida negociada; riesgo de represalias según vínculos",
    "tension": "Un sector busca legalizar su comercio; otro vive de evadir tarifas"
  }
]);
export const relations=deepFreeze([
  {
    "id": "relation:c1",
    "corridorId": "corridor:c1",
    "a": "faction:gov-val",
    "b": "faction:gov-khar",
    "stance": "trade",
    "benefit": "Grano y metal",
    "dispute": "Negociación de peajes y cierres invernales"
  },
  {
    "id": "relation:c2",
    "corridorId": "corridor:c2",
    "a": "faction:gov-val",
    "b": "faction:gov-leth",
    "stance": "cooperation",
    "benefit": "Madera, alimentos y cuidado del Albor",
    "dispute": "Tala y crecidas afectan a ambos"
  },
  {
    "id": "relation:c3",
    "corridorId": "corridor:c3",
    "a": "faction:gov-leth",
    "b": "faction:gov-sar",
    "stance": "tension",
    "benefit": "Madera y sal",
    "dispute": "Presión por concesiones forestales y tarifas"
  },
  {
    "id": "relation:c4",
    "corridorId": "corridor:c4",
    "a": "faction:gov-val",
    "b": "faction:gov-nam",
    "stance": "trade",
    "benefit": "Grano y tejidos",
    "dispute": "Abastecimiento de viajeros y coste de escoltas"
  },
  {
    "id": "relation:c5",
    "corridorId": "corridor:c5",
    "a": "faction:gov-sar",
    "b": "faction:gov-nam",
    "stance": "tension",
    "benefit": "Sal y productos de caravana",
    "dispute": "Reparto de agua y tarifas de tránsito"
  },
  {
    "id": "relation:c6",
    "corridorId": "corridor:c6",
    "a": "faction:gov-val",
    "b": "faction:gov-vey",
    "stance": "cooperation",
    "benefit": "Grano, pesca y pilotaje",
    "dispute": "Responsabilidad por rescates y tasas"
  },
  {
    "id": "relation:c7",
    "corridorId": "corridor:c7",
    "a": "faction:gov-sar",
    "b": "faction:gov-vey",
    "stance": "competition",
    "benefit": "Servicios marítimos",
    "dispute": "Competencia de rutas y fondeaderos sin guerra inicial"
  },
  {
    "id": "relation:c8",
    "corridorId": "corridor:c8",
    "a": "faction:gov-khar",
    "b": "faction:gov-leth",
    "stance": "tension",
    "benefit": "Paso alto y herramientas",
    "dispute": "Seguridad estacional y acceso restringido"
  }
]);
export function validateInstitutions(g,gov,cult,faith,org,rel,corridors){
 const fail=m=>{throw Error('Instituciones: '+m);};
 const regions=new Set(g.regions.filter(r=>r.parentId==='region:ilyr').map(r=>r.id)),places=new Map(g.locations.map(p=>[p.id,p])),facts=new Map(g.facts.map(f=>[f.id,f]));
 const strings=(o,keys)=>{for(const k of keys)if(typeof o[k]!=='string'||!o[k].trim())fail('campo '+k+' de '+o.id);};
 const unique=(xs)=>{if(new Set(xs.map(x=>x.id)).size!==xs.length)fail('identidad duplicada');};
 const factions=[...gov,...faith,...org];unique(factions);unique(cult);unique(rel);
 if(gov.length!==regions.size||new Set(gov.map(x=>x.regionId)).size!==regions.size||cult.length!==regions.size||new Set(cult.map(x=>x.regionId)).size!==regions.size)fail('cobertura regional');
 for(const x of factions){if(!places.has(x.seatId)||x.leaderId!==null)fail('sede o liderazgo no diseñado');strings(x,['id','name','kind']);}
 for(const x of gov){if(!regions.has(x.regionId)||places.get(x.seatId).regionId!==x.regionId||!facts.has(x.originFactId)||x.officeStatus!=='undetailed'||!['kingdom','other'].includes(x.kind))fail('gobierno incompatible '+x.id);strings(x,['system','succession','checks','exports','imports','objective','tension']);}
 for(const x of cult){if(!regions.has(x.regionId)||x.exclusive!==false)fail('cultura incompatible');strings(x,['name','customs','values','plurality']);}
 for(const x of [...faith,...org]){if(!Array.isArray(x.regionIds)||!x.regionIds.length||new Set(x.regionIds).size!==x.regionIds.length||x.regionIds.some(r=>!regions.has(r))||!x.regionIds.includes(places.get(x.seatId).regionId))fail('presencia territorial incompatible');}
 for(const x of faith){if(x.kind!=='order'||x.truthStatus!=='belief'||x.membership!=='voluntary')fail('credo no distingue creencia de hecho');strings(x,['belief','practice','debate']);}
 for(const x of org){strings(x,['purpose','resources','entry','exit','tension']);}
 const byGov=new Map(gov.map(x=>[x.id,x])),byCorridor=new Map(corridors.map(x=>[x.id,x])),used=new Set();
 for(const x of rel){const a=byGov.get(x.a),b=byGov.get(x.b),c=byCorridor.get(x.corridorId);if(!a||!b||a===b||!c||used.has(c.id)||!['trade','cooperation','tension','competition'].includes(x.stance))fail('relación inválida');used.add(c.id);const ends=[places.get(c.fromId)?.regionId,places.get(c.toId)?.regionId];if(!ends.includes(a.regionId)||!ends.includes(b.regionId))fail('relación sin corredor geográfico');strings(x,['benefit','dispute']);}
 if(used.size!==corridors.length)fail('corredor sin relación');
 return true;
}
validateInstitutions(geography,governments,cultures,beliefs,organizations,relations,plannedCorridors);
export const institutionalCanon=compileCanon({...geography,factions:[...governments,...beliefs,...organizations].map(({id,name,kind,seatId,leaderId})=>({id,name,kind,seatId,leaderId}))});
