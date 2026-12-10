// Single source of truth for the app shell and update notices.
// Update for every release according to AGENTS.md.
globalThis.NOISE_RELEASE=Object.freeze({
 version:'3.3.9',
 changes:Object.freeze([
  'Tienda omite duplicadas confirmadas antes de descargar, también al reintentar.',
  'Los cuatro mosaicos excluyen duplicadas del total y del progreso.',
  'Aviso temporal de canción duplicada con desvanecimiento.'
 ])
});
