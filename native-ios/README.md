# Nøise Tauri 4.6.5 — iOS
Cliente experimental separado de la PWA Nøise 4.5.5 (CrissMzs/sonora, base 1365102).
Tauri v2.13.1; AVFoundation/AVPlayer; AVAudioSession playback; MPNowPlayingInfoCenter y MPRemoteCommandCenter.
Mantiene HTML/CSS/JS existentes y el contrato Supabase/R2. No incluye credenciales; importa tu configuración en Ajustes.

## Compilar el IPA en macOS
Requisitos: Xcode con SDK iPhoneOS instalado, herramientas de línea de comandos, Node.js 22 o posterior, Rust estable 1.92 o posterior, XcodeGen (si fuese solicitado por Tauri).
Desde Terminal en esta carpeta:
    xcode-select -p
    bash build-ios.sh

Se genera out/Noise-Tauri-4.6.5.ipa (sin firma). LiveContainer puede importar IPA y gestionar firma según su configuración; no se requiere JIT por diseño. La ejecución y audio de fondo dependen también del contenedor, sus permisos y las restricciones de iOS.
El script comprueba el formato del IPA y UIBackgroundModes=audio, pero no sustituye una prueba en iPhone.
Para instalar fuera de LiveContainer hay que firmar con un método iOS autorizado.

## Integración
- AVPlayer reproduce streaming HTTPS y archivos locales (la PWA transfiere blobs de IndexedDB por fragmentos a un archivo temporal privado).
- Ahora suena: título, artista, álbum, portada disponible, progreso, play/pausa, seek; anterior/siguiente se entregan al controlador de cola original.
- La sesión playback permite audio con pantalla bloqueada cuando el host lo autoriza. El reproductor nativo atiende play/pausa/seek sin depender de temporizadores JS.
- La cola, login, catálogo y estadísticas continúan en la lógica PWA. El siguiente/anterior y el avance automático requieren que el WebView reciba eventos, especialmente en segundo plano.
- R2 y Supabase se sirven mediante el plugin HTTP de Tauri en los orígenes HTTPS configurados. La capacidad incluye *.workers.dev y *.supabase.co; un dominio personalizado necesita agregarse explícitamente a src-tauri/capabilities/default.json (no se amplía a toda internet).
- La reproducción normal usa AVQueuePlayer y precarga la siguiente pista para gapless. Crossfade, mezclas, EQ, normalización y Nøise K activan el motor Web Audio original de la PWA. Con efectos activos, gapless usa la prebufferización web; la continuidad exacta y audio de fondo dependen de iOS. No se modifica la PWA publicada.

## Validación realizada
- Pruebas y comprobaciones de sintaxis de la PWA original: npm run check.
- Prueba simulada del puente: node --test tests/native-audio.test.mjs.
- Generación de bundle JavaScript: npm run build.
- Compilación Xcode y pruebas físicas: pendientes; el entorno de preparación es Linux y no tiene Xcode.

### 4.6.1
- El Worker recibe peticiones nativas sin Origin solo para el host configurado. La comprobación de Supabase y sus permisos se conserva.
- Se agregan PNG del icono original y metadatos compatibles con LiveContainer.

### Portadas y mezclas (4.6.2)
La caché IndexedDB guarda bytes de portada por cuenta y clave R2. Se restablecen las portadas animadas con carga diferida y caché por álbum. Las playlists con mezclas usan el motor Web Audio original de la PWA (incluidas curvas, puntos, bajos y tempo); la reproducción ordinaria continúa en AVPlayer. La reproducción sin conexión sigue usando los archivos descargados antes de iniciar peticiones.

### 4.6.4
- AVQueuePlayer mantiene una pista siguiente preparada y comunica el cambio automático al controlador de cola PWA.
- Los efectos originales se activan por perfil de reproducción y mantienen prioridad local; cuando Web Audio falla se intenta AVPlayer para conservar reproducción.
- El código fuente de 4.6.3 no está en main; se reaplican mejoras conocidas de almacenamiento de imágenes sobre 4.6.2.

### 4.6.5
- La intención de reproducción se mantiene durante seek, buffering y cambios de fuente. AVQueuePlayer vuelve a armar reproducción tras el último seek; pausa explícita invalida reintentos.
- La recuperación web/nativa renueva la fuente desde la misma posición, leyendo primero IndexedDB, con espera progresiva. Una interrupción de audio del sistema o desconexión de auriculares respeta las reglas de iOS.
