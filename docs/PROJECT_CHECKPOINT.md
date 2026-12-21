# AEGIRON — Infinite Realms | Checkpoint vivo
Fecha de actualización: 2026-12-21. Actualizar tras cada incremento y verificación CI; cotejar siempre HEAD remoto (los commits documentales pueden ser posteriores al último funcional).

## Identificación y evidencia actual
- Repositorio: https://github.com/Berserky/Aegiron-Infinite-Realms
- Rama activa verificada: feature/w08-5-gameplay-integration (no main).
- Último incremento funcional verificado: e387b822ee4aef22f9a3ef90a675a57587b04a7e — W08.5.19g, inspección persistente de señales ecológicas; CI #260 SUCCESS (521/521, APK verificado).
- Última compilación funcional: [GitHub Actions #260](https://github.com/Berserky/Aegiron-Infinite-Realms/actions/runs/50894876862), SUCCESS; 521/521, smoke Chromium, ensamblado/firma/verificación APK SUCCESS, publish SKIPPED.
- Artefactos vigentes de #260: APK ID 17479121346 (230697 bytes, sha256:5e3c7e4d0f43c90cb0ff15776ec416b424e54ff90701c499d6790dd87cca5882) y evidencia visual ID 17477773498 (3349500 bytes, sha256:17880dd7cf244c89442f07d2cd9c9393b1f1781d35c8edae53fb1c77f485a733). QA local/física, aprobación del propietario y publicación estable pendientes.
- Continuidad de incrementos: W08.5.19e corrigió límites de 14 días y relojes (#256, 519/519); W08.5.19f habilitó ruta candidata Villa–Bosque (#258, 520/520); W08.5.19g añadió inspección ecológica persistente (#260, 521/521). Las incidencias #255, #257 y #259 se documentan en la bitácora.
- Fase de producto W07 territorio con gates W06 conversación y W08 combate abiertos; W08.5.19g IMPLEMENTADO / CI #260 SUCCESS. QA local/física no ejecutadas; W08.5.19 y W12 no cerradas.

## Dirección de producto vigente
RPG original de fantasía oscura, mundo persistente, aventuras, NPC autónomos, exploración, combate, progresión, mitología, magia, conflictos y libertad con consecuencias. Economía/logística complementaria congelada hasta W12 salvo regresiones/dependencias imprescindibles. Sin nuevos oficios, contratos o cadenas de suministro obligatorias. Roadmap rector [W00–W18](WORLD_ENGINE_ROADMAP.md) y [reconciliación](WORLD_ENGINE_REALIGNMENT.md) preservados; una autoridad de reglas, IA opcional, sin chat legacy, sin main/publicación estable sin aprobación.

## Qué existe / límites y deuda
- Canon Avarthia, atlas planificado, identidades y autonomía, instituciones/economía de apoyo; Vado/Villa/corredor, journal/CAS, recuperación/exportación/importación. Horizonte candidato 32 días (sin activar el Bosque).
- .19a ficha canónica del creator/engine vinculada al journal, ribera de Albor con Percepción CD12, Atletismo CD14 o retirada, daño/dados persistentes, sin recompensa.
- .19b duelo consentido no letal Sira, 10–14, seis rondas, FUE/DES/guardia/rendición, PG/tiradas/adaptación y derrota/auxilio finito a 1 PG. Sin muerte global, XP/botín ni balance final. No hay hostiles de bestiario en Vado/Villa.
- .19c conversación local Maela (9 opciones), Sira (8 opciones v1), memoria por actor, Persuasión, testimonio, autonomía, amenaza bloquea duelo y reparación posterior no amistad. Sin secretos ni canon nuevo.
- .19d La Última Lumbre, sala común candidata: entrada/salida explícitas 15 min desde Villa en ventanas Elian 8–14/18–22, reserva de salida, descubrimiento y visitas persistentes; ruta, mercado, afiliación y descanso no disponibles dentro. Ocho intenciones Elian v1: rumor, contraste de testimonio de Sira previamente oído o incertidumbre, hospitalidad, respeto/coerción, disculpa/reparación diferida. No causa del incendio, alojamiento/curación/premios ni acceso a reserva privada. Canon/atlas permanecen planned, no mapa gráfico de sala ni puertas privadas; Taren sigue en Puente Guardia no activado. Elian no actúa fuera de su horario ni se trasladan NPC.
- Persistencia: journal v1, intención versionada, resultados derivados, CAS, replay, identidad, exportación/importación; reglas históricas conservadas. Guardados anteriores legibles, clientes anteriores no entienden nuevos comandos; exportar antes de actualizar. Sin otro motor, BD o dependencias.
- Deuda: W06 diálogo del tramo completo, W07 ruta bosque-puente-fortaleza, descubrimientos/secretos, misión cerrable; W08 hostiles en hábitat, equipo/magia, descanso, XP/recompensas irrepetibles, balance. QA física y aceptación pendientes.

## Incremento completado
**W08.5.19g — primera inspección del Bosque de las Cenizas.** Código en commit `e387b822ee4aef22f9a3ef90a675a57587b04a7e`; GitHub Actions [#260](https://github.com/Berserky/Aegiron-Infinite-Realms/actions/runs/50894876862) SUCCESS, 521/521 pruebas (0 fallos). Validación RPG, smoke Chromium móvil/escritorio, ensamblado, firma y verificación de APK/assets SUCCESS; publish SKIPPED. Inspección persistente única de rastros canónicos de fauna; no avistamientos, encuentros, sublugares ni eco espectral. Requiere provisiones y tiempo de regreso. El atlas global sigue planned. QA local/física y aceptación del propietario pendientes. Artefactos: APK ID 17479121346 (230697 bytes, SHA-256 5e3c7e4d0f43c90cb0ff15776ec416b424e54ff90701c499d6790dd87cca5882); visual QA ID 17477773498 (3349500 bytes, SHA-256 17880dd7cf244c89442f07d2cd9c9393b1f1781d35c8edae53fb1c77f485a733).

**Siguiente incremento previsto:** W08.5.19h — auditar el tramo Bosque–Puente de la Guardia–Fortaleza del Cuervo para identificar destinos, hechos, descubrimientos y misiones ratificados antes de construir mapa local o revelar secretos. W06/W07/W08 siguen abiertos; después W09–W18 en orden.

Protocolo: [CONTINUITY_PROTOCOL.md](CONTINUITY_PROTOCOL.md). Bitácora: [W08.5-GAMEPLAY-INTEGRATION.md](W08.5-GAMEPLAY-INTEGRATION.md). Prompt reusable: [NEW_CHAT_PROMPT.md](NEW_CHAT_PROMPT.md).
