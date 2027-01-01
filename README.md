# Nøise 4.5.5

- Verificación del contenido de cada bloque guardado en almacenamiento temporal.
- Las copias de MP3 dañadas ya no se reutilizan por tener el tamaño correcto.
- Diagnóstico diferenciado cuando el origen entrega datos inválidos o el almacenamiento los altera.

## Nøise 4.5.4

- Los MP3 largos admiten etiquetas ID3, APE y Lyrics3 sin confundirlas con tramas dañadas.
- La compresión por bloques conserva las tramas de audio y omite metadatos intercalados.
- Los errores de validación señalan la posición exacta del archivo.

## Nøise 4.5.3

- Los audios grandes se conservan en disco al completar la descarga.
- Compresión por bloques con ruta alternativa para Safari.
- Los fallos conservan su etapa y no reinician automáticamente la misma descarga.

## Nøise 4.5.2

- Los audios grandes pasan a compresión y subida sin esperar indefinidamente.
- Descarga por bloques con reanudación desde el almacenamiento temporal.
- Mejor compatibilidad de almacenamiento en Safari y errores de compresión visibles.

## Nøise 4.5.1

- Editor de puntos flotante: arrastra para ampliar y toca fuera para minimizar sin cerrar.
- Sincronización de mezclas entre clientes activos mediante comprobación de revisión cada 8 segundos.

## Nøise 4.5.0

- Nøise Connect: menú Transmitir con dispositivos realmente conectados de la cuenta.
- Relevo de sonido entre macOS, iOS y PWA conservando la canción, posición y cola.
- Requiere aplicar `cloud/noise-device-control.sql` (idempotente, compatible con clientes anteriores). Safari puede solicitar pulsar Reproducir al recibir una sesión.

## Nøise 4.4.0

- Guarda y recupera la cola de reproducción, incluido su orden aleatorio, entre web, iOS y macOS.
- Muestra a todos los participantes la cola del anfitrión en Nøise Share.
- Conserva la cola personal al escuchar en otro dispositivo o participar en Share.

## Nøise 4.3.3

- Corrige bloqueos al pausar y reanudar la reproducción en macOS y navegadores de escritorio.
- Recupera la canción en la misma posición si el audio se queda detenido, priorizando la copia descargada.
- Renueva los enlaces de streaming caducados al reanudar.

## Nøise 4.3.2

- La descarga automática de playlists se activa únicamente en cada dispositivo.
- Los checks antiguos sincronizados ya no activan descargas; vuelve a elegir las playlists que quieras descargar.
- Las descargas automáticas se reanudan solo si continúa activo el check local.

## Nøise 4.3.1

- El Wrapped anual oficial debutará el 1 de diciembre de 2027; no aparece públicamente en 2026.
- Prueba exclusiva del administrador del 25 al 31 de diciembre de 2026 con escuchas reales del ciclo 2027; se desactiva automáticamente.

## Nøise 4.3.0

- Wrapped anual del 1 al 31 de diciembre: 20 historias animadas y acceso propio en ambos diseños de Inicio.
- Capsule anual y mensual con hasta 50 canciones; el mensual permanece en el carrusel.
- Ciclo diciembre–noviembre y limpieza del ciclo anterior cada 2 de enero; estadísticas por mes en R2 e IndexedDB.
- Pruebas de administrador: Mostrar wrapped anual y previsualizar el ciclo en curso.

**Wrapped anual:** fechas de publicación y limpieza según America/Mexico_City. El ciclo termina el 30 de noviembre; diciembre alimenta el Wrapped mensual y el ciclo siguiente. El Worker migra los objetos antiguos de R2 sin duplicar reproducciones y sincroniza por meses; el dispositivo conserva las estadísticas en IndexedDB. El cron de limpieza es `0 6 2-7 1 *` (UTC; inicio el 2 de enero, reintentos hasta el 7). Las playlists guardadas no se borran. No se inventan escuchas previas al primer registro.

## Nøise 4.2.15

- Las 12 historias del Wrapped caben en una fila; tarjetas y resúmenes se adaptan al tamaño de pantalla y texto.
- Modales con títulos y nombres largos sin desbordamiento horizontal.
- Letras adaptadas al espacio de lectura y controles de Cola, Letras y Nøise Share del mismo tamaño.

## Nøise 4.2.14

- Wrapped mensual sin marco interior: el color y el gráfico ocupan toda la tarjeta en ambos diseños de Inicio.

## Nøise 4.2.13

- Wrapped mensual disponible desde siete días antes de fin de mes en ambos diseños de Inicio; conserva el acceso con recomendaciones ocultas y se actualiza al cambiar de fecha o volver a la app, también sin conexión.

## Nøise 4.2.12

- Mezclas con marcas de entrada y salida en toda la canción y controles de tiempo exactos. Las mezclas consecutivas respetan al menos cinco segundos desde la entrada y el final de la transición anterior, incluida la recuperación de velocidad. En iOS se prepara el siguiente PCM anticipadamente sin iniciar dos mezclas simultáneas.

## Nøise 4.2.11

- La reproducción local no espera la confirmación de control remoto. Los enlaces de audio se reintentan ante fallos transitorios. La cola automática avanza a canciones descargadas ante una conexión degradada, sin alterar la lista.

## Nøise 4.2.10

- Mezclas iOS: transporte PCM continuo de la canción entrante, sin entrega tardía al elemento nativo; las mezclas siguientes conservan el reloj de audio y la referencia PCM. El único elemento nativo usa una pista local silenciosa para publicar los controles de reproducción. El PCM se conserva con presupuesto de memoria y se libera al cambiar de pista.

## Nøise 4.2.9

- Media Session actualiza la carátula cuando está lista, al reconectar y al renovar su enlace. Se reparan portadas faltantes de canciones descargadas sin volver a descargar el audio.
- Las mezclas de iOS buscan una entrega nativa temprana, estable y por muestras; ante una entrega fallida, se busca la posición correcta con el canal nativo pausado.
- Animación de mezcla con carátulas completas de proporciones independientes, adaptación a diseños Anterior, Nuevo e Híbrido y haces de luz alrededor de las portadas.

## Nøise 4.2.8

- Chat compacto: acciones circulares en la cabecera, mensajes y tarjetas musicales sin burbuja exterior, compositor adaptable al teclado y cierre del reproductor al compartir una canción por chat.

## Nøise 4.2.7

- Al entrar en la ficha de un artista, cualquier miembro puede descargar su foto de Deezer y publicarla en R2. Se recuperan intentos fallidos y se mantienen la comprobación diaria y los reemplazos manuales. Actualiza el Worker (`artistPhotoVersion:12`).

## Nøise 4.2.6

- En Tienda, sin Client ID de Spotify, los enlaces pegados se envían completos al bot de Telegram, sin consultar Spotify ni preparar playlists. Se conserva la cola y el tratamiento de las respuestas del bot.

## Nøise 4.2.5

- Búsqueda de portadas y fotos exclusivamente en Deezer. Administradores y moderadores pueden publicar y reemplazar imágenes; solo el propietario cambia nombres de álbumes. Actualiza el Worker (`artworkEditVersion:1`).

## Nøise 4.2.4

- Chat estable con seguimiento al final, historial al reconectar, borradores en memoria y recuperación de errores. No requiere cambios en R2 ni Supabase.

## Nøise 4.2.3

- Las playlists son privadas por defecto. Publícalas desde los tres puntos para mostrarlas a otros miembros de Nøise, o vuelve a hacerlas privadas para revocar los enlaces vivos. Las copias históricas ya compartidas no son revocables.
- Nøise Blend se inicia exclusivamente desde el chat; el remitente envía una invitación y el destinatario puede aceptarla o rechazarla en el chat; solo al aceptar se genera una selección privada de hasta 30 canciones, sin publicar sus historiales. Cada participante puede abrir su propia copia en su biblioteca.
- Instalaciones propias: ejecutar en orden `cloud/playlist-privacy-blend.sql`, `cloud/playlist-blend-r2-adn.sql` y `cloud/playlist-blend-invitations.sql` después de las migraciones sociales y de artwork. Las estadísticas e imágenes permanecen en R2.

## Nøise 4.1.1

- Ajustes funcionales por secciones, Artifacts y selector Español/English; Búsqueda renovada e Inicio nuevo opcional, apagado por defecto.
- Notificaciones desde Inicio con mensajes agrupados, likes de solo lectura y aprobaciones separadas; Worker actualizado para validar permisos de subida.
- Universe ajustado al teclado móvil y progreso oculto al completar; instalación de Nøise K sin inicializar inferencia durante la descarga.

## Nøise 3.36.0

- En Apariencia > Diseños, el estilo de carátula permite elegir Anterior, Nuevo o Híbrido. Híbrido vuelve al estilo anterior cuando no se reproduce una portada animada.

- Letras integradas en el reproductor inmersivo móvil: portada compacta, sincronización de palabras y ondas detrás del título. Restauración opcional del diseño anterior en Ajustes > Apariencia > Diseños.
- Degradado superior extendido y transición continua hacia el negro inferior.

- Previews públicas de Deezer desde las portadas de canciones externas en búsqueda global, álbumes y playlists: audio independiente y toast con progreso real. No se añaden a la cola ni a la biblioteca.
- Las canciones que están reproduciéndose tienen una carátula oscurecida con el logo animado de Nøise, sin alterar la portada del reproductor principal.

- Las nuevas subidas manuales y de Tienda de un moderador activo se almacenan en R2 como visibles, sin pasar por aprobación, independientemente del permiso para aprobar a otros. Se mantienen las restricciones de los moderadores sobre reemplazo de audio y los demás permisos.
- Las solicitudes ya pendientes conservan su revisión. Actualizar el Worker de Cloudflare conservando sus secretos y bindings. El rol se valida en Supabase antes de cada subida.

## Nøise 3.33.0

- Cabecera inmersiva de playlists externas, respetando el diseño anterior de Apariencia.
- Importación de todas las canciones faltantes con una sola nube: consulta paginada, deduplicación, cola persistente y progreso; no crea una copia personal de la playlist.
- Si el proveedor no permite consultar todas las páginas, no se encola una importación incompleta.

## Nøise 3.32.2

- Nube de descarga en canciones externas de búsqueda global y playlists externas: permite encolar desde el resultado, sin abrir álbum.
- Reutiliza la cola persistente, el indicador de progreso y la detección de canciones existentes o pendientes de aprobación de Tienda.

## Nøise 3.32.1

- Interruptor temporal de búsqueda global directa junto a la X de Buscar, visible con Tienda integrada y sesión. Al apagarlo vuelve la búsqueda normal y su confirmación.
- Logo del proveedor efectivo y búsqueda con espera breve, cancelación de consultas antiguas y respeto a los límites de Spotify.
- La búsqueda vuelve al modo local cuando no hay conexión; no modifica biblioteca ni descargas.

## Nøise 3.32.0

- Búsqueda global opcional en Buscar cuando no hay coincidencias y Tienda integrada está activa. Consulta canciones, artistas, álbumes y playlists según el proveedor; no importa nada automáticamente.
- Almacenamiento de invitado se oculta con sesión, incluso al regresar a una ruta antigua.
- Para playlists de Deezer, vuelve a desplegar el Worker de catálogo actualizado (permite búsqueda y lectura de playlists). Las demás categorías usan las rutas ya existentes.

## Nøise 3.31.0

- Sin sesión, abre Almacenamiento desde Biblioteca o Ajustes y elige una carpeta o varios audios.
- Busca y reproduce archivos del dispositivo sin subirlos ni guardarlos en Nøise.
- Al recargar la aplicación, elige de nuevo los archivos. Desvincular conserva los originales en el dispositivo.

## Nøise 3.30.11

- La pantalla de carga vuelve a usar el fondo del tema y el logo en el color de acento. El icono de la página sigue en blanco y negro.

## Nøise 3.30.10

- Solo al entrar al artista se revisa su foto, como máximo una vez al día. Si falta, se busca en Deezer.

## Nøise 3.30.9

- Fotos de artistas sincronizadas con R2 y revisión automática de Deezer cada 24 horas al entrar.
- Nuevo icono blanco con ondas negras, sin marco.
- Ajuste de altura al abrir Nøise en iPhone para cubrir el borde inferior.

## Nøise 3.30.8

- Las fotos de artistas guardadas en R2 se muestran en otros dispositivos.
- Al abrir un artista sin foto, Nøise busca y guarda su retrato de Deezer automáticamente.

## Nøise 3.30.7

- Degradado superior más tenue y reproductor inmersivo hasta el borde inferior en iPhone.

## Nøise 3.30.6

- Degradado más tenue detrás de la barra de estado del iPhone.

## Nøise 3.30.5

- En la app instalada en iPhone, los fondos y las portadas se extienden detrás de la barra de estado. Los controles mantienen el margen de seguridad.

## Nøise 3.30.4

- Nuevo diseño de playlists propias y compartidas: cabecera inmersiva con mosaico de hasta cuatro portadas, degradado, identidad y acciones existentes. Si hay una portada personalizada, se conserva.
- Opción independiente para recuperar el diseño anterior desde Apariencia > Diseños.

## Nøise 3.30.3

- En el reproductor inmersivo, Nøise Connections se abre pulsando el planeta junto al progreso de Tienda (si está activo) y Favorito. Respeta la preferencia de Connections y las restricciones de los modos especiales. El gesto de mantener presionada la carátula queda reservado al diseño anterior.

## Nøise 3.30.2

- El reproductor inmersivo conserva la misma geometría de carátula durante el modo compacto; usa el umbral discreto existente y evita escalados FLIP y transiciones de transporte al cruzarlo. Los diseños anteriores conservan su comportamiento.
- Nøise EQ, K y las conversiones se alinean a la derecha de la misma fila que los marcadores. El menú de conversiones se abre hacia abajo.

## Nøise 3.30.1

- Fix del reproductor inmersivo: el contenedor de carátula tenía altura intrínseca cero en WebKit porque sus capas de imagen y video son absolutas. Ahora tiene una altura explícita basada en la fila real de carátula y las extensiones superior e inferior; conserva el fade de la portada animada y el degradado continuo detrás del título.

## Nøise 3.30.0

- Inicio registra el contexto real de escucha localmente por cuenta y agrupa Recientes en álbumes o playlists; al tocar la colección abre su vista sin modificar la reproducción. Las escuchas anteriores sin origen conocido conservan su canción.
- Reproductor móvil inmersivo, cabeceras de álbum y artista con imagen de fondo y degradado, manteniendo los modos especiales y los controles existentes.
- Apariencia divide los ajustes en General, Diseños, Animaciones y Reproducción, y permite recuperar cada uno de los tres diseños anteriores.
- Una sola portada animada visible a la vez: reproductor, modo carro o álbum; se mantiene el fade, la caché privada y la prioridad del audio.

## Nøise 3.29.3

- Menú de tres puntos unificado para playlists propias en todas las superficies: título, duración, fijar/desfijar, compartir mediante el código y enlace existentes, eliminar, portada, nombre, descripción y guardar. El control de portada abre un submenú con eliminar y seleccionar archivo. Las playlists compartidas conservan sus propios controles.
- Portadas animadas: entrada con fade de 320 ms sobre la carátula estática, variantes AVC de mayor resolución (hasta 720 px y 6 MiB por vídeo) y revalidación local diaria al abrir el reproductor. La versión se identifica mediante el hash de URL y manifiesto HLS. No se descargan fragmentos si la versión es igual; una consulta fallida conserva la animación anterior.

- Portadas animadas activadas por defecto para configuraciones nuevas o sin preferencia guardada. Se mantiene cualquier elección anterior. Etiqueta BETA compacta junto al título.

- Portadas animadas privadas por cuenta y dispositivo; la biblioteca, las portadas originales y las demás pantallas no cambian. Durante cada cambio de canción se muestra la carátula estática y se libera el decodificador del vídeo hasta que termina el giro o la mezcla. La animación vuelve desde IndexedDB al terminar. Las entradas BETA anteriores sin cuenta no se reutilizan para evitar compartirlas entre usuarios.

- Portadas animadas BETA (Ajustes > Apariencia, activadas de forma predeterminada): integración con [Apple Music Animated Artworks de m8tec](https://github.com/m8tec/apple-music-animated-artworks), API pública de terceros que recibe artista y álbum y mantiene un historial público de consultas. No es un servicio oficial de Apple.
- Solo en el reproductor principal visible, con cancelación al cerrarlo o cambiar de álbum. Se aceptan variantes HLS públicas de vídeo AVC/fMP4 sin audio ni cifrado, hasta 6 MiB y 45 s; sin conversiones, sin guardar en R2 y sin modificar la reproducción. Si no hay coincidencia exacta o el formato no es compatible, se conserva la portada estática.
- IndexedDB local independiente, máximo 64 MiB y 160 entradas, con revisión diaria de versiones para animaciones guardadas y caducidad de 2 días para búsquedas sin resultado; las animaciones se conservan hasta alcanzar el límite de caché. Las portadas guardadas también se pueden mostrar offline. Respeta el ahorro de datos y las preferencias de movimiento.

- Los audios de Tienda superiores a 12 MiB, mayores de 8 minutos o de duración desconocida se descargan individualmente en OPFS (bloques de 512 KiB, puntos de control de 8 MiB). Los archivos confirmados se eliminan del caché temporal.
- Los MP3 largos compatibles se reutilizan o comprimen por bloques con WebCodecs y LAME; los navegadores sin decodificación incremental no intentan cargar todo el PCM. M4A y WAV largos requieren conversión previa.
- Actualiza el Worker con largeUploadVersion 1 (compatible con sonora-upload-v10): admite MP3 de hasta 90 MiB en una solicitud de longitud conocida y conserva las aprobaciones y ediciones de metadatos mediante streams. Los audios pequeños conservan el flujo anterior.

- Connections: retratos más grandes, halos de color por artista y transición continua del centro, conservando al artista anterior en el lado opuesto.
- Los candidatos de Connections deben tener al artista elegido como principal; las colaboraciones siguen aportando evidencia de afinidad.

- Connections: mapa espacial neutro con retratos de artistas, tres niveles, líneas curvas, pantalla completa y tooltip descartable.
- Seis ajustes locales persistentes para densidad, separación, flotación, ondas y líneas. Spectrum sin color de acento.

- Spectrum de cinco géneros en radar pentagonal con escala porcentual.
- Connections sigue la canción actual, con ondas de audio, nodos flotantes, desplazamiento del mapa y selección musical en dos toques.

- Spectrum de géneros y Connections en Pruebas del administrador, con cálculos locales.
- Distintivo BETA en Moments, Flow y DJ.

- Nøise DNA: árbol de créditos por canción, generación manual y caché local.
- Sugerencias de playlists por afinidad, tres por página, con incorporación al final.
- DJ reutiliza los criterios musicales y acústicos de reproducción automática.

- Las playlists restringidas por Spotify muestran un estado claro y permiten cancelar o sustituir la consulta sin borrar otras tareas.

- Cola de reproducción: montaje de filas por bloques pequeños, carátulas actuales y sin animaciones de entrada.

- Reproducción automática con afinidad musical anclada, géneros específicos y metadatos acústicos disponibles.
- Otros álbumes del artista al final de cada álbum, del más reciente al más antiguo.

- Búsqueda por palabras en título, artistas, álbum, género y etiquetas; ignora signos y acentos, acepta cualquier orden y tolera errores de escritura cuando no hay coincidencias directas.
- Índice de campos reutilizado por generación de catálogo, caché acotada y búsqueda local compatible con descargas.

- Likes y playlists comparten la detección de canciones existentes; la lectura de items no depende de permisos de metadatos y muestra el conteo antes de segmentar.

- Envío de playlists independiente de la disponibilidad del importador; estado y reanudación visibles en Descargas.
- Recuperación por el ID del mensaje de Telegram y alternativa explícita si Spotify impide consultar una playlist.

- Descargas por enlace original hasta 999 canciones nuevas y recuperación de tandas por referencia de Telegram.
- DJ conserva la intención inicial, utiliza el año como límite inferior y amplía resultados cuando hay cinco coincidencias o menos.

- Nøise Data cerrado por defecto en artista y reproductor; la lectura de caché ocurre al desplegar, sin generar consultas de IA automáticamente. La descripción aparece con la animación del DJ y un skeleton durante la espera.
- En OLED, solo la paleta dinámica conserva el tono y saturación de la portada, corrigiendo el contraste sin alterar los demás modos.

- Caché local de fotos JPEG de perfil por cuenta y referencia, con limpieza de referencias obsoletas de amigos. La etiqueta E consulta el catálogo actual incluso para las colas recuperadas.

- Popularidad por canción como afinidad secundaria, etiqueta E de contenido explícito, menú lateral mediante foto de perfil con contador de mensajes no leídos. Tutorial único tras la actualización; se desactiva el gesto de apertura lateral.

- Flow utiliza intensidad real, relaciones de álbum y colaboraciones sin inventar metadatos. Visor de álbum exclusivo para administradores. DJ añade `year` (año exacto o cadena vacía), con filtrado local y protocolo compatible con clientes antiguos.

- Sin internet o en modo sin conexión, el índice de recomendaciones, sus semillas y las relaciones de playlists se restringen a descargas confirmadas. Al reconectar vuelve a utilizar el catálogo completo. Se conserva el motor de audio y la afinación existente.

- Importación manual y Tienda comparten el analizador de álbumes y el índice R2 existente. Si falla temporalmente Deezer, se conserva una referencia pequeña y se vuelve a intentar en los vaciados de la cola de metadatos. Las coincidencias confirmadas contienen `read: 1` y todos los metadatos disponibles de álbum y canción; las pistas sin coincidencia quedan disponibles para el analizador.

- Límite estricto de cuatro canciones automáticas pendientes por artista, también al recuperar la cola; no modifica playlists, canciones añadidas manualmente, Flow ni DJ. La cola puede tener menos de 16 recomendaciones si no hay suficientes artistas compatibles.

- Recuperación de respuestas faltantes en Telegram con relectura del historial de la consulta, contador de audios y errores, y reintentos espaciados.
- Radio automática: diversidad de artistas en una ventana de 16 canciones, manteniendo la afinidad de la cola completa.

- Las tareas de Tienda conservan solo referencias de Telegram, subidas confirmadas y estado de pausa; se vuelven a descargar los audios pendientes. Los archivos manuales se seleccionan de nuevo si el navegador se cierra. La limpieza elimina exclusivamente las antiguas copias temporales y no toca las descargas de biblioteca.

- Recuperación segura de archivos pendientes de lectura, reanudación de Tienda y propagación de intensidad al grafo.

- Importaciones: originales manuales en IndexedDB, recuperación por cuenta, pausa y reanudación; Tienda recupera la consulta de Telegram y reutiliza artefactos disponibles.
- El índice de R2 conserva metadatos disponibles de Deezer y `read: 1` en coincidencias confirmadas. Actualizar `cloud/worker.js` para habilitar el índice ampliado.
- Álbumes por año descendente y etiquetas de año/género; afinidad de intensidad cuando existe un valor medido.

- Nøise Share y Party conservan la membresía y votos del invitado mientras la sala del anfitrión siga vigente. Recuperación del audio en curso con gesto si iOS lo requiere. Cierre del anfitrión por keepalive o caducidad de 90 segundos. Migración: `supabase/noise-share-reconnect.sql`.

- Radio automática: mantiene hasta 16 recomendaciones pendientes y añade solo las que faltan conforme avanza. Afinidad por todos los artistas y géneros de la cola retenida, sin reiniciar por la última pista. Flow y DJ mantienen sus políticas independientes.

- Modo carro: controles de aleatorio y repetición a los lados de la barra durante reproducción normal; icono DJ exclusivo de la reproducción DJ. Sin cambios al motor de audio.

- Corregido el selector de los botones de reproducción: `updatePlayer` recorre todos los botones con `$$` (querySelectorAll), no un solo elemento devuelto por `$`. Evita el TypeError durante la apertura sin modificar el motor de audio.

- Reversión íntegra de la prueba AudioBufferSourceNode (3.24.6 y 3.24.7) por regresión de reproducción. Se restaura el código y el caché de aplicación de 3.24.5, con un nuevo número de versión para la actualización de la PWA.

- Revertidos íntegramente los cambios de transporte, barra y karaoke de 3.24.4 por una regresión de Media Session. Se conserva el comportamiento anterior y el crossfade sin cambios.

- Control de play/pausa resistente a órdenes pendientes; la barra conserva el destino del salto hasta la confirmación del audio.
- El karaoke espera a que termine el desplazamiento. En iOS, las ondas no activan Web Audio por sí solas si no se usan efectos, para evitar un problema conocido de WebKit con muestras atrasadas.
- Crossfade y su superposición conservados sin cambios. Pendiente validar el audio real en iOS.

- Identidad de reproducción persistente por instalación, migrada desde la sesión anterior cuando está disponible. Cerrar y reabrir la PWA no crea un dispositivo fantasma.
- Liberación de prioridad al cerrar el documento mediante keepalive, con protección ante solicitudes tardías; la reproducción en segundo plano no se libera al ocultar la app.
- Aislamiento de pestañas simultáneas mediante Web Locks cuando están disponibles.

- Chip de reproducción remota y confirmación para escuchar en el dispositivo actual, conservando canción y posición cuando están disponibles.
- Transferencia atómica de prioridad y cancelación del audio anterior mediante Realtime; caducidad de sesiones pausadas tras 20 segundos y activas sin renovación tras 90 segundos. Renovación activa cada 30 segundos.

- Cerrar sesión solo revoca el dispositivo actual, sin invalidar otras sesiones.
- Recuperación de sesión caducada sin borrar biblioteca ni descargas; renovación de tokens concurrentes deduplicada y errores definitivos sin reintentos.

- Tienda: los enlaces de playlists reutilizan el importador existente, omiten duplicados y crean tandas temporales de hasta 999 canciones.
- Recuperación de portadas personales y avatares con caché y reintentos según visibilidad.
- Control remoto entre dispositivos de una misma cuenta: prioridad del reproductor activo y señalización Realtime en el canal existente. Migración: `cloud/noise-device-control.sql`.

- Nøise Party: convierte una sesión Share en una sala de propuestas y votaciones en tiempo real.
- Una propuesta reemplazable y un voto por participante por ronda; cierre 20 segundos antes del final, ganador a continuación, empate por propuesta más antigua. Sin votos se conserva la cola.
- Cinta horizontal con portadas y avatares, panel expandible hasta un cuarto de pantalla. Reutiliza la conexión y señales existentes de Share.
- Backend: `supabase/noise-party-realtime.sql` (migración aplicada a Supabase).

- Rework completo del motor de recomendaciones: un índice musical compartido y tres políticas independientes para Flow, radio automática y DJ.
- Flow respeta gustos y transiciones de género; radio automática respeta estilos y artistas similares; DJ utiliza colaboraciones reales, álbumes y la intención original.
- Índice reutilizable, selección acotada y pruebas de regresión para catálogos de 4,000 canciones. [Documentación técnica](docs/recommendation-engine.md).

- Nøise DJ sustituye Intensidad por Libertad en nodo (65% predeterminado). Explora colaboradores, artistas relacionados y géneros específicos; las peticiones exclusivas conservan sus límites.
- La IA puede sugerir artistas relacionados en peticiones de similitud sin nuevas llamadas al proveedor. Flow y reproducción automática conservan su afinación.

- Cola de reproducción con carga de una sola fila cada 190 ms y fade de 160 ms; espera a que termine la apertura de la ventana y pausa durante los gestos.
- Conserva filas existentes, limita la página a 24 canciones y cancela la carga pendiente al cerrar. La cola de audio completa permanece intacta.

- Reproducción automática regenera las recomendaciones al aplicar ajustes o abrir la cola pausada, sin iniciar el audio.
- Los controles flexibles admiten todo el catálogo disponible; la afinación intermedia prioriza coincidencias reales y los valores altos conservan filtros estrictos.
- Nuevo perfil predeterminado: similitud artística 60%, género 65%, continuidad 70%, variedad 65%, descubrimiento 40%.

- Similitud de género independiente de la similitud artística en reproducción automática (60% predeterminado).
- Cola con inserción progresiva de cuatro filas cada 40 ms y fade suave; las canciones ya montadas conservan sus elementos.
- Eliminación por deslizamiento con seguimiento táctil nativo, bloqueo de eje y umbrales de Biblioteca y Búsqueda.

- Al agotar la cola de reproducción automática, vuelve a buscar coincidencias tomando como referencia la última canción, sin repetir canciones de la cola retenida ni relajar la afinación.

- Radio automática con similitud artística estricta: prioriza el artista original y estilos específicos compatibles, sin usar etiquetas genéricas para mezclar artistas.
- La selección de canciones individuales conserva una cola original de una canción y vuelve a admitir reproducción automática.

- Las canciones seleccionadas individualmente en Inicio, Búsqueda y otras vistas sin una colección definida se reproducen solas, sin rellenar la cola automáticamente.

- Similitud artística sustituye Intensidad únicamente en reproducción automática; usa el grafo de artistas y perfiles de género del catálogo.

- Configuración independiente de reproducción automática en Audio y reproducción: intensidad, continuidad, variedad y descubrimiento. Ancla musical persistente y sin relleno ajeno a la afinación.

- Reintentos acotados para Nøise Data y manejo de HTTP 503, Retry-After y respuestas inválidas en el relay de IA.

- Revertido el parche de posición y karaoke de 3.21.44. Se conserva el comportamiento del reproductor de 3.21.43 y su crossfade.

- DJ híbrido valida la intención musical y no rellena con géneros ajenos. Offline ante cuota o tres fallos de conexión, reintento al recuperar disponibilidad. Crossfade con superposición restaurada.

- DJ con control de consulta, historial reiniciable y reproducción posterior a la apertura del player. Modo infinito en Afinar sesión, Nøise Stats y Tienda en Ajustes.

- Optimización de memoria del DJ, liberación de grafos inactivos, animaciones más ligeras en iOS y protección de memoria en crossfade.

- Ajuste de la afinación del DJ: objetivos ponderados, colecciones cortas cuando hay pocas coincidencias y conservación de cola si no hay resultados. No en Ask solo cierra la pregunta.

- La Tienda conecta Spotify en una pestaña independiente, sin redirección de la ventana principal.

- Corrección de los tooltips y animaciones del DJ; Inicio personalizado se encuentra en Apariencia.

- Ajuste del agarrador lateral y protección contra reconexiones repetidas.

### Novedades de 3.21.35
- Inicio configurable, perfil con credenciales, Moments tras aprendizaje y afinación estricta del DJ. Conexiones de Tienda corregidas.

### Novedades de 3.21.34
- Tienda accesible para colaboradores; configuración independiente de Telegram y Spotify. Moments utiliza estadísticas diarias y aprende franjas de seis horas localmente sin consultas nuevas.

### Novedades de 3.21.33
- Restaurada la reproducción y los tooltips de texto anteriores a la síntesis de voz; se conserva `ask` con confirmación Sí/No. Sin Kokoro ni esperas de voz.

### Novedades de 3.21.28
- Ajustes del DJ estables al renderizar y con teclado abierto; redescubrimiento toma en cuenta las escuchas anteriores a hoy.

### Novedades de 3.21.27
- DJ proactivo con comentarios locales ocasionales y control de activación.
- Afinar sesión: intensidad estimada por metadatos/género, continuidad, variedad y descubrimiento; ajuste de próximas canciones sin interrumpir el audio ni consultar IA.

### Novedades de 3.21.26
- Comandos DJ específicos; campo vacío para peticiones musicales normales y selección por nodos. Compatibilidad con clientes anteriores.
- Reproductor DJ con los efectos visuales reactivos de Flow y encabezado Nøise Inteligence.

### Novedades de 3.21.25
- Sesión DJ persistente por cuenta y despliegue, con los diez últimos intercambios, intención y continuidad de cola. Recuperación local sin consultas remotas.

### Novedades de 3.21.24
- Corrección de importación que impedía el arranque en 3.21.22–23.
- Lecturas locales paralelas y acotadas; recuperación sin red y aviso recuperable en caso de error de inicio.

### Novedades de 3.21.23
- Se evita sobrescribir el estado local si su lectura inicial falla; la validación de configuración continúa siendo independiente del navegador.

### Novedades de 3.21.22
- Respaldo de configuración, sesión y cola en IndexedDB; restauración sin consultar la red.
- Un cierre de sesión explícito invalida el respaldo. Las lecturas de catálogo no eliminan favoritos, descargas ni playlists.

### Novedades de 3.21.21
- Animación del icono DJ sincronizada con la aparición del texto en los reproductores.

### Novedades de 3.21.20
- Tooltip de API Key en los botones de generación de descripciones.
- Mensaje animado de configuración en DJ con enlace directo a Servicios > IA.

### Novedades de 3.21.19
- Comandos DJ: top musical, semana, mes, artistas, géneros, favoritos, recientes, redescubrimientos, descubrimientos, mezcla y similares a la pista actual. Selección local; interpretación híbrida solo si es necesaria.
- Slider de reproducción con previsualización y salto al soltar; corrección de registros repetidos de Media Session.

### Novedades de 3.21.18
- Flow intercala oportunidades de descubrimiento aproximadamente cada cuatro canciones, solo cuando existen pistas no escuchadas de géneros compatibles.
- Selección local ponderada, sin llamadas a IA ni cambios de almacenamiento.

### Novedades de 3.21.17
- Notificaciones del dispositivo para mensajes entrantes mediante el canal Realtime existente, sin consultas adicionales.
- Interruptor Recibir mensajes en Ajustes > Notificaciones; los avisos abren la conversación. Sin Web Push remoto.

### Novedades de 3.21.16
- Mensajes con compositor ajustado al teclado móvil y sin controles inferiores mientras se escribe.
- Flow manual y automático enlazan géneros en cada transición y en el límite de cada tanda.

### Novedades de 3.21.15
- Glow suave y ondas del DJ reactivas al audio real.
- El teclado móvil ajusta el chat y oculta temporalmente las pestañas y el minireproductor.

### Novedades de 3.21.14
- Wrapped mensual con género principal, ondas y ranking animado.
- Descripciones completas de Nøise Data con regeneración manual.
- Botón DJ en modo carro y Nøise Share deshabilitado durante DJ.

### Novedades de 3.21.13
- Flow y continuación automática seleccionan por nodos, géneros, favoritos e historial local.
- Estadísticas por género con el mismo JSON privado, sincronización y contadores existentes.
- Sin llamadas adicionales a IA.

### Novedades de 3.21.12
- El reproductor se abre al iniciar la selección de cada nueva petición del DJ.
- Texto nítido sin desenfoque durante y después de la aparición progresiva, tanto en el chat como en el tooltip.

### Novedades de 3.21.11
- Texto del DJ con aparición gradual y desvanecimiento suave.
- Tooltip anclado al botón de IA, visible hasta cinco segundos después de terminar el texto.
- Mensajes de ampliación de cola naturales, sin consultas adicionales de IA.

### Novedades de 3.21.10
- El DJ conserva la conversación y el contexto musical entre peticiones nuevas.
- Una nueva petición reemplaza la cola al completar la selección, sin cerrar la sesión ni añadir canciones de la cola anterior.
- Se cancela únicamente el trabajo sustituido; el modo perpetuo continúa con la nueva temática.

### Novedades de 3.21.9
- Prompt de inicialización obligatorio para el DJ con ejemplo JSON exacto.
- Gemini y ChatGPT usan un esquema cerrado; validación de los cuatro campos antes de armar colecciones.
- Se rechazan respuestas incompletas o mal formadas sin enviar el catálogo ni agregar consultas cuando la respuesta es válida.

### Novedades de 3.21.8
- Dev Tooltips opcional en Servicios > IA, desactivado de forma predeterminada.
- Pulsa una respuesta híbrida para ver JSON, tiempos reales y rutas de afinidad con pesos de nodos.
- Diagnósticos locales por colección, sin nuevas consultas a IA ni transmisión de datos.

### Novedades de 3.21.7
- DJ híbrido muestra una respuesta natural generada por IA en el mismo JSON de intención.
- Grafo musical prioriza artista y género explícitos, refuerza relaciones verificadas entre géneros y diversifica las colecciones.
- El DJ evalúa los candidatos locales una sola vez por colección, sin enviar canciones ni aumentar el número de consultas IA.

### Novedades de 3.21.6
- DJ y Flow utilizan todos los géneros del índice central, no solo el primero.
- Los nodos del DJ priorizan géneros solicitados por el usuario o interpretados por IA y actualizan su grafo cuando cambia el catálogo.
- Nuevo filtro Géneros en Buscar, resultados por nombre y acceso a sus colecciones.

### Novedades de 3.21.5
- Géneros unificados en el índice de R2: sincronización y nuevas subidas utilizan el mismo archivo.
- Subidas manuales y masivas publican por lotes con cola local recuperable; sin duplicar metadatos en el audio.
- Aprobaciones y eliminaciones mantienen el índice coherente; actualizaciones simultáneas se fusionan sin sobrescribir otras canciones.

### Novedades de 3.21.4
- Elimina las autorizaciones de Spotify destinadas a sincronizar géneros; conserva importación de playlists.
- Las subidas manuales y masivas de la tienda consultan géneros de Deezer y los guardan junto al audio.
- Caché por álbum y consultas compartidas, con máximo tres búsquedas en paralelo; si Deezer falla no bloquea las subidas.

### Novedades de 3.21.3
- Sincronización de géneros mediante la API pública de Deezer, sin conectar Spotify.
- Conserva géneros verificados de la tarea previa y retoma los pendientes por álbum.
- Reanudación automática al vencer límites temporales, con cuenta regresiva y pausa manual.

### Novedades de 3.21.2
- Sincronización Spotify agrupada por álbum y artista, hasta tres álbumes en paralelo.
- Caché de géneros por artista y verificación de pistas del álbum; sencillos sin álbum se buscan individualmente.
- Pausa compartida y menor concurrencia ante límites de Spotify; conserva progreso y publicación única en R2.

### Novedades de 3.21.1
- Sincronización de géneros exclusivamente con Spotify; elimina la consulta alternativa a iTunes.
- Si falta el género, verifica filtros de género de Spotify contra la misma canción y reutiliza pistas de artistas.
- El índice de R2 solo acepta nuevas entradas de Spotify; reinicia tareas temporales anteriores incompatibles.

### Novedades de 3.21.0
- Sincronización de géneros desde Álbumes, exclusiva del administrador.
- Busca título y artista en Spotify, con respaldo de iTunes; progreso y pausa recuperables.
- Publica un único índice en R2 y muestra las canciones afectadas, sin reescribir audios.
- Corrige el actualizador deshabilitado por un changelog demasiado largo.

### Novedades de 3.20.0
- Biblioteca → Géneros: colecciones virtualizadas, reproducción y descarga por género.
- El Worker adjunta únicamente el índice completo `music/metadata/genres-v1.json` a la primera página del catálogo; el cliente integra los géneros por ID y los conserva en la caché existente. Sin índice, la sección muestra el estado vacío, sin clasificaciones inventadas.


### Novedades de 3.19.1
- DJ híbrido recibe JSON validado sin streaming; Gemini usa Flash-Lite con razonamiento mínimo.
- Reintentos continuos cancelables con espera progresiva y respeto al límite del proveedor.
- Se muestran errores de credenciales o configuración en vez de generar colecciones locales silenciosamente.

### Novedades de 3.19.0
- DJ híbrido: una interpretación JSON de la petición, sin transmitir el catálogo ni el historial.
- Colecciones y modo perpetuo completamente locales; máximo dos intentos de IA por petición.
- Ajustes > Servicios > IA > Usar IA para DJ, desactivado por defecto.
- El grafo utiliza artistas y álbumes sugeridos y admite géneros cuando estén disponibles.

### Novedades de 3.18.0
- Nøise DJ activa automáticamente un recomendador local por nodos si la IA no está disponible o no está configurada.
- Grafo musical con canciones, artistas, colaboraciones, géneros, álbumes y playlists; afinidad ponderada y diversidad.
- El modo perpetuo conserva su catálogo y exclusiones incluso en modo local, y recupera el proveedor en una colección posterior. Sin internet usa únicamente descargas.

### Novedades de 3.17.9
- Cada petición del DJ crea un catálogo temporal de candidatos y conserva su reserva durante el modo perpetuo.
- Las canciones agregadas a la cola se eliminan del catálogo de la sesión y nunca se reincorporan.
- El catálogo se nutre localmente cuando quedan pocos candidatos o la IA necesita ampliar su búsqueda, sin rehacer el ranking en cada colección.

### Novedades de 3.17.8
- Nøise DJ prioriza artistas y colaboraciones mediante un grafo de afinidad de dos niveles, géneros, etiquetas y playlists.
- Integra señales locales de Nøise Flow para reducir el catálogo enviado a IA sin imponer coincidencias literales.
- Amplía automáticamente al catálogo completo si la IA no consigue seis pistas nuevas; mantiene selección final por IA y no repite.

### Novedades de 3.17.7
- Nøise DJ evalúa todo el catálogo disponible mediante IA, sin filtros locales por artista ni límite de 200 canciones.
- La IA interpreta géneros, ambiente, alias y artistas relacionados; el cliente solo valida disponibilidad, cantidad y duplicados.
- Las bibliotecas extensas se analizan en bloques sin descartar canciones por relevancia local.

### Novedades de 3.17.6
- Colecciones DJ de 6 a 13 canciones únicas, con objetivo de 9.
- El DJ reactiva la reproducción y abre el reproductor al recibir una colección en pausa.
- Las solicitudes automáticas de modo perpetuo se envían sin mostrarse en el chat.

### Novedades de 3.17.5
- Corrige el error de iteración de los controles del reproductor que bloqueaba toda la aplicación.
- Verifica los controles normales y del DJ, incluso sin canción activa.

### Novedades de 3.17.4
- Reconexión de Nøise Social al volver a la app y recuperación de sockets inactivos.
- Los errores temporales de actividad ya no desconectan todo el servicio social.
- El canal de mensajes y señales privadas se recupera por separado, con reintentos espaciados.

### Novedades de 3.17.3
- El modo perpetuo solicita la siguiente colección al quedar dos canciones, con continuación en el chat y sin repetir.
- Reintentos automáticos limitados ante fallos temporales de IA y recuperación de conexión.
- Logo animado del DJ en el reproductor; abre el chat y sustituye aleatorio y repetición.

### Novedades de 3.17.2
- Modo perpetuo opcional en Nøise DJ, junto a las sugerencias.
- Solicita una nueva colección cuando quedan dos canciones en cola y la añade sin reiniciar la reproducción.
- Continuaciones con la misma temática, sin repetir canciones de la sesión; desactivar cancela la consulta pendiente.

### Novedades de 3.17.1
- Logo original de cinco barras de Nøise, animado al pensar y responder.
- Las tandas sucesivas aparecen como nuevos mensajes con sus propias colecciones desplegables.
- El historial conserva hasta seis tandas anteriores sin consultas de IA adicionales.

### Novedades de 3.17.0
- Nøise DJ con conversación, colecciones desplegables y compositor junto al reproductor.
- Logo Nøise animado mientras piensa y responde, respetando rendimiento y temas.
- Una nueva petición o reproducción manual cancela la sesión anterior y descarta respuestas obsoletas.

### Novedades de 3.16.6
- Manejo de errores temporales de IA con reintento manual y sin consultas duplicadas.
- El DJ ofrece una selección local de artistas si Gemini no está disponible.
- Reconocimiento de Álvarito como Álvaro Díaz cuando no existe un artista con ese nombre en el catálogo.

### Novedades de 3.16.5
- El DJ evita consultar nuevamente cuando se agotan las canciones de los artistas solicitados.

### Novedades de 3.16.4
- Nøise DJ prepara tandas de 15 canciones con una sola consulta.
- Confirmación inmediata y respuesta progresiva; catálogo relevante completo dentro del límite de contexto.
- La siguiente consulta se realiza cerca del final de la cola, evitando solicitudes seguidas al iniciar.

### Novedades de 3.16.3
- Corregido un error de Nøise Data que impedía completar el inicio y conectar la actividad de amigos.
- La carga de descargas y la conexión social continúan aunque falle una vista inicial.

### Novedades de 3.16.2
- Se restaura el crossfade con superposición de audio en iOS, como en Nøise 3.15.8.
- Se evita la decodificación simultánea de varias pistas y se conservan las mejoras de Media Session.

### Novedades de 3.16.1
- Cancelación inmediata de imágenes pendientes y menos redibujados durante la reproducción.
- Nøise DJ conserva la petición original y evita consultas repetidas o sesiones abandonadas.
- Media Session no recibe posiciones de la pista anterior durante la carga.

### Novedades de 3.16.0
- Reproducción más ligera en iOS, precarga de una pista y suspensión anticipada de ondas.
- Servicios: credenciales de Telegram, Client ID de Spotify y selección de IA.
- Nøise Data: descripciones bajo demanda guardadas en IndexedDB.
- Nøise DJ: crea y continúa colas de tu biblioteca mediante IA con respuesta progresiva.

### Novedades de 3.15.8
- Ondas más visibles en la barra de progreso de Nøise Flow, ancladas al indicador de reproducción.
- Dos curvas luminosas que reaccionan al sonido y se desvanecen sobre la barra.

### Novedades de 3.15.7
- Las ondas se suspenden durante la animación de cambio de portada.
- Tres controles independientes en Apariencia > Rendimiento.
- Nøise Flow abre inmediatamente el reproductor completo al iniciarlo.

### Novedades de 3.15.6
- Ondas de Flow más suaves, con menor amplitud y brillo.
- Flow respeta los temas Claro, Oscuro, OLED y Sistema y el acento seleccionado.
- El modo carro conserva las ondas reactivas con el nuevo acabado.

### Novedades de 3.15.5
- Ondas de carátula más amplias, vinculadas a la energía real de la música.
- Ondas de Nøise Flow también en la carátula del modo carro.
- Analizador compartido con las letras; se detiene cuando no hay una vista visible.

### Novedades de 3.15.4
- Identidad visual exclusiva de Nøise Flow iniciado desde su botón.
- Aurora de colores de la carátula, ondas en la barra y controles translúcidos.
- Animaciones suaves que se atenúan al pausar; la continuación automática conserva su diseño normal.

### Novedades de 3.15.3
- Indicador Sin conexión debajo de las pestañas y etiquetas Modo local.
- Inicio, biblioteca y reproducción local independientes de la reconexión.
- Acciones de nube bloqueadas sin red y sincronización en segundo plano al reconectar.

### Novedades de 3.15.2
- Se conservan las fotos de perfil y amigos al actualizar Ajustes.
- Carga de fotos pendientes al abrir el panel, con caché y reintentos controlados.

### Novedades de 3.15.1
- Vuelve el tutorial de Ajustes hasta que abras el panel una vez.
- Abre Ajustes deslizando desde cualquier altura del borde derecho.
- Gestos más robustos: cancelación, cambio de orientación y protección del desplazamiento vertical.

### Novedades de 3.15.0
- Tres pestañas: Inicio, Buscar y Biblioteca; Ajustes se abre desde el lateral derecho.
- Panel de Ajustes con perfil, amigos, actividad y preferencias.
- Tutorial de arrastre inicial que desaparece definitivamente al abrir el panel.

### Novedades de 3.14.2
- Búsquedas recientes: muestra hasta cinco entradas y permite retirar cada una.
- Botón Limpiar para borrar todo el historial de búsqueda.

### Novedades de 3.14.1
- Animación de arrastre y reordenamiento en la cola de reproducción.
- Desliza hacia la izquierda para quitar una canción sin borrarla de la biblioteca.
- Flow evita volver a añadir las canciones retiradas de la cola actual.

### Novedades de 3.14.0
- Nøise Flow automático al finalizar cualquier cola, solo sin repetición.
- Recomendaciones locales según artistas, géneros, playlists e historial.
- Interruptor en Audio y descargas y sección de recomendaciones en la cola.
- Compatible con música descargada y control del anfitrión de Nøise Share.

### Novedades de 3.13.1
- Marcadores musicales en la esquina superior izquierda de la carátula.
- El botón acompaña la animación de la portada al pausar y reanudar.

### Novedades de 3.10.7
- Se restaura el reproductor anterior a los cambios de reproducción sin pausas.
- Se conserva el botón Borrar tareas de la tienda, sin eliminar canciones ni el avance confirmado.

### Novedades de 3.9.2
- Nøise K comparte el WebSocket existente de Nøise Social, con un canal Broadcast privado por cuenta. El Worker emite avisos de solicitud, disponibilidad y eliminación confirmada. Sin sondeo periódico de R2, ni WebSocket adicional.
- Solo se comprueba la bandeja al recibir una solicitud, reconectar o volver al primer plano. Las referencias se sincronizan al cambiar; se permite una comprobación final al vencer una transferencia para recuperar avisos perdidos. Sin conexión Realtime, se mantiene la conversión local.
- R2 conserva el audio temporal, autorización, recibos y caducidad. Supabase transmite exclusivamente identificadores y estados, nunca música.


### Novedades de 3.9.1
- Toast de envío con nombre de solicitante y progreso de bytes reales en el indicador superior de subidas. Si hay otra importación activa, el envío de Nøise K tiene un indicador adicional junto al mismo grupo.
- Modal con mosaicos y detalle de subida, recepción local y eliminación confirmada del archivo temporal de R2. El 100% solo aparece tras el comprobante de descarga y la verificación del borrado; los casos sin confirmación se distinguen.
- Historial de hasta 20 envíos en la sesión, accesible desde Ajustes de Nøise K y el centro de subidas. Los comprobantes pequeños caducan con la regla de transferencias existente; sin cambios al bucket de música ni a Supabase.


### Novedades de 3.9.0
- Nøise K: Compartir pistas, desactivado por defecto y vinculado a la cuenta/dispositivo. Sincroniza referencias locales al activar, completar, recibir o eliminar instrumentales.
- Primero se comprueba IndexedDB; si no hay copia y hay conexión, se consultan las referencias. Si existe, el usuario acepta descargar; si el proveedor no responde, se ofrece procesar localmente. Sin conexión se conserva el procesamiento local.
- El Worker usa la vinculación R2 independiente `KARAOKE` (`noise-k-relay`), nunca escribe ni borra en `MUSIC`. La copia se elimina al recibir ACK tras una transacción IndexedDB completada. Solicitud caduca en 2 minutos; limpieza de respaldo mediante lifecycle de 24 horas sobre `noise-k/v1/requests/` y `noise-k/v1/rate/`, sin afectar al directorio.
- El proveedor comprueba su bandeja cada 30 segundos mientras comparte, está conectado y la PWA está visible. No se garantiza servir archivos si iOS suspende la aplicación. El receptor espera hasta 38 segundos por proveedor (máximo dos). No se suben todos los audios.
- Para instalar el backend, preservar las variables y secretos del Worker existente; añadir únicamente el binding `KARAOKE`. El cliente detecta la capacidad por `/health` y conserva el flujo local si el backend no está actualizado.


### Novedades de 3.8.9
- El control de voz de Nøise K usa desplazamiento relativo desde el nivel actual y el punto donde se mantiene presionado el dedo. Subir o bajar modifica el nivel gradualmente, sin saltar a cero al comenzar desde el máximo.
- Los extremos no acumulan desplazamiento fuera del rango; invertir el gesto responde inmediatamente. Se conserva el toque rápido y la desactivación al soltar en 100%.


### Novedades de 3.8.8
- Mantén presionado cualquier botón de magia para desplegar una barra vertical de voz. La barra va de instrumental (0%) a mezcla original (100%); al soltar en 100% se desactiva el filtro.
- Mezcla local de la pista instrumental y la original, sin otra inferencia ni archivos adicionales. El ajuste es temporal por canción y no altera el ecualizador ni el volumen general.


### Novedades de 3.8.7
- La conversión en segundo plano ya no fuerza la repetición de canción ni bloquea el control de repetición.
- Acceso de Nøise K en la tarjeta de letras y en letras a pantalla completa, visible solo si existe el instrumental local. Ambos botones reflejan el filtro actual y conservan el estilo de letras.
- Comprobación local de existencia por clave, sin descargar audio ni consultar servidores; se actualiza al guardar o eliminar una pista.


### Novedades de 3.8.6
- Eliminado el spinner central de la carátula en ambos modos; se conserva el indicador pequeño y su tooltip.
- Bloques MDX de 184 saltos con contexto que caben en una sola inferencia por bloque; se omiten FFT de marcos vacíos y se reutiliza el búfer de reconstrucción instrumental.
- Solo se comprime y guarda el instrumental. La velocidad real depende del dispositivo; se mantiene el bucle temporal y el EQ.


### Novedades de 3.8.5
- Nøise K funciona con un toque: quita la voz y genera únicamente la pista instrumental MP3 de 96 kbps. Un segundo toque restaura la mezcla original.
- El filtro se desactiva al cambiar de canción, sin cancelar conversiones solicitadas. No se inicia ninguna conversión automáticamente en la canción siguiente.
- Se retira el tooltip del botón de magia y se desactiva permanentemente el modo tiempo real experimental. Se mantiene el tooltip de progreso y la cola independiente.
- Botones Cancelar y Reintentar compactos, con iconos de tamaño fijo. Se conservan los archivos de voz aislada de versiones anteriores para que puedan borrarse manualmente desde almacenamiento.


### Novedades de 3.8.4
- Nøise K, conversiones y Nøise EQ comparten la carátula y su escala de pausa, tanto en el reproductor vertical como en modo carro.
- Las capas de imagen y controles son independientes para conservar los tooltips y la animación de cambio de canción, sin interferir con los gestos del reproductor.


### Novedades de 3.8.3
- Cola de conversiones MDX independiente del reproductor; cambiar de canción no cancela los trabajos.
- Separa voz e instrumental en una sola inferencia y guarda ambos MP3 de 96 kbps en IndexedDB, vinculados por canción y cuenta.
- Administración de almacenamiento ordenada por tamaño, carátulas, acordeones y borrado individual de stems.
- Mosaicos de conversión y acceso desde encabezado y reproductor. La cola funciona mientras la PWA permanece ejecutándose; iOS puede suspenderla al cerrar o bloquear la app.


### Novedades de 3.8.2
- MDX-Net 9482 como único motor visible, con instalación opcional y checks nativos.
- Tiempo real experimental: bloques anticipados y regreso al audio original si falta un bloque; la separación completa mantiene el bucle temporal mientras trabaja.
- Las pistas filtradas pasan por la misma cadena de EQ y normalización. Crossfade suspendido durante el filtro para evitar transiciones no sincronizadas.
- Procesamiento local de canciones de hasta 6 minutos y 15 MiB; un streaming necesita una lectura adicional del audio. No se suben stems.


### Novedades de 3.8.1
- Laboratorio Neural opcional: prueba Spleeter INT8 (importa los dos ONNX del paquete oficial) y MDX-Net 9482 (descarga de 29.7 MB con SHA-256 verificado).
- Compara 12 segundos de audio descargado o local, voz, instrumental, tiempo de inferencia y factor de velocidad. El Worker se cancela al cerrar. No activa separación durante la reproducción normal.
- La caché de modelos se puede eliminar; el motor ONNX WASM se obtiene bajo demanda de jsDelivr. Sin nuevas peticiones a Supabase ni R2 para el laboratorio.
- Fuente de modelos: https://k2-fsa.github.io/sherpa/onnx/source-separation/models.html .

### Novedades de 3.8.0
- Carátula de respaldo dinámica con el símbolo original de Nøise y el color de acento, visible hasta que la imagen real cargue o si no existe.
- Nøise K (Beta), desactivado por defecto: atenuación local del centro o los lados estéreo mediante Web Audio. No es separación de instrumentos por IA y no requiere servicios externos.
- Menú de filtros junto a Nøise EQ, con selección exclusiva y bypass de audio original.

### Novedades de 3.7.4
- Corrige los controles de reproducción y descarga que intentaban iterar un elemento DOM individual, causando errores al inicializar Social o cerrar sesión.
- Consulta amistades por REST bajo demanda, independientemente de Realtime; conserva Share y las amistades existentes.
- Aísla la limpieza de sesión y permite reintentar la consulta de amistades.

### Novedades de 3.7.3
- La subida en Tienda se vigila por ausencia de avance durante tres minutos, sin límite fijo de tiempo total.
- Archivos largos, pesados o de duración desconocida que requieran preparación se reservan para el procesamiento individual. Los límites físicos del dispositivo y del Worker siguen vigentes.

### Novedades de 3.7.2
- Tienda y descargas offline aplazan los archivos grandes o largos y los procesan uno por uno al terminar los normales. La duración y tamaño de origen ya no son un motivo automático de rechazo en Tienda.
- Se mantienen límites físicos de memoria, formatos compatibles, almacenamiento y límite del Worker de subida (25 MiB por petición). La subida manual no cambia.

### Novedades de 3.7.1
- Share: salida local inmediata sin conexión y limpieza de participantes por vigencia de 90 segundos, renovada cada 30 s; al quedar solo el anfitrión se usa escucha individual.
- Selección remota desde biblioteca, confirmación de cambios y spinner de espera en reproducción. Migración `cloud/noise-share-v3.sql`.

### Novedades de 3.7.0
- Nøise Share: modo anfitrión (ambos controlan un dispositivo) o ambos (barrera de preparación y confirmación de inicio).
- Reutiliza la conexión Realtime social; respaldo cada 120 s con conexión saludable, 15 s en sesión si Realtime falla. Renovación de sala cada 4 minutos.
- Botón combinado y selector animado. Aplicar `cloud/noise-share-v2.sql` tras la primera migración de Share; clientes anteriores deben actualizar.

### Novedades de 3.6.1
- Invitaciones accesibles desde el reproductor y las notificaciones sociales; sincronización del estado real de audio y control de posición del anfitrión.
- Recuperación de conexión al iniciar sesión y volver de modo sin conexión.

### Novedades de 3.6.0
- Nøise Share: invitaciones a amigos, participantes con avatar y transporte dirigido por el anfitrión (hasta 8 personas contando al anfitrión).
- Cada dispositivo reproduce su audio del catálogo; se sincronizan canción, posición y estado mediante consultas periódicas. iOS puede requerir pulsar Sincronizar audio.
- Instalación del backend: aplicar `cloud/noise-share.sql` después de las migraciones social y de amigos. No modifica la biblioteca.

### Novedades de 3.5.3
- Recuperación de conflictos conservando originales o comprimidos fallidos incluso ante pérdida de conexión, con ID estable entre los dos intentos.
- Rehabilitación de controles al finalizar la tanda; no se realizan escrituras de caché de errores por cada subida exitosa.

### Novedades de 3.5.2
- Reintento individual en Conflictos: primero la etapa fallida y, si no se recupera, la canción completa, manteniendo el tooltip y el ID de subida.
- Caché temporal IndexedDB de originales/comprimidos fallidos, hasta 40 archivos o 256 MiB; se purgan entradas antiguas al actualizar la caché.
- Los reintentos están bloqueados mientras la tanda principal o una recuperación siguen activas.

### Novedades de 3.5.1
- Las descargas locales distinguen audio obtenido, preparación y guardado; los círculos de subida conservan brevemente el 100 % al finalizar.
- Centro de descargas con pestañas y mosaicos de subida manual.

### Novedades de 3.5.0
- Mosaicos de estado para importación manual y descargas locales; pestañas Descargas y Subidas.
- Indicadores superiores independientes de avance animado, con acceso al centro o a Tienda.
- Se conserva la lógica de importación, almacenamiento y gestión de descargas.

### Novedades de 3.4.6
- Botón Reintentar junto a Sin respuesta: revisa el historial de la tanda y recupera audios nuevos sin reenviar la playlist ni reiniciar contadores.
- Conserva el avance confirmado de Spotify.

### Novedades de 3.4.5
- Las respuestas válidas del bot no esperan a coincidir exactamente con Spotify; la asociación solo confirma el avance de la playlist.
- Vigilancia de descargas y cola inactiva durante 40 segundos, con reconexión compartida y cancelación de transferencias estancadas.
- Se respetan la presión de memoria y los límites de Telegram; subidas R2 y modo manual sin cambios.

### Novedades de 3.4.4
- Descargas con vigilancia de 40 segundos sin bytes, reconexión compartida y hasta tres intentos por audio.
- Se mantiene la tanda y las subidas activas; se distingue la espera por memoria del bloqueo de Telegram.
- La cola no consume respuestas antes de poder importarlas, e incorpora nuevos audios sin depender solo del número de respuestas.

### Novedades de 3.4.3
- Tienda: presupuesto estimado de PCM de 192 MiB en móviles, hasta dos compresiones y tres descargas, conservando cinco subidas prioritarias.
- Espera única por cambio de cola, límites de originales y comprimidos, caché de reintentos de 12 MiB en móviles y liberación de referencias.
- Lectura de metadatos en serie y portadas de hasta 4 MiB de origen en Tienda; menos actualizaciones de interfaz. Importación manual sin cambios.

### Novedades de 3.4.2
- La cola de Tienda incorpora audios nuevos mientras el bot responde, sin esperar Finished.
- Los conflictos se registran por archivo; no se recarga el catálogo completo para diagnosticar una subida fallida.
- Se conserva la prioridad de comprimidos y la importación manual no cambia.

### Novedades de 3.4.1
- Los comprimidos de reintento se despachan primero sin frenar la preparación normal cuando las cinco subidas están ocupadas.
- Clasificación de archivos equivalentes y respuestas ambiguas; contadores coherentes al recuperar comprimidos.

### Novedades de 3.4.0
- Tanda completa con total fijo y resultados excluyentes: subidos, repetidos y conflictos.
- Clasificación local antes de descargar, una sola cola por respuesta de playlist.
- Prioridad de subida y reintento de comprimidos conservados en memoria (hasta 48 MiB o 25 archivos por sesión).
- Importación manual sin cambios.

### Novedades de 3.3.11
- Reintento de toda la tanda contra el catálogo local de la cuenta, sin recarga remota si ya está disponible.
- Coincidencias agrupadas antes de descargar; versiones remasterizadas con artista y duración compatibles.
- Comprobación de salud del Worker en paralelo a la preparación.

### Novedades de 3.3.10
- Comparación previa por lotes con catálogo indexado y resultados en caché.
- Reutilización de índices de artistas y álbumes y agrupación de avisos de duplicadas.

### Novedades de 3.3.9
- Duplicadas confirmadas se omiten antes de descargar, incluso en reintentos.
- Totales de mosaicos excluyen omitidas; aviso temporal de 3.5 segundos.

### Novedades de 3.3.8
- Tienda: subida directa de audio y portada en la misma solicitud; R2 conserva la deduplicación de portadas.
- Coincidencias confirmadas omitidas antes de codificar; los archivos nuevos pasan directamente a la cola de subida.
- Tooltip con estados de omitidas y errores separados.

### Novedades de 3.3.7
- Subir audios reintenta los pendientes sin volver a consultar Spotify.
- Comprobación indexada de duplicados al subir, duración de Telegram y decodificación controlada.
- Errores y preparación visibles en Tienda.

### Novedades de 3.3.6
- Tienda: etapas independientes con cinco trabajadores por etapa, cola de audios comprimidos y límites de memoria.
- La importación manual conserva su pipeline y configuración.

### Novedades de 3.3.5
- Tooltips técnicos por mosaico con transferencias reales en Mbps, velocidad de compresión relativa y progreso individual.
- Actualización cada 750 ms únicamente mientras el tooltip está abierto; adaptación al tema activo.

### Novedades de 3.3.4
- Reutilización de búferes PCM, menos eventos de progreso y repintados de Tienda.
- Escrituras agrupadas del catálogo local y descubrimiento de artistas diferido.
- Comparación indexada de respuestas de playlists y portadas.
- Comprobación de salud del Worker con caché corta; se prioriza la importación.

### Novedades de 3.3.3
- La animación de apertura usa el modo y color de fondo guardados antes de cargar los estilos, incluyendo negro puro en OLED.
- Se conserva la animación de 1.2 segundos y el color de acento.

### Novedades de 3.3.2
- Dos botones compactos de Spotify y Telegram con controles desplegables, sin carrusel.
- Eliminado el texto redundante de progreso en paralelo; se conservan los mosaicos y avisos de error.

### Novedades de 3.3.1
- Relleno de tandas de playlist con canciones nuevas al detectar coincidencias antes de enviar.
- Aviso cuando Telegram no está listo para importar.
- Se conserva la posición de lanzamientos en páginas posteriores.

### Novedades de 3.3.0
- Tienda: chips arriba del buscador y un único botón de subida.
- Lanzamientos desde el inicio, cinco por página.
- Playlists de Spotify en Biblioteca, con tandas de hasta 999 canciones nuevas sin repetir.
- Comprobaciones de actualización con prueba ligera de latencia.

### Novedades de 3.2.1
- Changelog independiente del intervalo de avisos, visible después de actualizar.
- Comprobación de apertura tras cargar el catálogo si el navegador confirma Wi-Fi.
- Se mantiene la comprobación periódica de dos horas; iOS no permite confirmar el tipo de conexión.

### Novedades de 3.2.0
- Modo OLED con fondo negro puro, compatible con todas las paletas.
- Lyrics Kanji prioriza letras japonesas originales con sus tiempos reales.

### Novedades de 3.1.6
- Hasta cinco descargas, compresiones y subidas simultáneas en Tienda.
- Progreso de descarga agregado y lotes limitados por memoria.

### Novedades de 3.1.5
- El progreso final se conserva hasta la siguiente descarga.
- Tandas de Likes de hasta 999 canciones.

### Novedades de 3.1.4
- Mosaico de descargas permanente con estados integrados.
- Animación suave de los indicadores circulares.

### Novedades de 3.1.3
- Comprobación y recordatorio de actualizaciones cada dos horas.

### Novedades de 3.1.2
- Descargas con indicadores circulares de progreso.
- Canciones compactas y actividad del bot renovada.

### Novedades de 3.1.1
- Corregida la verificación del catálogo al importar.
- Reintentos sin perder canciones pendientes.

### Novedades de 3.1.0
- Avisos de actualización con reinicio y changelog.
- Tienda con importación automática y reanudación de tandas.
- Wrapped ampliado, rachas y recomendaciones de amigos.
- Sincronización optimizada, menús y correcciones de portadas.

Reglas obligatorias de versionado: [AGENTS.md](AGENTS.md). La versión visible y el changelog se definen en `js/release.js`.

### Novedades de 3.0.1 (shell v144)
- Tienda, Spotify y Telegram en un carrusel superior con navegación táctil e indicadores. Alertas de Likes y desconexión de Telegram con los diálogos propios de Nøise. Paginación de tendencias personales y búsqueda incremental de recomendaciones/lanzamientos, además de biblioteca y descargas. Los resultados disponibles dependen de Spotify. Sin cambios de Worker ni Supabase.

### Monitor de Supabase (shell v114)
- Perfil → Almacenamiento → Resumen: tamaño real de PostgreSQL, referencia del plan Free de 500 MB, conexiones actuales, usuarios, bibliotecas y desglose de tablas e índices con filas estimadas. Actualización al abrir y manual, con caché de 60 segundos; no hay polling en segundo plano.
- Ejecuta `cloud/noise-db-usage.sql` después de las migraciones sociales; requiere al propietario inscrito en `noise_social_legacy`. La RPC solo devuelve agregados y usa el JWT de usuario. Las demás cuotas Free se muestran como referencias, no como consumo facturado. No requiere actualizar Cloudflare.


### Nøise Friends (shell v113)
- Ejecuta `cloud/noise-friends.sql` en el SQL Editor de Supabase **después** de la migración `cloud/noise-social.sql` existente. No reinstales esta última después de la nueva, porque restablece las políticas sociales anteriores.
- Perfil permite editar nombre y foto, copiar un código `SNR-F-XXXX-XXXX-XXXX-XXXX`, agregar amistades mutuas, eliminar amistades y renovar el código. La actividad solo es visible para amigos; los demás miembros aparecen únicamente por nombre en el directorio. Las fotos se comprimen a JPEG y se guardan en Supabase, no en R2; no requiere actualizar el Worker de Cloudflare ni crear bindings. Comparte el código únicamente con personas a las que quieras autorizar como amigas.
- Antes de actualizar la PWA, aplica la migración; los perfiles/amistades requieren conexión. No borra biblioteca ni descargas.

### Novedades de 2.2.1
- Modal de reordenamiento de playlists con el aspecto de la cola, arrastre en vivo, desplazamiento animado de canciones, auto-scroll y controles de guardar/cancelar. La lista virtual mantiene fluidez con colecciones grandes. Funciona con teclado y sin conexión, conserva referencias no disponibles y guarda el nuevo orden en la biblioteca sincronizada, sin tocar la cola en reproducción. Si la playlist cambia mientras el modal está abierto, se solicita volver a abrirlo antes de guardar.

### Novedades de 2.2.0
- Compartir una playlist mediante un código corto `SNR-XXXX-XXXX-XXXX-XXXX`. El Worker guarda una copia JSON inmutable en el bucket R2 privado (`playlist-shares/v1/`), con nombre, descripción, referencias ordenadas, portada JPEG y procedencia de Spotify. No incluye audio ni datos de cuenta. Repetir la publicación de la misma copia desde la misma cuenta reutiliza el código; los cambios crean una nueva copia y no invalidan códigos anteriores. No hay caducidad automática.
- Importar el código desde el botón de enlace junto a Nueva playlist. El código corto requiere conexión y una cuenta activa; crea una playlist independiente con nuevo ID, incluso si se borró la original. Se conservan las referencias no disponibles; el catálogo autorizado controla la reproducción y la descarga automática queda desactivada. Los códigos antiguos `sonora-pl1:` siguen funcionando. Para habilitar códigos cortos, despliega la versión actualizada de `cloud/worker.js` (la ruta `/health` debe indicar `playlistShareVersion: 1`); no requiere tablas nuevas ni cambios de binding. La limpieza integral del bucket también elimina las copias compartidas.
- Formato versionado sonora-pl1 (compatible con el prefijo anterior en mayúsculas), codificado en UTF-8/Base64URL y con comprobación de integridad. Disponible sin conexión cuando el catálogo y la aplicación están guardados.

### Novedades de 2.1.4
- Botón X en Buscar: limpia la consulta inmediatamente, conserva el filtro seleccionado y devuelve el foco al campo.
- Resumen mensual fuera del modo demo: solo aparece durante los últimos siete días del mes calendario; el resto del mes vuelve Escuchando ahora.
- Historias animadas, paletas mensuales, música de fondo con inicio aleatorio, descarga local de letras y ondas reactivas al audio completo.

### Novedades de 2.1.3.1
- Se elimina el texto adicional de la vista previa de las tarjetas de letras.
- La versión visible es 2.1.3.1; package.json usa 2.1.3+1 para conservar SemVer válido.

### Novedades de 2.1.3
- Compartir letras desde la vista a pantalla completa: selecciona de 1 a 3 renglones, genera una tarjeta PNG con los colores de la portada, título, artista y marca SONORA.
- Texto ajustado automáticamente, previsualización, edición de selección, guardado local y compartir nativo cuando el navegador lo admite.
- Reproducción normal de un solo audio, controles multimedia, ecualizador y correcciones de cierre de sesión.


### Novedades de 2.1.2

- Antes de comprimir o subir música se consulta el catálogo actualizado y se planifica el lote completo. Las coincidencias por título y artistas normalizados, duración (hasta 2 segundos de diferencia) y álbum compatible se omiten. Se conservan las ediciones con álbumes explícitos diferentes; no es una huella acústica ni una garantía de detección entre dispositivos que suben simultáneamente. Si no se puede verificar el catálogo, se interrumpe la importación hasta reintentar.
- Las copias repetidas dentro de una selección dependen de que la primera subida tenga éxito. El resumen distingue subidas, duplicados e incompatibles. Tras terminar un lote de varios archivos, incluso si el modal de importación se minimizó, un nuevo modal pregunta si forman una playlist. Al aceptar solicita nombre y descripción y crea una playlist en el orden de selección, reutilizando canciones existentes sin duplicar referencias. Los archivos incompatibles se excluyen; los errores reintentables deben resolverse antes de presentar la pregunta. Si la PWA está oculta, se presenta al regresar mientras siga abierta.
- Pruebas simuladas de catálogo de 4,000 pistas, coincidencias, versiones distintas, lote mixto, lote completamente duplicado y reintento satisfactorias. Pendiente comprobación real en Safari y R2. No requiere cambios del Worker ni Supabase.

### Novedades de 2.1.1

- El carrusel de Inicio avanza automáticamente cada cinco segundos y vuelve a la primera tarjeta al terminar. Se pausa durante la interacción, cuando no está visible, al abrir el reproductor o un diálogo, y si el sistema solicita reducir movimiento. Se puede navegar manualmente.
- El buscador de Música permanece montado y recortado. Un segundo gesto iniciado en el extremo superior descubre su altura progresivamente siguiendo el dedo; al soltar completa la apertura con una transición de 320 ms. Un arrastre insuficiente se recoge. Cancelar lo vuelve a ocultar con la transición inversa y restablece la lista virtualizada. No se anima con reducción de movimiento activada.
- Pruebas simuladas de avance cíclico, suspensión del carrusel, arrastre progresivo, cancelación y segundo gesto superadas; falta verificar visualmente en Safari real. Sin cambios de servidor.

### Novedades de 2.1.0

- El logotipo aparece únicamente en Inicio. Las demás vistas muestran su título en la cabecera, sin la leyenda de versión única ni encabezados principales duplicados.
- Biblioteca → Música: el buscador permanece oculto inicialmente. Regresa al extremo superior, suelta y vuelve a deslizar hacia abajo para revelarlo. Un gesto iniciado lejos del extremo superior no lo abre. En escritorio, un nuevo gesto de rueda hacia arriba en el extremo superior también lo abre. Cancelar restaura la lista. La búsqueda comparte el índice existente, mantiene la virtualización, filtra por metadatos y usa solo descargas en offline.
- Inicio: carrusel horizontal de tres tarjetas del tamaño anterior: Escuchando ahora (pista actual, sin reiniciar reproducción), Destacada (elección aleatoria del top 10 personal por reproducciones, con duración como desempate; si no hay estadísticas sincronizadas se utilizan los contadores locales), Recomendación (elección aleatoria del catálogo disponible). Si no hay historial, la destacada indica que faltan escuchas. En modo offline se elige de las descargas. Las recomendaciones se mantienen al actualizar la interfaz y se renuevan al regresar a Inicio.
- Pruebas simuladas: gesto iniciado fuera del extremo, segundo gesto táctil, gesto horizontal, rueda y selección del top 10. Pendiente comprobación visual y táctil en Safari real. No requiere cambios de Worker ni Supabase.

### Novedades de 2.0.2

- Aleatorio: Anterior recupera la entrada realmente reproducida y la reinserta en el recorrido correcto al volver a avanzar. Se conserva el historial local al recargar; distingue repeticiones de una misma canción. Las sesiones anteriores a esta versión no contienen historial inverso recuperable.
- Artistas: Más escuchadas, Álbumes y También aparece en. La propiedad se determina por el artista del álbum; si falta ese dato se usa el primer artista de la pista. Las estadísticas siguen siendo personales, no cifras públicas.
- Biblioteca → Música → Descargar toda la música: preferencia local persistente que descarga las canciones faltantes, incluidas nuevas importaciones, en la calidad preferida. Alimenta hasta seis trabajos activos/pendientes en el gestor de dos descargas simultáneas. Respeta pausa, conexión y Wi-Fi cuando el navegador puede detectarlo. Desactivar cancela solo trabajos automáticos pendientes/en curso y conserva archivos ya guardados; las cancelaciones o eliminaciones explícitas se omiten durante la sesión. Si un trabajo falla definitivamente, el alimentador se pausa; reintenta la descarga fallida desde el centro de descargas. iOS puede suspender la app cerrada; se reanudan las faltantes al abrirla con conexión. El listado de canciones descargadas también está virtualizado.
- Pruebas simuladas de historial inverso, repetición, persistencia, clasificación de álbumes y alimentación acotada superadas. Pendiente validación física en Safari. No requiere cambios de Worker, R2 ni Supabase.

### Biblioteca de música optimizada

Biblioteca → Música muestra el catálogo completo mediante una lista virtualizada de filas de 64 px, con un pequeño margen fuera de pantalla. No crea miles de elementos DOM ni descarga todos los audios al abrir la vista. El catálogo de metadatos se conserva en memoria; la API existente lo obtiene por páginas. Las carátulas de filas montadas usan carga diferida. En modo offline solo aparecen las canciones descargadas. Seleccionar todo incluye toda la colección, no solo las filas visibles. La cola admite la colección completa, muestra hasta 80 pistas próximas por página y guarda su estructura solo al cambiar; la posición se guarda por separado. Se mantiene la inserción inmediata de repeticiones. Las mejoras anteriores de búsqueda y esqueletos de carga se incluyen en la caché 2.0.1. Prueba simulada de 4,000 pistas: máximo 48 filas montadas con viewport de 720 px, acceso a la última pista y cola completa. Pendiente medir rendimiento real en iOS. No requiere cambios de Worker ni Supabase.

**Tu música, tu mundo.** Reproductor musical personal, instalable como PWA, con biblioteca privada en la nube y reproducción sin conexión. Diseñado para dispositivos móviles y escritorio, sin un servidor de aplicaciones propio que deba permanecer encendido.

Cada instalación utiliza sus propias cuentas y servicios. No necesitas acceder al despliegue del autor ni modificar el código del frontend para introducir credenciales.

## Funciones

- Biblioteca de canciones, álbumes, artistas, favoritos y playlists.
- Importación múltiple de MP3, M4A y WAV, edición de etiquetas, revisión de colaboradores y numeración de pistas.
- Reproducción en streaming y descargas offline a 48, 96 o 128 kbps.
- Cola editable con repeticiones, aleatorio, repetición y reproducción normal con un solo elemento de audio.
- Letras sincronizadas, vista de letras a pantalla completa y fotografías de artistas cuando las fuentes externas están disponibles.
- Ecualizador paramétrico de diez bandas, presets y espectro de audio.
- Temas claro, oscuro, pastel y dinámico a partir de la portada.
- Wrapped personal, estadísticas de escucha y sincronización de playlists y favoritos.
- Gestos laterales y selección múltiple de canciones.

## 1. Arquitectura y cuentas necesarias

| Servicio | Función | Cuenta |
|---|---|---|
| GitHub Pages (u otro alojamiento estático HTTPS) | Interfaz web y archivos de la PWA | GitHub |
| Supabase | Inicio de sesión, playlists, favoritos y estadísticas | Supabase |
| Cloudflare Workers | API privada, autorización y URLs firmadas | Cloudflare |
| Cloudflare R2 | Archivos de audio, portadas, metadatos y fotografías | La misma cuenta de Cloudflare |

Flujo de reproducción:

~~~mermaid
flowchart LR
    A[Sonora PWA] -->|Inicio de sesión y sincronización| S[Supabase]
    A -->|Token de sesión| W[Cloudflare Worker]
    W -->|Verificar identidad| S
    W -->|Binding MUSIC| R[Bucket R2 privado]
    W -->|Audio y URLs firmadas| A
    A --> I[IndexedDB local]
~~~

La instalación está pensada para un propietario por despliegue. Los planes de entrada pueden ser suficientes para una biblioteca personal, pero consulta las cuotas vigentes y los posibles cargos antes de habilitar facturación. R2 puede exigir un método de pago.

- [Crear cuenta en GitHub](https://github.com/signup)
- [Crear cuenta en Supabase](https://supabase.com/dashboard)
- [Crear cuenta en Cloudflare](https://dash.cloudflare.com/sign-up)

## 2. Publicar la interfaz

1. Haz un fork de este repositorio o copia su contenido en un repositorio propio.
2. Conserva la estructura de archivos, incluido `.nojekyll`.
3. En tu repositorio, abre **Settings → Pages**.
4. En **Build and deployment**, elige **Deploy from a branch**, selecciona la rama `main` y la carpeta `/(root)`. Guarda.
5. Espera la publicación y copia la URL HTTPS de tu propio sitio.

Por ejemplo, si tu sitio está en `https://tu-usuario.github.io/sonora/`, su **origen** es `https://tu-usuario.github.io`. Conserva ambos datos: el primero para abrir la aplicación y el segundo para configurar el Worker. No incluyas la ruta `/sonora/` en el origen.

No es necesario ejecutar un build ni instalar dependencias npm para publicar la interfaz.

## 3. Configurar Supabase

### Crear un proyecto

1. Inicia sesión en el panel de Supabase, crea una organización si te la solicita y selecciona **New project**.
2. Elige un nombre, región y contraseña segura para la base de datos. Guarda esa contraseña en un gestor de contraseñas: Sonora no la necesita.
3. En el proyecto, abre **Connect** o **Settings → API Keys** para localizar:
   - La URL del proyecto, por ejemplo `https://TU_PROYECTO.supabase.co`.
   - La clave **Publishable** (empieza por `sb_publishable_`). También se acepta la clave pública legacy **anon**.

Nunca uses la clave Secret (`sb_secret_`) ni `service_role` en Sonora.

### Crear la tabla y sus permisos

1. Abre **SQL Editor → New query**.
2. Copia el contenido completo de [cloud/supabase.sql](cloud/supabase.sql) y ejecútalo con **Run**.
3. Verifica en Table Editor que exista `public.sonora_library`.

El script incluido crea la tabla, habilita Row Level Security (RLS) y limita las operaciones a la fila que pertenece al usuario autenticado. No desactives RLS ni abras la tabla al rol anónimo.

La tabla almacena la biblioteca sincronizada en JSON, no los archivos de música.

### Crear el propietario

1. Ve a **Authentication → Users**.
2. Usa **Add user → Create new user** para crear una cuenta con tu correo y una contraseña exclusiva para Sonora.
3. Confirma el correo mediante la opción de confirmación del panel, si aparece, o mediante el flujo de correo correspondiente.
4. Copia el UUID del usuario creado (columna **User UID** o identificador del usuario). No copies el identificador del proyecto.
5. Verifica que el proveedor de correo y contraseña esté habilitado. Para un despliegue privado, desactiva el registro público en los ajustes de Authentication.

Esta cuenta es distinta de tu cuenta de administración de Supabase. Su correo y contraseña se usan únicamente para iniciar sesión en Sonora.

## 4. Crear el almacenamiento en Cloudflare R2

1. En el panel de Cloudflare, abre **R2 Object Storage** y activa R2 si es necesario.
2. Crea un bucket con un nombre disponible, por ejemplo `sonora-music`.
3. Mantén el bucket **privado**: no habilites el dominio público de desarrollo R2 ni acceso público por dominio personalizado.
4. No subas tu música al repositorio de GitHub.

No necesitas generar un Access Key ID ni un Secret Access Key de R2 para esta aplicación. El Worker utiliza un binding interno de Cloudflare y no credenciales S3 en el navegador.

## 5. Crear el Cloudflare Worker

### Opción A: desde el panel, sin terminal

1. En Cloudflare, abre **Workers & Pages → Create application → Create Worker**.
2. Crea un Worker con un nombre de tu elección y despliega el proyecto inicial.
3. En **Edit code**, sustituye el código inicial por el contenido completo de [cloud/worker.js](cloud/worker.js). Guarda y despliega.
4. En **Settings → Bindings** (o la sección **Bindings** del Worker), añade un binding de tipo **R2 bucket**:
   - Variable name: `MUSIC` (respeta mayúsculas).
   - Bucket: el bucket privado del paso anterior.
5. En **Settings → Variables and Secrets**, añade las siguientes variables:

| Nombre exacto | Tipo | Valor |
|---|---|---|
| `APP_ORIGIN` | Variable de texto | Origen HTTPS de tu frontend, sin ruta ni barra final |
| `SUPABASE_URL` | Variable de texto | URL de tu proyecto Supabase |
| `SUPABASE_KEY` | Variable de texto | Clave pública publishable o anon de Supabase |
| `OWNER_USER_ID` | Variable de texto | UUID del usuario propietario creado en Authentication |
| `SIGNING_SECRET` | Secret | Cadena aleatoria de alta entropía, exclusiva de este Worker |

Para generar `SIGNING_SECRET`, utiliza un generador criptográfico de contraseñas o ejecuta uno de estos comandos:

~~~bash
openssl rand -hex 32
~~~

~~~bash
python3 -c "import secrets; print(secrets.token_hex(32))"
~~~

El resultado es una cadena aleatoria de 256 bits. Guárdala como **Secret** en Cloudflare, nunca como variable pública, en GitHub ni en los ajustes de Sonora.

6. Guarda las variables, comprueba que estén asociadas al entorno de producción y despliega los cambios.
7. Copia la URL HTTPS del Worker, por ejemplo `https://tu-worker.tu-subdominio.workers.dev`.

El nombre del binding, `MUSIC`, debe ser exactamente el que utiliza el código. El nombre del bucket y del Worker pueden ser diferentes.

### Opción B: mediante Wrangler

Si prefieres la terminal, instala Node.js y npm, abre la carpeta `cloud` y ajusta [wrangler.toml](cloud/wrangler.toml) con el nombre de tu Worker, bucket y las cuatro variables públicas. No escribas el secreto en ese archivo.

~~~bash
cd cloud
npx wrangler login
npx wrangler secret put SIGNING_SECRET
npx wrangler deploy
~~~

Cuando Wrangler solicite el valor del secreto, pega la cadena aleatoria generada anteriormente. Si aún no existe el bucket, créalo antes de desplegar. La opción de panel es suficiente: no necesitas hacer ambas instalaciones.

### Comprobar el Worker

Abre en el navegador:

~~~text
https://tu-worker.tu-subdominio.workers.dev/health
~~~

La respuesta de la versión actual debe incluir:

~~~json
{
  "version": "sonora-upload-v10",
  "ready": true,
  "missing": [],
  "origin": "https://tu-usuario.github.io"
}
~~~

El nombre de versión del Worker es independiente de la versión 2.0 del frontend. Un HTTP 503 con `missing` indica que falta configurar una variable o el binding. `ready: true` confirma presencia de la configuración, no que la autenticación o el almacenamiento funcionen correctamente.

## 6. Conectar Sonora con tus servidores

Abre tu propio sitio y entra en **Perfil → Ajustes → Credenciales**.

| Campo | Qué introducir |
|---|---|
| URL de Supabase | URL del proyecto del paso 3 |
| Clave pública de Supabase | Publishable o anon, la misma que utilizaste en el Worker |
| URL del Worker | URL HTTPS del paso 5, sin añadir `/health` |
| UUID del propietario | UID del usuario de Authentication, igual a `OWNER_USER_ID` |

Pulsa **Probar conexión** y **Guardar**. La aplicación se recargará. Después entra en **Perfil → Cuenta → Iniciar sesión** con el correo y contraseña del usuario creado en Supabase.

Los cuatro campos se guardan en el navegador. No necesitas editar `js/config.js`, recompilar ni publicar las claves. Introduce la configuración en cada navegador o dispositivo donde uses Sonora.

La prueba de conexión comprueba los endpoints públicos de Supabase y Worker; el inicio de sesión y una importación de prueba verifican los permisos reales.

### Resumen de claves: dónde van y dónde no

| Dato | Frontend | Worker |
|---|---|---|
| URL de Supabase | Sí | Sí |
| Publishable / anon | Sí | Sí |
| UUID del propietario | Sí | Sí |
| URL del Worker | Sí | No requiere variable |
| APP_ORIGIN | No requiere campo | Sí |
| SIGNING_SECRET | **Nunca** | Secret |
| Contraseña del usuario Sonora | Solo formulario de inicio de sesión | No |
| Contraseña de PostgreSQL, service_role, sb_secret, claves S3 de R2 | **Nunca** | No son necesarias |

El UUID no es una contraseña: el Worker valida el token de Supabase y comprueba que pertenece al propietario autorizado. Los enlaces firmados de audio caducan en una hora; no los compartas.

## 7. Instalar y utilizar Sonora

### Añadir a pantalla de inicio

- **iPhone/iPad:** abre tu sitio en Safari → Compartir → Añadir a pantalla de inicio.
- **Android:** abre en un navegador compatible → menú → Instalar aplicación o Añadir a pantalla de inicio.
- **Escritorio:** usa la opción de instalación PWA del navegador, si está disponible.

La aplicación necesita HTTPS para instalarse y utilizar el Service Worker fuera de localhost.

### Importar música

1. Inicia sesión y pulsa **+**.
2. Selecciona uno o varios archivos MP3, M4A o WAV. Cada original debe pesar como máximo 25 MiB y durar hasta 20 minutos.
3. Revisa título, artista, álbum, colaboraciones y número de pista. Si un separador es ambiguo, confirma si corresponde a varios artistas o a un único nombre.
4. Confirma la importación y espera a que finalicen la compresión y subida. Puedes navegar por Sonora mientras continúa la cola de importación, pero no cierres la aplicación.
5. Las canciones se incorporan automáticamente al catálogo privado de R2. No hace falta editar JSON ni hacer commits para añadir música.

La versión actual comprime el audio a MP3 de 128 kbps en el navegador, extrae portadas compatibles de hasta 720 px y puede reutilizar imágenes idénticas. Conserva tus originales por separado: la compresión es con pérdida.

Utiliza únicamente archivos que tengas derecho a almacenar y reproducir. Sonora no descarga audio desde plataformas comerciales ni evita sus restricciones.

### Reproducir y organizar

| Acción | Cómo hacerlo |
|---|---|
| Reproducir | Toca una canción o el botón Reproducir de una colección |
| Agregar a la cola | Menú de tres puntos o gesto hacia la derecha; se inserta inmediatamente después de la canción actual |
| Repetir una canción en la cola | Agrégala tantas veces como quieras |
| Favoritos | Corazón o gesto hacia la izquierda |
| Selección múltiple | Mantén pulsada una canción y selecciona otras |
| Playlists | Biblioteca → Playlists; crea una lista y añade canciones |
| Letras completas | Abre el reproductor y toca la tarjeta de letras |
| Ecualizador | Perfil → Ajustes → Ecualizador |
| Tema dinámico | Perfil → Ajustes → Apariencia → Dinámico |
| Estadísticas | Perfil → SONORA Wrapped |

Las letras, fotografías de artistas y ajuste del orden de álbumes dependen de la disponibilidad y coincidencias de fuentes externas. Si no se encuentran resultados, revisa los metadatos; no se inventan coincidencias.

### Descargar y escuchar sin internet

1. En **Perfil → Ajustes → Audio y descargas**, establece la calidad preferida: 48, 96 o 128 kbps.
2. Pulsa Descargar en una canción, álbum, artista o playlist. Sonora omite las copias que ya están guardadas.
3. Abre **Biblioteca → Música descargada** para consultar el centro de descargas, el progreso y el almacenamiento.
4. Espera la confirmación de guardado antes de desconectarte.
5. Activa el modo sin conexión o prueba con el modo avión.

Las descargas se almacenan en IndexedDB de ese navegador, no en Supabase. Las calidades inferiores se generan a partir del máster de la nube; no crean copias adicionales en R2. No borres los datos del sitio si quieres conservar las descargas y preferencias.

### Sincronización y mantenimiento

Las playlists, favoritos y estadísticas se sincronizan al iniciar sesión y al recuperar conexión. Puedes solicitar una sincronización desde Perfil → Cuenta. Las descargas, ecualizador, configuración de servidores y posición de reproducción son locales.

- **Eliminar descarga:** elimina la copia local y conserva la nube.
- **Quitar de playlist:** elimina la referencia, no el archivo.
- **Eliminar de R2:** elimina la pista de la nube; requiere confirmación.
- **Limpiar R2:** operación destructiva que vacía la biblioteca de nube administrada por Sonora. Usa un bucket dedicado y conserva copias de seguridad.
- **Exportar playlists:** permite guardar una copia JSON de los datos de biblioteca contemplados por el exportador. No incluye archivos de audio ni sustituye un respaldo completo de Supabase y R2.

## 8. Solución de problemas

| Problema | Qué revisar |
|---|---|
| No aparece la biblioteca | Credenciales, sesión iniciada y catálogo del Worker correcto |
| HTTP 401 | Correo/contraseña, clave pública y sesión de Supabase |
| HTTP 403 / Origin forbidden | APP_ORIGIN exacto, sin ruta; UID del propietario igual en el Worker y Authentication |
| HTTP 503 en /health | Lista missing; variables y binding MUSIC en producción |
| No sube música | Formato, tamaño, duración, conexión, permisos y logs del Worker |
| No se guardan playlists | Ejecutar cloud/supabase.sql, revisar RLS y sesión |
| La instalación no cambia de versión | Recargar con conexión y comprobar publicación del Service Worker; no borrar datos sin respaldar |
| Descarga detenida | Mantener la PWA abierta, revisar conexión y espacio disponible |
| Letras u orden de álbum no disponibles | Servicio externo ocupado, límite de solicitudes o metadatos sin coincidencia |

iOS/Safari puede suspender procesos en segundo plano, limitar Web Audio y Media Session o eliminar almacenamiento web. La reproducción continua con pantalla bloqueada, descargas en segundo plano y persistencia indefinida no están garantizados. El nombre exacto de la salida Bluetooth no es accesible de forma fiable; puede indicarse manualmente en Audio y descargas.

## 9. Desarrollo local

Requisitos para desarrollo: Node.js y Python 3. No hay dependencias npm de ejecución que instalar.

~~~bash
npm run check
npm run dev
~~~

Abre `http://localhost:8080`. Para probar la conexión con un Worker, configura un entorno de prueba cuyo APP_ORIGIN coincida exactamente con el origen del frontend. El Worker admite un solo origen configurado; no cambies el de producción si otros dispositivos lo están utilizando.

| Ruta | Contenido |
|---|---|
| index.html, css/ | Interfaz |
| js/ | Reproductor, biblioteca, sincronización y configuración |
| cloud/worker.js | API y almacenamiento privado |
| cloud/supabase.sql | Tabla y políticas de seguridad |
| cloud/wrangler.toml | Plantilla de despliegue |
| service-worker.js | Caché de la PWA |
| vendor/ | Dependencias locales y licencias |

Las dependencias de codificación y etiquetas incluyen [LAME.js](https://github.com/zhuker/lamejs) y [jsmediatags](https://github.com/aadsm/jsmediatags); consulta sus licencias en `vendor/`.

## 10. Verificación antes de dar por terminada la instalación

- [ ] El sitio abre mediante HTTPS.
- [ ] El Worker devuelve ready: true en /health.
- [ ] La prueba de conexión y el inicio de sesión funcionan.
- [ ] Una canción de prueba se importa, reproduce y aparece en el catálogo.
- [ ] La canción descargada funciona en modo avión.
- [ ] Una playlist y los favoritos se sincronizan en un segundo dispositivo configurado.
- [ ] El bucket sigue siendo privado y no se publicaron secretos.

## Documentación oficial

- [GitHub Pages: configurar publicación](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Supabase: claves API](https://supabase.com/docs/guides/getting-started/api-keys)
- [Supabase: usuarios](https://supabase.com/docs/guides/auth/users)
- [Supabase: configuración de autenticación](https://supabase.com/docs/guides/auth/general-configuration)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Cloudflare: R2 desde Workers](https://developers.cloudflare.com/r2/api/workers/workers-api-usage/)
- [Cloudflare: Secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [MDN: Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers)

---

SONORA · Reproductor musical personal.


### Fotografías de artistas (Worker v7)

La sincronización manual prioriza la API pública de Deezer, con búsqueda por nombre, perfil por ID, búsqueda de canciones y el endpoint de imagen del artista. TheAudioDB v1 es una fuente alternativa de retratos y fanart; utiliza la clave pública de desarrollo documentada `123` si no se ha configurado `AUDIODB_API_KEY`. Para un acceso de producción, revisa las condiciones y solicita tu propia clave en https://www.theaudiodb.com/api_apply.php. La galería también admite Fanart.tv v3.2 si configuras `FANART_API_KEY` como secreto del Worker (clave de proyecto propia de https://fanart.tv/get-an-api-key/). No pongas secretos en el frontend. Las fotografías de Wikimedia conservan su atribución. El selector muestra diagnósticos de los proveedores y solo guarda la imagen elegida. Spotify sigue disponible como enlace, no como origen de imágenes descargables. La ruta `/health` indica la versión del código, no la disponibilidad de las APIs externas. Para comprobar las APIs desde el despliegue, abre el selector de un artista conocido y revisa los resultados y diagnósticos.

## Biblioteca compartida y aprobaciones (Worker approvalVersion 1)
1. Despliega cloud/worker.js actualizado. Conserva OWNER_USER_ID y el binding privado MUSIC.
2. En Supabase Authentication > Users crea manualmente el colaborador (correo y contraseña). Copia su UUID.
3. En Cloudflare Worker > Settings > Variables and Secrets agrega CONTRIBUTOR_USER_IDS con ese UUID (varios separados por comas). No cambies OWNER_USER_ID. No habilites un endpoint público para el bucket R2.
4. El colaborador configura la misma URL de Supabase, clave pública, URL del Worker y UUID del propietario, e inicia sesión con su propia cuenta.
5. El administrador abre la campana y pulsa Migrar visibilidad para persistir visible:true en los metadatos de canciones antiguas. Antes de migrar las canciones antiguas ya se interpretan como visibles. La migración es paginada, repetible, y reescribe los mismos bytes en R2 con condición ETag.
6. Las nuevas subidas del propietario se publican de inmediato. Las de colaboradores se guardan con visible:false en music/pending/{uuid}/{id}.mp3 y no se firman ni aparecen en el catálogo. El servidor decide el rol. Al aprobar, copia el audio al catálogo con visible:true y elimina el pendiente; al rechazar, elimina el audio pendiente. Las portadas compartidas por hash se conservan para no romper otros álbumes. Los marcadores de decisión impiden decisiones opuestas concurrentes y permiten reintentar una decisión incompleta.
7. La campana consulta solicitudes cada 30 segundos mientras la app está abierta y visible. No es una notificación push de iOS. El colaborador ve solo sus propias solicitudes pendientes y el catálogo publicado.


### Registrar colaboradores desde SONORA
En Supabase: Settings → API Keys → Secret keys, crea una clave de servidor (sb_secret_...). En Cloudflare Worker → Settings → Variables and Secrets, agrega como Secret SUPABASE_SECRET_KEY. También se admite la clave legacy mediante SUPABASE_SERVICE_ROLE_KEY, pero no se recomienda para nuevas configuraciones. Nunca pongas estas claves en el frontend o GitHub. Despliega el Worker; /health debe indicar userManagementVersion: 1 y userManagementReady: true. Conserva OWNER_USER_ID, SUPABASE_KEY y las demás variables originales. En Perfil → Administración → Usuarios colaboradores puedes crear cuentas, suspender/reactivar acceso y cambiar contraseñas. Cada cuenta se crea mediante Supabase Auth con app_metadata.sonora_access=active; únicamente el propietario puede gestionar cuentas. Las cuentas existentes en CONTRIBUTOR_USER_IDS se siguen admitiendo, salvo si fueron suspendidas desde SONORA. La suspensión impide nuevas operaciones en el Worker, pero las URLs firmadas previamente expiran en un máximo de una hora y los archivos ya descargados no pueden revocarse remotamente. Todas las subidas de colaboradores siguen requiriendo aprobación.

### Reproducción normal (streamVersion 2)
El reproductor usa un solo elemento Audio con preload=none. Las canciones siguientes solo se solicitan al terminar la actual o al cambiar de pista. El ecualizador sigue siendo opcional. El Worker autoriza el audio publicado para propietario y colaboradores activos, comprueba la visibilidad al firmar y servir, y puede resolver referencias antiguas al archivo optimizado de la misma canción. La app renueva una sesión rechazada una vez y muestra los códigos de autorización. Despliega el Worker y actualiza la PWA antes de probar Android.

### Controles de reproducción (streamVersion 3)
La consulta upcoming() solo devuelve metadatos de la cola. Media Session usa un único elemento de audio y actualiza su posición al buscar, pausar y reproducir. El Worker sirve rangos explícitos con 206 y Content-Range; la interfaz del sistema depende del navegador. No se precarga la siguiente canción.

### Tarjeta de letras del reproductor
Tarjeta compacta con paleta de portada, cinco renglones visuales y ondas suaves basadas en el analizador del audio actual. Solo se montan letras y se dibujan ondas cuando su vista está visible; se respeta la preferencia de movimiento reducido. No se añade precarga ni un segundo audio. Si Web Audio no está disponible, las ondas son estáticas.

### Letras a pantalla completa
Cabecera con portada, título, artista y compartir; letras con jerarquía de tamaño, barra luminosa para la frase activa, ondas reactivas y controles en zonas separadas. El selector de 1–3 renglones usa tipografía compacta sin cambiar el PNG generado. Solo se animan las ondas de la vista de letras visible.

### Letras descargadas
La tarjeta de letras aparece antes de A continuación. Su botón de descarga abre una confirmación; la palomita permite eliminar la copia. Las descargas se guardan localmente en IndexedDB por ID de canción, con marcas de tiempo cuando existen. Se consultan antes que LRCLIB, incluso sin conexión. Los resultados en línea son temporales y la antigua caché automática no cuenta como descarga. No se cambia el audio descargado ni R2.

### Resumen mensual
Cinco historias con artistas ordenados por tiempo escuchado y canciones por reproducciones registradas (desempate por tiempo). Usa el mes calendario y los datos reales de la cuenta; no inventa posiciones. WRAPPED_DEMO=false limita la tarjeta a los últimos siete días del mes; true permite probarla cualquier día. El audio usa el reproductor existente, restaura la cola/posición al cerrar y no cuenta las escuchas del resumen. Mantener pulsado congela las animaciones y el progreso, no el audio.

El resumen utiliza doce paletas por mes, coherentes entre la portada y las cinco historias. Cada apertura comienza la canción del mes en una posición aleatoria estrictamente anterior a la mitad de su duración, evitando repetir la última posición de esa canción durante la sesión. El gesto de mantener pulsado sigue funcionando sin texto de ayuda.

### Edición de álbumes
El propietario y los moderadores pueden abrir el icono de fotografía del álbum para buscar portadas en Deezer y subir o reemplazar una imagen. Solo el propietario puede editar el nombre. La nueva imagen se almacena una sola vez por hash; las referencias de las canciones del álbum se actualizan sin borrar portadas antiguas ni cambiar el audio. Se actualizan las copias descargadas, y el catálogo sincroniza los cambios en los demás dispositivos. Despliega cloud/worker.js: /health debe indicar albumEditVersion:1. Las escrituras R2 son por pista, no una transacción colectiva; si falla una se informa qué canciones quedaron pendientes. No se fusionan automáticamente álbumes con el mismo nombre y artista.

### Administración del almacenamiento
Perfil → Administración → Almacenamiento (solo propietario). El Worker debe informar storageUsageVersion:1 en /health. Consulta paginada de los tamaños de todos los objetos del bucket, sin leer su contenido, con desglose y referencia gratuita Standard de 10 GB-mes por cuenta. La barra representa el tamaño actual, no facturación ni un límite de capacidad. La consulta se reutiliza durante un minuto y puede actualizarse manualmente. Los módulos de almacenamiento y mantenimiento se separan de Audio y descargas. Los colaboradores conservan la gestión local en Centro de descargas.

### Simulador R2
Almacenamiento → Simulador: agrega GB o canciones, usando el promedio de música y arte por canción del catálogo. Compara $0.015 y $0.0185 USD/GB-mes (anuncio 2026-12-08; suscripciones nuevas desde 2027-01-01 y existentes desde 2027-03-15), descuenta 10 GB-mes Standard, redondea unidades y admite operaciones A/B opcionales. Proyección de mes completo, no factura. No incluye impuestos, otros buckets, IA u otros servicios. Sin cambios del Worker.

### Importar playlists de Spotify
Crea una app en Spotify Developer Dashboard, registra la URL exacta de SONORA sin hash ni query como Redirect URI, añade las cuentas de Spotify de los usuarios autorizados. SONORA integra el Client ID público en `js/spotify-import.js`; el modal solo pide el enlace. OAuth PKCE sin secreto, con autorización en ventana independiente si el navegador lo permite y redirección en la misma ventana como alternativa. No se requieren roles de administrador en SONORA. La app de desarrollo requiere propietario Premium y solo puede leer playlists propias o colaborativas según la autorización de Spotify. Recupera todas las páginas, compara título, artista principal, duración y álbum, conserva orden y repeticiones, muestra ambiguas/pendientes y permite copiar su lista. Solo importa referencias existentes, no audio. Nombre/descripción se ajustan a los límites actuales de SONORA (70/200 caracteres). El token solo se conserva en memoria durante la sesión de la cuenta, hasta su expiración, y no se sincroniza ni almacena en la base de datos. No sincroniza automáticamente los pendientes.

### Portadas personales de playlists
Nueva/Editar playlist permite elegir una imagen propia, comprimida a JPEG de hasta 24 KiB para la biblioteca sincronizada; quitarla restaura la portada de la primera canción. Los códigos SONORA incluyen la portada personal y siguen aceptando códigos antiguos. Spotify recupera una referencia temporal a su portada, con enlace de atribución y renovación mediante OAuth desde Editar playlist; no copia los archivos de Spotify de forma permanente. Los enlaces caducados o no disponibles muestran la portada de la primera canción. No requiere Worker ni cambios de esquema.

### Portada de Spotify sin enlace caducable
Si tienes autorización para conservar permanentemente la imagen, selecciona la casilla correspondiente al importar. La portada se guarda como JPEG personal de hasta 24 KiB, sincronizado y disponible sin conexión; no se conserva su URL como imagen de la playlist. Las playlists ya importadas pueden recuperar la portada una vez desde Editar playlist, con autorización. Si no se permite o no se puede copiar, se usa una portada local y se informa del error. La política de Spotify limita el almacenamiento de su contenido a lo temporal salvo autorización aplicable. El Worker ofrece un proxy de imágenes autenticado y limitado a CDN de Spotify cuando el navegador bloquea CORS; /health indica spotifyArtworkVersion:1.

## Nøise Social (activación única)

1. En el SQL Editor de Supabase ejecuta [cloud/noise-social.sql](cloud/noise-social.sql) completo. La migración no borra usuarios ni biblioteca.
2. En Authentication → Users copia el UUID del propietario y de los colaboradores antiguos que todavía dependen de `CONTRIBUTOR_USER_IDS` en Cloudflare. En el ejemplo comentado al final del SQL, sustituye los UUID, agrega solo las filas necesarias y ejecútalo. Los colaboradores con `app_metadata.sonora_access=active` ya están habilitados automáticamente. Una cuenta suspendida no tiene acceso social.
3. Abre Nøise → Perfil y pulsa Reintentar si ya estaba abierto. No hace falta cerrar sesión ni actualizar el Worker.

Un canal privado Realtime con RLS, una consulta inicial por conexión, cambios de estado de reproducción y acciones explícitas; heartbeat WebSocket normal, sin polling de actividad. El catálogo existente proporciona títulos y portadas. Una sola fila de actividad por usuario, con vencimiento local. Los likes son idempotentes por sesión de escucha y la bandeja muestra hasta 100 notificaciones de los últimos 30 días; la limpieza se realiza al insertar nuevos likes. Las notificaciones son internas, no Web Push: al reabrir Nøise se recuperan los pendientes. Sin conexión no se inicia ni mantiene la conexión social. Compartir lo que escucho viene activado y es local a cada dispositivo.
