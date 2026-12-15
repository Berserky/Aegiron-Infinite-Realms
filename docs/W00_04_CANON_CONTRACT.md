# W00.4 — Canon Foundation / contrato técnico v1
Estado: implementado, gate CI pendiente. Fecha: 2026-12-15.
Este documento sustituye las instrucciones obsoletas de compilación para la alfa de World Engine. No constituye una biblia editorial ni una nueva campaña.

## Baseline
- W00.2: build #131, 196/196, interfaz móvil simulada y firma Android verificadas.
- W00.3.1: build #138, 201/201, ficha nativa y trasfondo, firma verificada.
- W00.3.2: build #147, 203/203, smoke móvil aprobado, firma verificada. APK de 140489 bytes frente a 260048 del #138. Reducción de tamaño, no medición de memoria.
- main permanece en 0.27.0 (fa6a171d6b4a304529e806261240ebaf790169bf). Desarrollo feature/rpg2-foundation, PR #7 borrador. Respaldo baseline/rpg2-alpha-qa121.

## Contrato
Implementación: windows/web/canon.mjs. Pruebas: windows/web/canon-tests.mjs.
compileCanon(raw) valida y devuelve una copia profundamente congelada. Los campos desconocidos o ausentes se rechazan; no se descartan silenciosamente. IDs estables con prefijo, ASCII, hasta 80 caracteres, únicos. Nombres no identifican entidades.
Raíz: schemaVersion=1, canonId (world:...), canonVersion entero positivo, name, startEpoch entero, regions, locations, routes, species, factions, characters, facts. Los límites son técnicos iniciales, no objetivos de tamaño del universo.
| Colección | Campos además del ID |
|---|---|
| regions | name, parentId (otra región o null), x, y |
| locations | name, regionId, parentId (otro lugar de la misma región o null), kind, availability, x, y |
| routes | fromId, toId, bidirectional, cost |
| species | name |
| factions | name, kind, seatId, leaderId (nullable) |
| characters | name, tier A/B/C, speciesId, homeId, factionId (nullable) |
| facts | epoch, subjectIds, description |

Coordenadas normalizadas enteras 0..10000 en la escala del padre; raíz en escala mundial. Los hechos fundacionales no pueden ocurrir después de startEpoch. La dirección y coste de ruta son explícitos. No se admiten rutas duplicadas, bucles, referencias rotas, ciclos de jerarquía ni acceso jugable a un lugar planificado. Liderazgo inicial exige afiliación coherente. El esquema no autoriza aún desplazamientos, cambios de poder, guerra ni recompensas: solo valida relaciones de datos.

createWorldState(canon,saveId,startId) crea un overlay independiente con schemaVersion, canonId, canonVersion, saveId, tick, revision, locationId, discoveredIds, npcOverrides, factionOverrides. Los relojes son independientes de las revisiones. NPC override mínimo: locationId, alive. Faction override mínimo: status active/divided/dissolved. Estos son estados representables, no mecánicas de sucesión o disolución implementadas. validateWorldState(canon,state) valida el overlay; versión diferente exige futura migración explícita. El catálogo no cambia al modificar overlays. El motor de acciones aún debe comprobar causalidad y reglas cuando se integre en W03 y fases sociales.

## Alcance y exclusiones
El fixture en canon-tests.mjs es sintético, no pertenece al mundo. No contiene nombres oficiales, geografía definitiva ni personajes editoriales. El prototipo de Valdoria sigue siendo el único territorio jugable y usa su esquema anterior. El contrato nuevo no se incorpora al guardado activo ni al APK hasta integración; evita aumentar el tamaño y crear dos fuentes de autoridad. W01 definirá el canon editorial; se ampliarán campos mediante revisiones explícitas del esquema (cultura, magia, biografías, agendas, etc.). La ficha A completa, el diario de eventos, mapa interactivo y generación de aventuras se mantienen en las fases del roadmap. No hay migración automática entre esquemas ni sincronización multijugador.

## Reproducción de QA
Desde la raíz del repositorio con Node 22 y dependencias de CI:
```sh
node --check windows/web/canon.mjs
node --test windows/web/canon-tests.mjs windows/web/persistence-tests.mjs windows/web/rpg2-tests.mjs windows/web/tests.mjs windows/web/signing-tests.mjs windows/web/build-tests.mjs
```
El workflow .github/workflows/build.yml instala Playwright 1.56.1 y Chromium para ejecutar windows/web/ui-smoke.cjs con puente Android simulado. Verifica Gradle, APK, contenido permitido y certificado fijado. Consulta el resultado de la ejecución asociada al commit, no solo el estado de la rama. No usar el APK de una compilación parcial. Los artefactos de CI son temporales. No publicar desde la rama de desarrollo; la firma de producción se verifica en CI sin exponer credenciales. No desinstalar para actualizar. Exportar partidas antes de instalar candidatos.

La edición web del prototipo comparte módulos; no hay evidencia de compilación del ejecutable Windows 2.0. El host histórico v0.2 no es equivalente. Las pruebas en Android físico y PC real, compatibilidad, RAM, CPU y almacenamiento se medirán en W17; no se afirma soporte verificado antes de ello.

## Gate W00.4
14 nuevos casos de prueba (total previsto 217), incluyendo referencias, tipos, congelación profunda, ciclos, rutas, coordenadas, cronología, liderazgo, aislamiento de dos partidas, serialización y rechazo de versiones futuras. Exigir CI completo y smoke anterior sin regresiones. W00 queda abierto hasta comprobar el gate. W01 no se inicia en este incremento.
