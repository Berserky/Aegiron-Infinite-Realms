# AEGIRON — W02.3 Interactive Atlas Engine
Fecha: 2026-12-15. Estado: implementado; gate CI pendiente. W02.2 verificado en build #172: 260/260, smoke móvil simulado y firma Android aprobados.

## Entrega
- atlas-view-model.mjs: escenas derivadas de worldBible, world-atlas y world-connectivity, jerarquía, cámara pura, escala e información de selección.
- atlas-preview.html / atlas-preview.css / atlas-preview.mjs: interfaz original independiente, adaptable a pantallas pequeñas; SVG vectorial con capas y marcadores seleccionables. No contiene imágenes remotas, servicios cartográficos, peticiones de IA ni dependencias de renderizado externas. Las coordenadas del mapa son datos del mundo, no ilustración inventada.
- atlas-view-tests.mjs: 6 nuevos casos unitarios (266 previstos en total).
- atlas-smoke.cjs: QA Chromium móvil y escritorio, junto al smoke RPG existente. Capturas 04-atlas-world.png, 05-atlas-valdoria.png, 06-atlas-journey.png si el proceso llega a esos puntos. Las capturas son evidencia de navegador, no dispositivo físico.

## Funcionalidad
El nivel mundial muestra las seis regiones, ocho polígonos terrestres, relieve, ríos y 34 conexiones planificadas. Seleccionar un marcador o su botón de lista abre la ficha; consultar detalle cambia el ámbito sin trasladar al personaje. El nivel regional muestra únicamente sus anclajes regionales; el nivel local muestra los hijos registrados. Villa de Valdoria contiene La Última Lumbre; no se inventa distribución de calles o habitaciones. Los niveles locales sin hijos explican esa ausencia.
Cámara 1×..5×, centrado, botones, rueda, arrastre y gesto de pellizco de dos punteros. Flechas y +/- cuando el mapa tiene foco. Marcadores seleccionables por Enter/Espacio; lista alternativa de botones. La escala indica ancho aproximado visible en km para mundo/región, nunca para interiores. El encuadre cuadrado conserva proporciones y se limita al ámbito; se recorta la geometría regional al marco. Los iconos son símbolos propios de uso cartográfico, no assets de franquicias.
Capas de relieve, agua, caminos y nombres. Los caminos se dibujan discontinuos porque sus trazados son esquemáticos. El planificador selecciona origen/destino regional, estación y modos; calcula tramos, coste y requisitos a partir de previewJourney; resalta el resultado, o explica falta de conexión. Siempre informa que el viaje no está habilitado. El mapa no escribe en almacenamiento, no llama al puente nativo y no modifica la partida.

## Reproducción
Desde windows/web, servir archivos estáticos localmente (por ejemplo, python -m http.server 8765 desde ese directorio). Abrir http://localhost:8765/atlas-preview.html. No abrir con file://, porque los módulos requieren un origen compatible.
CI: node --check atlas-view-model.mjs; node --check atlas-preview.mjs; node --test atlas-view-tests.mjs junto con las regresiones existentes. Con Playwright Chromium disponible, ejecutar node atlas-smoke.cjs. El workflow guarda capturas en AEGIRON-visual-QA del run.
## Límites y siguiente incremento
El atlas es una vista editorial independiente y sigue fuera del APK, protegido por la lista de exclusión del pipeline. No se modifica canon v1 ni guardados del prototipo. No se afirma que los gestos hayan pasado CI hasta comprobar el run final ni que Android real o Windows estén verificados. W02.4 integrará la interfaz reutilizable en la navegación RPG, empaquetará exclusivamente sus dependencias, mantendrá los lugares planificados explícitos y validará regresiones de guardado, navegación, tamaño y accesibilidad. Las rutas no se activan hasta que el motor de desplazamientos esté implementado. El diseño visual de este incremento es una elección inicial revisable.
