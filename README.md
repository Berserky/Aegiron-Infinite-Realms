# AEGIRON — Infinite Realms · Android 0.3.2

> **Continuidad de desarrollo (2026-12-18):** la descripción de versiones y arquitectura de este README es histórica. Para trabajar en el RPG actual, leer [AGENTS.md](AGENTS.md), [protocolo maestro](docs/CONTINUITY_PROTOCOL.md), [roadmap oficial](docs/WORLD_ENGINE_ROADMAP.md), [realineación](docs/WORLD_ENGINE_REALIGNMENT.md), [checkpoint vivo](docs/PROJECT_CHECKPOINT.md) y [prompt de inicio de chat](docs/NEW_CHAT_PROMPT.md). Verificar el HEAD y GitHub Actions de la rama activa antes de modificar código. No tomar las instrucciones de instalación del prototipo histórico como arquitectura vigente.

Prototipo personal, autónomo por dispositivo, en español. No es aún el juego completo ni una implementación integral de D&D 5e.

## Windows (x64)
Abre `AEGIRON-Windows-v0.2.exe`. Utiliza Microsoft Edge ya instalado en modo aplicación; el ejecutable inicia y controla su propio servicio local de loopback, sin exposición a la red ni procesos configurados manualmente. La pantalla IA ofrece instalar el modelo Qwen2.5-1.5B-Instruct GGUF Q4_K_M (~1,12 GB) y el runtime CPU de llama.cpp. Reserva al menos 3 GB de almacenamiento y memoria disponible suficiente. La primera descarga requiere Internet. Las siguientes partidas se ejecutan en ese PC, sin necesidad de una cuenta ni una API de pago. La opción «Cerrar aplicación» está en IA. El binario es una compilación x64 sin firma digital; revisa el código y el hash antes de ejecutarlo. No desactives protecciones de Windows.

Los archivos quedan en `%APPDATA%\AegironInfiniteRealms` (incluye `campaigns.json`, `model.gguf`, `runtime`, `app.log`, `llama.log`). Para trasladar partidas, usa Exportar/Importar. Desinstalar el modelo no borra campañas. El modo oráculo no es IA; resuelve preguntas sí/no aleatoriamente. La descarga verifica SHA-256 y descarta archivos parciales fallidos; no hay reanudación aún.

## Android (ARM64)
Código Android Java + WebView de recursos empaquetados + JNI C++ con llama.cpp b5046. No utiliza servidor remoto ni depende de Windows. Android 8+ como mínimo declarado; la compatibilidad real requiere una WebView actualizada y RAM suficiente. El modelo se descarga al almacenamiento privado de la app, verifica SHA-256 y se ejecuta por CPU. No requiere Termux, Ollama ni Python. La app guarda las campañas en su directorio privado y permite importar/exportar mediante el selector de archivos. Los procesos de descarga/generación deben mantener la app abierta en esta versión.

**No hay APK compilado en este paquete.** El entorno que generó el proyecto no dispone del SDK/NDK/Gradle y no pudo descargar dependencias. La compilación y el JNI deben validarse en un entorno Android real. No se ha ejecutado el modelo.

### Compilación automatizada Android
1. Crea un repositorio privado en GitHub y sube el contenido de esta carpeta (incluida `.github/workflows/build.yml`, no una carpeta exterior). No subas partidas ni credenciales.
2. En Actions, abre `Build Aegiron` y ejecuta `Run workflow` (o el push dispara la compilación si Actions está habilitado). El workflow instala Java 17, Gradle 8.9, SDK 35, NDK 27.2 y CMake; descarga el código fijado de llama.cpp. Está preparado pero no ha sido ejecutado. Revisa las condiciones y minutos de Actions de tu cuenta antes de iniciarlo.
3. Si el job termina exitosamente, descarga el artefacto `AEGIRON-Android-debug` desde la ejecución y extrae `app-debug.apk`. Es una compilación de desarrollo, no de publicación. Instálala en tu teléfono tras verificar su origen. Conserva la clave de firma si deseas instalar futuras actualizaciones sobre la misma app; las claves debug generadas por distintos runners pueden ser distintas. Exporta partidas antes de reinstalar.

Alternativa de desarrollo: Android Studio con JDK 17, SDK/NDK/CMake anteriores y Gradle 8.9: `gradle -p android assembleDebug`. No se requiere ninguna de estas herramientas en el teléfono final.

## Qué incluye
- Campañas múltiples, ficha con seis características, nivel, XP, CA, PG, competencias, salvaciones, equipo y magia en campos editables.
- Dados d4/d6/d8/d10/d12/d20/d100, ventaja/desventaja, modificadores e historial.
- Pruebas de característica con CD; combate simplificado contra un enemigo, ataque crítico, daño, PG temporales, curación, recuperación de PG e iniciativa manual.
- Diario, mundo, misiones, PNJ, lugares y memoria manual con contexto reciente enviado al modelo local. Oráculo offline no generativo.
- Descarga de IA integrada, separación del motor de reglas, exportación/importación JSON.

## Límites
No incluye catálogo de clases, especies, conjuros, dotes o monstruos, creación guiada oficial, todos los recursos de descanso, multienemigo, turnos forzados, muerte y salvaciones, mapa, voz, simulación autónoma del mundo, memoria semántica automática, ni sincronización en nube. El modelo pequeño puede olvidar detalles, equivocarse o responder de manera poco coherente. Las notas permanentes y las tiradas se gestionan por separado. Las reglas implementadas son una selección genérica inspirada en RPG d20, no una reproducción integral del SRD. El modelo no es ChatGPT ni tiene acceso a su historial. La narración aún no se ha probado con pesos reales.

## Arquitectura
Se sustituyó Flutter por una interfaz compartida HTML/CSS/JS, un host Go para Windows y un host Android Java/JNI. Esta decisión permite compilar el EXE con herramientas disponibles y conservar reglas e interfaz comunes. Windows ejecuta el servicio privado sólo en loopback; Android usa un origen HTTPS virtual interceptado localmente. Ambos almacenan datos en JSON local. No hay telemetría ni envío de campañas a servidores externos. El modelo y runtime se descargan de distribuidores públicos y se verifican por hash.

## QA
- `node --test windows/web/tests.mjs`: 12 aprobadas.
- `cd windows && go test -v ./...`: 3 aprobadas (sesión/autorización/guardado; descarga con hash; rutas ZIP).
- `GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags='-s -w -H=windowsgui' -o AEGIRON-Windows-v0.2.exe .`: binario PE32+ generado.
- `node --check` de la interfaz y el motor: aprobado.
- Pruebas de interfaz Chromium: bloqueadas por política de navegación del entorno. Ejecutable no probado en Windows, APK no compilado, inferencia y descarga real no verificadas.

## Dependencias / fuentes
- llama.cpp: https://github.com/ggml-org/llama.cpp (MIT; Android b5046, Windows b10566). Runtime Windows hash de https://github.com/ggml-org/llama.cpp/attestations/42207505
- Qwen2.5-1.5B-Instruct-GGUF: https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/blob/main/qwen2.5-1.5b-instruct-q4_k_m.gguf (consulta las condiciones del modelo original; no se redistribuyen pesos en este paquete).
- El modelo y el runtime no se incluyen en el EXE; los pesos se descargan con consentimiento.

## Repositorio Android primero
Esta importación contiene la interfaz compartida recuperada de la demo y el host Android. Windows permanece en el ZIP V0.2; no se compila en este workflow. Consultar Actions para el estado de compilación real.

## Política de coste cero (vigente desde 0.3.2)
No se contratarán servicios de pago ni se harán solicitudes API facturables. Se retira el servidor de imágenes de la rama activa. La narración local y el modelo descargable siguen disponibles. Las ilustraciones se generan manualmente en el ChatGPT habitual del jugador y se importan como PNG/JPG/WEBP; las solicitudes se copian al portapapeles bajo acción expresa y se abre ChatGPT, sin envío automático ni acceso a su sesión. Se incluye alternativa manual de narración con solicitud y respuesta pegada, ligada al turno y a la campaña. La compilación utiliza el cupo gratuito disponible de GitHub Actions: si se agota, no comprar minutos. Los builds son de depuración; exportar partidas antes de cualquier reinstalación. Las secciones históricas anteriores describen el prototipo 0.2, no el estado de la versión actual.
