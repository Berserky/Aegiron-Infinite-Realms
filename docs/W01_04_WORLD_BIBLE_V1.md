# AEGIRON — World Bible v1.0.0 / W01.4
Fecha: 2026-12-15. Estado: candidato editorial consolidado, pendiente de QA final y ratificación del usuario.
Entrada única: windows/web/world-bible.mjs. Manifiesto: windows/web/world-bible-lock.json. No es una campaña ejecutable.

## Baseline comprobado
W00: #150, 217/217. W01.1: #153, 223/223. W01.2: #156, 230/230. W01.3: #159, 238/238, smoke móvil simulado y firma Android aprobados. Main estable permanece sin cambios.
W01.4 incorpora 8 pruebas adicionales; total previsto 246. No se declara gate aprobado antes de observar CI.

## Inventario y alcance
124 IDs únicos en el catálogo agregado (incluye región raíz Ilyr; no vuelve a contar las proyecciones de facciones y especies): 7 regiones registradas (6 subregiones), 33 lugares, 11 hechos, 19 facciones (6 gobiernos, 5 tradiciones de fe, 8 organizaciones), 6 culturas, 8 corredores, 8 relaciones, 10 especies, 6 disciplinas mágicas y 16 tipos de criatura. 0 personajes individuales nuevos, 0 ubicaciones nuevas activadas, 0 rutas transitables nuevas.
Avarthia / Ilyr / año 483 C. La Concordia es un acuerdo de registros, no un imperio. Dos monarquías y cuatro gobiernos de distinta forma. Creencias no equivalen a hechos demostrados. La Trama es finita y no revive una persona fallecida. El catálogo de dragones describe tipos, no individuos confirmados. No hay crisis mundial ni misión principal obligatoria.

## Auditoría cruzada
- Geografía e historia: igualdad estructural con W01.1. Conectividad de las seis regiones por corredores planificados; ninguno otorga tránsito.
- Gobierno y cultura: proyección de las 19 facciones al contrato v1; sedes, regiones y precedentes históricos válidos. Un precedente territorial no equivale a fecha de fundación institucional.
- Especies: normalización numérica de edades de madurez y rango de longevidad habitual, no límites absolutos de edad; humanos 18 de madurez, 70–90 de longevidad habitual. Los 9 rangos restantes preservan los valores previamente descritos. Sin culturas exclusivas ni moralidad por especie.
- Magia y criaturas: validación de leyes, hábitats, rareza, identidad de dragones y distinción entre ecos y personas. No se canoniza causa sobrenatural de incendios ni tormentas.
- Integridad: manifiesto de hashes Git blob SHA-1 de cinco módulos revisados. CI compara bytes de archivos, además de estructura. Cambios deliberados requieren revisión del contrato, nueva versión cuando proceda y actualización del manifiesto con nota de cambios; el manifiesto no es una firma criptográfica de autoría. No reciclar IDs.

## Contrato de evolución
El catálogo v1.0.0 fija una referencia editorial, no el estado de una partida. W02 consume esta entrada única; no crea otro universo ni cambia identificadores. Coordenadas locales por padre, fronteras y escalas todavía no precisadas. Las ampliaciones aditivas requieren revisar impactos; cambios incompatibles requieren migración explícita. Mantener los IDs incluso si se cambia un nombre visible. La campaña piloto existente no se migra automáticamente. No introducir datos provisionales como hechos confirmados.

## Puertas posteriores
W02: atlas mundial/regional/local, relieve, rutas y iconografía original, selección y zoom/pan, áreas no jugables señalizadas. W03: persistencia de mundo y migración. W04: gobernantes y personajes con ficha individual; dragones inteligentes incluidos cuando corresponda. W08: mecánicas y costes de magia; W11/W13: facciones y gobiernos dinámicos. W14: expediciones y encuentros. W17: QA física Android y PC, rendimiento y licencias/atribuciones antes de publicación. Las denominaciones de especies heredadas del creador serán revisadas por compatibilidad de licencias antes de distribución; no se incorporan textos de manuales externos.
No se afirma que la cartografía, NPC, combate mágico o expansión estén ya implementados. La versión editorial queda fuera del APK actual hasta integración. La aprobación del usuario ratifica el diseño de referencia, no certifica una aplicación terminada.
