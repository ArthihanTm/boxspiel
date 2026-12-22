// Die verrückten Wahrzeichen der Insel: Riesenessen, Gerippe, Ufo und Jahrmarkt.
// Die runden Stücke kommen aus Blender (tools/blender/models.py).
// Wie in things.js steht jede Zeichnung am Boden, vorn ist +z.
import { C } from '../art.js';

const Q = Math.PI / 2, TAU = Math.PI * 2, BONE = 0xfff0d2, SHADE = 0xe3c79c, MEAT = 0xd9566a, DARK = 0x7a4a2e, STEEL = 0x9aa0c4;
const GAY = [C.red, C.yellow, C.teal, C.blue, C.pink, C.purple];

export const WONDERS = {
  donut(p) { p.sculpt('donut'); }, // steht hochkant wie ein Tor
  burger(p) { p.sculpt('burger'); },
  pizza(p) { p.sculpt('pizza'); }, // steht auf der Spitze
  duck(p, o) { p.sculpt('duck', 0, (o.w ?? 3.4) / 3.4); },
  ham(p) { p.sculpt('ham'); },
  tooth(p) { p.sculpt('tooth'); },
  skull(p, o) { p.sculpt('skull', 0, o.w / 2.6); },
  axe(p) { p.sculpt('axe'); }, // steckt schräg im Boden
  ufo(p) { p.sculpt('ufo'); },
  scrap(p) { p.at(0, .4, 0, 0, 1, .5, .3).box(STEEL, 0, 0, 0, 2, .2, 1.5, 2).box(0x6d74a6, .3, .2, 0, .7, .3, .8, 1.4); p.orb(0x8fffd0, .8, .3, .5, .25, .25, .25, 1.2); },
  rib(p, o) { const n = 7; for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const f = t => [s * o.w * Math.cos(t * Q) ** .55, o.h * Math.sin(t * Q), Math.sin(t * 2) * .5], a = f(i / n), b = f((i + 1) / n); p.rod(BONE, i ? a : [a[0], -.6, 0], b, .52 - i * .03, 2.4, 7).orb(BONE, b[0], b[1], b[2], .5 - i * .03, .5 - i * .03, .5 - i * .03, 0); } p.orb(BONE, 0, o.h + .1, 0, .95, .8, 1.3, 2.4).cone(BONE, 0, o.h + 1.2, 0, .4, 1.6, 2, 6).rod(SHADE, [0, o.h, -2.5], [0, o.h, 2.5], .4, 1.8); },
  tent(p, o) {
    const R = o.w, n = o.n, w = 2 * R * Math.tan(Math.PI / n) + .12;
    for (let i = 0; i < n; i++) { const a = (i + .5) / n * TAU, q = p.at(Math.sin(a) * R, 0, Math.cos(a) * R, a), c = i % 2 ? C.white : C.red; if (![0, 5, 10].includes(i)) q.box(c, 0, 1.9, 0, w, 4.8, .26, 2.4); else for (const s of [-1, 1]) q.box(C.yellow, s * w / 2, 2.1, 0, .3, 4.5, .4, 2); q.box(i % 2 ? C.teal : C.yellow, 0, 4.1, .25, w * .8, .7, .14, 1.4); }
    const A = R + .7; for (let i = 0; i < n; i++) { const a = (i) / n * TAU, b = (i + 1) / n * TAU, P = t => [Math.sin(t) * A, 4.3, Math.cos(t) * A], S = t => [Math.sin(t) * R * .42, 7.6, Math.cos(t) * R * .42], top = [0, 11, 0], c = i % 2 ? C.white : C.red; p.faces(c, [[P(a), P(b), S(b), S(a)], [S(a), S(b), top], [P(b), P(a), S(a), S(b)], [S(b), S(a), top]], 0); }
    p.cyl(DARK, 0, 5.5, 0, .3, 11, 1.8).cyl(C.white, 0, 12, 0, .1, 2, 1.4).box(C.purple, .9, 12.6, 0, 1.7, .8, .08, 1.6); p.ring(C.yellow, 0, 7.6, 0, R * .42, .14, 1.6, Q); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.orb(GAY[i], Math.sin(a) * 3, 6.4, Math.cos(a) * 3, .3, .3, .3, 1.2); }
  },
  wheel(p) { for (const s of [-1, 1]) for (const k of [-1, 1]) p.rod(C.purple, [k * 4.6, -.3, s * 2.4], [0, 12.6, s * 1.5], .34, 2.4, 8); p.cyl(C.yellow, 0, 12.6, 0, .7, 4.4, 2.2, { rx: Q }); for (const s of [-1, 1]) p.box(C.plum ?? C.purple, 0, 1.2, s * 2.4, 5, 2.4, .5, 2.2); },
  coaster(p, o) {
    const n = o.rail.length; for (let i = 0; i < n; i++) {
      const a = o.rail[i], b = o.rail[(i + 1) % n], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz), u = dz / l * .8, v = -dx / l * .8;
      for (const s of [-1, 1]) p.rod(C.coral, [a[0] + s * u, a[1], a[2] + s * v], [b[0] + s * u, b[1], b[2] + s * v], .16, 1.8, 5); p.rod(C.cream, [a[0] - u, a[1], a[2] - v], [a[0] + u, a[1], a[2] + v], .11, 0, 4);
      if (i % 4 === 0) p.cyl(C.cream, a[0], a[1] / 2, a[2], .2, a[1], 1.6, { n: 6 });
    }
    // Ein Zug, der oben hängen geblieben ist
    for (let i = 8; i < 14; i += 2) { const [x, y, z] = o.rail[i], b = o.rail[i + 1]; p.at(x, y + .75, z, Math.atan2(b[0] - x, b[2] - z)).box(GAY[i / 2 % 6], 0, 0, 0, 1.7, 1, 2.6, 2.4).box(C.ink, 0, .45, 0, 1.2, .2, 1.8); }
  },
  shroom(p, o) { p.sculpt('shroom', [C.red, C.purple, C.pink, C.teal, C.coral][o.tone], o.w, .9); }, // Höhe fest: der Absprung liegt bei jedem Pilz gleich hoch
  trampoline(p, o) { const r = o.w; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.cyl(STEEL, Math.cos(a) * r * .93, .3, Math.sin(a) * r * .93, .08, .8, 1.2); } p.cyl(C.ink, 0, .72, 0, r * .93, .12, 0, { n: 20 }).ring(C.yellow, 0, .75, 0, r * .92, .16, 2.4, Q); for (const [x, z, s] of [[0, .2, .42], [-.42, -.28, .16], [-.15, -.48, .16], [.17, -.48, .16], [.43, -.28, .16]]) p.cyl(C.pink, x * r, .8, z * r, s * r * .7, .04, 0, { n: 12 }); },
};
// Das Riesenrad dreht sich, darum liegt das Rad in einem eigenen Netz um seine Achse
export function spinner(p) {
  for (const z of [-.9, .9]) { p.ring(C.pink, 0, 0, z, 10.4, .26, 2.4).ring(C.yellow, 0, 0, z, 6, .18, 1.8); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; p.rod(C.white, [0, 0, z], [Math.cos(a) * 10.4, Math.sin(a) * 10.4, z], .13, 1.4, 5); } }
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; p.orb(GAY[i % 6], Math.cos(a) * 10.4, Math.sin(a) * 10.4, 0, 1.15, 1.15, 1.05, 2.4).orb(C.ink, Math.cos(a) * 10.4, Math.sin(a) * 10.4, .5, .7, .5, .7); }
}
export const drumstick = (p, o) => p.sculpt('drumstick', [MEAT, 0xc9724a, 0xe8788a][Math.floor(o.rot * 7) % 3]);
export const mushroom = (p, o) => p.sculpt('mushroom', [0x9364dc, 0x3fb8b0, 0xe8568c][Math.floor(o.rot * 7) % 3]);
