// Single source of truth for the app shell and update notices.
// Update for every release according to AGENTS.md.
globalThis.NOISE_RELEASE=Object.freeze({
 version:'3.3.4',
 changes:Object.freeze([
  'Compresión MP3 con reutilización de búferes y menos eventos.',
  'Menos repintados y escrituras de catálogo durante importaciones.',
  'Comparación indexada de canciones y portadas.',
  'Se prioriza la importación y se reducen consultas repetidas al Worker.'
 ])
});
