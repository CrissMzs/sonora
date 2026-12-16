# Nøise — instrucciones permanentes de versión

Estas reglas son obligatorias para cualquier cambio del proyecto, en cualquier chat o sesión de desarrollo.

- Mantener versión de tres componentes `MAJOR.MINOR.PATCH`.
- Corrección de bugs, ajustes de UI o cambios pequeños: incrementar PATCH (X.X.ESTE).
- Cambio grande o nueva funcionalidad importante: incrementar MINOR (X.ESTE.X) y poner PATCH en 0.
- Incrementar MAJOR (ESTE.X.X) **solo cuando Criss lo indique explícitamente**. No decidirlo por cuenta propia.
- Cada entrega que modifique código, incluso un hotfix, debe incluir incremento de versión y changelog concreto en español (máximo cuatro entradas cortas). No publicar dos entregas diferentes con la misma versión.
- **US / actualización silenciosa:** si Criss inicia el prompt con «US» o pide una actualización silenciosa, incrementar la versión según las reglas anteriores y conservar exactamente el arreglo de novedades (changelog) de la última versión publicada en `js/release.js`, aunque cambie el número de versión. Es una excepción a la obligación de redactar novedades nuevas; no implica reiniciar sin consentimiento.
- La versión y novedades del modal viven en `js/release.js` (fuente de verdad). Actualizar también `package.json` y encabezado de `README.md`. El Service Worker deriva su caché de release.js; no necesita un contador de caché independiente.
- El modal de actualización se presenta al abrir o volver a la app cuando hay una actualización lista. El usuario confirma el reinicio; no recargar silenciosamente ni borrar datos locales. Si ya se instaló al cerrar todas las ventanas, mostrar el changelog una vez, sin exigir otro reinicio.
- Guardar sesión, playlists, estadísticas, descargas e importaciones; no interrumpir tareas activas. Verificar el funcionamiento sin internet y con reconexión.

- Comprobar actualizaciones normalmente cada dos horas; también al abrir o volver a la app tras cargar si el navegador confirma Wi-Fi. Si el tipo de red es desconocido no adelantar la comprobación. Mantener el intervalo de recordatorios de reinicio, pero nunca aplicarlo al changelog de una versión ya instalada. Marcar el changelog visto solo al cerrarlo. No forzar comprobaciones al reconectar.
