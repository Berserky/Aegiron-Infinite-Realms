# W00.1 — Auditoría y contratos técnicos
Fecha de referencia: 2026-12-14 (Colombia). Estado: incremento documental realizado; fase W00 sigue abierta hasta implementación y QA de W00.2–W00.4.
Documento rector: WORLD_ENGINE_ROADMAP.md (7691bfe).

## 1. Baseline comprobado y respaldo
- Producción: main fa6a171d6b4a304529e806261240ebaf790169bf, versión 0.27.0. No modificar para esta fase.
- Alfa RPG: 0817784005d7415d0f40e9b8e2ca9ee8d39cc5f9. Rama de respaldo baseline/rpg2-alpha-qa121 creada apuntando exactamente a ese commit. No mover esa referencia.
- Desarrollo: feature/rpg2-foundation, PR #7 en borrador; roadmap commit 7691bfeb996140f6d75c84f6794c568bf5e7df63.
- Evidencia: https://github.com/Berserky/Aegiron-Infinite-Realms/actions/runs/49435991697 (build #121), job Android 152173349282: 185 tests, 185 PASS, 0 fail, 0 skip; Playwright móvil con puente simulado aprobado; firma APK coincide con certificado fijado. Publicación omitida por rama no main.
- Artefactos: AEGIRON-Android-2.0.0 (16831477371) y AEGIRON-visual-QA-49435991697 (16830423684); retención hasta 2026-12-29 UTC. Son temporales; la referencia Git es el respaldo reproducible del código, no una copia permanente del binario ni de datos de usuarios.
- No se ha inspeccionado un dispositivo Android físico ni compilado el nuevo host Windows. README histórico describe Windows v0.2 y no constituye evidencia de compatibilidad 2.0.

## 2. Inventario y decisión de reutilización
La auditoría corresponde a la rama de alfa + roadmap. No certifica cada módulo legado por separado.
| Componente | Estado observado | Disposición |
|---|---|---|
| engine.mjs | Dados, modificadores, competencia, pruebas, ataque; funciones separadas de la narrativa | Reutilizar funciones puras; endurecer validación de RNG inyectado y límites |
| creator.mjs | Especies, clases, características, personalidad/meta/aspecto concatenados; buildCampaign elige reinos/hooks aleatorios | Reutilizar cálculo de ficha, desacoplar del generador antiguo, preservar texto de origen sin reinterpretarlo |
| rpg2.mjs | 119 líneas; 5 lugares, 5 NPC, 2 reclutables, 3 desenlaces, banderas y acciones manuales; execute clona y valida revisión | Referencia de comportamiento y fixture no canónico; migrar a datos y árbitro genéricos, no expandir switch por cada reino |
| app.mjs | RPG exclusivo en navegación; acciones guardan con rollback; también conserva módulos/paneles/handlers legacy inactivos | Reducir superficie activa en W00.3 sin perder exportación, galería, ajustes o actualizador |
| play.mjs | Progresión, combate táctico, terreno, retirada, recompensas y estados; depende de modelo anterior | Adaptar reglas y pruebas en W08; no conectar dos motores a un mismo héroe |
| social.mjs / intelligence.mjs / freedom.mjs / society.mjs | Disposición, memoria, promesas, agendas, facciones, sociedad y reloj | Reutilizar conceptos y funciones aislables en W04–W06, W09, W11; prohibir comandos interpretados como autoridad |
| civilization.mjs / destiny.mjs / legends.mjs | Economía, equipo, territorios, sucesión, bestiario y propiedad | Referencia de diseño W08, W12–W14; adaptar al canon y al estado único |
| living.mjs / story.mjs / roleplay.mjs / encounters.mjs | Mundo previo generado y mecánicas de narración, pruebas y encuentros | Mantener como histórico y extraer únicamente reglas auditables que no contradigan el canon |
| immersion.mjs / visual.mjs / chronicle.mjs / style.css | Presentación, arte, ambientación, crónicas, mapas | Reutilizar UI y utilidades; referencias de imagen asociadas a IDs canónicos, no al mundo generado |
| MainActivity.java | WebView con assets permitidos, AtomicFile campaigns.json, bridge de almacenamiento y exportación | Mantener escritura atómica; distinguir archivo ausente de ilegible y preservar recuperación en W00.2 |
| ReleaseUpdater / workflow build.yml | Canal oficial, firma fija, Node/Playwright, APK Android, publicación solo main | Mantener contrato de actualizaciones; agregar checks por fase; no publicar la alfa automáticamente |
| Windows | Web compartida disponible; README dice que host Windows permanece en ZIP v0.2 y no se compila en CI | No afirmar app Windows 2.0; reconstrucción/validación específica antes de release |

## 3. Hallazgos y deuda priorizada
Estos hallazgos son de inspección de código salvo la evidencia explícita de #121. Se deben reproducir con pruebas antes de cerrar una corrección.
- W00-D01 Alta: loadState nativo devuelve null para cualquier excepción; app.mjs captura parseo fallido y puede inicializar una campaña en blanco. Un guardado posterior puede reemplazar datos recuperables. Solución W00.2: distinguir ausencia y error, modo seguro, no persistir sobre datos dañados, recuperación/exportación de bytes y prueba de escritura fallida. No se observó pérdida real de usuario.
- W00-D02 Alta: importación version 1 normaliza/reconstruye objetos, recorta campos y ejecuta restoreLiving; no garantiza exportación/importación sin pérdida de archivos históricos. W00.2: formato nuevo versionado, archivo legado opaco y prueba de igualdad de datos; preservar importador histórico sin migración silenciosa.
- W00-D03 Alta: c.character/c.living y c.rpg2.hero/coexisten; el wizard buildCampaign crea un origen aleatorio aunque la aventura activa sea Valdoria. W00.3: nueva creación con fuente única; archivo anterior separado de la partida activa. Sin transferencia automática de riqueza, XP, inventario ni hechos incompatibles.
- W00-D04 Media: el chat está inactivo en UI y funciones principales retornan antes de ejecutarse, pero los paneles ocultos y handlers antiguos siguen empaquetados. W00.3: eliminar ruta ejecutable y dependencias innecesarias después de identificar utilidades compartidas; probar ausencia de chat y llamadas de narrativa.
- W00-D05 Media: renderRpg2 muestra restoreRpg2(c.rpg2) mientras ejecuta sobre c.rpg2 original. Estado mostrado y ejecutado pueden diferir si el guardado tenía campos inválidos o normalizados. W00.2: una única instancia validada; rechazar daños relevantes, persistir migración solo tras confirmación exitosa.
- W00-D06 Media: el prototipo limita log a 100 y rolls a 60, con revisión=turno; no hay diario de eventos estructurado, recompensa universal idempotente o agenda fuera de escena. W00.4/W03: contrato y pruebas de persistencia, sin prometer aún historial infinito. Truncar vistas, no hechos decisivos.
- W00-D07 Media: Object.freeze de places/people es superficial; entidades anidadas se pueden mutar y el canon está acoplado al motor. W00.4: esquema e invariantes, congelación profunda, referencias por ID; W01 llena contenido editorial. Valdoria provisional.
- W00-D08 Media: límites de guardado 20M caracteres y advertencia aproximada de bytes; imágenes compiten con datos. W00.2 define límites y manejo del fallo; W16/W17 separación de archivos/cache y medidas reales. No inventar números de RAM.
- W00-D09 Media: pasado en notes concatenadas, clase y especie sí influyen parcialmente pero pasado no es autoridad ni afecta trama fija. W03/W10: origen explícito y hechos confirmados, separado de apariencia/objetivos, integración en misiones. Nunca prometerlo como ya hecho.
- W00-D10 Media: falta gate de PC y Android real; README obsoleto. W00.4 actualizar instrucciones reproducibles y documentar alcance; W17 requiere evidencias físicas antes de publicar como compatible.
- W00-D11 Media: 185 pruebas incluyen 174 de suites anteriores y 11 del nuevo prototipo. No son 185 pruebas de mundo vivo. El smoke nuevo cubre navegación, legado intacto, reclutamiento, recarga y updater simulado; no todas las rutas ni un dispositivo.
- W00-D12 Media: render/header pueden acceder a datos sin validar antes de entrar en pantalla RPG. W00.2: validar envelope al cargar y aislar partida inválida sin afectar las restantes.

## 4. Contrato propuesto v1 (a implementar y probar en incrementos posteriores)
Los nombres de esquemas aquí son interfaces de diseño, no API existente. Se usa JSON local portable, con discriminadores explícitos y migraciones puras.

### Capa canónica
Canon { schemaVersion, canonId, canonVersion, startEpoch, regions, locations, routes, species, factions, characters, facts }.
- ID estable ASCII con prefijo de tipo, no nombre; único globalmente dentro del canon. Relaciones por ID. Los nombres son presentación. IDs jamás reciclados.
- Contenido inmutable en runtime; validar estructura, referencias, parent sin ciclos, rutas dirigidas o bidireccionales explícitas, requisitos permitidos. Coordenadas en el sistema del mapa padre. Una ubicación futura no debe ofrecer acceso jugable.
- Separar hechos iniciales, descripciones y rumores; no incorporar un pasado de héroe a canon global. Versión de datos separada de versión de esquema y versión de app. Expansiones aditivas salvo migración explícita y probada.

### Guardado y archivo
SaveEnvelope { format:"aegiron.world", schemaVersion:1, canonId, canonVersion, saveId, revision, hero, worldState, history, createdAt, updatedAt }.
- hero: identidad, clase/especie, características, competencias, recursos, inventory, origin { text, personality, goals, appearance, confirmedFacts[] }; conservar texto original, distinguir declaraciones de hipótesis.
- worldState: tick, locationId, discoveredIds, entityOverrides, relationships, factionState, quests, encounters, commitments, claimedRewards. Solo deltas/estado inicial necesario; sin mutar catálogo.
- Archivo separado LegacyArchive { format:"aegiron.legacy", schemaVersion:1, sourceFormat, payload }. Payload original opaco; no interpretar ni escribir dentro por jugar. El archivo sigue exportable. Mantener lector de versión anterior; guardar copia original antes de migración.
- Cada partida tiene ID único, estado y reloj independiente. No multijugador ni sincronización de partidas entre personas en v1.
- Si versión desconocida o daño: abrir en modo seguro/solo lectura y ofrecer exportación/recuperación. No corregir campos críticos silenciosamente ni sobreescribir. Si guardado falla: mantener estado previo, informar, reintentar de forma explícita. No cargar una nueva partida en sustitución sin confirmación.
- Validación estricta de tipo, rango, IDs, estados y referencias; limitar tamaño UTF-8 y profundidad. Imágenes fuera del estado de autoridad cuando se implante cache. No tratar JSON importado como código ni HTML.

### Motor y eventos
ActionRequest { actionId, actorId, targetIds, params, expectedRevision } → DecisionResult { nextState, events, outcome }.
- Árbitro único de comandos: comprobar actor vivo/presente, precondiciones, coste, objetivos, revisión y permisos; RNG inyectable para QA. Aplicar todo o nada en copia transaccional; registrar efectos y resultado; confirmar durabilidad antes de mostrar éxito.
- Event { id, seq, tick, type, actorId, targetIds, causeActionId, payload }. Tipos permitidos por versión; referencias resolubles, secuencia creciente, causa identificable. Reloj del mundo no es revisión: consultar/mostrar no avanza reloj; acción puede avanzar un coste temporal explícito.
- Recompensas, compromisos y cambios irreversibles con clave de idempotencia persistente; no depender de últimos N eventos. Reintentos y doble clic no duplican recursos.
- Vistas derivadas de una misma instancia validada. Estado terminal, ubicación, presencia, muerte y autoridad son invariantes. Simulación diferida y acotada por tick, sin procesos permanentes. No usar narración/IA para mutar estado.
- IA futura devuelve propuestas limitadas por esquema y canon; nunca comandos arbitrarios, IDs inexistentes, hechos no verificados, efectos económicos sin regla ni cambios a NPC ausentes.

## 5. Secuencia W00 y aceptación
| Incremento | Alcance cerrado | Estado |
|---|---|---|
| W00.1 | Baseline verificable, rama respaldo, inventario, deuda clasificada, contratos, secuencia QA | Documentado |
| W00.2 | Carga/guardado seguro, archivo legado intacto, migraciones/exportación, validación única | Pendiente |
| W00.3 | Creación RPG exclusiva, desacoplar generación anterior, navegación y limpieza del runtime legado | Pendiente |
| W00.4 | Esquema canónico mínimo sin canon editorial, validador y pruebas, documentación de build/soporte | Pendiente |

W00.2 gate mínimo: ausencia permite crear; JSON ilegible no se sobrescribe; versión futura no se normaliza; archivo legado conserva contenido original; export/import conserva estado y vínculos; error de guardado revierte estado; partida corrupta no bloquea otras; recarga y duplicados coherentes; regression CI.
W00.3 gate: único flujo de creación y recurso de autoridad; ningún origen aleatorio legado nuevo; no chat ni solicitudes edgeNarrate; configuración/galería/exportación/actualización continúan; baseline RPG multirruta sigue funcional.
W00.4 gate: fixture sintético no canónico; IDs duplicados, referencias rotas, jerarquías cíclicas, rutas inválidas, mutación de canon y versiones desconocidas rechazadas; dos partidas mismo canon independientes; reproducibilidad de build; deuda de PC/Android real documentada. No declarar W00 aprobado sin pruebas correspondientes.

Matriz QA transversal: Node por regla/esquema, integración de estado y migración, Playwright móvil con puente simulado (incluye fallo de escritura, recarga, import/export, creación, no chat), Gradle + firma + contenido de APK, pruebas físicas y Windows solo cuando haya entorno autorizado. CI actual ejecuta 185 tests y smoke; conservar esas regresiones o migrarlas con equivalencia documentada, no descartarlas para conseguir verde.

## 6. Cierre de W00.1
No se ha cambiado código ejecutable, versión ni formato de partidas en este incremento. La rama de respaldo fue creada y la evidencia del build se verificó. El gate documental de W00.1 queda cubierto por este archivo; no se afirma aprobación del resto de W00. Próximo incremento: W00.2, protección de datos antes de cualquier trabajo de canon. No iniciar W01 hasta cerrar W00. No hay costes adicionales obligatorios.
