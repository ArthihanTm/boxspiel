// Welche Insel gespielt wird. Hier und in look.js umschalten, alles andere fragt nur diese beiden Dateien.
// Prime Cut: './prime-data.js' und './prime-land.js'. Rampage Island (alt): './map-data.js' und './land.js'.
export { MAP, VIEW, groundAt, ceiling, pushOut, solid, blocked } from './prime-data.js';
export * from './prime-land.js';
export { heightAt as base } from './prime-land.js';
