// Gemeinsames Gerüst der drei Entwürfe: echte Figuren, echte Waffen, echte Texte aus dem Spiel.
import { T, V, C, add, group, res, bake } from '/game/js/art.js';
import { BOXERS } from '/game/js/roster.js';
import { FIGHTERS, bars } from '/game/js/brawl/fighters.js';
import { WEAPONS, RARITY, SORTED, indexOf } from '/game/js/brawl/weapons.js';
import { gladiator } from '/game/js/brawl/gladiator.js';
import { weapon, iconModel } from '/game/js/brawl/models.js';
import { makeHead } from '/game/js/boxers.js';
import { fitIcon } from '/game/js/props.js';
import { GUNS } from '/game/js/brawl/grip.js';
export { T, V, C, add, group, res, bake, BOXERS, FIGHTERS, bars, WEAPONS, RARITY, SORTED, indexOf, gladiator, weapon, iconModel, GUNS };

const q = new URLSearchParams(location.search);
export const state = { skin: +(q.get('skin') ?? 0), weapon: indexOf(q.get('weapon') ?? 'wood'), kit: ['wood', 'pistol', 'shield'].map(indexOf) };
export const phone = innerHeight < 500; if (phone) document.documentElement.classList.add('phone');
export const $ = s => document.querySelector(s);
export const icon = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="/game/assets/icons.svg#${id}"/></svg>`;

export function stage(canvas, cam) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight, false);
  res.value.set(innerWidth, innerHeight); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  return renderer;
}
// Eine Figur in fester Pose. steps lässt sie in Ruhe ankommen.
export function pose(scene, o = {}) {
  const hero = gladiator(scene), f = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, pitch: 0, hp: 100, alive: true, lost: 0, safe: 0, stun: 0, giant: 0, ch: null, air: false, act: null, skin: state.skin, weapon: state.weapon, yaw: 0, ...o };
  for (let i = 0; i < 60; i++) hero.update(f, i < 59 ? 1 / 60 : 0, o.time ?? 1.2, { exact: true, preview: o.preview ?? true, gaze: o.gaze ?? new T.Vector2(0, 0), lids: 0 });
  return hero;
}
// Alle Farben teilen sich ein Licht. Hier lässt es sich drehen und die Rechenvorschrift je Richtung ändern.
export function relight(root, { sun, patch, own } = {}) {
  if (own) root.traverse(o => { if (o.material?.userData?.paint) { o.material = o.material.clone(); o.material.userData.patched = false; } }); // eigene Kopie, sonst färbt es alles um
  const seen = new Set();
  root.traverse(o => { const m = o.material; if (!m?.userData?.paint || seen.has(m)) return; seen.add(m); if (sun) m.uniforms.uSun.value.set(...sun); if (patch && !m.userData.patched) { m.userData.patched = true; m.fragmentShader = patch(m.fragmentShader); m.needsUpdate = true; } });
}
// Bilder wie im Spiel, nur größer
const shotCanvas = document.createElement('canvas'); let shotRenderer;
export function shoot(build, size = 320, patch) {
  shotRenderer ??= new T.WebGLRenderer({ canvas: shotCanvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  shotRenderer.setPixelRatio(1); shotRenderer.setSize(size, size, false);
  const s = new T.Scene(), cam = new T.OrthographicCamera(-.5, .5, .5, -.5, .02, 10); cam.position.z = 3;
  build(s); const old = res.value.clone(); res.value.set(size, size); if (patch) relight(s, patch);
  shotRenderer.render(s, cam); res.value.copy(old); return shotCanvas.toDataURL();
}
export const weaponShot = (i, size, patch) => shoot(s => iconModel(s, i), size, patch);
export const faceShot = (i, size) => shoot(s => { const h = makeHead(s, i, BOXERS[i]); h.pivot.position.set(0, 0, 0); h.pivot.rotation.set(.08, -.3, 0); h.surprised.visible = false; for (const e of h.eyes) { e.cross.visible = false; e.brow.rotation.z = e.k * .3; } fitIcon(h.pivot, .035); }, size);
// Weltpunkt in Bildschirmpunkte
export const px = (cam, x, y, z) => { const v = V(x, y, z).project(cam); return [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight]; };
export const LOGO = `<svg class="logo" viewBox="0 0 560 270" aria-label="Rampaws: Raging Rampage" xmlns="http://www.w3.org/2000/svg"><defs>
<linearGradient id="gold" x2="0" y2="1"><stop stop-color="#ff9a8a"/><stop offset=".3" stop-color="#ff4d5e"/><stop offset="1" stop-color="#c4132f"/></linearGradient>
<g id="first-word" transform="translate(32 196) skewX(-8)"><text textLength="496" lengthAdjust="spacingAndGlyphs" font-size="126">RAMPAWS</text></g></defs>
<g stroke="#1b1f3b" stroke-linejoin="round" stroke-width="7" fill="#e2203f"><path d="M190 84 92 40l36 38-38-1 92 36-22-29 30 2Z"/><path d="m370 84 98-44-36 38 38-1-92 36 22-29-30 2Z"/><circle cx="66" cy="70" r="8"/><circle cx="494" cy="70" r="8"/></g>
<image href="/game/assets/skull.svg" x="213" y="0" width="134" height="134"/>
<g stroke-linejoin="round" font-family="Titan, sans-serif" fill="#1b1f3b"><use href="#first-word" stroke="#1b1f3b" stroke-width="24" y="12"/><use href="#first-word" stroke="#1b1f3b" stroke-width="20"/>
<use href="#first-word" stroke="#7d0c24" stroke-width="4" y="8" fill="#7d0c24"/><use href="#first-word" fill="url(#gold)" stroke="#ff7480" stroke-width="2"/>
<path d="M92 212h392l-10 48H82Z" fill="#fff6e3" stroke="#1b1f3b" stroke-width="7"/><text x="283" y="248" text-anchor="middle" font-size="33" textLength="350" lengthAdjust="spacingAndGlyphs" transform="skewX(-8) translate(35 0)">RAGING RAMPAGE</text></g></svg>`;
export const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Ein Spritzer: runder Kern, Strahlen mit Tropfen am Ende, dazu Läufer nach unten
export function splat(g, x, y, r, seed, color, drip = 0, shine = '#ff5a6e') {
  const rnd = rng(seed), dot = (cx, cy, s) => { g.beginPath(); g.arc(cx, cy, s, 0, 7); g.fill(); }; g.fillStyle = color;
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + rnd() * .5, d = r * (.12 + .3 * rnd()); dot(x + Math.cos(a) * d, y + Math.sin(a) * d * .9, r * (.3 + .2 * rnd())); }
  const rays = 15; for (let i = 0; i < rays; i++) {
    const a = i / rays * 6.283 + (rnd() - .5) * .3, l = r * (.75 + rnd() * rnd() * 1.1), w = r * (.05 + .1 * rnd()), c = Math.cos(a), s = Math.sin(a), e = w * (.7 + .7 * rnd());
    g.beginPath(); g.moveTo(x + c * r * .35 - s * w * 1.9, y + s * r * .35 + c * w * 1.9); g.quadraticCurveTo(x + c * l * .7 - s * w * .4, y + s * l * .7 + c * w * .4, x + c * l, y + s * l); g.quadraticCurveTo(x + c * l * .7 + s * w * .4, y + s * l * .7 - c * w * .4, x + c * r * .35 + s * w * 1.9, y + s * r * .35 - c * w * 1.9); g.fill();
    dot(x + c * l, y + s * l, e); if (rnd() < .55) dot(x + c * l * 1.28, y + s * l * 1.28, e * .55);
  }
  for (let i = 0; i < drip; i++) { const dx = x + (i / Math.max(1, drip - 1) - .5) * r * 1.05, l = r * (.5 + 1.9 * rnd()), w = r * (.045 + .05 * rnd()); g.beginPath(); g.roundRect(dx - w, y, w * 2, r * .35 + l, w); g.fill(); dot(dx, y + r * .35 + l, w * 1.7); }
  if (shine) { g.strokeStyle = shine; g.lineWidth = r * .07; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r * .42, 3.5, 4.5); g.stroke(); }
}
