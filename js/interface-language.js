// Exact UI labels only; never translate lyrics, song names, profile names or chat content.
const pairs=[
['Enviar invitación','Send invitation'],['Esperando respuesta','Awaiting response'],['Te invitó a unir sus gustos musicales','Invited you to combine your music tastes'],['Invitación aceptada · Blend listo','Invitation accepted · Blend ready'],['Invitación rechazada','Invitation declined'],['Invitación cancelada','Invitation cancelled'],['Abrir Blend','Open Blend'],['Volver al chat','Back to chat'],
['Hacer privada','Make private'],['Hacer pública','Make public'],['Privada','Private'],['Pública','Public'],['Playlists públicas','Public playlists'],['Sin playlists públicas','No public playlists'],['No tiene playlists públicas.','No public playlists.'],['Puedes publicar una playlist desde sus tres puntos.','Publish a playlist from its options menu.'],['Solo las playlists públicas aparecen en tu perfil. Las privadas permanecen en tu biblioteca.','Only public playlists appear on your profile. Private playlists stay in your library.'],['Dos gustos. Una playlist.','Two tastes. One playlist.'],['Crear Blend','Create Blend'],['Aceptar y crear Blend','Accept and create Blend'],['Consultar Blend','Check Blend'],['Cancelar solicitud','Cancel request'],['Conectando sus ADN','Connecting your musical DNA'],['Uniendo sus universos','Merging your worlds'],['Su Blend está listo','Your Blend is ready'],['Abrir playlist','Open playlist'],['Volver a consultar','Check again'],['Aún estamos aprendiendo','Still learning'],
['Inicio','Home'],['Buscar','Search'],['Biblioteca','Library'],['Ajustes','Settings'],['Preferencias','Preferences'],['Cuenta','Account'],['Sonido','Sound'],['App','App'],['Perfil','Profile'],['Ver perfil','View profile'],['Ver mi perfil','View my profile'],['Sesión, biblioteca y credenciales','Session, library and credentials'],['Iniciar sesión','Sign in'],['Cerrar sesión','Sign out'],['Servicios','Services'],['Telegram, Spotify e IA','Telegram, Spotify and AI'],['Notificaciones','Notifications'],['Avisos y permisos','Alerts and permissions'],['Audio y reproducción','Audio and playback'],['Calidad y conexión','Quality and connection'],['Ecualizador','Equalizer'],['Exclusivo de Nøise EQ','Exclusive to Nøise EQ'],['Descargas','Downloads'],['Almacenamiento y continuidad','Storage and continuity'],['Apariencia','Appearance'],['Modo y colores de Nøise','Nøise mode and colors'],['Idioma','Language'],['Acerca de','About'],['Versión e instalación','Version and installation'],['Tienda','Store'],['Importa Likes','Import Likes'],['Sincronizado','Synced'],['Tus experiencias','Your experiences'],['Reproducción','Playback'],['Configura los módulos de Inicio','Configure Home modules'],['Tu sesión personalizada','Your personalized session'],['Aleja el mapa de Connections e insiste para explorar el universo.','Zoom out of the Connections map and keep pinching to explore Universe.'],['Modo','Mode'],['Claro','Light'],['Oscuro','Dark'],['Sistema','System'],['Tema','Theme'],['General','General'],['Diseño','Design'],['Animaciones','Animations'],['Rendimiento','Performance'],['Nuevo diseño de Inicio','New Home design'],['Activa la nueva apariencia de Inicio.','Enable the new Home appearance.'],['Inicio personalizado','Customize Home'],['Orden y módulos visibles','Order and visible modules'],['Diseños','Designs'],['Estilo de carátula','Cover style'],['Híbrido utiliza el nuevo diseño solo cuando la portada está animada.','Hybrid uses the new design only when the cover is animated.'],['Activar diseño anterior de letras','Use previous lyrics design'],['Recupera las letras debajo del reproductor y el botón de descarga.','Restore lyrics below the player and the download button.'],['Activar diseño anterior de álbum','Use previous album design'],['Activar diseño anterior de artista','Use previous artist design'],['Activar diseño anterior de playlist','Use previous playlist design'],['Tu música para cada hora','Your music for every hour'],['Tu música favorita y nuevos descubrimientos.','Your favorite music and new discoveries.'],['Usa el planeta junto al favorito en el diseño inmersivo. En el diseño anterior, mantén presionada la carátula.','Use the planet next to the favorite in immersive mode. In the previous design, press and hold the cover.'],['Anterior','Previous'],['Nuevo','New'],['Híbrido','Hybrid'],['Portadas animadas','Animated covers'],['Duración del giro de portada','Cover rotation duration'],['Reloj','Clock'],['Reloj 24 Horas','24-hour clock'],['Letras','Lyrics'],['Compartir letra','Share lyrics'],['Compartir','Share'],['Reproduciendo ahora','Now playing'],['A continuación','Up next'],['Escuchando ahora','Now listening'],['Destacada','Featured'],['Recomendación','Recommendation'],['Canciones olvidadas','Forgotten songs'],['Recientes','Recent'],['Favoritas','Favorites'],['Favoritos','Favorites'],['Álbumes','Albums'],['Artistas','Artists'],['Canciones','Songs'],['Géneros','Genres'],['Música','Music'],['Todo','All'],['Buscar música','Search music'],['Buscar artista','Search artist'],['Limpiar búsqueda','Clear search'],['Actividad de amigos','Friends activity'],['Compartir lo que escucho','Share what I listen to'],['Tu top musical se comparte únicamente con tus amigos.','Your music charts are shared only with your friends.'],['Mensajes','Messages'],['Me gusta','Likes'],['Actividad','Activity'],['Aprobaciones','Approvals'],['No hay mensajes nuevos.','No new messages.'],['No hay notificaciones.','No notifications.'],['Abrir conversación','Open conversation'],['Descartar','Dismiss'],['Cerrar','Close'],['Volver','Back'],['Guardar','Save'],['Cancelar','Cancel'],['Eliminar','Delete'],['Aceptar','OK'],['Continuar','Continue'],['Activar','Enable'],['Desactivar','Disable'],['Reintentar','Retry'],['Cargando…','Loading…'],['Enviando…','Sending…'],['Enviar','Send'],['Sin conexión','Offline'],['En línea','Online'],['Centro de descargas','Download center'],['Administra tu música sin conexión.','Manage your offline music.'],['Subidas','Uploads'],['Continuidad de descargas','Download continuity'],['Recuperar descargas pendientes al abrir Nøise.','Resume pending downloads when opening Nøise.'],['La continuidad no envía avisos de progreso ni mantiene iOS activo.','Continuity does not send progress notifications or keep iOS active.'],['Notificarme cuando','Notify me when'],['Recibir me gusta de amigos','Receive likes from friends'],['Recibir mensajes','Receive messages'],['Descargar la cola completa','Complete the download queue'],['Notificaciones del dispositivo','Device notifications'],['Notificaciones persistentes','Persistent notifications'],['Activar y probar notificación','Enable and test notification'],['Administración','Administration'],['Moderación','Moderation'],['Usuarios colaboradores','Collaborating users'],['Almacenamiento','Storage'],['Centro de control','Control center'],['Pruebas','Tests'],['Aprobar','Approve'],['Rechazar','Reject'],['Agregar música manualmente','Manually upload music'],['Compartir pistas','Share tracks'],['Mezclas','Mixes'],['Centrar','Center'],['Alejar','Zoom out'],['Acercar','Zoom in'],['Explorando artistas…','Exploring artists…'],['Construyendo universo…','Building universe…'],['Universo completo','Universe complete'],['Preparando mapa…','Preparing map…'],['Tu música te espera','Your music awaits'],['Personaliza Nøise','Customize Nøise'],['Elige qué avisos quieres recibir','Choose which notifications to receive'],['Desactivar animaciones de ondas','Disable wave animations'],['Desactivar animaciones de portada','Disable cover animations'],['Desactivar animaciones generales','Disable general animations'],['Usar Liquid Glass','Use Liquid Glass'],['Nivel de Liquid Glass','Liquid Glass level'],['Se adapta a la portada actual','Adapts to the current cover'],['Reproducir','Play'],['Pausa','Pause'],['Siguiente','Next'],['Aleatorio','Shuffle'],['Repetir','Repeat']
];
// Additional interface and accessibility strings, shared by all views.
pairs.push(...`Elige el idioma de la interfaz|Choose the interface language
Español|Spanish
Inglés|English
Los nombres de canciones, artistas y playlists conservan su idioma original.|Song, artist and playlist names remain in their original language.
Ver todo|See all
Personalizar inicio|Customize Home
Tu biblioteca|Your library
Tu música, tu mundo.|Your music, your world.
Tu música, tu mundo|Your music, your world
Tu biblioteca comienza con una canción.|Your library starts with a song.
No hay canciones disponibles sin conexión.|No songs are available offline.
Tu música descargada, disponible sin internet.|Your downloaded music, available offline.
Tu música favorita y nuevos descubrimientos, sin fin.|Your favorite music and endless new discoveries.
HECHO PARA TI|MADE FOR YOU
HECHA PARA TI|MADE FOR YOU
Elige con IA|Choose with AI
Añadir música|Add music
Explorar tienda|Explore store
Añadido recientemente|Recently added
Tus playlists|Your playlists
Explorar biblioteca|Explore your library
Escuchado recientemente|Recently played
Todas las canciones|All songs
Búsquedas recientes|Recent searches
Tus búsquedas aparecerán aquí.|Your searches will appear here.
Limpiar|Clear
Destacado|Top result
Sin resultados|No results
No encontramos coincidencias.|No matches found.
Prueba con otro nombre.|Try another name.
Busca entre tus descargas.|Search your downloads.
Buscar música|Search music
Canción, artista, álbum, género o playlist|Song, artist, album, genre or playlist
Canción, artista o álbum|Song, artist or album
Canciones, artistas, álbumes y playlists.|Songs, artists, albums and playlists.
Búsqueda global|Global search
Búsqueda global directa en|Direct global search on
Búsqueda global requiere conexión y una Tienda configurada|Global search requires an internet connection and a configured Store
Modo local · buscando en descargas|Local mode · searching downloads
Modo local|Local mode
No se pudo completar la búsqueda|Could not complete the search
La búsqueda global no incluye géneros. Elige otra categoría.|Global search does not include genres. Choose another category.
Buscar en Música|Search Music
Buscar en la colección|Search the collection
Buscar en la selección|Search the selection
Buscar en|Search on
Busca en|Search on
Buscando en|Searching on
No se pudo limpiar el historial|Could not clear history
Mostrar más|Show more
Sin canciones|No songs
Sin álbumes|No albums
Sin artistas|No artists
Sin géneros|No genres
Sin playlists|No playlists
Canción|Song
Artista|Artist
ARTISTA|ARTIST
Álbum|Album
Género|Genre
Selección no disponible|Selection unavailable
Busca un artista.|Search for an artist.
Busca un artista del universo.|Search for an artist in Universe.
Nombre del artista|Artist name
Selección temporal de tu biblioteca y artistas relacionados.|Temporary selection from your library and related artists.
Regenerar selección|Regenerate selection
Guardar playlist|Save playlist
Guardada|Saved
Playlist guardada|Playlist saved
Playlist fijada|Playlist pinned
Playlist desfijada|Playlist unpinned
Opciones de playlist|Playlist options
Fijar playlist|Pin playlist
Desfijar playlist|Unpin playlist
Fijada|Pinned
Presiona para fijar|Tap to pin
Fija hasta cuatro playlists desde los tres puntos.|Pin up to four playlists from the three-dot menu.
Entendido|Got it
Nueva playlist|New playlist
Tu primera playlist|Your first playlist
Organiza tu música favorita.|Organize your favorite music.
Crea una playlist para empezar.|Create a playlist to get started.
Crea una lista para organizar tu música.|Create a playlist to organize your music.
Mis playlists|My playlists
Playlists guardadas|Saved playlists
Compartir playlist|Share playlist
Compartir canción|Share song
Compartir enlace|Share link
Compartir imagen|Share image
Compartir marcador|Share bookmark
Compartir fuera de Nøise|Share outside Nøise
Compartir perfil|Share profile
Cambiar portada de playlist|Change playlist cover
Subir portada|Upload cover
Eliminar portada|Remove cover
Seleccionar archivo|Select file
Seleccionar canciones|Select songs
Agregar canciones|Add songs
Agregar a favoritos|Add to favorites
Quitar de favoritos|Remove from favorites
Agregar a la cola|Add to queue
Agregar al final de la playlist|Add to end of playlist
Crear y agregar canción|Create and add song
Nombre|Name
Descripción|Description
Nombre de la playlist|Playlist name
Guardar cambios|Save changes
Editar|Edit
Editar playlist|Edit playlist
Eliminar playlist|Delete playlist
Copiar enlace|Copy link
Copiar código|Copy code
Quitar|Remove
Borrar|Clear
Reproducir todo|Play all
Reproducir a continuación|Play next
Cola de reproducción|Playback queue
Cerrar cola|Close queue
Cerrar letras|Close lyrics
Cerrar preview|Close preview
Cerrar resumen|Close summary
Cerrar ajustes|Close settings
Abrir Ajustes|Open Settings
Abrir menú|Open menu
Abrir menú de perfil|Open profile menu
Abrir reproductor|Open player
Minimizar reproductor|Minimize player
Minimizar|Minimize
Pantalla completa|Full screen
Pausar|Pause
Reanudar|Resume
Repetir canción|Repeat song
Aleatorio desactivado|Shuffle off
Activa Modo infinito para continuar|Enable infinite mode to continue
Activar música|Enable music
Canciones descargadas|Downloaded songs
Música descargada|Downloaded music
Descargar|Download
Descargada|Downloaded
Descargado|Downloaded
Cancelar descarga|Cancel download
Activar descarga automática|Enable automatic downloads
Descarga automática|Automatic downloads
Eliminar descargas|Delete downloads
Aún no has descargado música|You haven't downloaded music yet
Ver descargas|View downloads
Centro de descargas|Download center
Ajustes de descargas|Download settings
Preferencias de descarga|Download preferences
Proteger almacenamiento|Protect storage
Continuidad activa|Continuity enabled
Continuidad desactivada|Continuity disabled
Activar modo offline|Enable offline mode
Desactivar modo offline|Disable offline mode
No descargar con datos móviles.|Do not download using cellular data.
Safari no informa de forma fiable si la conexión es Wi-Fi o móvil.|Safari does not reliably identify Wi-Fi or mobile connections.
Pausar todas|Pause all
Reanudar todas|Resume all
En cola|Queued
Descargando|Downloading
Completada|Completed
Completado|Completed
Pendiente|Pending
Pausada|Paused
Pendientes|Pending
Fallida|Failed
Error|Error
Reintentar|Retry
Eliminar de R2|Delete from R2
Administra tus transferencias.|Manage your transfers.
Importación manual · R2|Manual import · R2
Importar / revisar archivos|Import / review files
Ver importación|View import
Envíos de Nøise K|Nøise K transfers
No hay canciones pendientes.|No pending songs.
Consultando solicitudes…|Checking requests…
Completar aprobación|Finish approval
Completar rechazo|Finish rejection
Aprobar álbum|Approve album
Ver canciones|View songs
Mis solicitudes|My requests
Minimizar aprobaciones|Minimize approvals
Secciones de notificaciones|Notification sections
Mensajes nuevos|New messages
No hay mensajes nuevos.|No new messages.
No hay notificaciones.|No notifications.
No tienes notificaciones sociales.|You have no social notifications.
Aviso dentro de Nøise, sin notificación del sistema.|In-app alert without a system notification.
Notificación del dispositivo al recibir un mensaje fuera de la conversación abierta.|Device notification for messages received outside the open conversation.
Completar una subida|Complete an upload
Importación finalizada correctamente.|Import completed successfully.
Recibir solicitudes de aprobación|Receive approval requests
Nuevas canciones pendientes de revisión.|New songs awaiting review.
Completar la sincronización de fotos|Finish syncing photos
Resumen de fotos de artistas.|Artist photo summary.
Completar la sincronización de géneros|Finish syncing genres
Número de canciones afectadas.|Number of songs affected.
Avisos de las tandas de Spotify y Telegram.|Spotify and Telegram batch alerts.
Permite avisos del sistema cuando el navegador los admite.|Allow system alerts when supported by your browser.
Los avisos se generan mientras Nøise puede ejecutarse. iOS puede suspender la app; no hay Web Push remoto ni ejecución permanente.|Alerts are generated while Nøise can run. iOS can suspend the app; remote Web Push and permanent background execution are not available.
Reenviar link|Resend link
Confirmación del bot|Bot confirmation
Tanda subida|Batch uploaded
Permiso|Permission
permitido|allowed
bloqueado|blocked
sin autorización|not authorized
no compatible|not supported
no disponible|unavailable
Perfil público|Public profile
Tu perfil|Your profile
Usuario|User
Usuarios|Users
Amigo|Friend
Amigos|Friends
No es amigo|Not a friend
Mensaje|Message
Bandeja de entrada|Inbox
Administrar amigos|Manage friends
Agregar amigo|Add friend
Agregar por código|Add by code
Mi código|My code
Código de amigo|Friend code
Copiar código de amigo|Copy friend code
Generar otro código|Generate another code
Tu código de amigo|Your friend code
Comparte tu código con quien quieras agregar. Introducir un código válido crea una amistad mutua.|Share your code with someone you want to add. Entering a valid code creates a mutual friendship.
Agrega amigos para conversar.|Add friends to chat.
Agrega amigos para ver lo que escuchan.|Add friends to see what they're listening to.
Nadie está escuchando ahora.|Nobody is listening right now.
Conversación|Conversation
Cargando conversación…|Loading conversation…
Aún no hay mensajes.|No messages yet.
Escribe un mensaje|Write a message
Escribe aquí|Write here
Sin conexión · actividad suspendida|Offline · activity paused
Conectando actividad de amigos…|Connecting to friends' activity…
Actividad musical|Music activity
Artistas recientes|Recent artists
Todavía no hay artistas recientes.|No recent artists yet.
Aún no hay actividad reciente compartida.|No shared recent activity yet.
Cambiar fotografía|Change photo
Subir imagen|Upload image
Editar perfil|Edit profile
Guardar perfil|Save profile
Nombre de usuario|Username
Cerrar sesión|Sign out
Sesión caducada|Session expired
Volver a iniciar sesión|Sign in again
Correo|Email
Contraseña|Password
Cambiar contraseña|Change password
Contraseña actualizada.|Password updated.
Contraseña inicial|Initial password
Configuración guardada|Configuration saved
Conecta tu propio despliegue de Nøise|Connect your own Nøise deployment
Configura tus credenciales|Configure your credentials
Credenciales|Credentials
Autenticación de tu cuenta|Account authentication
Cuenta, apariencia, audio y más|Account, appearance, audio and more
Sesión, biblioteca y credenciales|Session, library and credentials
Solo en este dispositivo|On this device only
Los cambios locales se conservan.|Local changes are preserved.
Modo local · cambios guardados en este dispositivo|Local mode · changes saved on this device
Cambios pendientes|Pending changes
Sincronizando…|Syncing…
No se pudo sincronizar|Could not sync
Biblioteca y estadísticas sincronizadas|Library and statistics synced
Inicia sesión para sincronizar tus playlists y registrar estadísticas.|Sign in to sync playlists and record statistics.
Tus playlists, favoritos y estadísticas se sincronizan automáticamente. Las descargas y preferencias siguen siendo locales.|Your playlists, favorites and statistics sync automatically. Downloads and preferences stay on this device.
Personaliza el aspecto de Nøise|Customize the look of Nøise
Los temas se guardan en este dispositivo. El modo claro, oscuro, OLED o del sistema se puede combinar con cualquier paleta.|Themes are stored on this device. Light, dark, OLED or system mode can be used with any palette.
Activa la interfaz de cristal sin modificar el tema original.|Enable the glass interface without changing the original theme.
Ajusta la presencia general del cristal, su transparencia y reflejos.|Adjust the overall glass effect, transparency and reflections.
Blur de Liquid Glass|Liquid Glass blur
Refracción de Liquid Glass|Liquid Glass refraction
Tamaño de refracción|Refraction size
Actualizaciones de refracción|Refraction updates
Controla el desenfoque y la opacidad por separado. Solo se aplica si Liquid Glass está activo.|Control blur and opacity independently. Applies only when Liquid Glass is enabled.
Controla la deformación óptica de forma independiente.|Control optical distortion independently.
Ajusta el ancho del borde curvo del cristal sin cambiar la fuerza de distorsión.|Adjust the width of the curved glass edge without changing distortion strength.
Límite de actualizaciones por segundo cuando cambia el contenido. No realiza consultas de red ni actualizaciones en reposo.|Limit updates per second when content changes. Does not make network requests or update while idle.
0% · Original|0% · Original
100% · Cristal|100% · Glass
0% · Transparente|0% · Transparent
100% · Difuso|100% · Diffuse
0% · Sin distorsión|0% · No distortion
100% · Máxima|100% · Maximum
0% · Borde fino|0% · Thin edge
100% · Zona amplia|100% · Wide area
1 Hz · Ahorro|1 Hz · Power saving
30 Hz · Fluidez|30 Hz · Smooth
Oculta las ondas de Flow, letras y modo carro.|Hide waves in Flow, lyrics and car mode.
Cambia la carátula sin giro ni contracción animada.|Change covers without animated rotation or shrinking.
Reduce las transiciones y efectos de la interfaz.|Reduce interface transitions and effects.
Se aplica a todos los reproductores. Predeterminado: 820 ms.|Applies to all players. Default: 820 ms.
Formato de la hora en el modo automóvil.|Time format in car mode.
Prioriza las letras japonesas originales (kanji y kana) cuando estén disponibles.|Prioritize original Japanese lyrics (kanji and kana) when available.
Resalta cada palabra cuando existen tiempos reales. Si no, usa las letras normales.|Highlight each word when word timings exist. Otherwise, use normal lyrics.
Proveedor de Lyric Sync|Lyric Sync provider
Automático consulta ambos. La elección manual busca solo en ese proveedor.|Automatic checks both providers. Manual selection searches only that provider.
Automático|Automatic
Recupera la cabecera original del álbum.|Restore the original album header.
Recupera la cabecera original del artista.|Restore the original artist header.
Recupera la cabecera original de las playlists.|Restore the original playlist header.
Secciones de apariencia|Appearance sections
Restablecer inicio|Reset Home
Elige qué aparece y en qué orden|Choose what appears and in which order
Recomendaciones|Recommendations
Tu música para cada hora|Your music for every hour
No disponible aún, estoy aprendiendo de ti|Not available yet; I'm learning your tastes
Sesión actual · Abrir reproductor|Current session · Open player
Activar Nøise Connections|Enable Nøise Connections
Activar Nøise K|Enable Nøise K
Tu música favorita y nuevos descubrimientos.|Your favorite music and new discoveries.
Modelo descargado|Model downloaded
Descargar modelo|Download model
Eliminar modelo|Remove model
29.7 MB de modelo + motor ONNX. Instalación opcional.|29.7 MB model + ONNX engine. Optional installation.
MDX-Net 9482 · quitar voz de la canción|MDX-Net 9482 · remove vocals from songs
Subir instrumental solo cuando otro dispositivo lo solicita.|Upload instrumentals only when another device requests them.
Solo voz|Vocals only
Volumen de voz|Vocal volume
Conoce el algoritmo de recomendaciones|Learn about the recommendation algorithm
Construcción del mapa|Map construction
Universo completo|Universe complete
Este artista aparecerá al completar su generación.|This artist will appear when its generation is complete.
Ajustes del mapa|Map settings
Controla la calidad y la conexión de tu música|Control your music quality and connection
Recomendaciones personalizadas|Personalized recommendations
ADN utiliza escuchas, favoritos y omisiones para adaptar Flow, DJ y A continuación. Las señales se sincronizan con tu cuenta y el administrador puede consultar el aprendizaje musical.|DNA uses plays, favorites and skips to adapt Flow, DJ and Up Next. Signals sync with your account and the administrator can view music learning.
Calidad en la nube|Cloud quality
Una sola copia optimizada|One optimized copy
Calidad de descarga|Download quality
Predeterminada para nuevas descargas|Default for new downloads
Modo sin conexión|Offline mode
Solo archivos guardados|Saved files only
Normalización de volumen|Volume normalization
Nivela diferencias de volumen de forma adaptativa.|Adaptively balance volume differences.
Mezcla el final y el inicio de canciones consecutivas.|Blend the end and beginning of consecutive songs.
Duración de crossfade|Crossfade duration
Reproducción sin pausas|Gapless playback
Prepara la siguiente canción sin mezclarla; el crossfade tiene prioridad.|Prepare the next song without mixing; crossfade takes priority.
iOS no soporta esta función.|iOS does not support this feature.
Este navegador no soporta esta función.|This browser does not support this feature.
Reproducción automática|Autoplay
Continúa con música similar al terminar la cola, si Repetir está desactivado.|Continue with similar music when the queue ends if Repeat is off.
Configurar reproducción automática|Configure autoplay
Similitud artística|Artist similarity
Similitud de género|Genre similarity
Afinación independiente de Flow y DJ|Independent tuning for Flow and DJ
Afinar sesión|Tune session
Permitir mezclas|Allow mixes
Permitir Mezclas|Allow mixes
Activar mezclas|Enable mixes
Desactivar mezclas|Disable mixes
Mezclas del propietario|Owner's mixes
Niveles|Levels
Ecualizador paramétrico|Parametric equalizer
Restablecer|Reset
Ganancia|Gain
Frecuencia|Frequency
Bajos|Bass
Agudos|Treble
Volumen|Volume
Balance|Balance
Velocidad durante transición|Transition speed
Duración de transición|Transition duration
Copiar layout en bajos|Copy layout to bass
Fijar punto|Set point
Eliminar puntos|Delete points
Conecta tu telegram y spotify en servicios.|Connect Telegram and Spotify in Services.
Inicia sesión en Nøise para configurar tus conexiones.|Sign in to Nøise to configure your connections.
Ir a Servicios|Go to Services
La tienda necesita internet. Tu música descargada sigue disponible.|The Store requires internet. Your downloaded music remains available.
Conecta Telegram desde Servicios antes de importar.|Connect Telegram in Services before importing.
Conecta Spotify para realizar la búsqueda global.|Connect Spotify to perform global searches.
Conectar Spotify|Connect Spotify
Conectar Telegram|Connect Telegram
Conectar Deezer|Connect Deezer
Conectando con Spotify…|Connecting to Spotify…
Conectado|Connected
Desconectado|Disconnected
Conectar|Connect
Desconectar|Disconnect
Probar conexión|Test connection
Procesos de bajo consumo|Low-power processes
Modo inteligente|Smart mode
Tienda integrada|Integrated Store
Proveedor de Tienda|Store provider
Automático usa Spotify cuando esté disponible y Deezer como alternativa.|Automatic uses Spotify when available, with Deezer as fallback.
Busca álbumes y artistas en Deezer.|Search albums and artists on Deezer.
Importar Likes|Import Likes
Importar música|Import music
Importar|Import
Subir todos|Upload all
Descargar todos|Download all
Subir música|Upload music
Borrar tareas|Clear tasks
Tareas pendientes|Pending tasks
Procesando|Processing
Comprimir|Compress
Comprimiendo|Compressing
Subiendo|Uploading
Descargando…|Downloading…
En progreso|In progress
Por descargar|To download
Por subir|To upload
Sin información disponible|No information available
Información no disponible|Information unavailable
Conoce este artista|Get to know this artist
Conoce este álbum|Get to know this album
Conoce esta canción|Get to know this song
Cargando descripción|Loading description
Descripción generada por IA|AI-generated description
Fuente: Deezer|Source: Deezer
Usar IA para DJ|Use AI for DJ
Usar IA en DJ|Use AI in DJ
Proveedor de IA|AI provider
Modo perpetuo|Perpetual mode
Modo infinito|Infinite mode
Proactivo|Proactive
Detener DJ|Stop DJ
Limpiar historial|Clear history
Preparando respuesta|Preparing response
Enviar petición|Send request
Conversación con Nøise DJ|Conversation with Nøise DJ
Colección del DJ|DJ collection
Buscar canciones|Search songs
Buscar canciones en la colección|Search songs in collection
Buscar de nuevo|Search again
Artistas escuchados|Artists listened to
Artistas y álbumes|Artists and albums
Artistas de la canción|Song artists
Artista del álbum|Album artist
Artistas de la pista|Track artists
También aparece en|Also appears on
Otros álbumes|Other albums
Sencillos|Singles
Sin álbum|No album
Sin artista|Unknown artist
Contenido explícito|Explicit content
Artista desconocido|Unknown artist
Título desconocido|Unknown title
Marcadores|Bookmarks
Guardar marcador|Save bookmark
Eliminar marcador|Delete bookmark
No hay marcadores|No bookmarks
Tu sesión de hoy aparecerá a las 20:00 si escuchaste música.|Today's session will appear at 8 PM if you listened to music.
Tu primera sesión|Your first session
Abrir tu resumen mensual|Open your monthly recap
Estadísticas|Statistics
Resumen|Overview
Día más musical|Most musical day
Personalidad|Personality
Racha mensual|Monthly streak
En bucle|On repeat
Obsesión del mes|Obsession of the month
Ver playlist|View playlist
Hoy|Today
Semana|Week
Mes|Month
Año|Year
7 días|7 days
30 días|30 days
Racha|Streak
Escuchas|Plays
Tiempo escuchado|Listening time
Canciones escuchadas|Songs listened to
Tus artistas|Your artists
Tus canciones|Your songs
Tu música. Tu momento.|Your music. Your moment.
TU MES EN MÚSICA|YOUR MONTH IN MUSIC
Batería|Battery
Hora local|Local time
Modo carro|Car mode
Modo automóvil|Car mode
Modo carro. Desliza hacia abajo para minimizar|Car mode. Swipe down to minimize
Desde|From
Álbum:|Album:
Desde:|From:
Dispositivo|Device
Escuchando en otro dispositivo|Listening on another device
En este dispositivo|On this device
Finalizar sesión|End session
Salir de la sesión|Leave session
Invita a tus amigos y escuchen al mismo ritmo.|Invite friends and listen together.
Tú diriges la sesión.|You host the session.
Escuchando junto al anfitrión.|Listening with the host.
Anfitrión|Host
Invitaciones|Invitations
Invitar|Invite
Invitar amigos|Invite friends
Escuchar en ambos|Listen on both
Escuchar en mi dispositivo|Listen on my device
Cada participante propone una canción y tiene un voto por ronda. Solo el anfitrión controla la reproducción.|Each participant proposes a song and has one vote per round. Only the host controls playback.
Canciones propuestas|Proposed songs
Votar|Vote
Cerrar votación|Close voting
Convertir en Nøise Party|Switch to Nøise Party
Volver a Nøise Share|Return to Nøise Share
Actualización disponible|Update available
Buscar actualización|Check for update
Actualizar ahora|Update now
Actualizar|Refresh
Actualizar catálogo|Refresh catalog
Actualizar metadatos|Refresh metadata
Cambios de esta versión|What's new
Novedades|What's new
Más tarde|Later
Instalar Nøise|Install Nøise
Instala Nøise desde el menú de tu navegador. En iOS: Safari → Compartir → Añadir a pantalla de inicio.|Install Nøise using your browser menu. On iOS: Safari → Share → Add to Home Screen.
Acceso reservado al administrador|Administrator access only
Acceso restringido|Restricted access
Inicia sesión como propietario.|Sign in as the owner.
Herramientas de prueba del administrador|Administrator testing tools
Prueba la campana de finalización y el aviso dentro de Nøise.|Test the completion bell and Nøise in-app alert.
Notificación Test|Test notification
Aprendizaje musical y decisiones del algoritmo|Music learning and algorithm decisions
Convertir en moderador|Make moderator
Permisos del moderador|Moderator permissions
Sin permisos asignados.|No permissions assigned.
Eliminar canciones de R2|Delete songs from R2
Añadir usuario|Add user
Eliminar usuario|Remove user
Crear usuario|Create user
Cargar usuarios|Load users
Consultar ADN|View DNA
Consulta las señales sincronizadas de un usuario.|View a user's synced signals.
Administración de la nube|Cloud administration
Gestiona el espacio local y en la nube|Manage local and cloud storage
Este dispositivo|This device
Uso del sitio|Site usage
Cuota estimada|Estimated quota
Medición de música y PostgreSQL|Music and PostgreSQL usage
Almacenamiento y simulador R2|Storage and R2 simulator
Actualizar consumo R2|Refresh R2 usage
Actualizar métricas de Supabase|Refresh Supabase metrics
Actualizar R2|Refresh R2
Acerca de|About
No hay canciones|No songs
Audio no disponible|Audio unavailable
Canción no disponible|Song unavailable
No se pudo guardar la biblioteca|Could not save your library
No se pudo confirmar el guardado|Could not confirm save
Ocurrió un error|Something went wrong
Inténtalo de nuevo|Try again
Sin información|No information`.split('\n').map(line=>line.split('|')));
pairs.push(...`Nøise — Tu música, tu mundo|Nøise — Your music, your world
TU COLECCIÓN|YOUR COLLECTION
Crear playlist|Create playlist
Sincronizar fotos de artistas|Sync artist photos
Sincronizar géneros|Sync genres
Envíos Nøise K|Nøise K transfers
Conversiones Nøise K|Nøise K conversions
Importar canción|Import song
Selección de canciones|Song selection
Salir de selección|Exit selection
0 seleccionadas|0 selected
Seleccionar todo|Select all
Opciones de selección|Selection options
Elige una canción|Choose a song
Posición de reproducción|Playback position
Abrir reproductor a pantalla completa|Open full-screen player
Tu menú ahora está aquí|Your menu is now here
Toca tu foto de perfil para abrirlo. El gesto lateral ya no es necesario.|Tap your profile photo to open it. The side gesture is no longer needed.
Abrir álbum de la canción|Open song album
Progreso de Tienda|Store progress
Noche profunda|Deep night
Hora simulada|Simulated time
Marcadores musicales|Music bookmarks
Ver todas|View all
Quitar voz|Remove vocals
Nøise Connections. Volver a la carátula|Nøise Connections. Return to cover
Presiona aquí para salir|Tap here to exit
Abrir Nøise Connections|Open Nøise Connections
Posición|Position
Descargar canción|Download song
Mostrar letras|Show lyrics
Volumen del reproductor|Player volume
Descargar letra|Download lyrics
Abrir letra a pantalla completa|Open full-screen lyrics
Letra sincronizada|Synced lyrics
Ver cola de reproducción|View playback queue
Fin de la cola|End of queue
Pausar o reanudar. Desliza para cambiar de canción o abrir menú|Pause or resume. Swipe to change songs or open the menu
Sin repetir|Repeat off
Abrir Nøise DJ|Open Nøise DJ
Volver al reproductor|Return to player
Carrusel de playlists|Playlist carousel
Volver a playlists|Return to playlists
Volver al reproductor. Desliza la portada hacia abajo|Return to player. Swipe the cover down
Reproducción aleatoria|Shuffle playback
Volver al menú|Return to menu
Dictar búsqueda|Dictate search
Reiniciar ahora|Restart now
Tu resumen mensual|Your monthly recap
Progreso de las historias|Story progress
Historia anterior|Previous story
Siguiente historia|Next story
Letras a pantalla completa|Full-screen lyrics
Editar letra|Edit lyrics
Guardar imagen|Save image
Votación de Nøise Party|Nøise Party voting
Preparando votación|Preparing vote
0 propuestas|0 proposals
Siguiente en reproducción|Up next
Reordenar playlist|Reorder playlist
Cancelar y cerrar|Cancel and close
Guardar orden|Save order
Migrar visibilidad|Migrate visibility
Publicación compartida en R2|Shared publication in R2
Subir foto|Upload photo
Ver en Spotify|View on Spotify
Usa fotografías propias o con permiso de reutilización.|Use your own photos or those you have permission to reuse.
Ver más fotografías|View more photos
Usar fotografía|Use photo
Deezer · Álbum y artista, hasta 3 en paralelo. Reanudación automática y una sola publicación en R2.|Deezer · Album and artist, up to 3 in parallel. Automatic resume and a single publication in R2.
Progreso de sincronización|Sync progress
Iniciar sincronización|Start sync
Descartar tarea|Dismiss task
Sincronizar artistas|Sync artists
Preparando artistas…|Preparing artists…
Minimizar importación|Minimize import
No se pudo abrir Nøise|Could not open Nøise
Tu biblioteca y descargas se conservan.|Your library and downloads are preserved.
Tus conexiones y proveedores|Your connections and providers
Sesión conservada|Session preserved
Configurar cuenta|Configure account
Client ID configurado|Client ID configured
Catálogo público ·|Public catalog ·
· Configurado|· Configured
· Sin configurar|· Not configured
Cómo conseguir tus credenciales|How to get your credentials
Abre my.telegram.org e inicia sesión con tu número.|Open my.telegram.org and sign in with your number.
Entra a API development tools y crea una aplicación si todavía no tienes una.|Go to API development tools and create an application if you don't already have one.
Abrir Telegram API|Open Telegram API
Disponible al recuperar internet.|Available when internet returns.
Inicia sesión en Nøise para conectar Telegram.|Sign in to Nøise to connect Telegram.
Conecta tu propia aplicación|Connect your own application
Cómo conseguir tu Client ID|How to get your Client ID
Entra a Spotify for Developers e inicia sesión.|Go to Spotify for Developers and sign in.
En Dashboard, crea o abre una aplicación y selecciona Web API.|In the Dashboard, create or open an application and select Web API.
Añade exactamente la Redirect URI que aparece abajo en los ajustes de tu aplicación.|Add the exact Redirect URI shown below in your application settings.
Copia el Client ID, guárdalo aquí y pulsa Conectar Spotify. No necesitas Client Secret.|Copy the Client ID, save it here and tap Connect Spotify. You do not need a Client Secret.
Abrir Spotify Dashboard|Open Spotify Dashboard
Client ID de tu aplicación|Application Client ID
Proveedor de catálogo|Catalog provider
Cómo usar Deezer|How to use Deezer
El catálogo público de artistas y álbumes no necesita Client ID ni Redirect URI.|The public catalog of artists and albums does not require a Client ID or Redirect URI.
Selecciona Deezer para consultar su catálogo directamente o Automático para usar Spotify y cambiar a Deezer si no está disponible.|Select Deezer to search its catalog directly, or Automatic to use Spotify and fall back to Deezer when unavailable.
Las listas privadas y los Likes de Spotify conservan su conexión original.|Private playlists and Spotify Likes retain their original connection.
Documentación de Deezer|Deezer documentation
Proveedor de Tienda integrada|Integrated Store provider
Las consultas se realizan mediante tu Worker. No necesitas copiar ninguna credencial de Deezer.|Requests are made through your Worker. No Deezer credentials are required.
Elige el proveedor de Nøise Data y DJ|Choose the Nøise Data and DJ provider
Obtener API key|Get API key
Las consultas pueden generar cargos en tu cuenta del proveedor. La clave se cifra en el servidor y no se sincroniza con la biblioteca.|Requests may incur charges on your provider account. The key is encrypted on the server and is not synced with your library.
Guardar clave|Save key
Interpreta la petición una sola vez. Las colecciones se crean en el dispositivo.|Interpret the request once. Collections are created on the device.
Diagnóstico local de las respuestas híbridas: JSON, tiempos y nodos.|Local diagnostics for hybrid responses: JSON, timing and nodes.
Clave guardada|Key saved
Tiempo de espera agotado|Request timed out
Tu biblioteca personal|Your personal library
Muy similares|Very similar
Mismo estilo|Same style
Descargar e instalar|Download and install
MDX-Net instalado|MDX-Net installed
No se pudo iniciar la conversión|Could not start conversion
Abrir Telegram|Open Telegram
Afinidad por género musical|Music genre affinity
Agrega a esta persona como amigo para ver sus playlists.|Add this person as a friend to view their playlists.
Agregar a playlist|Add to playlist
Ajustes de secuencia|Sequence settings
al mes|per month
Algoritmo de recomendaciones|Recommendation algorithm
ALMACENAMIENTO LOCAL|LOCAL STORAGE
Almacenamiento social y personal|Social and personal storage
Almacenamiento Standard respecto a 10 GB|Standard storage out of 10 GB
Alternativas en esa decisión|Alternatives in that decision
Aperturas de chats por usuario/día|Chat opens per user/day
Aportes al peso base|Base weight contributions
Artistas · afinidad aprendida|Artists · learned affinity
Aún no hay pistas filtradas guardadas.|No filtered tracks have been saved yet.
Biblioteca actual|Current library
Buscando canciones afines…|Finding similar songs…
Buscar portada|Find cover
Buscar usuario|Find user
Calculando espacio del navegador…|Calculating browser storage…
Cambiar foto del artista|Change artist photo
Canciones adicionales|Additional songs
Cargando biblioteca|Loading library
Cloudflare incluye 10 GB-mes de Standard al mes para toda la cuenta. Esta medición es el tamaño actual del bucket de Nøise, no el consumo facturado ni un límite de capacidad.|Cloudflare includes 10 GB-month of Standard storage per month for the entire account. This measurement is the current size of the Nøise bucket, not billed usage or a capacity limit.
Comparación de audio y año|Audio and year comparison
Comparte tu playlist original. Los amigos que la guarden recibirán sus cambios.|Share your original playlist. Friends who save it will receive its updates.
Configuración de solo lectura. Importa un archivo JSON con los cuatro valores del despliegue. Solo se admite la clave pública de Supabase.|Read-only configuration. Import a JSON file with the four deployment values. Only the public Supabase key is supported.
Confirmación|Confirmation
Consulta manual. No se generan solicitudes mientras esperas.|Manual query. No requests are generated while you wait.
Consulta Spotify o Deezer al entrar a un artista y amplía las búsquedas sin resultados, solo con internet.|Query Spotify or Deezer when opening an artist and extend searches with no results, online only.
Consultando almacenamiento…|Checking storage…
Consultando playlist…|Checking playlist…
Copiar pendientes|Copy pending items
Crear y agregar|Create and add
Cuotas de referencia|Reference quotas
Código antiguo: copia histórica, no vinculable.|Old code: historical copy, cannot be linked.
Código de playlist|Playlist code
Desarrollado por CrissMzs|Developed by CrissMzs
Descargando original…|Downloading original…
Descargar toda la música|Download all music
Descargas finalizadas|Completed downloads
Describe el artista, género o ambiente…|Describe the artist, genre or mood…
Descubre lo que más escuchaste|Discover what you listened to most
Desglose por tabla|Breakdown by table
Dev Tooltip · Ver diagnóstico|Dev Tooltip · View diagnostics
Dispositivos por usuario|Devices per user
DJ proactivo|Proactive DJ
Ediciones encontradas. Selecciona la correcta:|Editions found. Select the correct one:
El enlace abre Nøise. El contenido requiere una cuenta autorizada.|The link opens Nøise. The content requires an authorized account.
Elige una canción de tu biblioteca para proponerla.|Choose a song from your library to propose.
Eliminando objetos…|Deleting objects…
Eliminar amigo|Remove friend
en base de datos|in database
En la sesión|In the session
en música.|with music.
Enlace de Spotify|Spotify link
Enviando selección…|Sending selection…
Errores pendientes|Pending errors
Escribe exactamente|Type exactly
Escucha en ambos|Listen on both
Escucha en compañía|Listen together
Escucha en mi dispositivo|Listen on my device
Escuchando en otro dispositivo. Cambiar a este dispositivo|Listening on another device. Switch to this device
Espacio ocupado|Used space
Espacio ocupado por pistas|Space used by tracks
Estimación incremental, no facturación. No incluye música, perfiles, latidos, reconexiones ni tráfico de otros servicios.|Incremental estimate, not billing. Excludes music, profiles, heartbeats, reconnections and other service traffic.
Exportar playlists|Export playlists
Generando código…|Generating code…
Generando referencia permanente…|Generating permanent reference…
Grafo de afinidad|Affinity graph
Guarda nuevas canciones solo en este dispositivo.|Save new songs on this device only.
Guardado en|Saved to
Guardando numeración…|Saving track numbers…
Guardar contraseña|Save password
Guardar permisos|Save permissions
Géneros · afinidad aprendida|Genres · learned affinity
Hasta dos descargas simultáneas. Los errores se reintentan automáticamente hasta dos veces.|Up to two simultaneous downloads. Errors are retried automatically up to two times.
Hay canciones antiguas que necesitan revisión de artistas y numeración. Puedes hacerlo ahora o más tarde en Perfil → Audio y reproducción.|Older songs need artist and track number review. You can do it now or later in Profile → Audio and playback.
Hay perfiles con el mismo nombre. Elige el correcto para completar la discografía.|There are profiles with the same name. Choose the correct one to complete the discography.
Hecha para ti|Made for you
Importado desde Spotify|Imported from Spotify
Importar config file|Import config file
Importar playlists|Import playlists
Incluye las canciones que agregues en el futuro.|Include songs you add in the future.
Información del álbum|Album information
Iniciar Nøise Flow|Start Nøise Flow
Inicio sincronizado|Synced start
Instrumental guardado|Instrumental saved
Introduce los totales previstos de la cuenta. Si los dejas vacíos, solo se estima el almacenamiento.|Enter the expected account totals. If left empty, only storage is estimated.
JSON de la IA · validado|AI JSON · validated
La libertad en nodo permite explorar colaboradores, artistas afines y géneros relacionados. Las peticiones exclusivas conservan sus límites.|Node freedom allows exploration of collaborators, similar artists and related genres. Exclusive requests retain their limits.
La similitud artística y las características de cada canción tienen prioridad. Incluso con los sliders al mínimo, se conserva el estilo de la sesión. El ADN solo afina recomendaciones compatibles.|Artist similarity and individual song characteristics have priority. Even with sliders at minimum, the session style is preserved. DNA only fine-tunes compatible recommendations.
La versión original se reemplazará solo tras guardar correctamente la nueva copia en R2.|The original version will be replaced only after the new copy is saved successfully in R2.
Las canciones sin género todavía no aparecen en estas colecciones.|Songs without genre information do not appear in these collections yet.
Las próximas descargas aparecerán aquí.|Upcoming downloads will appear here.
Limita las descargas, compresiones y subidas a 2 por etapa. Desactivado: hasta 3.|Limit downloads, compression and uploads to 2 per stage. Disabled: up to 3.
LIMPIAR R2|CLEAR R2
Los cambios se aplicarán a todas las canciones de este álbum.|Changes will apply to all songs on this album.
Mapa de calor · últimos 84 días|Heat map · last 84 days
Mensajes por usuario al día|Messages per user per day
Metadatos por canción|Metadata per song
Mi momento favorito|My favorite moment
Mi playlist|My playlist
Modo de escucha|Listening mode
Máx. mensual|Monthly max
Nada descargando|Nothing downloading
No encontramos coincidencias en tu biblioteca. ¿Quieres buscar en el catálogo de la Tienda?|No matches in your library. Search the Store catalog?
No encontramos una edición con coincidencias seguras de título, artista y duración. No se modificó ninguna pista.|No edition with reliable title, artist and duration matches was found. No tracks were changed.
No hay canciones en R2.|No songs in R2.
No hay datos suficientes de canciones. Puedes simular por GB.|Not enough song data. You can simulate by GB.
No hay envíos en esta sesión.|No transfers in this session.
No hay más amigos disponibles para invitar.|No more friends available to invite.
No hay más canciones afines disponibles.|No more similar songs available.
No hay otros colaboradores.|No other collaborators.
No se modificó ninguna canción. Puedes reintentar la consulta.|No songs were changed. You can retry the query.
No se seleccionaron pistas con suficiente afinidad.|No tracks with sufficient affinity were selected.
No se subieron canciones nuevas.|No new songs were uploaded.
No tiene playlists.|No playlists.
No tienes conversaciones disponibles. Agrega amigos para comenzar.|You have no conversations. Add friends to get started.
No tienes playlists. Crea una para agregar estas canciones.|You have no playlists. Create one to add these songs.
Nombre del álbum|Album name
Nombre o correo|Name or email
Nueva contraseña|New password
Número de pista|Track number
Opciones de canción|Song options
Opciones de Telegram|Telegram options
Ordenadas por la misma secuencia automática de Flow.|Ordered by the same automatic Flow sequence.
Otras cuotas gratuitas|Other free quotas
para autorizar el borrado definitivo.|to authorize permanent deletion.
Pega el código de una playlist de Nøise para crear una copia en tu biblioteca.|Paste a Nøise playlist code to create a copy in your library.
Pendiente de aprobación|Pending approval
Pendientes de unirse|Waiting to join
Perfil de aprendizaje|Learning profile
Peso artístico no registrado.|Artist weight not recorded.
Plan gratuito · referencia por proyecto|Free plan · per-project reference
Playlist compartida|Shared playlist
Playlist temporal|Temporary playlist
Preguntas sugeridas|Suggested questions
Promedio estimado de música, portadas y fotos de artistas por canción del catálogo.|Estimated average music, cover and artist photo storage per song in the catalog.
Promedio por canción|Average per song
PROYECCIÓN MENSUAL|MONTHLY PROJECTION
Puntuación histórica no registrada.|Historical score not recorded.
Quitar artista|Remove artist
Realtime: 2,000,000 eventos/mes · 200 conexiones. Workers: 100,000 solicitudes/día. R2 Standard: 10 GB-mes, 1,000,000 clase A y 10,000,000 clase B al mes. PostgreSQL: 500 MB. Las cuotas de R2 son compartidas por los buckets.|Realtime: 2,000,000 events/month · 200 connections. Workers: 100,000 requests/day. R2 Standard: 10 GB-month, 1,000,000 Class A and 10,000,000 Class B per month. PostgreSQL: 500 MB. R2 quotas are shared by buckets.
Rechazar invitación|Decline invitation
Reduce automáticamente los procesos si detecta saturación y recupera capacidad cuando se estabiliza el dispositivo.|Automatically reduce processes when saturation is detected, and recover capacity when the device stabilizes.
Reemplazarás el original por una copia MP3 a 128 kbps y se conservará el identificador. Esta compresión pierde información de audio.|Replace the original with a 128 kbps MP3 copy while preserving its identifier. This compression loses audio information.
Refuerzo de la sesión|Session reinforcement
Reglas del procesamiento|Processing rules
Relación calculada con tu biblioteca local.|Relationship calculated with your local library.
Renueva tu sesión sin perder tus datos locales.|Renew your session without losing local data.
Reproduce una canción para explorar sus conexiones.|Play a song to explore its connections.
Respuesta del chat|Chat response
Revisando variantes de nombres…|Checking name variants…
Ruta de afinidad|Affinity path
Récords personales · global|Personal records · all time
Se conservará el orden de las coincidencias. Las pendientes no se agregarán hasta que estén en tu catálogo. Puedes guardar su listado.|Matching order will be preserved. Pending songs will not be added until they are in your catalog. You can save their list.
Se eliminarán permanentemente TODOS los objetos del bucket privado de Nøise: canciones, portadas, archivos antiguos y portadas huérfanas. No se puede deshacer.|ALL objects in the private Nøise bucket will be permanently deleted: songs, covers, old files and orphaned covers. This cannot be undone.
Secciones de estadísticas|Statistics sections
Selecciona un ambiente y explora el día en el mismo reproductor.|Select a mood and explore the day in the same player.
Selecciona un usuario|Select a user
Selecciona una canción. Se solicitará confirmación antes de eliminarla permanentemente de la nube.|Select a song. Confirmation will be requested before permanently deleting it from the cloud.
Selecciona una opción|Select an option
Señales observadas|Observed signals
Si el nombre cambió parcialmente, las canciones pendientes permanecerán en el álbum original.|If the name changed partially, pending songs remain in the original album.
Simulador R2|R2 simulator
Simulador social|Social simulator
Simular crecimiento|Simulate growth
Sin características de audio comparables.|No comparable audio features.
Sin datos adicionales en el índice.|No additional index data.
Sin evidencia todavía.|No evidence yet.
Sin ruta registrada desde un nodo de intención.|No path recorded from an intent node.
Sin tareas pendientes|No pending tasks
Sincronizando dispositivos|Syncing devices
Sincronizar audio|Sync audio
Solo Wi-Fi|Wi-Fi only
Standard · referencia gratuita|Standard · free tier reference
Sí|Yes
Sí, crear playlist|Yes, create playlist
Tamaño de base de datos respecto a 500 MB|Database size out of 500 MB
También se eliminarán las copias descargadas de este dispositivo y las referencias a estas canciones. No importes música desde otros dispositivos durante la limpieza.|Downloaded copies on this device and references to these songs will also be deleted. Do not import music from other devices during cleanup.
Tarifa 2027|2027 rate
Tarifa actual|Current rate
Tarifas Standard|Standard rates
Tarjetas del inicio|Home cards
Tarjetas destacadas de inicio|Featured Home cards
Te invitó a escuchar|Invited you to listen
Tiempo escuchado por día. Cada mes usa tu propio día de mayor escucha como máximo.|Listening time per day. Each month uses your most active day as its maximum.
Tiempos reales|Actual timings
Toca un día para ver su tiempo.|Tap a day to view its listening time.
Todavía no hay datos. Puedes explorar la biblioteca.|No data yet. You can explore your library.
Todavía no hay escuchas con género identificado.|No plays with an identified genre yet.
Todavía no hay escuchas registradas.|No listening records yet.
Todavía no tienes amigos. Comparte tu código o introduce uno.|No friends yet. Share your code or enter one.
Todavía no tienes playlists.|No playlists yet.
Total estimado|Estimated total
Traducción de decisiones|Decision explanation
TU HISTORIA|YOUR STORY
Tu petición|Your request
Tus playlists son visibles para tus amigos de Nøise. Los enlaces no agregan amigos ni conceden acceso al catálogo.|Your playlists are visible to Nøise friends. Links do not add friends or grant catalog access.
Una sesión por día · disponible desde las 20:00. Historial privado de este dispositivo.|One session per day · available from 8 PM. Private history on this device.
Uso facturado real|Actual billed usage
Uso proyectado respecto a 10 GB|Projected usage out of 10 GB
Usuarios activos|Active users
Ver artista|View artist
Ver diagnóstico de respuesta|View response diagnostics
Ver más usuarios|View more users
Ver tarea|View task
Ver álbum|View album
Volver a colaborador|Revert to collaborator
Volver a opciones|Return to options
¿Confirmas que quieres vaciar todo el bucket?|Are you sure you want to empty the entire bucket?
¿Quieres escuchar aquí? La reproducción se detendrá en el otro dispositivo y continuará en este.|Listen here? Playback will stop on the other device and continue here.
¿Quieres saber más?|Want to know more?
¿Qué escuchamos hoy?|What are we listening to today?
Árbol de créditos. Desplazamiento vertical|Credits tree. Vertical scrolling
0 audios|0 audio files
10 bandas · Audio de Nøise|10 bands · Nøise audio
Abrir chat|Open chat
Activar banda|Enable band
Activar ecualizador|Enable equalizer
Arrastra para reordenar|Drag to reorder
Artistas separados por comas|Comma-separated artists
Aumentar nivel|Increase level
Aumentar velocidad|Increase speed
Avanzar 0.01 segundos|Advance 0.01 seconds
Aún no hay suficientes escuchas|Not enough plays yet
Banda activa|Active band
Basado en lo que estás escuchando|Based on what you are listening to
Buscar o enviar enlace|Search or send link
Cancelar descarga actual|Cancel current download
Canción o artista|Song or artist
Canción, playlist o álbum de Spotify o Deezer|Spotify or Deezer song, playlist or album
Cargando ondas de audio…|Loading audio waveforms…
Cargando ondas…|Loading waveforms…
Cola de descargas|Download queue
Compara separación real en una muestra de hasta 12 segundos. No modifica tu música ni sube audio. Usa una canción descargada o un archivo local.|Compare real separation in a sample up to 12 seconds. Does not modify music or upload audio. Use a downloaded song or local file.
Conectar cuenta|Connect account
Conectar Spotify en otra pestaña|Connect Spotify in another tab
Configurar manualmente|Configure manually
Confirmar artistas|Confirm artists
Continuar cola|Resume queue
Dejar de esperar|Stop waiting
Descarga el paquete oficial, extráelo e importa ambos ONNX.|Download the official package, extract it and import both ONNX files.
Descargar paquete INT8|Download INT8 package
Descargar y probar MDX-Net|Download and test MDX-Net
Disminuir nivel|Decrease level
Duración en segundos|Duration in seconds
Eliminar modelos locales|Remove local models
Eliminar punto|Delete point
Eliminar todos los puntos|Delete all points
Enviar enlace|Send link
Escribe para buscar sugerencias del bot.|Type to search for bot suggestions.
Escucha música para crear tu cápsula.|Listen to music to create your capsule.
Estado de descargas|Download status
Ft. — Colaboración|Ft. — Collaboration
Guardar preset|Save preset
La cola está vacía.|The queue is empty.
Las que no dejaste de escuchar|The songs you kept playing
Mi preset|My preset
minutos compartidos este mes|minutes shared this month
minutos de música|minutes of music
minutos escuchados|minutes listened
Mostrar sugerencias|Show suggestions
MP3, M4A o WAV · hasta 25 MiB y 20 minutos por canción|MP3, M4A or WAV · up to 25 MiB and 20 minutes per song
más escuchados.|most played.
Nueva selección|New selection
Nøise / RESUMEN|Nøise / RECAP
Obtener credenciales|Get credentials
Olvidar sesión local|Forget local session
Ondas de las dos canciones. Arrastra horizontalmente para desplazar el audio|Waveforms of both songs. Drag horizontally to move the audio
Personaliza tu tienda y accede a tus conexiones desde un mismo lugar.|Customize your store and access your connections in one place.
Presiona una barra para comenzar|Tap a bar to begin
Probar Spleeter|Test Spleeter
Página|Page
Página de importación|Import page
Recupera 1× progresivamente después de la transición.|Gradually returns to 1× after the transition.
Reducir velocidad|Reduce speed
Reintentar conexión|Retry connection
Reintentar tarea|Retry task
Respuesta del ecualizador en frecuencia y decibelios|Equalizer response in frequency and decibels
Resultados del bot|Bot results
Retroceder 0.01 segundos|Go back 0.01 seconds
Se conservará como un único artista.|It will be retained as a single artist.
Se copiarán los tiempos y la forma de la curva de volumen a los bajos del audio seleccionado, reemplazando sus puntos actuales.|Copy the timing and shape of the volume curve to the selected audio's bass, replacing existing points.
Se restaurarán las curvas originales de ambos audios. Se conservarán la duración y los desplazamientos.|Restore the original curves of both audio tracks. Duration and offsets are preserved.
Seleccionar banda|Select band
Separar artistas independientes|Separate independent artists
Siguiente ›|Next ›
Sin descargas activas|No active downloads
Solo afecta el audio de Nøise. La ecualización permanece activa al salir de la app si Safari permite continuar la sesión de audio. Los ajustes se guardan en este dispositivo. Reduce Master Gain si aumentas varias bandas.|Only affects Nøise audio. Equalization remains active outside the app if Safari allows the audio session to continue. Settings are saved on this device. Reduce Master Gain if you boost several bands.
Solo audio con permiso de descarga e importación.|Only audio with permission to download and import.
Teléfono|Phone
Tiempo del marcador|Marker time
Tipo de filtro|Filter type
Todas las canciones se considerarán colaboraciones.|All songs will be treated as collaborations.
Tu artista más escuchado|Your most listened-to artist
Tu canción del mes|Your song of the month
Tus 5|Your top 5
‹ Anterior|‹ Previous`.split('\n').map(line=>line.split('|')));
pairs.push(...`Instala MDX-Net en Ajustes > Nøise Artifacts.|Install MDX-Net in Settings > Nøise Artifacts.
Instalación incompleta; vuelve a intentarlo.|Installation incomplete; try again.
No se pudo descargar el motor ONNX.|Could not download the ONNX runtime.
Modelo demasiado grande|Model is too large
El modelo no coincide con su checksum.|The model checksum does not match.
MDX-Net instalado|MDX-Net installed
No se pudo descargar MDX-Net.|Could not download MDX-Net.
Modelo instalado|Model installed
Modelo no instalado|Model not installed
Modo local · buscando en descargas|Local mode · searching downloads
Descargando e instalando|Downloading and installing`.split('\n').map(line=>line.split('|')));
pairs.push(...`Atrás|Back
Abre un álbum específico para ajustar su orden|Open a specific album to change its order
Activa Tienda integrada y conéctate a internet.|Enable the integrated Store and connect to the internet.
Actualiza tu catálogo o verifica que tienes acceso.|Update your catalog or check your access.
Agrega música a tu biblioteca.|Add music to your library.
Agregada a la cola|Added to the queue
Ajustes aplicados a la siguiente colección|Settings applied to the next collection
Ajustes de Tienda|Store settings
Ajustes del DJ guardados|DJ settings saved
Ajustes guardados · se conserva el orden del comando|Settings saved · command order preserved
Algo para manejar|Something for driving
Archivo de configuración demasiado grande.|Configuration file too large.
Archivo temporal eliminado de R2|Temporary file removed from R2
Balance de artistas|Artist balance
Buscando fotografías de|Searching for photos of
Buscando portadas en Deezer…|Searching covers on Deezer…
Buscar en Deezer|Search on Deezer
Canciones en cola o aprobación|Songs queued or awaiting approval
Canción sin descargar|Song not downloaded
Catálogo no disponible|Catalog unavailable
Colección no disponible|Collection unavailable
Con música de tu biblioteca.|With music from your library.
Conexión o sesión no disponible|Connection or session unavailable
Configuración importada. Tu sesión se conserva.|Configuration imported. Your session is preserved.
Configuración sin cambios|Configuration unchanged
Consultando tu código de amigo…|Fetching your friend code…
Conéctate para descargar|Connect to download
Conéctate para iniciar sesión|Connect to sign in
Copia el código seleccionado|Copy the selected code
Copia el enlace seleccionado|Copy the selected link
Código de amigo copiado|Friend code copied
Código de playlist copiado|Playlist code copied
Descarga automática de biblioteca activada|Automatic library downloads enabled
Descarga en curso|Downloading
Descarga música para escucharla sin conexión.|Download music to listen offline.
Descargar la copia|Download the copy
Detén Nøise DJ para usar Share|Stop Nøise DJ to use Share
El enlace no es válido.|The link is invalid.
El navegador no concedió persistencia|The browser did not grant persistent storage
El orden ya está actualizado|The order is already up to date
El portapapeles está vacío.|The clipboard is empty.
El servidor devolvió un código inválido.|The server returned an invalid code.
El álbum cambió. Vuelve a abrirlo.|The album changed. Open it again.
Elegir música de este dispositivo|Choose music from this device
En pausa|Paused
En proceso|In progress
En reproducción ·|Playing ·
Enlace de canción|Song link
Enlace del álbum|Album link
Error de sincronización|Sync error
Error de Spotify|Spotify error
Error de subida|Upload error
Escribe un nombre|Enter a name
Escribe un nombre de 1 a 60 caracteres.|Enter a name between 1 and 60 characters.
Escribe un nombre para buscar|Enter a name to search
Escuchando en el dispositivo del anfitrión|Listening on the host's device
Escuchar en este dispositivo|Listen on this device
Espera a que termine la descarga de esta canción|Wait for this song to finish downloading
Espera a que termine la operación|Wait for the operation to finish
Espera a que terminen las operaciones activas|Wait for active operations to finish
Esperando conexión para continuar.|Waiting for a connection to continue.
Esta canción no está descargada|This song is not downloaded
Esta canción no está disponible|This song is unavailable
Esta canción no está disponible sin conexión|This song is unavailable offline
Esta canción no tiene una preview disponible.|This song has no available preview.
Esta canción ya fue procesada en otro dispositivo, ¿descargar la copia?|This song was already processed on another device. Download the copy?
Esta colección ya no está disponible|This collection is no longer available
Este audio no es compatible con el navegador|This audio is not supported by the browser
Este contenido no está guardado en el dispositivo.|This content is not saved on this device.
Este dispositivo tiene el control|This device is in control
Explora tu biblioteca y agrega música.|Explore your library and add music.
Fecha de lanzamiento|Release date
Finaliza Nøise Share para iniciar Flow|End Nøise Share to start Flow
Finaliza Nøise Share para iniciar Moments|End Nøise Share to start Moments
Finaliza Nøise Share para usar DJ|End Nøise Share to use DJ
Foto eliminada al guardar.|Photo removed on save.
Foto lista para guardar.|Photo ready to save.
Fotos de artistas|Artist photos
Guardada en la nube|Saved in the cloud
Guardando en dispositivo|Saving on device
Guardar en biblioteca|Save to library
Género no encontrado|Genre not found
Importación en pausa. Reanúdala en Tienda.|Import paused. Resume it in the Store.
Inicia sesión para compartir pistas.|Sign in to share tracks.
Inicia sesión para compartir una playlist.|Sign in to share a playlist.
Inicia sesión para enviar mensajes|Sign in to send messages
Inicia sesión para subir música|Sign in to upload music
Inicia sesión y conéctate a internet|Sign in and connect to the internet
Interpretando tu petición…|Understanding your request…
Introduce un código Nøise válido.|Enter a valid Nøise code.
Introduce un nombre válido.|Enter a valid name.
La actividad cambió|Activity changed
La búsqueda global necesita una sesión y conexión a internet.|Global search requires a session and internet connection.
La búsqueda tardó demasiado. Reintenta.|The search timed out. Try again.
La consulta tardó demasiado. Reintenta.|The request timed out. Try again.
La copia no coincide con la canción|The copy does not match the song
La cuenta cambió|The account changed
La cuenta cambió. Intenta nuevamente.|The account changed. Try again.
La IA necesita una nueva petición|AI needs a new request
La playlist cambió. Vuelve a abrirla.|The playlist changed. Open it again.
La playlist ya no existe|The playlist no longer exists
La sesión cambió|The session changed
La sesión cambió.|The session changed.
Las canciones ya no están disponibles|The songs are no longer available
Modo sin conexión activado|Offline mode enabled
Modo sin conexión desactivado|Offline mode disabled
Música de este dispositivo|Music on this device
No encontrado|Not found
No encontramos fotografías.|No photos found.
No encontramos portadas. Puedes cambiar la búsqueda o subir una imagen.|No covers found. Change the search or upload an image.
No hay artistas disponibles|No artists available
No hay canciones de este artista.|No songs from this artist.
No hay canciones disponibles|No songs available
No hay canciones disponibles en este álbum|No songs available in this album
No hay canciones en esta selección.|No songs in this selection.
No hay canciones nuevas disponibles|No new songs available
No hay canciones pendientes|No pending songs
No hay descargas|No downloads
No hay más canciones|No more songs
No hay nuevas coincidencias|No new matches
No hay recomendaciones disponibles|No recommendations available
No se confirmó el envío a Telegram|Telegram delivery was not confirmed
No se encontró el artista en Deezer.|Artist not found on Deezer.
No se encontró el artista en Spotify.|Artist not found on Spotify.
No se encuentra disponible la copia, ¿deseas procesarla localmente?|The copy is unavailable. Process it locally?
No se pudieron consultar las solicitudes.|Could not retrieve requests.
No se pudo abrir el contenido|Could not open the content
No se pudo actualizar el catálogo.|Could not update the catalog.
No se pudo compartir el enlace|Could not share the link
No se pudo completar|Could not complete
No se pudo completar la acción.|Could not complete the action.
No se pudo completar la consulta|Could not complete the request
No se pudo conectar con Spotify|Could not connect to Spotify
No se pudo consultar|Could not retrieve
No se pudo consultar el catálogo|Could not retrieve the catalog
No se pudo consultar el catálogo.|Could not retrieve the catalog.
No se pudo consultar el álbum|Could not retrieve the album
No se pudo consultar la playlist.|Could not retrieve the playlist.
No se pudo descargar el original|Could not download the original
No se pudo eliminar el marcador|Could not remove the bookmark
No se pudo exportar|Could not export
No se pudo generar el código.|Could not generate the code.
No se pudo guardar el marcador|Could not save the bookmark
No se pudo guardar el proveedor|Could not save the provider
No se pudo guardar la cancelación.|Could not save the cancellation.
No se pudo guardar la cola.|Could not save the queue.
No se pudo guardar la fotografía.|Could not save the photo.
No se pudo importar|Could not import
No se pudo importar el código.|Could not import the code.
No se pudo iniciar el audio|Could not start audio
No se pudo interpretar la petición|Could not interpret the request
No se pudo leer la duración del audio|Could not read audio duration
No se pudo preparar la colección|Could not prepare the collection
No se pudo procesar la imagen|Could not process the image
No se pudo reproducir la preview de Deezer.|Could not play the Deezer preview.
No tienes permiso para subir música manualmente.|You don't have permission to upload music manually.
Nuevas canciones pendientes de aprobación|New songs awaiting approval
Original no disponible|Original unavailable
Pendiente de confirmación|Awaiting confirmation
Perfil no disponible|Profile unavailable
Playlist en cola|Playlist queued
Playlist no disponible|Playlist unavailable
Playlist no encontrada|Playlist not found
Portada guardada en la playlist.|Cover saved to the playlist.
Portada lista para guardar.|Cover ready to save.
Procesos de bajo consumo activados|Low-resource processing enabled
Procesos de bajo consumo desactivados|Low-resource processing disabled
Publicaciones sin confirmar|Unconfirmed uploads
Quitada de favoritas|Removed from favorites
Quitar de biblioteca|Remove from library
Quitar de esta playlist|Remove from this playlist
Quitar de favoritas|Remove from favorites
Quitar de la cola|Remove from queue
Quitar de la playlist|Remove from playlist
Respuesta de Deezer inválida|Invalid Deezer response
Respuesta de IA inválida|Invalid AI response
Respuesta de Spotify inválida|Invalid Spotify response
Se conserva la canción en R2.|The song remains in R2.
Se reanudará al recuperar conexión|Will resume when connection returns
Se retirará esta tarea sin afectar las otras descargas.|This task will be removed without affecting other downloads.
Selecciona la portada correcta.|Select the correct cover.
Selecciona un amigo|Select a friend
Selecciona una canción y termina Nøise Share para aplicar el filtro.|Select a song and end Nøise Share to apply the filter.
Selecciona una posición válida|Select a valid position
Sin canción|No song
Sin clasificar|Unclassified
Sin coincidencias|No matches
Sin datos|No data
Sin escuchas recientes|No recent plays
Sin marcadores|No bookmarks
Solicitando copia de Nøise K…|Requesting Nøise K copy…
Solo puedes conversar con amigos autorizados.|You can only chat with approved friends.
Spotify no conectado|Spotify not connected
Tarjeta de letra de Nøise|Nøise lyrics card
Te envió un mensaje.|Sent you a message.
Toda tu música está descargada|All your music is downloaded
Todas las canciones ya están descargadas|All songs are already downloaded
Todavía no hay canciones|No songs yet
Todavía no hay géneros|No genres yet
Tu colección está vacía|Your collection is empty
Tu historial de reproducción|Your playback history
Tu sesión musical, a tu manera|Your music session, your way`.split('\n').map(line=>line.split('|')));
pairs.push(['Explorar categorías','Explore categories'],['Sin leer','Unread']);
pairs.push(['También puedes invitar a alguien a escuchar solo esta canción durante 24 horas, sin cuenta.','You can also invite someone to listen to this song only for 24 hours, without an account.'],['Crear enlace de invitado (24 h)','Create guest link (24 h)'],['Cualquiera que tenga este enlace puede escuchar solamente esta canción durante 24 horas. El enlace puede reenviarse y caduca automáticamente.','Anyone with this link can listen only to this song for 24 hours. The link can be forwarded and expires automatically.'],['Enlace de invitado','Guest link'],['No se pudo crear el enlace de invitado','Could not create guest link'],['Enlace de invitado inválido','Invalid guest link']);
pairs.push(...[["Client ID guardado","Client ID saved"],["No se pudo guardar el Client ID en este dispositivo.","Could not save the Client ID on this device."],["No se pudo guardar el Client ID","Could not save the Client ID"],["Client ID de Spotify inválido","Invalid Spotify Client ID"],["Sesión de Spotify conservada.","Spotify session remembered."],["Conecta Spotify para personalizar la tienda.","Connect Spotify to personalize the store."],["Inicia sesión en Nøise para conectar Spotify.","Sign in to Nøise to connect Spotify."],["Volver a conectar Spotify","Reconnect Spotify"],["Spotify conectado.","Spotify connected."],["Spotify desconectado. El Client ID se conserva.","Spotify disconnected. Your Client ID is kept."],["Completar autorización","Complete authorization"],["Si Safari no vuelve a Nøise, copia la respuesta de Spotify y pégala aquí.","If Safari does not return to Nøise, copy the Spotify response and paste it here."],["Enlace de respuesta de Spotify","Spotify response link"],["Completa la autorización en Spotify y regresa a Nøise.","Finish authorizing in Spotify and return to Nøise."],["No se pudo conectar Spotify.","Could not connect Spotify."],["Espera a que termine la transferencia antes de cambiar el Client ID.","Wait for the transfer to finish before changing the Client ID."],["Espera a que termine la transferencia de Spotify.","Wait for the Spotify transfer to finish."],["Pega la respuesta completa de Spotify.","Paste the full Spotify response link."],["Respuesta de Spotify inválida.","Invalid Spotify response."],["No se pudo guardar la autorización. Comprueba el almacenamiento del navegador.","Could not save authorization. Check browser storage."],["Spotify no concedió todos los permisos necesarios. Vuelve a conectar.","Spotify did not grant all the required permissions. Reconnect."],["El Client ID cambió durante la autorización.","The Client ID changed during authorization."],["Esta respuesta no corresponde a una conexión de Spotify.","This response is not for a Spotify connection."]]);
const en=new Map(pairs);
let language='es';
export function interfaceLocale(value){return value==='en'?'en':'es'}
export function setInterfaceLanguage(value){language=interfaceLocale(value)}
export function interfaceLanguage(){return language}
const counts=[
 ['canciones seleccionadas','songs selected'],['canciones pendientes','pending songs'],['canciones descargadas','songs downloaded'],['canciones subidas','songs uploaded'],['canciones en cola','songs queued'],['canciones procesadas','songs processed'],['canciones agregadas','songs added'],['canciones','songs'],['canción','song'],['artistas procesados','artists processed'],['artistas','artists'],['artista','artist'],['álbumes','albums'],['álbum','album'],['resultados','results'],['conexiones','connections'],['invitaciones','invitations'],['invitación','invitation'],['mensajes','messages'],['días','days'],['día','day'],['horas','hours'],['minutos','minutes'],['segundos','seconds'],['pendientes','pending'],['errores','errors'],['escuchas','plays'],['renglones seleccionados','lines selected'],['renglones','lines']
];
const numberCount=new RegExp('^([0-9][0-9.,%]*(?: de [0-9][0-9.,]*)?)\\s+('+counts.map(x=>x[0]).join('|')+')(.*)$','i');
const countLabels=new Map(counts);
function translateDynamic(value){
 const m=value.match(numberCount);if(m&&(!m[3]||/^[. ·…]/.test(m[3])))return m[1].replace(' de ',' of ')+' '+countLabels.get(m[2].toLowerCase())+(m[3]?m[3].replace(/(^| · )([0-9]+) (canciones|artistas|conexiones|pendientes|errores)(?= · |$)/g,(_,sep,n,term)=>sep+n+' '+countLabels.get(term)):'');
 const patterns=[
  [/^Descargando (\d+)%$/,m=>'Downloading '+m[1]+'%'],
  [/^Instalando motor ONNX… (\d+)%$/,m=>'Installing ONNX runtime… '+m[1]+'%'],
  [/^(.+) le dio like a tu canción$/,m=>m[1]+' liked your song'],
  [/^Notificaciones · (.+)$/,m=>'Notifications · '+m[1]],
  [/^Aprobaciones · (.+)$/,m=>'Approvals · '+m[1]],
  [/^Aprobar álbum \((\d+)\)$/,m=>'Approve album ('+m[1]+')'],
  [/^Ver canciones · (\d+)$/,m=>'View songs · '+m[1]],
  [/^Mostrar más · (\d+) resultados$/,m=>'Show more · '+m[1]+' results'],
  [/^Buscar en (Spotify|Deezer|Música)$/,m=>'Search on '+(m[1]==='Música'?'Music':m[1])],
  [/^Busca en (Spotify|Deezer)$/,m=>'Search on '+m[1]],
  [/^Buscando en (Spotify|Deezer)(…|\.\.\.)$/,m=>'Searching on '+m[1]+m[2]],
  [/^Búsqueda global directa en (Spotify|Deezer)$/,m=>'Direct global search on '+m[1]],
  [/^Quitar búsqueda (.+)$/,m=>'Remove search '+m[1]],
  [/^Generación (\d+) · (.+) artistas · (.+) conexiones$/,m=>'Generation '+m[1]+' · '+m[2]+' artists · '+m[3]+' connections'],
  [/^Nøise Share · (\d+) invitaciones$/,m=>'Nøise Share · '+m[1]+' invitations'],
  [/^Historia (\d+)$/,m=>'Story '+m[1]],
  [/^Desde: (.+)$/,m=>'From: '+m[1]],
  [/^Usuario: (.+)$/,m=>'User: '+m[1]],
  [/^Nøise · Versión (.+)$/,m=>'Nøise · Version '+m[1]],
  [/^Batería: (.+)$/,m=>'Battery: '+m[1]],
  [/^Racha global: (\d+) días$/,m=>'Global streak: '+m[1]+' days'],
  [/^(Continuidad activa|Continuidad desactivada) · (.+)$/,m=>en.get(m[1])+' · '+m[2].replace('Notificaciones: ','Notifications: ').replace('permitidas','allowed').replace('bloqueadas','blocked').replace('no compatibles','not supported').replace('sin autorización','not authorized').replace(/(\d+) pendientes/,'$1 pending')],
 ];
 for(const [rx,fn] of patterns){const matched=value.match(rx);if(matched)return fn(matched)}
 return value
}
export function interfaceText(value,locale=language){
 if(typeof value!=='string'||interfaceLocale(locale)!=='en')return value;
 const key=value.trim();const translated=en.get(key)||translateDynamic(key);return key===translated?value:value.replace(key,translated)
}
const sourceText=new WeakMap(),sourceAttrs=new WeakMap();
// Only app-authored chrome is localized. Song titles, artist names, album and
// playlist names, account/chat content and lyrics remain untouched.
const protectedText='[data-no-translate],.track-text,.track-title,.track-sub,.explicit-title-text,.music-card>strong,.music-card>small,.search-featured-copy>strong,.recent-search-row span,.personal-copy strong,.featured-copy h2,.featured-copy p,.profile-name-row h2,.friend-orbit small,.noise-chat-text,.chat-attachment,.notice-messages,.approval-copy strong,.approval-copy small,.approval-album-head strong,.approval-album-head small,.lab-space-world,.lyrics-lines,.lyrics-text,.lyrics-line,.lyrics-content,.lyric-line,.car-lyrics,#car-lyrics,#full-title,#mini-title,#compact-title,#full-artist,#mini-artist,#compact-artist,#car-title,#car-artist,.detail-head .page-title,.detail-head .sub,.data-description,.dj-user-bubble,.dj-assistant-row .dj-copy,script,style,textarea,code,pre,svg';
const ignoredTree='script,style,textarea,code,pre,svg,.lab-space-world,.lyrics-lines,.lyrics-text,.lyrics-line,.lyrics-content,.lyric-line,.noise-chat-text,[data-no-translate]';
const uiTags='button,label,option,summary,h1,h2,h3,h4,p,small,strong,span,[role="status"],[role="alert"],.eyebrow,.sub,.caption,.toast,.dialog-header,.menu-row,.setting-row,.appearance-heading,.settings-group,.notice-main,.profile-view-link,.nav-item,.notification-tabs,.header-brand,.now-heading,.now-quality,.universe-search-dialog,.settings-card,.section-head,.dialog-body,#toast,.global-search-prompt,.universe-control-row';
const attributeNames=['placeholder','aria-label','title'];
function translateTextNode(node,locale){
 const parent=node.parentElement;if(!parent||parent.closest(protectedText)||!parent.closest(uiTags))return;
 const current=node.nodeValue;if(!current||!current.trim())return;
 const old=sourceText.get(node),original=old&&current===old.output?old.original:current;
 const output=interfaceText(original,locale);sourceText.set(node,{original,output});if(current!==output)node.nodeValue=output;
}
function translateAttributes(el,locale){
 if(el.closest(ignoredTree))return;
 for(const key of attributeNames){const current=el.getAttribute(key);if(current===null)continue;const attrs=sourceAttrs.get(el)||{},prev=attrs[key],original=prev&&current===prev.output?prev.original:current;const output=interfaceText(original,locale);attrs[key]={original,output};sourceAttrs.set(el,attrs);if(current!==output)el.setAttribute(key,output)}
}
export function originalInterfaceText(el){if(!el)return '';return [...el.childNodes].map(n=>n.nodeType===3?(sourceText.get(n)?.original??n.nodeValue):n.textContent).join('')}
export function localizeInterfaceTree(root,locale=language){
 if(!root)return;const doc=root.ownerDocument||root;
 if(root.nodeType===3){translateTextNode(root,locale);return}
 if(root.nodeType===1&&root.closest(ignoredTree))return;
 const walker=doc.createTreeWalker(root,5,{acceptNode(n){if(n.nodeType===1&&n.matches(ignoredTree))return 2;return 1}});
 if(root.nodeType===1)translateAttributes(root,locale);
 for(let n=walker.nextNode();n;n=walker.nextNode()){if(n.nodeType===3)translateTextNode(n,locale);else if(n.nodeType===1)translateAttributes(n,locale)}
}
export function installInterfaceLanguage(doc,getLanguage){
 let pending=false,full=true,applied=null;const dirty=new Set();
 const run=()=>{pending=false;const locale=interfaceLocale(getLanguage());setInterfaceLanguage(locale);if(applied!==locale){full=true;applied=locale;doc.documentElement.lang=locale}
  if(full){full=false;dirty.clear();localizeInterfaceTree(doc.body,locale)}
  else {for(const node of dirty)if(node.isConnected)localizeInterfaceTree(node,locale);dirty.clear()}
 };
 const schedule=(all=false)=>{if(all)full=true;if(!pending){pending=true;queueMicrotask(run)}};
 const observer=new MutationObserver(records=>{
  if(interfaceLocale(getLanguage())!=='en'&&applied!=='en')return;
  for(const r of records){
   if(r.type==='characterData'){const v=sourceText.get(r.target);if(v?.output!==r.target.nodeValue)dirty.add(r.target)}
   else if(r.type==='attributes'){const v=sourceAttrs.get(r.target)?.[r.attributeName];if(v?.output!==r.target.getAttribute(r.attributeName))dirty.add(r.target)}
   else for(const n of r.addedNodes)if(n.nodeType===1||n.nodeType===3)dirty.add(n);
  }if(dirty.size)schedule();
 });
 observer.observe(doc.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:attributeNames});schedule(true);
 return ()=>{if(applied!==interfaceLocale(getLanguage()))schedule(true);else if(applied==='en')schedule()};
}
