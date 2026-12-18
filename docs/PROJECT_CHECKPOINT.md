# AEGIRON — Infinite Realms | Checkpoint vivo
Fecha de reconciliación y continuidad: 2026-12-18.
Actualizar al final de cada incremento y después de verificar su CI. No sustituye la bitácora de fase. El HEAD se consulta al iniciar: los commits documentales pueden ser posteriores al último funcional.

## Identificación y evidencia actual
- Repositorio: https://github.com/Berserky/Aegiron-Infinite-Realms
- Rama de trabajo: feature/w08-5-gameplay-integration (no main; verificar al inicio).
- Último commit funcional verificado: aab0682012e8743b5c915ce9207b12b8a9f2f0b9.
- Última compilación funcional: [#250](https://github.com/Berserky/Aegiron-Infinite-Realms/actions/runs/50234852477), SUCCESS; android success, publish skipped.
- Commit documental de realineación: 2e17dec3ce1626c937c5f44f993346a185616f70; el protocolo de continuidad actual también es un cambio documental sin nuevo build requerido por paths del workflow. HEAD se verifica en remoto.
- Último incremento funcional: W08.5.18 — contratos comerciales agregados, liquidación de transporte y costes. Candidato probado; 201 pruebas world-cast más 34 adicionales reportadas en la bitácora; no certificado en dispositivo físico.
- Fase de producto prioritaria: W08 aventura/combate con gates abiertos W06 conversación y W07 territorio. No confundir etiquetas de ingeniería W06–W08 con el roadmap de producto.
- Estado de aceptación: CI funcional verde; W08.5, W06–W08 y W12 no cerradas; QA física Android/PC y publicación estable pendientes. No se declara aprobada una fase sin sus gates.

## Decisión de producto vigente
RPG de fantasía oscura: mundo original, decisiones, aventuras, personajes autónomos, combate y progresión, mitología y magia, conflictos y exploración. Economía/logística de apoyo, congelada en su alcance actual hasta W12 salvo correcciones indispensables o integración narrativa. Conservar el trabajo anterior, no añadir contratos de transporte del héroe.
Roadmap de 19 fases: [W00–W18](WORLD_ENGINE_ROADMAP.md). Estado detallado por fase: [reconciliación](WORLD_ENGINE_REALIGNMENT.md). No reabrir su orden sin aprobación expresa. No convertir esta decisión en una fase nueva.

## Qué existe / deuda real
- Canon Avarthia, atlas, identidades, relaciones, memoria/agenda local, autonomía diaria, instituciones y economía como bases. Vado de Albor y Villa de Valdoria con corredor habilitado, repertorio de Maela y repercusiones verificadas, journal y CAS, recuperación/importación/exportación. El alcance actual es candidato y acotado a 14 días.
- RPG2 piloto por separado: ficha, competencias/dados, aventura, combate, alternativas y compañeros. Reutilizar sólo piezas compatibles; personajes e IDs del piloto no son automáticamente canónicos. No crear una segunda autoridad.
- Falta ficha y reglas de aventura del héroe plenamente integradas a sesión canónica, encuentros y combate con opciones/recursos persistentes, recorrido territorial y misión cerrable sin IA, más variedad de diálogos y consecuencias. Magia, deidades, compañeros, expediciones y facciones jugables completas pertenecen a las dependencias/gates previstos.
- QA pendiente: comprobar casos integrados, humo UI, guardado y migración, balance, ampliar horizonte con evidencia cuando corresponda, pruebas físicas Android/PC, posterior gate de lanzamiento. No prometer expansión antes de validar tramo inicial.

## Siguiente incremento autorizado por la dirección del roadmap
**W08.5.19 — Integración de reglas del héroe y primera aventura canónica: contrato y primer encuentro.**
Estado al registrar este checkpoint: PENDIENTE de implementación; no se ha iniciado código de .19 en este cambio documental.

1. Auditar engine.mjs, rpg2.mjs/rpg2-tests.mjs, creator.mjs, reglas/ficha existentes y la sesión/controlador canónico, proyección UI, escenario actual y persistencia. Identificar contrato de identidad y autoridad de reglas, y validar compatibilidad del journal y partidas previas.
2. Implementar un incremento acotado con prueba de competencia y primer encuentro según actores, ubicación y canon ratificado; combate real si entra dentro del incremento. Evitar conflicto, investigar/negociar cuando tenga sentido, retirada/fallo y efectos persistentes. Las alternativas han de ser coherentes con actores, reglas y ficha, no todas necesariamente disponibles en toda situación.
3. Aceptación: acciones validadas por motor, resultado registrado determinísticamente/replay sin nuevos rerolls, rechazo de comandos obsoletos/repetidos, recompensas no duplicables, persistencia/guardados previos seguras, regresiones y smoke UI, CI verde. No inventar estadísticas, deidades o personajes no ratificados. Si se divide en incrementos, señalar con precisión lo pendiente y no certificar W08.
4. Después: completar los gates W06–W08 en el primer territorio, con diálogo multiactor, exploración, misión/secretos y progresión; luego W09 compañeros, W10 misiones/orígenes, W11 facciones y siguientes fases en orden.

## Plantilla de actualización para el próximo cierre
Sustituir los datos vivos anteriores con evidencia vigente y dejar el detalle histórico completo en la bitácora antes de pasar a otro incremento:
- Fecha/rama, último commit funcional y documental conocido, SHA padre; URL CI/artefacto (si existe), conclusión y trabajos; aprobación del propietario explícita o pendiente.
- Fase/gate e incremento; alcance entregado, archivos y pruebas; experiencia concreta del jugador; estado implementación/CI/QA física/publicación por separado.
- Fallos, límites, deuda, migración/compatibilidad, no-alcance y decisiones del propietario.
- Siguiente incremento: nombre, criterio de entrada, dependencias/archivos a inspeccionar, objetivo jugable, criterios de aceptación, prueba requerida y exclusiones.
- Si no se pudo comprobar algún dato: indicar no verificado y por qué. No sustituir evidencia con inferencias de chats anteriores.

Protocolo operativo: [CONTINUITY_PROTOCOL.md](CONTINUITY_PROTOCOL.md). Prompt de traslado: [NEW_CHAT_PROMPT.md](NEW_CHAT_PROMPT.md). Bitácora actual: [W08.5-GAMEPLAY-INTEGRATION.md](W08.5-GAMEPLAY-INTEGRATION.md).
