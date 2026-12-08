# SONORA — v2.0.0

- Perfil → Ajustes → Credenciales: configura URL de Supabase, clave pública publishable/anon, URL HTTPS del Worker y UUID del propietario. Prueba la conexión y guarda; la app se recarga. Se guardan en el navegador, no en el código distribuido. No introduzcas service_role, SIGNING_SECRET ni claves de R2. El Worker sigue verificando la identidad del propietario mediante variables de servidor. Los despliegues nuevos deben establecer APP_ORIGIN, SUPABASE_URL, SUPABASE_KEY, OWNER_USER_ID, SIGNING_SECRET y el binding MUSIC. No hay cambios de protocolo ni esquema de DB para instalaciones existentes. El código anterior sigue existiendo en el historial de Git; no se reescribe el historial.
- Letras completas: encabezado con márgenes amplios, transición animada de línea y desplazamiento suave; solo botón de reproducción/pausa abajo. Pulsar una línea sigue permitiendo saltar a su tiempo. Respeta reducción de movimiento.
- Descargas: todas utilizan la calidad preferida de Ajustes; se omiten copias guardadas. Se conserva la opción de eliminar una descarga.
- El reproductor muestra el dispositivo y origen del audio. El nombre de plataforma se detecta del navegador. El nombre de salida Bluetooth no está disponible de forma fiable en iOS web: se puede indicar manualmente en Audio y descargas. No se afirma que el nombre manual corresponda al equipo conectado actualmente.
- Cola: cada inserción crea una entrada distinta inmediatamente posterior a la pista actual, incluida la misma canción repetida, en modo normal y aleatorio. Se conservan identidades y orden al recargar. Pruebas simuladas de duplicados, inserción inmediata, aleatorio, reordenamiento, selección y restauración superadas. Pendiente validar el diseño y conexión real en Safari.

---

# SONORA — v1.14.3

- Media Session: informa duración, posición y velocidad al sistema, mantiene sincronizada la barra temporal al reproducir, pausar, buscar una posición, cambiar de pista o restaurar la sesión. Las acciones de búsqueda del Centro de control y pantalla bloqueada usan el mismo reproductor y respetan el estado de pausa. No se modifica el EQ ni su recuperación en segundo plano. Pruebas simuladas satisfactorias; pendiente validar la interfaz nativa en iOS real.

---

# SONORA — v1.14.2

- Se retira la conmutación a audio nativo de v1.14.1: la pista, elemento, contexto, filtros y parámetros de EQ permanecen intactos al ocultar la página. Se conserva AudioSession playback y se sincroniza MediaSession. Durante los 2.5 s siguientes a un cambio de visibilidad se permite una recuperación del contexto y una de una pausa inesperada; no se reanuda tras una pausa explícita ni una interrupción de AudioSession. No hay bucles de reintentos ni audio silencioso adicional. El sistema puede suspender JavaScript o bloquear play/resume; por tanto la continuidad en segundo plano necesita prueba en iOS real. Las pruebas simuladas de identidad del grafo, recuperación acotada, posición y respeto de pausas voluntarias fueron satisfactorias. Sin cambios de Worker, R2 o Supabase.

---

# SONORA — v1.14.1

- EQ: bandas 1–2 de estante de graves, 3–8 de campana, 9–10 de estante de agudos. Los tipos son fijos; Q queda deshabilitado en los cuatro estantes. Las preferencias/presets previos conservan frecuencia, ganancia y activación.
- Gestos: manejo touch nativo en iOS con bloqueo de eje, umbral de 52 px o gesto rápido de 32 px, conservación de scroll vertical, pulsación prolongada y prevención de clic accidental.
- iOS: se declara AudioSession playback cuando está disponible. Al ocultar la página, una pista conectada a Web Audio cambia a un elemento nativo con la misma fuente y posición; se desactiva temporalmente el procesamiento/crossfade y se recupera la EQ en primer plano. Si Safari rechaza el inicio nativo, se intenta recuperar al volver sin forzar una pausa explícita ni duplicar el historial. No garantiza continuidad si iOS suspende/termina el proceso o impide iniciar audio en segundo plano.
- Pruebas simuladas de migración, continuidad de pista y cola, posición, pausa, retorno a EQ y gestos superadas. Pendiente prueba física en Safari. Sin cambios en Worker, R2 ni Supabase.

---

# SONORA — v1.14.0

- Gestos en filas de canciones: deslizar a la derecha agrega a la cola sin duplicados; a la izquierda alterna favoritos. El desplazamiento vertical y la pulsación prolongada de selección se mantienen independientes.
- Pulsa la tarjeta de letras para abrir una vista completa con fondo de la portada, letra de gran tamaño, línea activa sincronizada, controles de reproducción y salto a una línea al tocarla. Se reutilizan los mismos datos LRCLIB y la caché local. La letra sin tiempos se muestra sin inventar sincronización.
- Perfil → Ajustes → Ecualizador: diez bandas configurables (campana, estante de graves/agudos), frecuencia 20 Hz–20 kHz, gain ±12 dB, master −12 a +6 dB y Q 0.1–10 en campanas. Los puntos se arrastran horizontal/verticalmente, la gráfica combina la respuesta de los filtros y master, y el espectro muestra audio real al reproducir mediante Web Audio. Cinco presets, preset personal y restablecimiento. Preferencias locales; el EQ inicia desactivado y conserva los ajustes al desactivarlo. No afecta audio de otras apps ni cambia los archivos. Q no aplica a filtros de estante; el gráfico avisa sobre realce y posible saturación. La mezcla de crossfade pasa por el mismo ecualizador. Safari puede limitar Web Audio, particularmente con pantalla bloqueada; no se garantiza procesamiento continuo en ese estado.
- Pruebas simuladas de respuesta, Q, master, bypass, conexiones de nodos, gestos, navegación y letras compartidas superadas; pendiente validación visual y sonora en Safari. Sin cambios de Worker ni Supabase.

---

# SONORA — v1.13.1

- Centro de descargas: botón Atrás que respeta la ruta de origen (Biblioteca, Audio y descargas u otra pantalla anterior).
- Tocar una pestaña distinta recupera su ruta y desplazamiento; tocar la pestaña activa regresa a su pantalla inicial y al principio de la vista. Las demás pilas de navegación se conservan. El botón Atrás sigue la pila real antes de utilizar rutas alternativas.
- Pruebas simuladas de cambio de pestaña, retorno a raíz y navegación desde Perfil superadas. Sin cambios en Worker ni Supabase.

---

# SONORA — v1.13.0

- La vista de artista muestra hasta cinco canciones ordenadas por reproducciones registradas en Wrapped, con tiempo escuchado para desempatar. Si faltan escuchas, completa con recientes y últimas incorporaciones. No utiliza ni afirma conocer rankings públicos de popularidad.
- Mostrar más abre una vista independiente con todas las canciones del artista agrupadas por álbum (orden alfabético de álbumes, número de disco y pista). La vista principal muestra álbumes con sus carátulas en dos columnas. La reproducción y descarga del artista siguen incluyendo todas las canciones; la navegación por pestañas y selección múltiple se mantienen.
- Pruebas simuladas de ranking, datos de varios dispositivos, alternativas recientes, agrupación y navegación superadas. Pendiente comprobación visual en Safari. Sin cambios en Worker, R2 ni Supabase.

---

# SONORA — v1.12.0

- Mantener pulsada una fila de canción durante 450 ms activa la selección múltiple. El desplazamiento cancela el gesto y la pulsación larga no inicia la reproducción. Se muestran marcas de selección y una barra superior fija al desplazarse con contador, cerrar, seleccionar todo y menú de tres puntos. La selección se limita a la vista y se limpia al navegar.
- Acciones por lote: agregar a playlist (selector con carátula, cantidad y opción de crear una nueva), quitar de la playlist actual, descargar solo canciones pendientes, eliminar copias locales y eliminar de R2 solo las seleccionadas tras confirmación explícita. Las acciones muestran cantidades elegibles; las descargas usan la cola existente. No se duplican canciones en playlists. Quitar de una playlist no elimina el audio. Los errores de borrado se informan individualmente y las eliminaciones confirmadas actualizan catálogo, cola y referencias.
- Pruebas simuladas: pulsación larga, cancelación por movimiento, selección múltiple, seleccionar todo, cambio de vista y opciones según estado de descarga. Pendiente prueba táctil/visual en Safari; no se ejecutó ningún borrado real. Sin cambios en Worker ni Supabase.

---

# SONORA — v1.11.0

- Centro de descargas: cola de hasta dos transferencias simultáneas, progreso real de bytes y fases de compresión/guardado, pausa global e individual, cancelación y dos reintentos automáticos. Se omiten copias existentes, se muestran espacio y cantidad descargada. Las tareas pendientes viven durante la sesión; una pausa interrumpe la transferencia y al reanudar comienza de nuevo, sin borrar copias guardadas. Solo Wi-Fi está disponible únicamente cuando el navegador expone el tipo de conexión.
- Audio y descargas → Reproducción: precarga de la siguiente pista activada por defecto, comienza dentro de los últimos 15–20 segundos si la opción está activa. Crossfade configurable de 0 a 12 segundos (0 por defecto), condicionado a precarga y mezcla Web Audio disponible. Se cancela al cambiar pista, buscar posición, pausar o modificar la cola; se usa reproducción normal si no puede solapar. No se añade normalización de volumen ni un ajuste de restauración; se conserva la restauración anterior.
- Sin selección accidental, menú contextual ni resaltado azul táctil en la interfaz; los campos editables conservan la selección necesaria para escribir y corregir. Los prefijos WebKit se mantienen únicamente como compatibilidad donde son necesarios.
- Pruebas simuladas: cola, omisión de copias, pausa/reanudación, precarga condicional y promoción de la pista siguiente. Pendiente verificar crossfade real y apariencia en Safari, especialmente con pantalla bloqueada. No se modifica Worker ni Supabase.

---

# SONORA — v1.10.2

- Playlist: Reproducir ocupa el espacio restante y Descargar, Editar y Agregar son botones compactos de icono en una sola fila. Descarga automática conserva su ubicación y usa un interruptor de acento.
- Agregar canciones: selector independiente con encabezado y confirmación fijos; solo el contenido central se desplaza. Permite elegir música de toda la biblioteca u otra playlist, buscar, ordenar por recientes/A-Z y filtrar por descargas disponibles. Las selecciones sobreviven a los filtros y solo se guardan al confirmar. Las canciones existentes están marcadas y no se duplican; las nuevas descargas automáticas respetan las copias locales.
- Prueba simulada de selección múltiple, cambio de fuente/filtro y confirmación satisfactoria. Pendiente prueba visual en Safari. Sin cambios de Worker ni Supabase.

---

# SONORA — v1.10.0

- Perfil → Apariencia → Tema: Lavanda, Rosa, Durazno, Salvia, Azul cielo, Menta, Vainilla, Malva y Dinámico. Se pueden combinar con modo claro, oscuro o del sistema. Las preferencias se guardan localmente en IndexedDB.
- Dinámico reutiliza la extracción de colores de la portada actual y genera tonos pastel para fondo, tarjetas, botones, navegación y controles con contraste legible. No cambia los colores de las propias portadas ni de las letras. Si no se puede leer la portada, vuelve a los colores lavanda. No requiere conexión cuando la portada está descargada. Sin peticiones adicionales de datos musicales ni cambios en R2/Supabase.
- Pruebas simuladas: contraste de paletas generadas (mínimo 4.5:1 para texto de acento y su fondo), cambios de portada, selección fija, modo del sistema y recuperación de lavanda. Pendiente validación visual en Safari real.

---

# SONORA — v1.9.0

- Cola: modal inferior con carátulas, pista actual destacada, aleatorio, repetición, selección de pista y reordenamiento de las próximas canciones mediante arrastre o teclado. El orden y el plan aleatorio se conservan al recargar mediante la sesión del reproductor. El aleatorio recorre las pistas sin repetirlas hasta agotar la cola, salvo repetición activada.
- Letras: consulta LRCLIB por título, artistas, álbum y duración. La línea activa depende de la posición real del audio (incluidas pausas, saltos y recuperación de posición), y la tarjeta bajo A continuación usa únicamente los colores extraídos de la portada. Si no existe letra sincronizada muestra la letra disponible sin inventar tiempos. Las letras recuperadas se guardan en IndexedDB y pueden volver a verse offline. Las consultas son cancelables al cambiar de canción.
- Fotos: las identidades normalizadas de artistas se detectan al cargar/importar el catálogo. Tarea silenciosa, de una en una, consulta perfiles públicos de Deezer o Wikimedia Commons con coincidencia de nombre, evitando casos ambiguos. No se garantiza una foto actual de Instagram u otras redes; cuando no hay una imagen segura se conserva la portada anterior. Se recortan a un máximo de 480 × 480 px, JPEG hasta 120 KiB, se conserva fuente/crédito y se guardan en IndexedDB y R2. Se cancelan las consultas en curso cuando se priorizan importaciones, descargas o mantenimiento; los pendientes se retoman al volver a abrir la app o quedar libre. iOS puede suspender la PWA cerrada; no es un servicio en segundo plano del sistema operativo.
- Desplegar Worker v10 (`sonora-upload-v10` en /health) para las fotografías compartidas y el proxy de LRCLIB. Sin cambios SQL. La base local de enriquecimiento está separada del almacén de audio. Pruebas simuladas de LRC, búsqueda por duración, pausa/saltos, reordenamiento normal/aleatorio y repetición; pendiente validar disponibilidad de proveedores y comportamiento táctil en Safari real.

---

# SONORA — v1.8.0

- Cada pestaña (Inicio, Buscar, Biblioteca y Perfil) tiene una pila de navegación independiente. Al cambiar de pestaña se conservan la ruta, el desplazamiento y los filtros de búsqueda durante la sesión. El botón de regresar vuelve a la pantalla anterior de la misma pestaña; también se integra con el historial del navegador.
- El ajuste de álbumes no contiene ninguna lista de canciones o referencia fija. Consulta dinámicamente los proveedores existentes para cualquier álbum y reutiliza únicamente respuestas reales de sus catálogos. Se invalidó la caché anterior para evitar referencias de la versión previa. Si ningún proveedor devuelve una coincidencia segura, no se inventa la numeración.
- No se requiere cambiar el Worker v9 ni Supabase. Pruebas simuladas de navegación, desplazamiento y restauración de historial superadas; pendiente validación en Safari real.

---

# SONORA — v1.7.2

- Álbum: Reproducir ocupa el espacio restante en una sola fila, con Descargar y Ajustar orden como dos botones cuadrados de icono, accesibles por nombre. El artista del álbum es un enlace.
- Ajustar orden usa referencias verificadas guardadas, iTunes directo desde el dispositivo, Deezer vía Worker v9, y MusicBrainz/iTunes vía Worker cuando corresponda. Se respetan intervalos y pausas por límites HTTP; no se insiste inmediatamente en el proveedor limitado. Se guardan hasta 30 referencias públicas de ediciones que produjeron coincidencias.
- Worker `sonora-upload-v9` añade Deezer; las versiones v6-v8 todavía permiten guardar metadatos. Para utilizar todas las fuentes despliega v9. No requiere configuración adicional. Pruebas simuladas de sufijos Ft., alternativa Deezer y caché. Las APIs reales no se pudieron consultar desde el entorno de prueba; validar desde Safari/Cloudflare.

---

# SONORA — v1.7.1

- El ajuste manual de orden del álbum continúa con iTunes México y luego Estados Unidos si MusicBrainz devuelve 503, no encuentra la edición o solo obtiene coincidencias parciales. Conserva las coincidencias válidas; nunca aplica cambios sin confirmar una edición.
- Las consultas se espacian por proveedor. La interfaz muestra la fuente, el progreso y una opción de reintento. Solo se envían al catálogo público nombres de álbum/artista o IDs públicos, no audios ni credenciales.
- Desplegar `cloud/worker.js` con health `sonora-upload-v8`. Sin cambios de configuración ni de Supabase. Prueba simulada: MusicBrainz 503 → iTunes MX sin resultados → iTunes US con coincidencia de duración, título y artista → pista correcta. Pendiente prueba real desde Cloudflare y Safari.

---

# SONORA — v1.7.0

## Ajuste de álbumes y artistas
- Abre un álbum → **Ajustar orden** (icono de sincronización). Solo al pulsarlo consulta MusicBrainz, mediante el Worker v7 con identificación de aplicación, sin enviar audios ni credenciales al catálogo público. Se buscan hasta seis ediciones y se comparan títulos, créditos y duración. Selecciona la edición y aplica los cambios propuestos; las coincidencias ambiguas o ausentes permanecen intactas. No se realiza ninguna consulta externa al importar música.
- Se requiere internet para buscar y guardar el ajuste; después se conservan los números en los metadatos de R2 y copias descargadas. No se vuelve a subir audio desde el dispositivo.
- Biblioteca, búsqueda, perfiles de artistas y Wrapped agrupan acentos, mayúsculas y espacios equivalentes. No se divide AC/DC ni se unen nombres con distinta puntuación. Se prefiere una variante existente con más acentos; los nombres pueden corregirse manualmente. No se modifican los contadores de escucha ni se duplican por variante.
- Perfil → Audio y descargas → **Unificar nombres de artistas** guarda las variantes canónicas de las canciones ya confirmadas. Revisar artistas y pistas también permite volver a ejecutar esta normalización cuando no quedan canciones antiguas. Los datos nuevos se normalizan al importar sin consultar MusicBrainz.
- Despliega el nuevo `cloud/worker.js` (health `sonora-upload-v7`) para habilitar la consulta pública. Las funciones antiguas siguen siendo compatibles con v6. No hay cambios SQL.
- MusicBrainz puede no contener una edición concreta o su duración; la revisión no inventa números ni sustituye audios.

---

# SONORA — v1.6.0

## Artistas, numeración y mantenimiento R2
- **Desplegar el Worker `cloud/worker.js`** antes de importar o migrar: `/health` debe indicar `sonora-upload-v6` y `ready: true`. Conserva las variables y el binding del bucket dedicado Sonora. La tabla de Supabase no necesita cambios.
- Antes de comprimir/subir se revisan solo las combinaciones de artistas ambiguas, una vez por nombre original. El interruptor Ft. activa un campo de nombres separados por comas. Confirmar avanza al siguiente; cancelar vuelve a la importación sin subir. AC/DC queda como un solo artista si no se activa Ft. Las decisiones se recuerdan localmente y se pueden recuperar de los metadatos confirmados del catálogo.
- Los metadatos privados incluyen `artists`, `albumArtist`, `trackNumber`, `discNumber`, `metadataVersion`. La vista de artistas incluye cada colaborador; Wrapped atribuye la escucha a cada participante sin duplicar el total. Los álbumes se ordenan por disco y pista; el número ausente de un álbum múltiple aparece como —. Una canción sin número y sin otras del álbum usa 1. Se pueden corregir los datos en el importador o en el menú de una canción. Los metadatos de las descargas se actualizan manteniendo el audio y la portada local.
- Al abrir una biblioteca antigua se ofrece la migración, también disponible en Perfil → Audio y descargas → Revisar artistas y pistas. Los originales conservados se leen temporalmente para intentar extraer numeración; MP3 ya comprimidos no contienen los tags originales. El Worker reescribe internamente los mismos bytes con los metadatos confirmados, conservando ID, portada y audio sin recomprimir. Los errores pueden reintentarse.
- Limpiar R2: al final de Audio y descargas, tres confirmaciones, la última exige `LIMPIAR R2`. Solo el propietario autenticado puede borrar. Se vacía el bucket dedicado completo, incluso objetos huérfanos; no se elimina la cuenta ni Wrapped. Se retiran descargas y referencias conocidas del dispositivo actual, y la sincronización de catálogo reconcilia las de otros dispositivos conectados. No iniciar importaciones simultáneas en otros dispositivos. Un fallo durante el borrado puede dejar una limpieza parcial; repetir tras revisar el catálogo. No se ejecutó limpieza real durante el desarrollo.
- Pruebas simuladas: confirmación secuencial y AC/DC intacto, orden multidisco, atribución Wrapped, conservación de bytes en migración, rechazo de borrado sin autorización/frase y eliminación de bucket simulado. Pendiente validación en Safari y Cloudflare real.

---

# SONORA — v1.5.0

## Importación múltiple y portadas compartidas
- **Actualización obligatoria del Worker:** desplegar `cloud/worker.js` y comprobar `/health` (`sonora-upload-v5`, `ready: true`). Mantener las variables y el binding R2 existentes.
- El selector permite uno o varios MP3, M4A y WAV. Un archivo conserva la edición directa de sus metadatos; varios se agrupan por álbum y artista en acordeones. Los cambios se aplican antes de iniciar la cola. Límites por archivo: 25 MiB y 20 minutos.
- La cola procesa una canción a la vez y continúa mientras se navega dentro de Sonora. El botón + muestra un spinner y reabre el progreso; los completados se marcan en lavanda y los fallidos pueden reintentarse sin repetir los anteriores. La confirmación se recibe de R2, no solo del progreso de envío. Mantener la pestaña abierta: iOS puede suspender el procesamiento al salir o bloquear el teléfono. La cola no sobrevive una recarga; las canciones confirmadas sí.
- Las portadas JPEG de hasta 720 px y 250 KiB se identifican por SHA-256 del archivo comprimido. Se comprueba su existencia antes de subir; imágenes idénticas se comparten incluso entre álbumes. Si no existe imagen incrustada, se reutiliza una portada no ambigua del mismo álbum y artista cuando está disponible. No se mezclan deliberadamente portadas diferentes. No se migran ni eliminan automáticamente portadas históricas. Las portadas compartidas se retienen incluso al eliminar una canción para evitar romper otras referencias; falta un recolector seguro de portadas huérfanas.
- Texto uniforme del encabezado: Versión única CrissMzs.
- Pruebas simuladas: agrupación, spinner, proceso con modal cerrado, reintento, reutilización de una portada, catálogo y eliminación sin afectar una portada compartida. Pendiente validación real en Safari y Cloudflare.

---

# SONORA — v1.4.0

## Wrapped y sincronización
- Perfil → nombre del usuario o Sonora Wrapped: hoy, últimos 7 días, últimos 30 días y total histórico desde la versión 1.4.0. El gráfico del total muestra los últimos 7 días.
- Se mide avance real del audio. Reproducciones calificadas tras 30 segundos o el 80% de una canción corta; el porcentaje desde descargas corresponde a escucha de archivos locales, incluso con conexión.
- La cuenta iniciada sincroniza playlists, favoritos y estadísticas mediante la tabla privada existente `sonora_library`. La información histórica anterior no incluye tiempo de escucha fiable y no se inventa. Los contadores se agregan por sesión/dispositivo, día y canción. Los reintentos fusionan máximos; los cambios simultáneos en una misma playlist se resuelven por el último cambio sincronizado. Las descargas y la posición del reproductor siguen siendo locales. Sin conexión se conserva un diario local pendiente; las restricciones de almacenamiento y suspensión de iOS pueden afectar registros.
- La nube se consulta al iniciar sesión, recuperar conectividad, regresar a la app y cada 30 segundos mientras está abierta; se puede solicitar sincronización manual. No se requieren cambios en SQL ni en el Worker.
- La portada escala a 94% en pausa y a 100% al reproducir; se extraen colores de la portada cuando es accesible mediante CORS y se limita el halo a su contorno. Se respeta la preferencia de movimiento reducido.
- Pruebas: sintaxis, sincronización simulada de dos dispositivos, conflictos de versión, eliminación de playlist, suma idempotente y registro de reproducción sin contar saltos. Pendiente prueba con la cuenta real y Safari.

---

# Sonora — v1.3.1

Corrección de regresión del reproductor: los controles se actualizan sobre colecciones de elementos, no sobre un solo nodo. La posición, duración, descargas y persistencia ya no dependen de esa llamada defectuosa. El reproductor principal ocupa el viewport dinámico y termina en la calidad del audio; la cola se encuentra debajo, accesible al desplazar. Dos controles inferiores de ancho completo (cola y descarga), palomita si existe una descarga local. Restauración pausada de canción, posición y cola por cuenta. No requiere cambios en R2 o Supabase. Se verificaron la sintaxis y pruebas simuladas de DOM y almacenamiento; queda pendiente validación en Safari real.

---

# Sonora — v1.2.0

## Diseño 1.2
- Inicio con canciones destacadas y recientes de la biblioteca real, búsqueda con filtros y playlists, biblioteca por categorías y perfil con cifras reales.
- Ajustes de cuenta, apariencia (claro, oscuro o sistema), audio y descargas, e instalación. El propietario configurado se muestra como CrissMzs / Sonora Owner; la atribución incluye el enlace de GitHub.
- Las portadas nuevas se exportan en JPEG con un máximo de 720 px en el lado más largo, sin aumentar artificialmente la resolución, y hasta 250 KiB mediante calidad adaptativa. Las portadas previas no recuperan detalle perdido. Compatible con el Worker v4 y su límite de 256 KiB; no requiere un nuevo despliegue si v4 ya está activo.
- Se mantienen las funciones de audio, R2 y descarga de la versión anterior. No se crean canciones, listas ni cifras de ejemplo.

---

# Sonora. — v1.1.0
**Tu música, tu mundo.** PWA musical privada, sin backend de pago adicional. La interfaz se publica en GitHub Pages y el audio se conserva en R2 privado, con autenticación por Supabase.

## Actualizar desde v1.0
1. Despliega el contenido actual de `cloud/worker.js` en el Worker existente, conservando `MUSIC`, `APP_ORIGIN`, `SUPABASE_URL`, `SUPABASE_KEY`, `OWNER_USER_ID` y `SIGNING_SECRET`.
2. Abre `/health` del Worker. Debe mostrar `version: "sonora-upload-v4"` y `ready: true`.
3. Espera la publicación de GitHub Pages y recarga Sonora con internet. El Service Worker instala los nuevos recursos locales.
4. Inicia sesión y usa + para importar. El catálogo de ejemplo está vacío; tus canciones importadas en R2 se conservan.
5. Las canciones antiguas se pueden optimizar individualmente con los tres puntos → Optimizar en R2. La operación requiere confirmación y sustituye el original por MP3 a 128 kbps después de codificarlo. Conserva el ID y las referencias de las playlists. Mantén los originales en un lugar seguro.

## Compresión y portadas
- Los archivos nuevos (MP3, M4A o WAV, hasta 25 MiB y 20 minutos) se decodifican en el navegador y se codifican a MP3 de 128 kbps, antes de transferir el audio a R2.
- Se almacena una sola copia de audio por canción. Si existe una portada incrustada reconocible, se extrae y se redimensiona a JPEG de hasta 320 px. Se guarda en R2 privado y se entrega mediante URL temporal firmada. Sin portada incrustada se usa el icono de música; no se buscan imágenes en internet.
- Se generan descargas de 48, 96 y 128 kbps. Las inferiores se codifican en el dispositivo a partir de la copia de nube; no consumen espacio extra en R2. La calidad por canción y por colección se elige en el diálogo de descarga; la automática respeta la calidad predeterminada y las descargas existentes.
- Solo se guarda una copia local por canción. Cambiar la calidad reemplaza la descarga anterior cuando la nueva se ha guardado. Las portadas se conservan localmente con la descarga cuando se pueden obtener.
- Eliminar descarga / Eliminar descargas borra de IndexedDB, sin tocar R2. Eliminar de R2 solicita confirmación por canción y elimina audio y portada, actualiza el catálogo y retira sus referencias locales. No borra automáticamente copias descargadas en otros dispositivos.
- La compresión es con pérdida y necesita CPU y memoria temporal. Mantén la app abierta durante el proceso. iOS puede suspenderla o eliminar almacenamiento web; las descargas no pueden ocupar cero bytes. No se ofrecen calidades superiores al máster comprimido.
- No se modifican las variables de Supabase ni su esquema de biblioteca.

## Dependencias locales
`vendor/lame.min.js`: LAME.js (LGPL), código fuente y licencia en https://github.com/zhuker/lamejs, blob 8dc6b0726388ff75bec69ac55ac5a6cc49e61093. Puede reemplazarse por una versión compatible.
`vendor/jsmediatags.min.js`: jsmediatags (BSD), código fuente en https://github.com/aadsm/jsmediatags, blob f6a3d498e6c706e1a3a4e1ff04e064fdbe6fb2fd.
Las licencias se incluyen en `vendor/`. No se depende de CDN en tiempo de ejecución.

## Pruebas
Se verificó sintaxis de los módulos y el codificador con audio sintético en los tres bitrates. Pendiente prueba real con Safari/iOS, Cloudflare R2 y usuario autenticado. Se deben comprobar la portada, reproducción, descarga en modo avión, cambio de calidad, eliminación local y eliminación remota de un archivo de prueba.

---

## Configuración original de infraestructura (referencia)
Las instrucciones de instalación y nube siguientes son históricas; en caso de diferencia, las instrucciones de v1.1 anteriores prevalecen sobre las de v1.0.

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
2. En Perfil → Ajustes → Credenciales, introduce las URL de Supabase y Worker, la clave pública publishable o anon y el UUID del propietario.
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
4. Copia la URL HTTPS del Worker en Perfil → Ajustes → Credenciales, guarda, inicia sesión en Sonora y prueba streaming y descarga. El Worker verifica el usuario propietario mediante Supabase, emite URLs firmadas por una hora y admite solicitudes de rango. Cualquier persona con una URL firmada puede usarla mientras siga vigente; no la compartas. La reproducción puede necesitar reiniciarse si una URL expira en una pausa larga.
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
