# Sonora.
**Tu música, tu mundo.** PWA personal, en español, sin frameworks ni dependencias de ejecución. Incluye seis demos instrumentales originales (artistas y álbumes ficticios) y sus cuatro variantes AAC. No necesita cuenta ni servidor de aplicaciones para la demo.

## 1. Publicar desde iPhone
1. Descomprime el ZIP en Archivos. Sube **el contenido de Sonora** a la raíz de tu repositorio `CrissMzs/sonora`, no una carpeta contenedora ni el ZIP. Puedes subir los archivos desde el explorador de Codespaces o usar la alternativa por terminal de abajo. Conserva `.nojekyll`.
2. En la terminal de Codespaces, verifica con `npm run check`, luego `npm run dev` y abre el puerto 8080 en Ports (HTTPS). No necesitas npm install.
3. `git add . && git commit -m "Sonora 1.0" && git push origin main`.
4. En GitHub: Settings → Pages → Build and deployment → Deploy from a branch → main / (root) → Save.
5. Visita `https://crissmzs.github.io/sonora/`. En Safari: Compartir → Añadir a pantalla de inicio. Abre la aplicación con internet una primera vez; descarga una pista y espera la confirmación. Luego prueba sin conexión.

### Alternativa para subir el ZIP desde Codespaces
En el explorador de VS Code usa Upload para subir `sonora.zip` a la raíz del repositorio (si el navegador no permite la acción, usa el explorador de archivos de GitHub para subir los archivos descomprimidos). En la terminal:
```bash
unzip -o sonora.zip -d /tmp/sonora-release
cp -a /tmp/sonora-release/. .
rm sonora.zip
npm run check
npm run dev
```
Detén el servidor con Ctrl+C antes de ejecutar los comandos de Git. La carpeta del ZIP no tiene un nivel superior adicional.

## 2. Funciones
- Inicio, búsqueda por título/artista/álbum, biblioteca, favoritos, álbumes y artistas.
- Reproductor expandible, cola, aleatorio, repetir cola/canción, búsqueda temporal, volumen donde el navegador lo permita y Media Session.
- Playlists: crear/renombrar/eliminar/agregar/quitar canciones, descargar una canción o toda una playlist; descarga automática al agregar canciones y reconectar. Evita archivos duplicados.
- Descarga AAC real a IndexedDB, calidad 48/96/128/256 kbps si el catálogo contiene las variantes, uso de almacenamiento, borrado selectivo o total, modo offline y solicitud de persistencia.
- Service Worker para la interfaz y catálogo. No guarda toda la música automáticamente. Exportación/importación JSON de playlists, favoritos e historial.
- Cuenta y sincronización manual opcionales con Supabase; streaming privado opcional de R2 mediante Worker. El almacenamiento local no está cifrado ni separado por cuenta; diseñado para un único propietario/dispositivo de confianza.

## 3. Tu música
Solo utiliza material propio o con permisos para alojarlo. En un repositorio público, todos los archivos y metadatos son visibles. Las demos son públicas. No subas tu biblioteca privada al repositorio. Instala FFmpeg/FFprobe (en Codespaces: `sudo apt-get update && sudo apt-get install -y ffmpeg`). Copia los originales a un directorio **fuera del repo**. Genera dos variantes AAC para ahorrar almacenamiento:
```bash
python3 tools/import_music.py /ruta/a/musica /tmp/sonora-musica --r2 --qualities 96,128
```
Esto produce `music/`, `covers/`, `catalog.json`. Sube el contenido de `music/` a R2 conservando el prefijo `music/`. Copia `catalog.json` a `data/catalog.json` y, si son públicas/autorizadas, las portadas a una carpeta `covers/` en la raíz del sitio. Omite portadas o metadatos que no desees publicar. El catálogo no incluye contraseñas. Conserva los IDs para no perder referencias de playlists. Las variantes de 48/256 son opcionales; si faltan, la aplicación reproduce/descarga otra disponible e indica el bitrate real. Puedes eliminar las pistas demo de `assets/audio` cuando hayas reemplazado el catálogo; conserva las seis portadas demo precacheadas, o retíralas de `SHELL` en `service-worker.js`. Cambia `CACHE` a una versión nueva cuando cambies recursos precacheados.

Para probar archivos propios autorizados para publicación sin R2, omite `--r2` y copia `music/`, `covers/` y el catálogo al sitio. También puedes usar URLs HTTPS de audio con CORS para descargas.

## 4. Supabase (opcional)
1. Crea un proyecto y ejecuta `cloud/supabase.sql` en SQL Editor. Crea tu usuario de correo y contraseña en Authentication → Users. Para uso personal desactiva registros públicos.
2. En `js/config.js`, pon `supabaseUrl` y `supabaseKey` (publishable o anon **pública**, nunca service role/secret).
3. Inicia sesión en Sonora → Configuración. Usa Subir biblioteca/Restaurar biblioteca. La sincronización es manual por reemplazo explícito, sin merge automático. Las descargas siguen en cada dispositivo. Guarda una exportación antes de reemplazar.

## 5. Cloudflare R2 privado (opcional)
1. Crea un bucket privado `sonora-music`, sin acceso público; sube los archivos `music/...` generados. Consulta precios y cuotas antes de activar facturación.
2. Configura `cloud/wrangler.toml`: `APP_ORIGIN` debe ser el origen exacto (sin ruta), `SUPABASE_URL`, `SUPABASE_KEY` pública, y `OWNER_USER_ID` es el UUID de tu usuario Supabase. Nunca publiques credenciales privadas.
3. Desde la carpeta cloud, autentica Wrangler y configura un secreto aleatorio de 32 bytes o más:
```bash
cd cloud
npx wrangler login
npx wrangler secret put SIGNING_SECRET
npx wrangler deploy
```
4. Copia la URL HTTPS del Worker en `workerUrl` en `js/config.js`, publica los cambios, inicia sesión en Sonora y prueba streaming y descarga. El Worker verifica el usuario propietario mediante Supabase, emite URLs firmadas por una hora y admite solicitudes de rango. Cualquier persona con una URL firmada puede usarla mientras siga vigente; no la compartas. La reproducción puede necesitar reiniciarse si una URL expira en una pausa larga.
5. Revisa los logs del Worker. No se incluyen cuentas, buckets ni claves reales: debes crearlos. El código de nube está preparado, pero requiere pruebas con tu infraestructura real. Puedes alojar solo las variantes que necesites, sin duplicar archivos originales.

## 6. Limitaciones
- iOS/Safari puede bloquear la reproducción automática o el siguiente tema, suspender descargas al cerrar la app, limitar volumen programático, eliminar datos locales y restringir Media Session en segundo plano. Inicia la reproducción con un toque; conserva copias originales. No se promete descarga persistente indefinida. Service Worker requiere HTTPS/localhost.
- No hay DRM, ecualizador, crossfade, gapless garantizado ni letras sincronizadas en esta versión. Tampoco estadísticas visuales avanzadas ni sincronización de descargas. Los recuentos locales registran selecciones de reproducción.
- La demo no necesita configurar la nube; el catálogo estático se actualiza editando JSON y publicando. Las portadas y metadatos se guardan públicamente si usas GitHub Pages. Si deseas que incluso los metadatos sean privados, necesitarás un catálogo autenticado.
- Descargas de varias canciones se realizan en primer plano y secuencialmente; si falla alguna, puedes reintentar. Las canciones ya guardadas se conservan aunque borres una playlist, porque pueden pertenecer a otras.

## Referencias
- https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- https://developers.cloudflare.com/r2/api/workers/workers-api-usage/
- https://supabase.com/docs/guides/database/postgres/row-level-security


## 7. Importar música desde Sonora (botón +)
Para habilitar la nueva interfaz, despliega la versión actual de `cloud/worker.js` en tu Worker existente. Conserva el binding `MUSIC`, las variables de Supabase y el secreto `SIGNING_SECRET`. No habilites acceso público al bucket. El nuevo Worker añade `PUT /upload` y `GET /catalog`, ambos limitados al propietario autenticado.
Abre Sonora, inicia sesión, pulsa + y selecciona un MP3, M4A o WAV de hasta 25 MiB. Se lee la duración y, cuando están disponibles, las etiquetas MP3/M4A de título, artista y álbum. Puedes corregirlas antes de subir. La canción se registra en los metadatos del propio objeto R2 bajo `music/uploads/`; aparece automáticamente en el catálogo, sin editar JSON ni hacer otro commit. Las demos se conservan.
La subida mantiene el audio original; no convierte ni genera variantes AAC automáticamente, ni extrae portadas. La descarga offline de estas pistas usa el mismo archivo original. Para generar versiones de menor tamaño, sigue el procedimiento de FFmpeg de la sección 3. Los archivos subidos manualmente al bucket sin metadatos de Sonora no se incorporan automáticamente por este endpoint.
La primera prueba debe hacerse con una sesión válida y un archivo pequeño; el progreso de envío no implica confirmación hasta que R2 responde correctamente. Si la subida falla, conserva el modal y permite reintentar.
