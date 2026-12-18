# AEGIRON — Infinite Realms | Instrucciones de continuidad del repositorio

Aplicable a cualquier sesión de IA, colaborador o agente que trabaje en este repositorio. Estas instrucciones preservan las decisiones del propietario, el canon, la calidad y la continuidad. No sustituyen instrucciones explícitas posteriores del propietario.

## Antes de analizar, desarrollar o corregir

1. Verificar la rama activa y su HEAD contra el repositorio oficial [Berserky/Aegiron-Infinite-Realms](https://github.com/Berserky/Aegiron-Infinite-Realms). No asumir que el estado de un chat anterior sigue vigente.
2. Leer íntegramente, en la rama activa y en este orden:
   - [Protocolo maestro de continuidad](docs/CONTINUITY_PROTOCOL.md).
   - [Roadmap rector W00–W18](docs/WORLD_ENGINE_ROADMAP.md).
   - [Reconciliación y prioridades](docs/WORLD_ENGINE_REALIGNMENT.md).
   - [Checkpoint vivo](docs/PROJECT_CHECKPOINT.md).
   - Bitácora de la fase indicada por el checkpoint (actualmente [W08.5](docs/W08.5-GAMEPLAY-INTEGRATION.md)).
3. Consultar el historial/diff, GitHub Actions del último commit funcional y el código/tests que corresponden al próximo gate. Verificar SHA, rama, ejecución, conclusión y alcance; distinguir éxito de CI de aprobación del propietario, prueba física y publicación. Si no hay acceso verificable, declarar bloqueo y no inventar avances.
4. Identificar por escrito la fase oficial de producto, incremento de ingeniería, último resultado, gate pendiente, experiencia de jugador que se añadirá, alcance y exclusiones. Corregir primero fallos del incremento anterior; no saltar fases ni reconstruir el roadmap.

## Dirección invariable de producto

AEGIRON es un RPG original de fantasía oscura y mundo persistente, inspirado en la libertad del rol de mesa. El núcleo es aventura, exploración, interpretación, combate, progresión, relaciones, libertad con consecuencias, mitología y magia. Los NPC existen más allá del héroe, saben sólo lo que pueden saber, actúan por sus motivos y pueden discrepar, marcharse o morir. Mismo canon, historias independientes por partida. No copiar una ambientación/juego protegido.

La economía, mercados, fletes, contratos e instituciones sólo son infraestructura complementaria. Su expansión deliberada queda congelada hasta W12, salvo regresiones o dependencias indispensables y justificadas del RPG. No exigir que se active ni gestione una cadena de suministro para jugar aventuras. Respetar los límites históricos de Avarthia, la Trama, los credos, el bestiario y el canon: no asumir que creencias equivalen a dioses confirmados, ni cambiar cosmología sin ratificación editorial.

IA opcional; jamás autoridad de reglas, tiradas, estados, recompensas o canon. Juego base local y sin pago adicional obligatorio; Android y PC como objetivos con pruebas específicas. Sin regresar al chat legacy; acciones estructuradas y alternativas contextualizadas, y sólo prometer acciones libres si se validan por comandos. Sin botones simulados presentados como jugables.

## Desarrollo y cierre de cada incremento

- Reutilizar módulos probados cuando sean compatibles. No crear segundos motores de autoridad, duplicar estados, introducir funcionalidades paralelas ni migrar el piloto sin contrato explícito.
- Proteger partidas existentes, datos privados, integridad de guardado, IDs canónicos, compatibilidad, firma, applicationId, rama estable y actualización. No forzar refs, no publicar estable sin aprobación expresa, no exponer secretos.
- Probar casos normales y alternativos, fallos, acciones obsoletas/repetidas, persistencia/replay, regresiones, rendimiento cuando aplique y UI realista; revisar workflow y artefacto si corresponde. Nunca cambiar o quitar una prueba para ocultar una regresión. No declarar QA físico si no se ejecutó.
- Antes de cerrar, actualizar la bitácora técnica de fase y el checkpoint vivo con evidencia exacta, límites, cambios, pruebas, fallos, estado CI/aprobación y siguiente incremento. El checkpoint debe distinguir el último commit funcional del último commit documental. Si CI aún corre, documentar pendiente y actualizar tras verificar. Registrar decisiones de producto nuevas sólo con alcance y ratificación correspondiente.
- Entregar el resumen de continuidad conforme al protocolo y, cuando el propietario solicite pasar a otro chat, incluir el prompt de [inicio](docs/NEW_CHAT_PROMPT.md) con la referencia al checkpoint vigente. Los documentos son la fuente duradera, no la memoria de un chat.

No añadir una fase oficial ni modificar gates por comodidad. La numeración histórica de ingeniería W06–W08 no sustituye las fases oficiales de conversación, territorio y aventura/combate. Si existe contradicción, aplicar el contrato de producto y evidencias verificables, documentar la discrepancia y solicitar decisión al propietario cuando cambie alcance o canon.
