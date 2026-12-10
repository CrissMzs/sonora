// Single source of truth for the app shell and update notices.
// Update for every release according to AGENTS.md.
globalThis.NOISE_RELEASE=Object.freeze({
 version:'3.3.6',
 changes:Object.freeze([
  'Tienda: descarga, compresión y subida con colas independientes.',
  'Los audios se comprimen al llegar y esperan su turno de subida a R2.',
  'Cola de espera acotada por memoria; importación manual sin cambios.'
 ])
});
