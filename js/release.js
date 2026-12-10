// Single source of truth for the app shell and update notices.
// Update for every release according to AGENTS.md.
globalThis.NOISE_RELEASE=Object.freeze({
 version:'3.3.8',
 changes:Object.freeze([
  'Tienda: envío directo de audio y portada en una sola solicitud a R2.',
  'Se omiten coincidencias confirmadas antes de comprimir.',
  'El tooltip distingue subidas reales, canciones existentes y errores.'
 ])
});
