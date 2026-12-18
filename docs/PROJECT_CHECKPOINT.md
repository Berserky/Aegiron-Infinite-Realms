# AEGIRON — Infinite Realms | Checkpoint vivo
Fecha de actualización: 2026-12-18. Actualizar tras cada incremento y verificación de CI. El HEAD real se consulta en remoto; los commits documentales pueden ser posteriores al último funcional.

## Identificación y evidencia actual
- Repositorio: https://github.com/Berserky/Aegiron-Infinite-Realms
- Rama activa verificada: feature/w08-5-gameplay-integration (no main).
- Último commit funcional: dd54f3ee41ccf4dcff2ea9b6366bcabe652d6ba5 — W08.5.19b, duelo táctico canónico y derrota persistente. Padre documental 4fc3e357a9c22238c3094626853812378d163e8a.
- Compilación funcional: [#252](https://github.com/Berserky/Aegiron-Infinite-Realms/actions/runs/50402973993), QUEUED, head_sha verificado; falta validar resultado, jobs, smoke UI, firma y artefactos. No avanzar al siguiente incremento antes de verificar esta puerta y corregir regresiones.
- Último CI verde verificado: a62a678ae6e3f4258db3cba2b2770250df4e49e8, [#251](https://github.com/Berserky/Aegiron-Infinite-Realms/actions/runs/50329770871), SUCCESS; android SUCCESS, publish SKIPPED; Node, smoke Chromium móvil/desktop con bridge simulado, SDK, ensamblado, firma, assets SUCCESS. Artefactos CI AEGIRON-Android-2.0.0 ID 17242640150, ZIP 220842 bytes; AEGIRON-visual-QA-50329770871 ID 17240873817, ZIP 2020328 bytes. Realineación 2e17dec3ce1626c937c5f44f993346a185616f70; continuidad permanente 96c2376e7bc3281545e28de067234d55363eac9c.
- QA local: 510/510 pruebas Node del gate completo, 0 fallos/omitidas/canceladas, 159.98 s (Node 24.24.0); sintaxis válida. Cinco regresiones nuevas de W08.5.19b. Smoke ampliado, no ejecutable localmente por ausencia de binario Chromium. QA física Android/PC, aprobación del propietario y publicación estable pendientes.
- Fase prioritaria W08 (reglas de aventura y combate), W06 (conversación) y W07 (territorio) todavía abiertos. W08.5.19b IMPLEMENTADO / CI PENDIENTE. W08.5.19, W06–W08 y W12 no cerradas.

## Dirección de producto vigente
RPG original de fantasía oscura y mundo persistente: aventuras, NPC autónomos, exploración, combate, progresión, mitología, magia, conflictos y libertad con consecuencias. Economía/logística complementaria congelada hasta W12 salvo regresiones/dependencias imprescindibles. Sin nuevos contratos, oficios ni cadenas de suministros obligatorias. Roadmap rector [W00–W18](WORLD_ENGINE_ROADMAP.md) y [reconciliación](WORLD_ENGINE_REALIGNMENT.md) preservados. IA opcional sin autoridad de reglas; una sola autoridad de estado, sin volver al chat legacy, sin main/publicación estable sin aprobación.

## Qué existe / límites y deuda
- Canon Avarthia, atlas planificado, identidades, autonomía local, instituciones y economía de apoyo; Vado/Villa y corredor, Maela con diálogo y consecuencias, journal/CAS, recuperación/exportación/importación. Horizonte candidato 14 días.
- Ficha canónica de aventura del creator y engine vinculada al journal (clase, atributos, PG, defensa, competencia); ribera de Albor: Percepción CD12, Atletismo CD14 o retirada, daño a PG y dados persistentes v1, sin recompensas. 
- W08.5.19b: duelo consentido no letal con Sira Neral en Villa de Valdoria en su agenda (10–14), rechazar o disputar hasta seis rondas. Ataques FUE/DES, guardia, rendición; Sira reacciona al patrón repetido. PG y tiradas de ambos, victoria/derrota/empate, exclusividad de acciones y auxilio finito a 1PG tras derrota. Sin modificación de canon, muerte/PG global de NPC, pago, mercado nuevo, XP/botín ni balance final. No hay criaturas hostiles en hábitat de Vado/Villa; el Bosque sigue planned y su ruta actual resulta incompatible con ida/vuelta en horizonte desde Vado. No se desbloquean territorios ni se desplaza fauna. Los encuentros hostiles requieren recuperar el gate territorial W07.
- Persistencia: journal v1, acciones versionadas, resultados derivados y CAS, replay, identidad, exportación/importación; conserva algoritmo v1 previo. Guardados previos legibles; clientes anteriores no entienden nuevos comandos, no se promete downgrade. Exportar antes de actualizar. Sin otro motor/BD/dependencia.
- Deuda restante: varias conversaciones persistentes con autonomía/agenda; exploración territorial, secretos y misión cerrable; adversario hostil en hábitat, combate/equipo/magia, curación/descanso, XP y recompensas irrepetibles y balance. QA física pendiente; no cerrar fase por CI verde.

## Siguiente incremento previsto
**W08.5.19c — Diálogo multiactor (recuperación del gate W06).** Entrada: verificar primero CI #252 (SHA, rama, jobs, artefactos), cotejar HEAD real y corregir regresiones.
1. Auditar canon, character-life, conversaciones, journal, controller y UI. Continuar desde Sira/Elian/Maela con agenda, autonomía, motivaciones, conocimiento local y consecuencias persistentes; no atribuir conocimiento universal ni abrir interiores planned.
2. Incorporar interacción sustantiva, opciones/negativa/alternativas según actor, memoria o relación derivada de acciones, acceso limitado por presencia/tiempo y sin duplicar autoridad. Evitar repetir el diálogo existente o introducir dependencia económica.
3. QA: caminos alternativos, actor/ubicación/horario y consecuencias, replay, concurrencia, repetición, guardados previos, smoke UI, gate completo y CI; actualizar documentación.
4. Después recuperar W07 (posada, bosque, ruta a fortaleza, secretos y misión cerrable; revisar horizonte/rutas con criterios explícitos); W08 combate hostil, equipo/magia, descanso, XP/recompensa y balance, luego W09–W18. W06, W07, W08 y W12 permanecen abiertos; no avanzar fases ni publicar estable sin evidencia.

Protocolo: [CONTINUITY_PROTOCOL.md](CONTINUITY_PROTOCOL.md). Bitácora: [W08.5-GAMEPLAY-INTEGRATION.md](W08.5-GAMEPLAY-INTEGRATION.md). Prompt reusable: [NEW_CHAT_PROMPT.md](NEW_CHAT_PROMPT.md).
