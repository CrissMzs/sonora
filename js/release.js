// Single source of truth for the app shell and update notices.
// Update for every release according to AGENTS.md.
globalThis.NOISE_RELEASE=Object.freeze({
 version:'3.3.10',
 changes:Object.freeze([
  'Comparación de duplicadas por lote con índices reutilizables y caché.',
  'Los audios pendientes se separan antes de iniciar descargas.',
  'Menos normalización de artistas y álbumes; avisos agrupados sin bloquear la interfaz.'
 ])
});
