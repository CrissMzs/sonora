# Tienda (Test) · Nøise — Worker convencional
Sin VPS, Docker, Containers, Python ni FFmpeg. La tienda consulta la API oficial de Jamendo y entrega el MP3 autorizado sin transcodificar. Solo el propietario puede solicitar descargas. El audio permanece temporal y no se sube a R2.
## Configuración
1. Obtén un Client ID de Jamendo en https://devportal.jamendo.com/ y revisa sus términos de uso.
2. En el Worker existente, Settings → Variables and Secrets, añade JAMENDO_CLIENT_ID. Opcionalmente añade NOISE_STORE_TRACK_MAP, un objeto JSON cuyas claves son IDs de canciones de Spotify y valores son IDs numéricos de la misma grabación en Jamendo. Comprueba manualmente que cada par representa la misma grabación; no se hace una coincidencia automática.
3. Reemplaza únicamente el código del Worker existente por cloud/worker.js; conserva los bindings de R2 y las variables/secrets existentes. También puedes desplegar con la configuración original cloud/wrangler.toml (verifica los valores antes). No se requieren bindings adicionales.
4. /health devuelve storeTestVersion: 3 y storeTestReady: true si existe JAMENDO_CLIENT_ID. Actualiza la PWA, inicia sesión como propietario y abre Perfil → Pruebas → Tienda (Test).
5. Pega el enlace de una canción de Jamendo que permita descarga, o un enlace de Spotify incluido en el mapa. Confirma los permisos, descarga y guarda el MP3 antes de cerrar la ventana.
## Límites
No descarga directamente de Spotify ni puede descargar arbitrariamente su catálogo. La API de Jamendo debe devolver audiodownload_allowed=true para la grabación. Si no está en Jamendo o no tiene autorización, devuelve un error. MP3 en calidad original del proveedor (mp32, VBR); límite de 25 MB. No se inventan correspondencias ni se usan extractos como canciones completas.
Documentación: https://developer.jamendo.com/v3.0/tracks y https://developer.jamendo.com/v3.0/tracks/file.
## Verificación
node --test tests/store-test.test.js; npm run check. Prueba también un ID sin permiso, cuenta no administradora, error de proveedor y descarga real. La compatibilidad con el servicio de Jamendo y el plan de Cloudflare debe comprobarse en el despliegue.
