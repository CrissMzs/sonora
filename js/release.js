// Single source of truth for the app shell and update notices.
// Update for every release according to AGENTS.md.
globalThis.NOISE_RELEASE=Object.freeze({
 version:'3.3.11',
 changes:Object.freeze([
  'Subir audios revisa toda la tanda contra el catálogo local, sin esperar otra consulta remota.',
  'Se descartan de golpe las coincidencias antes de descargar y se ajustan los mosaicos.',
  'La comprobación del Worker se realiza en paralelo a la preparación.'
 ])
});
