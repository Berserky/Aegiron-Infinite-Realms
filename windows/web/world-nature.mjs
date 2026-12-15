// W01.3 — editorial candidate; no spell, encounter, or species bonuses in active RPG.
import {institutionalCanon} from './world-institutions.mjs';
import {compileCanon} from './canon.mjs';
const freeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;};
export const speciesProfiles=freeze([
  {
    "id": "species:humano",
    "name": "Humano",
    "regionIds": [
      "region:val",
      "region:sar",
      "region:nam",
      "region:vey"
    ],
    "body": "Gran diversidad de estaturas y rasgos; madurez habitual a los 18 años.",
    "lifespan": {"maturity": 18, "typicalMin": 70, "typicalMax": 90},
    "traits": "Adaptación cultural, aprendizaje y cooperación; ninguna aptitud universal extraordinaria.",
    "limits": "Clima, nutrición y entrenamiento condicionan sus capacidades.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:elfo",
    "name": "Elfo",
    "regionIds": [
      "region:leth",
      "region:val",
      "region:vey"
    ],
    "body": "Orejas alargadas, sentidos finos y maduración lenta.",
    "lifespan": {"maturity": 30, "typicalMin": 180, "typicalMax": 300},
    "traits": "Memoria sensorial y adaptación a luz tenue; no visión en oscuridad absoluta.",
    "limits": "Longevidad no implica memoria perfecta ni sabiduría automática.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:enano",
    "name": "Enano",
    "regionIds": [
      "region:khar",
      "region:val",
      "region:sar"
    ],
    "body": "Constitución compacta, adaptación a esfuerzos y espacios reducidos.",
    "lifespan": {"maturity": 25, "typicalMin": 130, "typicalMax": 220},
    "traits": "Tolerancia al frío y al esfuerzo sostenido.",
    "limits": "No son inmunes a asfixia, derrumbes ni temperaturas extremas.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:mediano",
    "name": "Mediano",
    "regionIds": [
      "region:val",
      "region:nam",
      "region:vey"
    ],
    "body": "Estatura pequeña y manos ágiles; diversidad física individual.",
    "lifespan": {"maturity": 18, "typicalMin": 90, "typicalMax": 130},
    "traits": "Facilidad para moverse por espacios estrechos.",
    "limits": "Alcance y cargas se determinan por equipo y fuerza, no por moralidad.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:draconido",
    "name": "Dracónido",
    "regionIds": [
      "region:khar",
      "region:nam",
      "region:sar"
    ],
    "body": "Escamas y rasgos reptilianos; familias de linajes variados.",
    "lifespan": {"maturity": 20, "typicalMin": 90, "typicalMax": 140},
    "traits": "Algunos linajes canalizan una descarga elemental breve.",
    "limits": "No todos tienen aliento elemental; no vuelan por defecto ni obedecen a dragones.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:tiefling",
    "name": "Tiefling",
    "regionIds": [
      "region:val",
      "region:sar",
      "region:leth"
    ],
    "body": "Cuernos, cola u otras marcas de resonancia heredable, variables entre individuos.",
    "lifespan": {"maturity": 18, "typicalMin": 90, "typicalMax": 130},
    "traits": "Algunos perciben perturbaciones de la Trama.",
    "limits": "Las marcas no prueban ascendencia demoníaca ni pacto; no confieren inmunidad.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:gnomo",
    "name": "Gnomo",
    "regionIds": [
      "region:khar",
      "region:leth",
      "region:vey"
    ],
    "body": "Cuerpo pequeño, variación individual en visión y motricidad.",
    "lifespan": {"maturity": 22, "typicalMin": 140, "typicalMax": 240},
    "traits": "Algunos poseen sensibilidad a vibraciones y mecanismos.",
    "limits": "No nacen inventores ni lanzan conjuros sin aprendizaje.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:orco",
    "name": "Orco",
    "regionIds": [
      "region:khar",
      "region:nam",
      "region:val"
    ],
    "body": "Mandíbula robusta, diversidad de tonos y tamaños corporales.",
    "lifespan": {"maturity": 18, "typicalMin": 70, "typicalMax": 100},
    "traits": "Capacidad física variable; recuperación tras esfuerzo en condiciones normales.",
    "limits": "No existe predisposición moral, violenta o política por especie.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:aasimar",
    "name": "Aasimar",
    "regionIds": [
      "region:val",
      "region:sar",
      "region:leth"
    ],
    "body": "Marcas de luminosidad heredable o adquirida; aspecto muy diverso.",
    "lifespan": {"maturity": 18, "typicalMin": 100, "typicalMax": 160},
    "traits": "Algunos linajes manifiestan destellos de resonancia vital.",
    "limits": "No implica parentesco divino, santidad o sanación gratuita.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  },
  {
    "id": "species:goliat",
    "name": "Goliat",
    "regionIds": [
      "region:khar",
      "region:nam",
      "region:leth"
    ],
    "body": "Estatura generalmente alta y gran variedad de constituciones.",
    "lifespan": {"maturity": 20, "typicalMin": 80, "typicalMax": 120},
    "traits": "Adaptación frecuente a altura y esfuerzo prolongado.",
    "limits": "Alimentación, descanso y aclimatación siguen siendo necesarios.",
    "personhood": true,
    "playableCandidate": true,
    "exclusiveCulture": false
  }
]);
export const magicLaws=freeze({
  "source": "Trama: fenómeno natural observable de resonancia entre materia, energía y organismos. Su origen último permanece desconocido.",
  "costRequired": true,
  "finiteResources": true,
  "deathFinal": true,
  "freeCreation": false,
  "forcedLoyalty": false,
  "omniscience": false,
  "unrestrictedTravel": false,
  "echoIsPerson": false,
  "religiousProof": false
});
export const magicDisciplines=freeze([
  {
    "id": "magic:impulso",
    "name": "Impulso",
    "scope": "Transferir o modificar energía y movimiento.",
    "cost": "Foco, entrenamiento y energía del operador.",
    "risk": "Fatiga, pérdida de control, daños colaterales.",
    "limits": "No crea energía infinita ni altera la gravedad de todo un territorio."
  },
  {
    "id": "magic:forma",
    "name": "Forma",
    "scope": "Modificar temporalmente la configuración de materia disponible.",
    "cost": "Materia de partida, técnica y tiempo.",
    "risk": "Degradación del material o reversión del efecto.",
    "limits": "No crea metales, alimentos ni objetos valiosos de la nada."
  },
  {
    "id": "magic:vida",
    "name": "Vitalidad",
    "scope": "Estabilizar heridas y favorecer procesos biológicos existentes.",
    "cost": "Diagnóstico, reserva vital y descanso.",
    "risk": "Agotamiento, lesión persistente y tratamiento insuficiente.",
    "limits": "No resucita muertos confirmados ni cura toda enfermedad."
  },
  {
    "id": "magic:velo",
    "name": "Velo",
    "scope": "Alterar señales sensoriales y estudiar huellas de resonancia.",
    "cost": "Contacto perceptivo, concentración y ancla.",
    "risk": "Señales incompletas, falsos indicios y ruptura de concentración.",
    "limits": "No controla voluntades, no lee toda mente ni revela verdad infalible."
  },
  {
    "id": "magic:vinculo",
    "name": "Vínculo",
    "scope": "Establecer resonancias temporales entre anclas compatibles.",
    "cost": "Anclas identificadas, alcance y consentimiento si afecta a una mente.",
    "risk": "Retroceso de resonancia, separación y agotamiento.",
    "limits": "No permite posesión, lealtad forzada ni viaje arbitrario."
  },
  {
    "id": "magic:umbral",
    "name": "Umbral",
    "scope": "Investigar y contener ecos persistentes de la Trama.",
    "cost": "Ancla local, investigación y preparación ritual.",
    "risk": "Perturbación, desgaste del ancla y pérdida de contacto.",
    "limits": "No invoca una persona muerta completa ni borra acontecimientos."
  }
]);
export const bestiary=freeze([
  {
    "id": "creature:lobo-ceniza",
    "name": "Lobo de ceniza",
    "kind": "fauna",
    "rarity": "common",
    "habitatIds": [
      "place:bosque-cenizas",
      "place:bosque-velos"
    ],
    "ecology": "Caza presas medianas en grupos familiares.",
    "behavior": "Protege crías y territorio; evita humanos cuando puede.",
    "signs": "Huellas, pelo y restos de presas.",
    "alternatives": "Retirarse, disuadir sin acorralar, desviar el recorrido.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:ciervo-bruma",
    "name": "Ciervo de bruma",
    "kind": "fauna",
    "rarity": "common",
    "habitatIds": [
      "place:bosque-velos",
      "place:bosque-cenizas"
    ],
    "ecology": "Herbívoro de claros húmedos; presa de carnívoros.",
    "behavior": "Huye de ruido y presencia extraña.",
    "signs": "Rastros de pezuñas y vegetación ramoneada.",
    "alternatives": "Observar a distancia, dejar rutas de escape.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:cabra-hielo",
    "name": "Cabra del hielo",
    "kind": "fauna",
    "rarity": "common",
    "habitatIds": [
      "place:glaciar-silente",
      "place:paso-tres-dientes"
    ],
    "ecology": "Herbívoro de ladera y pastos de altura.",
    "behavior": "Defiende crías y rutas de refugio.",
    "signs": "Huellas en nieve y senderos elevados.",
    "alternatives": "Ceder paso, evitar separar grupos.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:oso-pedernal",
    "name": "Oso pedernal",
    "kind": "fauna",
    "rarity": "uncommon",
    "habitatIds": [
      "place:mina-aural",
      "place:bastion-brasa"
    ],
    "ecology": "Omnívoro de montaña; usa abrigos rocosos, no come mineral.",
    "behavior": "Busca alimento y defiende refugio.",
    "signs": "Arañazos, restos vegetales y marcas en tierra.",
    "alternatives": "Evitar madrigueras ocupadas, abandonar alimento expuesto y retirarse.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:lagarto-sal",
    "name": "Lagarto salino",
    "kind": "fauna",
    "rarity": "common",
    "habitatIds": [
      "place:salinas-vidrio",
      "place:paso-estuario"
    ],
    "ecology": "Come insectos y pequeños crustáceos en márgenes húmedos.",
    "behavior": "Se oculta del calor y los depredadores.",
    "signs": "Huellas pequeñas y mudas.",
    "alternatives": "No perturbar nidos, observar.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:corredor-ocre",
    "name": "Corredor de ocre",
    "kind": "fauna",
    "rarity": "uncommon",
    "habitatIds": [
      "place:mar-dunas",
      "place:garganta-ocre"
    ],
    "ecology": "Reptil carroñero y cazador de animales pequeños.",
    "behavior": "Sigue sombra, agua y presas; evita grupos grandes.",
    "signs": "Rastro sinuoso y restos de muda.",
    "alternatives": "Acampar lejos de refugios y retirar residuos.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:cangrejo-laja",
    "name": "Cangrejo de laja",
    "kind": "fauna",
    "rarity": "common",
    "habitatIds": [
      "place:cueva-marea",
      "place:arrecife-luto"
    ],
    "ecology": "Filtrador y carroñero intermareal.",
    "behavior": "Defiende grietas durante bajamar.",
    "signs": "Caparazones y marcas en arena.",
    "alternatives": "Esperar marea segura, evitar grietas ocupadas.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:anguila-vidrio",
    "name": "Anguila de vidrio",
    "kind": "fauna",
    "rarity": "uncommon",
    "habitatIds": [
      "place:delta-tres-bocas",
      "place:cripta-faro"
    ],
    "ecology": "Depredador de peces pequeños en agua salobre.",
    "behavior": "Acecha en agua y evita zonas secas.",
    "signs": "Ondas, escamas y restos de peces.",
    "alternatives": "Usar embarcación, evitar vados con señales.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:mantarraya-niebla",
    "name": "Raya de niebla",
    "kind": "fauna",
    "rarity": "uncommon",
    "habitatIds": [
      "place:arrecife-luto",
      "place:puerto-aguja"
    ],
    "ecology": "Filtrador migratorio de aguas costeras.",
    "behavior": "No caza personas; huye de embarcaciones ruidosas.",
    "signs": "Siluetas y cambios de bancos de peces.",
    "alternatives": "Reducir velocidad, no cercar su trayectoria.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:trepador-cendal",
    "name": "Trepador de Cendal",
    "kind": "fauna",
    "rarity": "uncommon",
    "habitatIds": [
      "place:ruinas-cendal",
      "place:santuario-ramas"
    ],
    "ecology": "Insectívoro nocturno de piedra y raíces.",
    "behavior": "Se refugia en grietas; no custodia tesoros.",
    "signs": "Nidos, caparazones de insectos.",
    "alternatives": "Iluminar sin quemar refugios, dejar paso.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:eco-faro",
    "name": "Eco del faro",
    "kind": "echo",
    "rarity": "rare",
    "habitatIds": [
      "place:cripta-faro",
      "place:puerto-mareas"
    ],
    "ecology": "Resonancia no biológica ligada a un lugar de pérdida y memoria.",
    "behavior": "Repite fragmentos; no conserva la persona completa.",
    "signs": "Luz anómala y repeticiones locales.",
    "alternatives": "Investigar ancla, reparar memorial o contener resonancia.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:eco-cenizas",
    "name": "Espectro de ceniza",
    "kind": "echo",
    "rarity": "rare",
    "habitatIds": [
      "place:bosque-cenizas",
      "place:fortaleza-cuervo"
    ],
    "ecology": "Resonancia de pérdida que persiste solo con ancla local.",
    "behavior": "Reacciona a estímulos asociados al recuerdo; no es automáticamente hostil.",
    "signs": "Distorsión sensorial localizada y testimonios contradictorios.",
    "alternatives": "Reconstruir hechos, alejarse o contener el ancla.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:guardian-cendal",
    "name": "Guardián de Cendal",
    "kind": "construct",
    "rarity": "rare",
    "habitatIds": [
      "place:ruinas-cendal"
    ],
    "ecology": "Artefacto construido; energía finita almacenada en un núcleo.",
    "behavior": "Responde a reglas inscritas y señales, no a voluntad divina demostrada.",
    "signs": "Marcas de herramientas, desgaste y núcleo.",
    "alternatives": "Identificar reglas, desactivar de forma legítima o rodearlo.",
    "personhood": false,
    "requiresIndividual": false,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:draco-cumbres",
    "name": "Dragón de las Cumbres",
    "kind": "dragon",
    "rarity": "exceptional",
    "habitatIds": [
      "place:glaciar-silente",
      "place:mina-aural"
    ],
    "ecology": "Gran ser inteligente de territorio amplio; dieta animal y largos periodos de reposo.",
    "behavior": "Negocia o defiende recursos según identidad individual; no es un monstruo aleatorio.",
    "signs": "Rastros extensos, cambios en presas y relatos contrastados.",
    "alternatives": "Evitar territorio, negociar, investigar acuerdos; combate solo si hay causa.",
    "personhood": true,
    "requiresIndividual": true,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:draco-ocre",
    "name": "Dragón de Ocre",
    "kind": "dragon",
    "rarity": "exceptional",
    "habitatIds": [
      "place:mar-dunas",
      "place:observatorio-calcinado"
    ],
    "ecology": "Gran ser inteligente de clima seco; necesita agua, alimento y refugios amplios.",
    "behavior": "Defiende acceso a recursos o busca pactos según individuo.",
    "signs": "Huellas, refugios y cambios de rutas animales.",
    "alternatives": "Negociar acceso, retroceder o buscar rutas alternativas.",
    "personhood": true,
    "requiresIndividual": true,
    "encounterStatus": "planned"
  },
  {
    "id": "creature:draco-mareas",
    "name": "Dragón de las Mareas",
    "kind": "dragon",
    "rarity": "exceptional",
    "habitatIds": [
      "place:arrecife-luto",
      "place:cueva-marea"
    ],
    "ecology": "Gran ser inteligente costero; peces y descanso en refugios accesibles.",
    "behavior": "Responde a tránsito, ruido y acuerdos según identidad individual.",
    "signs": "Ausencia temporal de bancos de peces, marcas en roca y avistamientos.",
    "alternatives": "Navegar fuera de su territorio, negociar o posponer expedición.",
    "personhood": true,
    "requiresIndividual": true,
    "encounterStatus": "planned"
  }
]);
export function validateNaturalCanon(canon,species,laws,disciplines,creatures){
 const fail=m=>{throw Error('Naturaleza: '+m);};
 const regions=new Set(canon.regions.filter(r=>r.parentId==='region:ilyr').map(r=>r.id)),places=new Map(canon.locations.map(p=>[p.id,p]));
 const fields=(x,ks)=>{for(const k of ks)if(typeof x[k]!=='string'||!x[k].trim())fail('campo '+k+' de '+x.id);};
 const unique=(xs,prefix)=>{if(!Array.isArray(xs)||!xs.length||new Set(xs.map(x=>x.id)).size!==xs.length||xs.some(x=>typeof x.id!=='string'||!new RegExp('^'+prefix+':[a-z0-9]+(?:-[a-z0-9]+)*$').test(x.id)))fail('identidad '+prefix);};
 unique(species,'species');unique(disciplines,'magic');unique(creatures,'creature');
 const refs=(xs,valid)=>Array.isArray(xs)&&xs.length>0&&new Set(xs).size===xs.length&&xs.every(v=>valid.has(v));
 for(const x of species){fields(x,['name','body','traits','limits']);const age=x.lifespan;if(!age||Object.keys(age).sort().join(',')!=='maturity,typicalMax,typicalMin'||!Object.values(age).every(Number.isSafeInteger)||age.maturity<1||age.typicalMin<age.maturity||age.typicalMax<age.typicalMin||age.typicalMax>10000)fail('edades incompatibles '+x.id);if(!refs(x.regionIds,regions)||x.personhood!==true||x.playableCandidate!==true||x.exclusiveCulture!==false)fail('especie incompatible '+x.id);}
 for(const k of ['costRequired','finiteResources','deathFinal'])if(laws[k]!==true)fail('ley obligatoria '+k);
 for(const k of ['freeCreation','forcedLoyalty','omniscience','unrestrictedTravel','echoIsPerson','religiousProof'])if(laws[k]!==false)fail('ley prohibida '+k);
 fields(laws,['source']);
 for(const x of disciplines)fields(x,['name','scope','cost','risk','limits']);
 const coverage=new Set();
 for(const x of creatures){
  fields(x,['name','ecology','behavior','signs','alternatives']);
  if(!['fauna','echo','construct','dragon'].includes(x.kind)||!['common','uncommon','rare','exceptional'].includes(x.rarity)||!refs(x.habitatIds,places)||x.encounterStatus!=='planned')fail('hábitat o encuentro '+x.id);
  if(x.personhood!==(x.kind==='dragon')||x.requiresIndividual!==(x.kind==='dragon')||x.kind==='dragon'&&x.rarity!=='exceptional'||['echo','construct'].includes(x.kind)&&!['rare','exceptional'].includes(x.rarity))fail('identidad o rareza '+x.id);
  for(const id of x.habitatIds)coverage.add(places.get(id).regionId);
 }
 if([...regions].some(r=>!coverage.has(r)))fail('cobertura ecológica');
 return true;
}
validateNaturalCanon(institutionalCanon,speciesProfiles,magicLaws,magicDisciplines,bestiary);
export const naturalCanon=compileCanon({...institutionalCanon,species:speciesProfiles.map(({id,name})=>({id,name}))});
