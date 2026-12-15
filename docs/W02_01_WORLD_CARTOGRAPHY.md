# AEGIRON — W02.1 World Cartography
Fecha: 2026-12-15. Estado: implementado, QA CI pendiente. Base editorial: World Bible v1.0.0 (build #165: 246/246, smoke móvil simulado y firma Android aprobados). No se modifica el canon fijado por world-bible-lock.json.
Fuente cartográfica: windows/web/world-atlas.mjs. Pruebas: windows/web/world-atlas-tests.mjs.

## Proyección y escala
El mapa inicial representa Ilyr, no todo Avarthia. Norte arriba, X hacia el este, Y hacia el sur. El marco global tiene 10000 × 10000 unidades normalizadas y una escala editorial preliminar de 2400 km de ancho (0,24 km/unidad global). No es una escala de rutas, tiempos de marcha ni una medición geodésica. W02.2 definirá conexiones y distancias jugables antes de permitir desplazamientos. No aplicar esta escala a coordenadas interiores.
Cada región conserva su centro canónico, con un marco rectangular no superpuesto que proyecta coordenadas regionales (0..10000) al mapa global. Las formas terrestres son polígonos locales, no límites administrativos definitivos. Los márgenes representan mar o espacios sin cartografiar; el borde del dominio conocido no demuestra que termine el continente. El modelo no pretende ser una simulación geológica.
| Región | Marco global [x,y,ancho,alto] | Entorno |
|---|---|---|
| Kharvorn | 3300,500,2600,2500 | Alpino |
| Valdoria | 2900,3000,3000,3100 | Templado |
| Lethar | 5900,1700,2400,3600 | Bosque |
| Sarneth | 5900,5300,4100,2600 | Costero |
| Namarra | 3300,6100,2600,3800 | Árido |
| Veyra | 200,3500,2400,3200 | Archipiélago |

Ocho polígonos terrestres: uno por región continental y tres islas iniciales en Veyra. Las costas se diseñan a partir de los anclajes existentes. Los puertos, el delta y la cripta litoral están sobre o cerca del contorno. El Arrecife del Luto se mantiene en agua. Los polígonos no se autointersectan ni se superponen dentro de un mismo marco. Las uniones entre marcos no constituyen un modelo de fronteras políticas ni una costa de alta resolución.
Los 33 lugares siguen asociados a sus IDs canónicos: 32 anclajes regionales y un interior. La Última Lumbre conserva su coordenada interior y hereda el marcador mundial de Villa de Valdoria; su acceso real no está definido. toWorld/toRegion son inversas dentro de cada marco; worldPosition devuelve el marcador raíz y distingue interior. No se crean coordenadas duplicadas para el interior como si fuera una localidad separada.

## Relieve e hidrografía
Cinco zonas de relieve con puntos locales: cordillera de Kharvorn, bosque de los Velos, bosque de las Cenizas, meseta de Ocre y salinas de Vidrio. Las elevaciones son estimaciones editoriales para referencia visual, no altitud de cada ciudad, malla topográfica ni reglas de movimiento.
Tres cursos dirigidos: Albor (Glaciar Silente, paso de los Tres Dientes, Puente de la Guardia, Vado de Albor, Delta de las Tres Bocas, mar occidental); afluente del Naciente (Santuario, Vado del Naciente, unión en Vado de Albor); río del Estuario (Paso del Estuario, Thal Sar, Puerto de las Mareas, mar oriental). Los nodos tienen elevaciones no crecientes, confluencias verificables y una salida acíclica. No se simula caudal, navegación, inundaciones ni contornos continuos de cuenca. Namarra no recibe un río oceánico inventado.
La elección de tres islas iniciales, escala de 2400 km, alturas y formas es una propuesta de diseño cartográfico. Debe revisarse si se detectan incompatibilidades con W02.2 o el canon posterior; no cambia el manifiesto editorial original.

## Gate
7 pruebas nuevas: cobertura, proyección reversible, interiores, polígonos, islas y arrecife, drenaje e inmutabilidad. Total previsto 253. CI pendiente. Todo el atlas sigue separado del APK; el prototipo jugable continúa intacto. No se ha implementado UI de zoom, selección, navegación ni viaje. W02.2: jerarquías de lugares, corredores y caminos (costes y estado planned); W02.3: motor visual y controles; W02.4: integración y QA. Se preserva la exigencia de no activar una ubicación sin contenido validado y no confundir selección con viajar.
