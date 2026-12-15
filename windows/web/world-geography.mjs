// W01.1 — editorial candidate; not part of the running RPG. Ratification in W01.4.
import {compileCanon} from './canon.mjs';
export const geography=compileCanon({
  "schemaVersion": 1,
  "canonId": "world:avarthia",
  "canonVersion": 1,
  "name": "Avarthia",
  "startEpoch": 483,
  "regions": [
    {
      "id": "region:ilyr",
      "name": "Tierras de Ilyr",
      "parentId": null,
      "x": 5000,
      "y": 5000
    },
    {
      "id": "region:val",
      "name": "Valdoria",
      "parentId": "region:ilyr",
      "x": 4400,
      "y": 4550
    },
    {
      "id": "region:khar",
      "name": "Kharvorn",
      "parentId": "region:ilyr",
      "x": 4600,
      "y": 1750
    },
    {
      "id": "region:leth",
      "name": "Lethar",
      "parentId": "region:ilyr",
      "x": 7100,
      "y": 3500
    },
    {
      "id": "region:sar",
      "name": "Sarneth",
      "parentId": "region:ilyr",
      "x": 7950,
      "y": 6600
    },
    {
      "id": "region:nam",
      "name": "Namarra",
      "parentId": "region:ilyr",
      "x": 4600,
      "y": 8000
    },
    {
      "id": "region:vey",
      "name": "Islas de Veyra",
      "parentId": "region:ilyr",
      "x": 1400,
      "y": 5100
    }
  ],
  "locations": [
    {
      "id": "place:valdoria-villa",
      "name": "Villa de Valdoria",
      "regionId": "region:val",
      "parentId": null,
      "kind": "village",
      "availability": "planned",
      "x": 4200,
      "y": 4800
    },
    {
      "id": "place:ultima-lumbre",
      "name": "La Última Lumbre",
      "regionId": "region:val",
      "parentId": "place:valdoria-villa",
      "kind": "interior",
      "availability": "planned",
      "x": 5200,
      "y": 4200
    },
    {
      "id": "place:bosque-cenizas",
      "name": "Bosque de las Cenizas",
      "regionId": "region:val",
      "parentId": null,
      "kind": "forest",
      "availability": "planned",
      "x": 4900,
      "y": 3450
    },
    {
      "id": "place:puente-guardia",
      "name": "Puente de la Guardia",
      "regionId": "region:val",
      "parentId": null,
      "kind": "road",
      "availability": "planned",
      "x": 5500,
      "y": 2700
    },
    {
      "id": "place:fortaleza-cuervo",
      "name": "Fortaleza del Cuervo",
      "regionId": "region:val",
      "parentId": null,
      "kind": "fortress",
      "availability": "planned",
      "x": 5800,
      "y": 1850
    },
    {
      "id": "place:vado-albor",
      "name": "Vado de Albor",
      "regionId": "region:val",
      "parentId": null,
      "kind": "city",
      "availability": "planned",
      "x": 3500,
      "y": 6100
    },
    {
      "id": "place:puerto-sauce",
      "name": "Puerto del Sauce",
      "regionId": "region:val",
      "parentId": null,
      "kind": "port",
      "availability": "planned",
      "x": 1100,
      "y": 5900
    },
    {
      "id": "place:delta-tres-bocas",
      "name": "Delta de las Tres Bocas",
      "regionId": "region:val",
      "parentId": null,
      "kind": "other",
      "availability": "planned",
      "x": 1300,
      "y": 7400
    },
    {
      "id": "place:kar-drum",
      "name": "Kar Drûm",
      "regionId": "region:khar",
      "parentId": null,
      "kind": "city",
      "availability": "planned",
      "x": 5000,
      "y": 4200
    },
    {
      "id": "place:paso-tres-dientes",
      "name": "Paso de los Tres Dientes",
      "regionId": "region:khar",
      "parentId": null,
      "kind": "mountain",
      "availability": "planned",
      "x": 3900,
      "y": 8700
    },
    {
      "id": "place:mina-aural",
      "name": "Mina de Aural",
      "regionId": "region:khar",
      "parentId": null,
      "kind": "cave",
      "availability": "planned",
      "x": 6800,
      "y": 3600
    },
    {
      "id": "place:glaciar-silente",
      "name": "Glaciar Silente",
      "regionId": "region:khar",
      "parentId": null,
      "kind": "mountain",
      "availability": "planned",
      "x": 4800,
      "y": 1100
    },
    {
      "id": "place:bastion-brasa",
      "name": "Bastión de la Brasa",
      "regionId": "region:khar",
      "parentId": null,
      "kind": "fortress",
      "availability": "planned",
      "x": 7900,
      "y": 6400
    },
    {
      "id": "place:liravenn",
      "name": "Liravenn",
      "regionId": "region:leth",
      "parentId": null,
      "kind": "city",
      "availability": "planned",
      "x": 4400,
      "y": 5400
    },
    {
      "id": "place:bosque-velos",
      "name": "Bosque de los Velos",
      "regionId": "region:leth",
      "parentId": null,
      "kind": "forest",
      "availability": "planned",
      "x": 3400,
      "y": 3200
    },
    {
      "id": "place:santuario-ramas",
      "name": "Santuario de las Raíces",
      "regionId": "region:leth",
      "parentId": null,
      "kind": "temple",
      "availability": "planned",
      "x": 6000,
      "y": 2700
    },
    {
      "id": "place:vado-naciente",
      "name": "Vado del Naciente",
      "regionId": "region:leth",
      "parentId": null,
      "kind": "road",
      "availability": "planned",
      "x": 2800,
      "y": 8200
    },
    {
      "id": "place:ruinas-cendal",
      "name": "Ruinas de Cendal",
      "regionId": "region:leth",
      "parentId": null,
      "kind": "ruin",
      "availability": "planned",
      "x": 6900,
      "y": 6900
    },
    {
      "id": "place:thal-sar",
      "name": "Thal Sar",
      "regionId": "region:sar",
      "parentId": null,
      "kind": "city",
      "availability": "planned",
      "x": 7000,
      "y": 4700
    },
    {
      "id": "place:puerto-mareas",
      "name": "Puerto de las Mareas",
      "regionId": "region:sar",
      "parentId": null,
      "kind": "port",
      "availability": "planned",
      "x": 8300,
      "y": 5900
    },
    {
      "id": "place:salinas-vidrio",
      "name": "Salinas de Vidrio",
      "regionId": "region:sar",
      "parentId": null,
      "kind": "other",
      "availability": "planned",
      "x": 4900,
      "y": 7100
    },
    {
      "id": "place:paso-estuario",
      "name": "Paso del Estuario",
      "regionId": "region:sar",
      "parentId": null,
      "kind": "road",
      "availability": "planned",
      "x": 2100,
      "y": 2300
    },
    {
      "id": "place:cripta-faro",
      "name": "Cripta del Faro Hundido",
      "regionId": "region:sar",
      "parentId": null,
      "kind": "dungeon",
      "availability": "planned",
      "x": 8700,
      "y": 8300
    },
    {
      "id": "place:azhar",
      "name": "Azhar",
      "regionId": "region:nam",
      "parentId": null,
      "kind": "city",
      "availability": "planned",
      "x": 4900,
      "y": 4800
    },
    {
      "id": "place:oasis-tres-pozos",
      "name": "Oasis de los Tres Pozos",
      "regionId": "region:nam",
      "parentId": null,
      "kind": "village",
      "availability": "planned",
      "x": 2900,
      "y": 2700
    },
    {
      "id": "place:garganta-ocre",
      "name": "Garganta de Ocre",
      "regionId": "region:nam",
      "parentId": null,
      "kind": "road",
      "availability": "planned",
      "x": 4400,
      "y": 1000
    },
    {
      "id": "place:mar-dunas",
      "name": "Mar de Dunas",
      "regionId": "region:nam",
      "parentId": null,
      "kind": "other",
      "availability": "planned",
      "x": 4600,
      "y": 7900
    },
    {
      "id": "place:observatorio-calcinado",
      "name": "Observatorio Calcinado",
      "regionId": "region:nam",
      "parentId": null,
      "kind": "ruin",
      "availability": "planned",
      "x": 7600,
      "y": 4200
    },
    {
      "id": "place:veyr-alta",
      "name": "Veyr Alta",
      "regionId": "region:vey",
      "parentId": null,
      "kind": "city",
      "availability": "planned",
      "x": 4500,
      "y": 4200
    },
    {
      "id": "place:puerto-aguja",
      "name": "Puerto Aguja",
      "regionId": "region:vey",
      "parentId": null,
      "kind": "port",
      "availability": "planned",
      "x": 6900,
      "y": 3900
    },
    {
      "id": "place:isla-campanas",
      "name": "Isla de las Campanas",
      "regionId": "region:vey",
      "parentId": null,
      "kind": "other",
      "availability": "planned",
      "x": 2500,
      "y": 6700
    },
    {
      "id": "place:arrecife-luto",
      "name": "Arrecife del Luto",
      "regionId": "region:vey",
      "parentId": null,
      "kind": "sea",
      "availability": "planned",
      "x": 7500,
      "y": 7800
    },
    {
      "id": "place:cueva-marea",
      "name": "Cueva de la Marea",
      "regionId": "region:vey",
      "parentId": null,
      "kind": "cave",
      "availability": "planned",
      "x": 2100,
      "y": 4500
    }
  ],
  "routes": [],
  "species": [],
  "factions": [],
  "characters": [],
  "facts": [
    {
      "id": "fact:cendal-antiguo",
      "epoch": -940,
      "subjectIds": [
        "place:ruinas-cendal",
        "region:leth"
      ],
      "description": "Los estratos más antiguos fechados en Cendal muestran terrazas y canales anteriores a los registros escritos conservados. Se desconoce quién los construyó."
    },
    {
      "id": "fact:primeros-puertos",
      "epoch": -620,
      "subjectIds": [
        "region:vey",
        "place:puerto-sauce"
      ],
      "description": "Restos de embarcaciones y cerámicas de intercambio documentan navegación regular entre el archipiélago occidental y el delta de Valdoria."
    },
    {
      "id": "fact:caminos-khar",
      "epoch": -310,
      "subjectIds": [
        "place:kar-drum",
        "place:paso-tres-dientes",
        "region:val"
      ],
      "description": "Se habilitaron caminos de montaña para transportar metal, sal y grano. Las rutas estacionales dieron origen a peajes y asentamientos de paso."
    },
    {
      "id": "fact:crecida",
      "epoch": -87,
      "subjectIds": [
        "place:delta-tres-bocas",
        "place:vado-albor"
      ],
      "description": "Una crecida cambió el cauce inferior del río Albor. Los asentamientos ribereños reconstruyeron diques y trasladaron embarcaderos."
    },
    {
      "id": "fact:concordia",
      "epoch": 0,
      "subjectIds": [
        "region:ilyr",
        "place:vado-albor",
        "place:thal-sar",
        "place:kar-drum",
        "place:azhar",
        "place:liravenn",
        "place:veyr-alta"
      ],
      "description": "Delegaciones de los principales centros comerciales acordaron una referencia común para fechar contratos y registrar deudas. No fundaron un imperio ni abolieron fronteras."
    },
    {
      "id": "fact:cierre-sendas",
      "epoch": 112,
      "subjectIds": [
        "place:paso-tres-dientes",
        "place:bastion-brasa"
      ],
      "description": "Una sucesión de desprendimientos cerró el paso durante dos inviernos. Se reforzaron caminos secundarios y el bastión que vigilaba las caravanas."
    },
    {
      "id": "fact:noche-faros",
      "epoch": 176,
      "subjectIds": [
        "place:cripta-faro",
        "place:puerto-mareas",
        "place:arrecife-luto"
      ],
      "description": "Una tormenta dañó faros y cartas náuticas de las costas oriental y occidental. Los archivos documentan pérdidas y reconstrucciones; las explicaciones sobrenaturales son posteriores."
    },
    {
      "id": "fact:pactos-agua",
      "epoch": 238,
      "subjectIds": [
        "place:oasis-tres-pozos",
        "place:garganta-ocre",
        "place:azhar"
      ],
      "description": "Tras varios años de sequía, los asentamientos de la cuenca meridional establecieron turnos de abastecimiento y mantenimiento de pozos."
    },
    {
      "id": "fact:incendio-cenizas",
      "epoch": 391,
      "subjectIds": [
        "place:bosque-cenizas",
        "place:valdoria-villa"
      ],
      "description": "Un incendio arrasó parte del bosque del valle. Los supervivientes reconstruyeron caminos y huertas; la causa exacta no figura en los testimonios conservados."
    },
    {
      "id": "fact:reparacion-cuervo",
      "epoch": 466,
      "subjectIds": [
        "place:fortaleza-cuervo",
        "place:puente-guardia"
      ],
      "description": "Se reforzaron la fortaleza y el puente para controlar el corredor septentrional y financiar su mantenimiento."
    },
    {
      "id": "fact:censo-483",
      "epoch": 483,
      "subjectIds": [
        "region:val",
        "region:khar",
        "region:leth",
        "region:sar",
        "region:nam",
        "region:vey"
      ],
      "description": "El último registro común sitúa el año de inicio en 483 de la Concordia. Persisten acuerdos de intercambio, disputas de tránsito y diferencias de gobierno. No hay una crisis mundial obligatoria."
    }
  ]
});
// Planned corridors describe geography, NOT traversable routes or permissions.
export const plannedCorridors=Object.freeze([
  {
    "id": "corridor:c1",
    "fromId": "place:paso-tres-dientes",
    "toId": "place:puente-guardia",
    "mode": "mountain",
    "reason": "Metal hacia el valle; grano hacia las alturas. Cierre estacional por nieve.",
    "status": "planned"
  },
  {
    "id": "corridor:c2",
    "fromId": "place:vado-naciente",
    "toId": "place:vado-albor",
    "mode": "river",
    "reason": "Corredor del río Albor, madera y alimentos; crecidas y vados estacionales.",
    "status": "planned"
  },
  {
    "id": "corridor:c3",
    "fromId": "place:paso-estuario",
    "toId": "place:vado-naciente",
    "mode": "road",
    "reason": "Camino de borde forestal hacia el litoral oriental; peajes y tránsito de comerciantes.",
    "status": "planned"
  },
  {
    "id": "corridor:c4",
    "fromId": "place:garganta-ocre",
    "toId": "place:vado-albor",
    "mode": "road",
    "reason": "Garganta de transición entre llanuras y meseta seca; agua y escoltas.",
    "status": "planned"
  },
  {
    "id": "corridor:c5",
    "fromId": "place:salinas-vidrio",
    "toId": "place:oasis-tres-pozos",
    "mode": "road",
    "reason": "Intercambio de sal y agua por la franja seca; calor y abastecimiento.",
    "status": "planned"
  },
  {
    "id": "corridor:c6",
    "fromId": "place:puerto-aguja",
    "toId": "place:puerto-sauce",
    "mode": "sea",
    "reason": "Navegación occidental por corrientes costeras; tormentas y bajos.",
    "status": "planned"
  },
  {
    "id": "corridor:c7",
    "fromId": "place:puerto-mareas",
    "toId": "place:puerto-aguja",
    "mode": "sea",
    "reason": "Ruta marítima exterior al sur de Ilyr; solo travesía de largo recorrido.",
    "status": "planned"
  },
  {
    "id": "corridor:c8",
    "fromId": "place:bastion-brasa",
    "toId": "place:santuario-ramas",
    "mode": "mountain",
    "reason": "Paso alto oriental, acceso estacional y frágil; no ruta cotidiana.",
    "status": "planned"
  }
].map(Object.freeze));
