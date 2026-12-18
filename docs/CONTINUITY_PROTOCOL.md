# AEGIRON — Infinite Realms | Protocolo maestro de continuidad
Versión 1.0 · 2026-12-18 · Acompaña al roadmap rector; no crea nuevas fases.

## Finalidad
El desarrollo es una evolución acumulativa, no una cadena de prototipos desechables. Toda sesión, chat o incremento debe entender qué existe, por qué existe, qué falta, cómo se comprobará y hacia dónde conduce al juego. La documentación vive en GitHub; no depende de que un chat recuerde una conversación anterior.

## A. Fuentes de verdad y orden de lectura

| Orden | Fuente | Qué resuelve |
| --- | --- | --- |
| 1 | [AGENTS.md](../AGENTS.md) | Reglas operativas para colaboradores/agentes. |
| 2 | Este protocolo | Cómo recuperar contexto, aceptar un incremento y cerrar el trabajo. |
| 3 | [WORLD_ENGINE_ROADMAP.md](WORLD_ENGINE_ROADMAP.md) | Objetivo, orden, contratos y gates oficiales de las 19 fases W00–W18. Leer completo, no sólo una lista de títulos. |
| 4 | [WORLD_ENGINE_REALIGNMENT.md](WORLD_ENGINE_REALIGNMENT.md) | Visión de producto, reconciliación histórica, auditoría, economía congelada y prioridades. |
| 5 | [PROJECT_CHECKPOINT.md](PROJECT_CHECKPOINT.md) | Estado vivo, rama, evidencia, restricciones, deuda y siguiente trabajo. |
| 6 | Bitácora de la fase activa, hoy [W08.5](W08.5-GAMEPLAY-INTEGRATION.md) | Historial exacto de incrementos y decisiones técnicas. |
| 7 | Código, tests, diffs, GitHub Actions y documentación de la dependencia | Evidencia real de comportamiento, estado de compilación, cobertura y limitaciones. |
| 8 | [NEW_CHAT_PROMPT.md](NEW_CHAT_PROMPT.md) | Instrucción de arranque reusable para transferir trabajo. |

El roadmap es rector para la dirección y gates; el código/CI muestran qué existe realmente; el checkpoint registra un estado fechable y puede quedar obsoleto, por lo que se coteja con el HEAD. La bitácora histórica no altera los nombres oficiales de las fases. Los documentos de versiones antiguas y las instrucciones históricas del README no son guía de arquitectura vigente. Las decisiones explícitas del propietario posteriores a estos documentos se registran, conservando trazabilidad de la modificación.

## B. Visión que cada desarrollador debe comprender

### Experiencia principal
- Mundo original de fantasía oscura y persistente inspirado en el rol de mesa, con humor, tragedia, misterio, conflictos, peligros y consecuencias que pueden ser injustas para el héroe sin ser arbitrarias en el motor. No recrear un juego existente ni su ambientación/arte/personajes protegidos.
- La experiencia no tiene una trayectoria obligatoria ni se trata de ganar todos los encuentros: explorar, interactuar, investigar, elegir, resolver reglas, sufrir o disfrutar consecuencias y evolucionar. El jugador puede combatir, hablar, mentir, ayudar, rechazar, robar, huir, cambiar de rumbo o fracasar cuando los comandos/reglas lo permitan.
- Héroe: creación guiada, identidad, especie, clase, trasfondo, objetivos, estadísticas, competencias, equipo, salud, experiencia, reputación, progreso, decisiones y memoria de campaña. No otorgar estadísticas/beneficios arbitrarios ni éxito automático. Héroes distintos tienen historias distintas en un mismo canon.
- Personas: reparto A/B/C, identidad estable, voz, motivaciones, secretos, creencias, capacidades y limitaciones, agenda, ubicación, relaciones y memoria. Nadie sabe mágicamente hechos lejanos; no todos son amistosos, traidores o comerciantes. Mantener agencia propia, conflicto, rechazo, ausencia, muerte, cambios justificados y persistencia. Compañeros con consentimiento y límites, no meras herramientas.
- Mundo: Avarthia, atlas con regiones y lugares de escala diversa, historia, culturas, facciones, instituciones, autoridades, secretos, conflictos políticos y sobrenaturales. Lugares planificados se distinguen de los jugables. Explorar gradualmente; cada región completa antes de multiplicar nombres. Cada partida aísla su estado y tiempo, sin trabajo permanente en segundo plano.
- Lo fantástico: Trama y magia con límites/costes, criaturas, dragones, espíritus, credos, cultos, ruinas, deidades, misterios y expediciones. El canon distingue creencia de evidencia; no declarar deidades confirmadas ni crear hechos cosmológicos por improvisación. Toda adición se valida editorialmente en las fuentes W01 y se vuelve jugable donde corresponda (W06–W08, W10–W11, W14–W15). No limitar lo sobrenatural a decoración ni prometer mecánicas todavía no implementadas.
- Decisiones por atributos, clase, estado, relación, contexto y conocimiento, con rutas realmente distintas. Combatir por reglas, dados y acciones tácticas bajo una única autoridad. Permitir retirada/derrota, descanso y progresión con costes, recompensas persistentes e irrepetibles cuando proceda.
- Escala de rol: aventurero, mercenario, criminal, erudito, explorador, aliado/líder de una facción, gobernante, comerciante u oficio alternativo mediante condiciones legítimas, no por coronación/éxito automático. Facciones evolucionan, se alían, dividen o colapsan por causas. No forzar ninguna carrera ni administración diaria al jugador.

### Sistemas de apoyo
Economía, logística, contratos, mercados, producción, recursos e instituciones dan coherencia al mundo y causas a conflictos y oportunidades. Son complementarios, nunca sustitutos de una misión, encuentro, personaje o expedición. El trabajo económico actual se conserva con sus límites; nuevos contratos de transporte del héroe, redes y oficios quedan diferidos a W12, y sistemas políticos avanzados a la fase correspondiente. Sólo se admiten regresiones e integración imprescindible y explicada durante W06–W08. Reutilizar hechos ya disponibles antes de crear simuladores nuevos.

### Diseño técnico y presentación
- Juego base jugable sin llamada de IA por turno ni un PC encendido para el móvil; no imponer hosting de pago ni suscripciones adicionales a las que el propietario ya tiene. Si se usa proveedor opcional de IA/imagen, respetar cuotas, opt-in, fallback y privacidad; una caída de red no debe bloquear el bucle principal.
- El canon, estado de partida, reglas, inventario, eventos y consecuencias son autoridad del motor; la IA puede enriquecer contenido validado, no realizar arbitrajes ni escribir estado directamente.
- Interfaz medieval oscura, limpia, funcional y accesible móvil/PC; mapa, ficha no intrusiva, escenas, opciones contextuales, registro de personas/lugares, historial y crónica. No volver al chat legacy; la libertad de intención se materializa en acciones verificadas. Imágenes y arte originales/licencia compatible; imágenes opcionales, sin asumir disponibilidad de IA.
- Android/PC son objetivos, no certificación de compatibilidad. Conservar aplicación firmada, identificador, datos, importación/exportación, actualización sin reinstalar cuando sea compatible y canal estable. Evitar UI falsa, recursos no autorizados, secretos en código, dependencias/pagos incurridos sin aprobación, y cambios destructivos no solicitados.

## C. Inicio de sesión / ciclo de trabajo

### C1. Recuperación (antes de editar)
1. Identificar repositorio, rama activa, SHA de HEAD real, último commit funcional y última compilación relevante (número, URL, head_sha, resultado, trabajos, artefacto/publicación). Revisar estado limpio de copia local; verificar contra el remoto y no pisar cambios ajenos.
2. Leer las fuentes A; si el checkpoint está por detrás de un commit o CI nuevo, reconstruir la situación desde diffs, bitácora, código y acciones; actualizarlo sin inventar. El mensaje «listo compiló» es una señal para verificar el run, no prueba de su SHA ni de aprobación física.
3. Vincular fase W00–W18 al incremento de ingeniería. En particular W06 producto = conversación, W07 = territorio y W08 = reglas de aventura/combate; las etiquetas técnicas históricas W06 instituciones, W07 economía, W08 integración se conservan sin sustituir gates.
4. Inspeccionar implementación, dependencias, pruebas y datos canónicos pertinentes. Consultar versiones W00 y W01–W03 para fundamentos; para W08.5 revisar controlador, sesión/journal, reglas engine/RPG2, creador, proyección UI, almacenamiento, escenario, atlas y regresiones. No trasladar personajes/IDs del piloto por similitud de nombre.
5. Si la última compilación falló, se canceló o está pendiente, diagnosticar y resolver/verificar el alcance vigente antes de iniciar otro. Si no hay acceso al repo o a un resultado necesario, declarar el bloqueo y qué falta; nunca declarar compilación, publicación ni pruebas inexistentes.
6. Comunicar la ficha de arranque, y continuar con el siguiente incremento respaldado por las fuentes sin volver a pedir confirmaciones rutinarias. Preguntar únicamente si una decisión canónica, coste, cambio irreversible, prueba física, publicación estable o ambigüedad importante requiere autorización.

**Ficha de arranque (cada sesión/incremento):**
- Rama y SHA verificados; build funcional y resultado; CI pendiente/fallo, si procede.
- Fase de producto + incremento de ingeniería, gate abierto y dependencias.
- Qué existe (archivo, test o evidencia) / qué falta.
- Entrega concreta al jugador, criterios verificables y alternativas/fallos.
- Componentes a reutilizar, no-alcance, riesgos de compatibilidad; qué decisiones requieren al propietario.

### C2. Ejecución
Especificar un alcance pequeño que se pueda comprobar; no abrir varias fases para acumular funcionalidades. Mantener una autoridad por decisión, ID estable, validación de precondiciones, estados persistentes, revisiones/CAS y transición atómica. Diseñar errores y salidas alternativas, evitar dobles efectos, regenerar sólo datos derivados autorizados. Usar pruebas existentes, ampliar regresiones por cada fallo/cambio e integrar UI sólo si es accionable. Las funcionalidades incompletas permanecen claramente experimentales u ocultas. Registrar cambios de esquema, migración, recuperación y rollback si aplica. No sobrescribir decisiones del usuario, no manipular main/canal estable ni usar force push.

**Filtro de enfoque:** ¿Qué aporta al bucle principal o qué gate desbloquea? ¿Es indispensable ahora? ¿Puede aprovecharse lo que existe? ¿Tiene un caso jugable comprobable? Si no supera el filtro, anotar en backlog de su fase sin implementarlo ni cambiar el roadmap. Nunca utilizar un conteo de tests o una numeración histórica como porcentaje de avance del mundo.

### C3. QA y criterios de aceptación
- Validar referencias/canon, entradas precondicionadas, efectos y fallos; caminos de decisión (éxito, fallo, rechazo, retirada, alternativas, acciones obsoletas/duplicadas).
- Comprobar replay, recarga, exportación/importación, compatibilidad con guardados previos, independencia de héroes, no repetición de tiradas/recompensas y atomicidad cuando aplique.
- Ejecutar pruebas unitarias, integración, regresiones completas relevantes, smoke de UI y compilación de rama. Verificar resultado con SHA/URL; si sólo se editan docs, comprobar diff y referencias, declarar si el workflow omite deliberadamente la compilación.
- Revisar móvil/PC reales, rendimiento, memoria, estabilidad y firma cuando corresponda a gate/entrega. El smoke de navegador no equivale a dispositivo real. No declarar fase aprobada sin satisfacer todos sus gates.
- Estados: PENDIENTE, EN DISEÑO, IMPLEMENTADO, EN QA, APROBADO (si se satisface el gate correspondiente o existe aprobación explícita del propietario, distinguir ambos), PUBLICADO (sólo tras verificar distribución); BLOQUEADO/REABIERTO según corresponda. Registra tres dimensiones por separado: implementación, CI y aceptación del jugador/física.

### C4. Cierre y transferencia (obligatorio)
1. Documentar en la bitácora de fase: objetivo, alcance real, base SHA/build, archivos/componentes, reglas/datos/IDs, decisiones de diseño y autoridad, compatibilidad/migraciones, pruebas y resultados exactos, errores/limitaciones, gate restante, aprobación y próximo incremento. Conservar historial; no sobrescribir resultados anteriores.
2. Actualizar [PROJECT_CHECKPOINT.md](PROJECT_CHECKPOINT.md) con el estado vivo. Indicar último commit funcional y último CI verificable; si el HEAD es un commit documental posterior, distinguirlo en vez de confundir compilación con documentación. No insertar auto-referencias imposibles al hash del propio commit; el HEAD se verifica al iniciar.
3. Confirmar diff acotado y archivos versionados en GitHub; no afirmar que se publicó un artefacto si publish fue skipped. Cualquier decisión nueva que altere rumbo/canon requiere ratificación; actualizar reconciliación/roadmap sólo cuando corresponda y preservar su historial.
4. Responder al propietario en español, con lo que cambia al jugar, fase/incremento, commit real, enlace a CI/artefacto si existe, pruebas, riesgos o pendientes, y siguiente objetivo. Solicitar su acción sólo cuando sea necesaria. Si CI queda pendiente, informar exactamente y cerrar el estado cuando se observe resultado.
5. Cuando cambie de chat, proporcionar [NEW_CHAT_PROMPT.md](NEW_CHAT_PROMPT.md) como arranque y apuntar al checkpoint vigente. No generar un prompt incompatible en cada transición ni depender exclusivamente de memoria. Cuando el propietario diga «continúa», repetir la verificación de checkpoint y ejecutar el trabajo correcto.

## D. Mapa de consulta técnica por fase (inventario, no prueba de integración)
Consultar primero el gate del roadmap y luego las fuentes pertinentes fijadas a HEAD. No es necesario reanalizar todo el código para un cambio pequeño, sí sus dependencias, contratos y regresiones. Para un cambio transversal, ampliar el análisis.

| Área | Documentos/módulos a inspeccionar (rutas relativas) |
| --- | --- |
| Fundamentos W00 | docs/W00_01_TECHNICAL_BASELINE.md, docs/W00_04_CANON_CONTRACT.md, windows/web/canon.mjs, persistencia y build tests. |
| Canon W01 | docs/W01_01_WORLD_GEOGRAPHY_AND_HISTORY.md, W01_02_CIVILIZATIONS_AND_INSTITUTIONS.md, W01_03_SPECIES_MAGIC_AND_BESTIARY.md, W01_04_WORLD_BIBLE_V1.md (todos en docs/), windows/web/world-bible.mjs, world-bible-lock.json, world-nature-tests.mjs, world-institutions-tests.mjs. |
| Atlas W02 | docs/W02_01_WORLD_CARTOGRAPHY.md, W02_02_WORLD_CONNECTIVITY.md, W02_03_INTERACTIVE_ATLAS.md, W02_04_ATLAS_INTEGRATION.md, windows/web/world-atlas.mjs, world-connectivity.mjs, atlas-view-model.mjs y pruebas atlas. |
| Identidad W03 / persistencia | docs/W03_01_PERSISTENCE_DESIGN.md, windows/web/world-storage.mjs, world-save.mjs, unified-save.mjs, gameplay-session.mjs y tests de persistencia, guardado, almacenamiento. |
| Personas y autonomía W04–W05 | windows/web/world-cast.mjs, character-identity.mjs, character-life.mjs, npc-agenda.mjs, npc-autonomy.mjs, character-continuity.mjs, world-chronicles.mjs y world-cast-tests.mjs. |
| Conversación, terreno, reglas W06–W08 | docs/W08.5-GAMEPLAY-INTEGRATION.md, windows/web/engine.mjs, creator.mjs, rpg2.mjs y rpg2-tests.mjs (piloto independiente); canonical-scenario.mjs, gameplay-world.mjs, gameplay-controller.mjs, gameplay-session.mjs, canonical-play.html/.mjs/.css, canonical-play-smoke.cjs, unified-world.mjs, world-cast-tests.mjs. |
| Instituciones/economía anticipadas W11–W13 | windows/web/world-economy.mjs, trade-logistics.mjs, faction-membership.mjs, faction-evolution.mjs, institutional-power.mjs, world-consequences.mjs, unified-world.mjs; usar como apoyo, no ampliar antes de su gate. |
| QA, build y entrega W17–W18 | .github/workflows/build.yml, android/, windows/web/build-tests.mjs, signing-tests.mjs, smoke de UI, evidencia Actions, resultados manuales. |

## E. Criterio de éxito
La medida de progreso no es cuántos sistemas tenemos, sino qué aventuras puede vivir un jugador, qué decisiones reales puede tomar, cómo responde el mundo y qué consecuencias persisten. Cualquier cambio de chat debe permitir recuperar este objetivo y retomar exactamente el siguiente trabajo verificable, sin repetir módulos ni perder la historia de decisiones.
