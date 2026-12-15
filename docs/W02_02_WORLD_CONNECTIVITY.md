# AEGIRON — W02.2 World Connectivity
Fecha: 2026-12-15. Implementado; gate CI pendiente. Base W02.1 verificada: build #169, 253/253, smoke móvil simulado y firma Android aprobados.
Módulo: windows/web/world-connectivity.mjs. Pruebas: windows/web/world-connectivity-tests.mjs.
## Alcance
Red editorial de 34 conexiones bidireccionales: 26 regionales y 8 interregionales, preservando endpoints, tipo e ID de cada corredor de W01. 32 anclajes regionales alcanzables en el grafo de diseño durante verano con modos de transporte disponibles. La Última Lumbre es un acceso interior independiente de Villa de Valdoria, no una ruta geográfica. La jerarquía conserva Avarthia > Ilyr > región > localidad > interior. Cero conexiones nuevas jugables.
## Cálculo y restricciones
Distancia mínima = distancia euclídea entre anclajes proyectados, convertida a km con la escala editorial de W02.1 (2400 km/10000 unidades). Distancia prevista = longitud de polilínea por factor de desvío, redondeada hacia arriba; nunca inferior a la mínima. Polilíneas esquemáticas, NO caminos físicos verificados: falta ajustar trazados a costas, terreno y cruces detallados antes de activación. La travesía marítima c7 incluye puntos de paso exteriores para evitar representar una línea recta entre puertos a través del continente. No se certifica navegación segura por esa geometría.
| Tipo | Medio | km/día | Factor |
|---|---|---:|---:|
| Camino | A pie | 28 | 1.25 |
| Sendero | A pie | 20 | 1.40 |
| Montaña | A pie | 15 | 1.55 |
| Río | Embarcación | 45 corriente abajo / 22 retorno | 1.30 |
| Mar | Barco | 110 | 1.15 |
Estimación de horas de calendario = techo(distancia / km por día * 24); incluye convención de descanso diario, no son horas efectivas de marcha. Velocidades y factores son decisiones preliminares de balance, no reglas definitivas de movimiento. Las rutas de montaña seleccionadas se excluyen en invierno; otras condiciones (equipo de frío, víveres, reservas de agua, permisos, revisión de mareas, tiempo meteorológico y desembarco) aparecen como requisitos informativos sin asumir que el personaje los satisface.
previewJourney selecciona el itinerario de menor tiempo estimado en el grafo filtrado por estaciones y modos mediante búsqueda de coste acumulado. Devuelve tramos, km, horas, requisitos y canTravel:false; null si no existe conexión bajo ese filtro. No consume recursos, modifica reloj, verifica permisos ni traslada al personaje. Las condiciones dinámicas deben ser evaluadas por el motor cuando se implemente viaje. No implica que todos los modos sean accesibles por defecto al héroe. inspectLocation devuelve ficha, jerarquía, hijos, conexiones y accesos con canTravel:false. Entrar en un interior exige estar en el padre y comprobar acceso; no se representa como desplazamiento regional.
## QA
7 pruebas nuevas, total previsto 260: cobertura, referencias a los corredores originales, distancias y trazados, cierres invernales, transporte y sentido del río, jerarquía e interiores, determinismo y ausencia de activación. Mantener el manifiesto canónico intacto. Red, atlas y fuentes editoriales permanecen fuera del APK. Validación física y reglas de viaje no forman parte de este incremento.
Siguiente W02.3: motor visual, zoom/pan, leyenda, escala, selección por capas y visualización de itinerarios sin ejecutar viaje. W02.4: integración y pruebas de interfaz. No se publica versión estable desde esta rama.
