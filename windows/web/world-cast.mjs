import {worldBible} from './world-bible.mjs';
import {compileCanon} from './canon.mjs';
import {compileCharacterIdentities} from './character-identity.mjs';
export const castVersion='1.1.0-candidate';
export const castCanon=compileCanon({...worldBible.canon,canonVersion:2,characters:[
  {
    "id": "npc:maela",
    "name": "Maela Vard",
    "tier": "A",
    "speciesId": "species:humano",
    "homeId": "place:vado-albor",
    "factionId": "faction:gov-val"
  },
  {
    "id": "npc:taren",
    "name": "Taren Muro",
    "tier": "A",
    "speciesId": "species:enano",
    "homeId": "place:puente-guardia",
    "factionId": "faction:org-puentes"
  },
  {
    "id": "npc:sira",
    "name": "Sira Neral",
    "tier": "A",
    "speciesId": "species:tiefling",
    "homeId": "place:valdoria-villa",
    "factionId": null
  },
  {
    "id": "npc:elian",
    "name": "Elian Sorel",
    "tier": "B",
    "speciesId": "species:mediano",
    "homeId": "place:valdoria-villa",
    "factionId": "faction:faith-lumbre"
  }
]});
export const castIdentities=compileCharacterIdentities(castCanon,[
  {
    "id": "npc:maela",
    "occupation": "Auditora de tributos",
    "history": "Hija de un molinero, aprendió contabilidad negociando las deudas de su familia. Ahora revisa los peajes de la Corona y debe elegir entre su carrera y la independencia de las villas.",
    "personality": [
      "Meticulosa",
      "Orgullosa"
    ],
    "goals": [
      "Publicar cuentas verificables",
      "Conseguir un puesto en el tribunal"
    ],
    "fears": [
      "Perder independencia",
      "Arruinar a su familia"
    ],
    "values": [
      "Prueba documental",
      "Responsabilidad pública"
    ],
    "limits": [
      "No falsificar cuentas",
      "No castigar familias por parentesco"
    ],
    "voice": "Pregunta por cifras antes de emitir juicios.",
    "knowledge": [
      {
        "factId": "fact:reparacion-cuervo",
        "source": "Registros de obras",
        "certainty": "document"
      }
    ],
    "secrets": [
      {
        "id": "dorso",
        "description": "Conserva una copia privada de una cuenta disputada.",
        "disclosureCondition": "Garantía de protección documental"
      }
    ],
    "relationships": [
      {
        "targetId": "npc:taren",
        "history": "Considera que sus denuncias son útiles pero imprudentes.",
        "attitude": "conflicted"
      }
    ]
  },
  {
    "id": "npc:taren",
    "occupation": "Maestro de cuadrilla",
    "history": "Se formó reparando refugios de montaña y aceptó trabajar en el valle. Sus trabajadores le exigen salarios mientras los recaudadores aplazan pagos.",
    "personality": [
      "Franco",
      "Tenaz"
    ],
    "goals": [
      "Pagar a su cuadrilla",
      "Reabrir un taller familiar"
    ],
    "fears": [
      "Accidentes evitables",
      "Dejar obreros sin sustento"
    ],
    "values": [
      "Solidaridad",
      "Oficio bien hecho"
    ],
    "limits": [
      "No certificar obras inseguras",
      "No abandonar heridos"
    ],
    "voice": "Usa comparaciones de herramientas y frases cortas.",
    "knowledge": [
      {
        "factId": "fact:caminos-khar",
        "source": "Manual del gremio",
        "certainty": "document"
      }
    ],
    "secrets": [
      {
        "id": "anticipo",
        "description": "Adelantó dinero propio para pagar salarios.",
        "disclosureCondition": "Conversación privada sobre deudas"
      }
    ],
    "relationships": [
      {
        "targetId": "npc:maela",
        "history": "Confía en su competencia pero no en sus superiores.",
        "attitude": "friendly"
      }
    ]
  },
  {
    "id": "npc:sira",
    "occupation": "Escolta independiente",
    "history": "Abandonó un contrato de escolta tras una disputa salarial. Busca trabajo sin jurar obediencia permanente y mantiene correspondencia con su antigua tripulación.",
    "personality": [
      "Irónica",
      "Prudente"
    ],
    "goals": [
      "Comprar su propio equipo",
      "Encontrar un contrato justo"
    ],
    "fears": [
      "Dependencia económica",
      "Ser acusada sin audiencia"
    ],
    "values": [
      "Autonomía",
      "Palabra dada"
    ],
    "limits": [
      "No aceptar servidumbre",
      "No atacar viajeros indefensos"
    ],
    "voice": "Negocia condiciones y evita promesas grandiosas.",
    "knowledge": [
      {
        "factId": "fact:incendio-cenizas",
        "source": "Relatos de habitantes",
        "certainty": "testimony"
      }
    ],
    "secrets": [
      {
        "id": "carta",
        "description": "Guarda una carta de recomendación que nunca entregó.",
        "disclosureCondition": "Respeto sostenido a su autonomía"
      }
    ],
    "relationships": [
      {
        "targetId": "npc:taren",
        "history": "Le debe una reparación y aprecia su trato directo.",
        "attitude": "friendly"
      }
    ]
  },
  {
    "id": "npc:elian",
    "occupation": "Hospedero voluntario",
    "history": "Aprendió a administrar provisiones en una casa comunal. Discute con los austeros porque cree que ayudar también exige mantener reservas.",
    "personality": [
      "Hospitalario"
    ],
    "goals": [
      "Mantener reservas de invierno"
    ],
    "fears": [
      "No poder alimentar huéspedes"
    ],
    "values": [
      "Hospitalidad"
    ],
    "limits": [
      "No negar agua por credo"
    ],
    "voice": "Habla de necesidades concretas y escucha antes de responder.",
    "knowledge": [
      {
        "factId": "fact:incendio-cenizas",
        "source": "Testimonio vecinal",
        "certainty": "testimony"
      }
    ],
    "secrets": [
      {
        "id": "reserva",
        "description": "Apartó provisiones para una familia endeudada.",
        "disclosureCondition": "Confianza y discreción"
      }
    ],
    "relationships": [
      {
        "targetId": "npc:sira",
        "history": "La aprecia pero teme que sus contratos atraigan problemas.",
        "attitude": "conflicted"
      }
    ]
  }
]);
