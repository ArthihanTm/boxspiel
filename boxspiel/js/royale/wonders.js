// Die verrückten Wahrzeichen der Insel: Riesenessen, Gerippe, Ufo und Jahrmarkt.
// Wie in things.js steht jede Zeichnung am Boden, vorn ist +z.
import { C } from '../art.js';

const Q = Math.PI / 2, TAU = Math.PI * 2, BONE = 0xfff0d2, SHADE = 0xe3c79c, MEAT = 0xd9566a, FAT = 0xffc9c4, CRUST = 0xe0a25a, DARK = 0x7a4a2e, STEEL = 0x9aa0c4;
const GAY = [C.red, C.yellow, C.teal, C.blue, C.pink, C.purple];
// Knochen mit zwei Knubbeln an jedem Ende
const bone = (p, a, b, r) => { p.rod(BONE, a, b, r, 2.2, 8); const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; for (const e of [a, b]) for (const s of [-1, 1]) p.orb(BONE, e[0] - s * dy / l * r, e[1] + s * dx / l * r, e[2], r * 1.25, r * 1.25, r * 1.25, 2); };

export const WONDERS = {
  donut(p) { // steht hochkant wie ein Tor
    const q = p.at(0, 2.5, 0); q.ring(CRUST, 0, 0, 0, 1.75, .8, 2.8).ring(C.pink, 0, 0, .16, 1.75, .74, 0).ring(C.pink, 0, 0, -.16, 1.75, .74, 0);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 1.35 + (i * 7 % 5) * .18; for (const s of [-1, 1]) q.at(Math.cos(a) * r, Math.sin(a) * r, s * .84, 0, 1, 0, a * 3).box(GAY[i % 6], 0, 0, 0, .3, .1, .1); }
    p.cyl(SHADE, 0, .2, 0, 1.6, .5, 2, { n: 12 });
  },
  burger(p) { p.cyl(CRUST, 0, .45, 0, 2.3, .9, 2.6, { n: 16 }).cyl(0x6cc24a, 0, 1, 0, 2.6, .22, 1.8, { n: 11 }).cyl(0x7a3d2c, 0, 1.35, 0, 2.4, .55, 2.2, { n: 16 }).box(C.yellow, 0, 1.68, 0, 3.9, .14, 3.9, 1.8, .5).cyl(C.red, 0, 1.85, 0, 2.2, .24, 1.6, { n: 14 }).orb(CRUST, 0, 2, 0, 2.4, 1.6, 2.4, 2.8); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = .4 + i * .1; p.orb(BONE, Math.cos(a) * r, 2 + 1.6 * Math.sqrt(1 - (r / 2.4) ** 2), Math.sin(a) * r, .14, .08, .09, 0, a); } },
  pizza(p) { // Stück, das hochkant in der Luft steht
    const q = p.at(0, .3, 0); q.faces(C.yellow, [[[-2, 3.6, .22], [0, 0, .22], [2, 3.6, .22]], [[2, 3.6, -.22], [0, 0, -.22], [-2, 3.6, -.22]], [[-2, 3.6, -.22], [0, 0, -.22], [0, 0, .22], [-2, 3.6, .22]], [[2, 3.6, .22], [0, 0, .22], [0, 0, -.22], [2, 3.6, -.22]]], 2.2).cyl(CRUST, 0, 3.75, 0, .45, 4.3, 2.4, { rz: Q });
    for (const s of [-1, 1]) for (const [x, y] of [[-.8, 2.8], [.75, 2.9], [0, 1.7], [.1, .9]]) q.cyl(C.red, x, y, s * .24, .36, .08, 1.4, { rx: Q, n: 12 });
  },
  duck(p, o) { const q = p.at(0, 0, 0, 0, (o.w ?? 3.4) / 3.4); q.orb(C.yellow, 0, 1.7, -.3, 2.9, 2, 3.4, 3).cone(C.yellow, 0, 2.9, -3.2, 1, 1.8, 2.2, 6).orb(C.yellow, 0, 4.5, 1.5, 1.7, 1.65, 1.6, 2.8).box(C.coral, 0, 4.2, 3.2, 1.5, .28, 1.4, 2.2).box(C.coral, 0, 3.9, 3, 1.3, .2, 1, 1.8); for (const s of [-1, 1]) q.orb(C.white, s * .75, 5, 2.75, .42, .5, .3, 1.8).orb(C.ink, s * .78, 5, 3, .2, .26, .14).orb(0xf2b93f, s * 2.6, 2, -.4, .6, 1.1, 1.9, 2.4); q.box(C.ink, 0, 5.75, 2.65, 1.9, .16, .2, 0, 0, 0, .1); },
  ham(p) { bone(p, [0, .2, 0], [.5, 2, 0], .38); p.at(.7, 3.4, 0, 0, 1, 0, -.35).orb(MEAT, 0, 0, 0, 1.6, 2.1, 1.45, 3).orb(0xb8404f, .1, .9, 0, 1.3, 1.3, 1.25, 0).cyl(FAT, 0, 1.7, 0, 1, .3, 2, { n: 14 }).cyl(MEAT, 0, 1.87, 0, .78, .06, 0, { n: 14 }).cyl(BONE, 0, 1.95, 0, .3, .12, 1.4).orb(0xf59aa0, -.9, .5, .95, .3, .8, .25); },
  tooth(p) { for (const [a, b] of [[-.65, -.4], [.65, -.4], [0, .7]]) p.cone(BONE, a, 3, b, .55, 1.7, 2, 7); p.orb(C.white, 0, 1.4, 0, 1.45, 1.55, 1.25, 2.8).orb(0x5f4a40, .7, 1.7, 1, .32, .42, .22); },
  skull(p, o) {
    const q = p.at(0, 0, 0, 0, o.w / 2.6); q.orb(BONE, 0, 2.5, -.3, 2.4, 1.9, 2.5, 3).box(BONE, 0, 1.35, 1.7, 2.2, 1.5, 2, 2.6).box(SHADE, 0, .3, 1.5, 2, .55, 2, 2.2);
    for (const s of [-1, 1]) q.orb(C.ink, s * .95, 2.7, 1.75, .66, .72, .5).orb(0xff5a4a, s * .95, 2.65, 2.15, .18).cone(BONE, s * 1.7, 4.1, -.4, .5, 1.5, 2.2, 5).orb(C.ink, s * .3, 1.85, 2.7, .16, .28, .12);
    for (let i = -2; i <= 2; i++) q.cone(C.white, i * .42, .62, 2.62, .2, .5, 1.2, 4);
  },
  axe(p) { // steckt schräg im Boden
    const q = p.at(0, 0, 0, 0, 1, .42); q.rod(DARK, [0, 1.6, 0], [0, 12.5, 0], .38, 2.8, 9).cyl(C.red, 0, 11.6, 0, .52, 1.6, 2).orb(DARK, 0, 12.7, 0, .6, .5, .6, 2);
    q.box(STEEL, 0, 1.6, 0, .9, 2.4, 1.8, 2.4).faces(0xc9d2ee, [[[.4, 3, .8], [.1, 4.4, 4.2], [.1, -1.6, 4.4], [.4, .2, .8]], [[-.4, .2, .8], [-.1, -1.6, 4.4], [-.1, 4.4, 4.2], [-.4, 3, .8]], [[.1, 4.4, 4.2], [-.1, 4.4, 4.2], [-.1, -1.6, 4.4], [.1, -1.6, 4.4]], [[-.4, 3, .8], [-.1, 4.4, 4.2], [.1, 4.4, 4.2], [.4, 3, .8]]], 2.6).box(C.red, .32, 1.6, 3.6, .1, 3.8, .5, 0).box(C.red, -.32, 1.6, 3.6, .1, 3.8, .5, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; p.gem(0x8d7a90, Math.cos(a) * 1.9, .25, 1 + Math.sin(a) * 3.2, .8, .6, .7, 1.8, a); }
  },
  ufo(p) {
    const q = p.at(0, 1.3, 0, 0, 1, .16, .1); q.orb(STEEL, 0, 0, 0, 7.4, 1.35, 7.4, 3).cyl(0x6d74a6, 0, .1, 0, 7.5, .5, 2.2, { n: 24 }).orb(0x8fffd0, 0, 1.1, 0, 2.7, 2.3, 2.7, 2.6).orb(0x4fae6a, 0, 2, 0, .8, .95, .7, 1.8);
    for (const s of [-1, 1]) q.orb(C.ink, s * .32, 2.2, .6, .2, .32, .14); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; q.orb(GAY[i % 6], Math.cos(a) * 6.6, .5, Math.sin(a) * 6.6, .42, .3, .42, 1.4); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3; p.gem(0x7c6a5c, Math.cos(a) * 8.4, .1, Math.sin(a) * 8.4, 1, .7, .9, 1.8, a); }
  },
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
  shroom(p, o) { const c = [C.red, C.purple, C.pink, C.teal, C.coral][o.tone], r = o.w; p.cyl(BONE, 0, .25, 0, r * .55, .7, 2).cyl(c, 0, .62, 0, r, .36, 2.6, { n: 16, top: .86 }).orb(c, 0, .72, 0, r * .9, .28, r * .9, 0); for (let i = 0; i < 7; i++) { const a = i * 2.4, q = i ? r * .58 : 0; p.cyl(C.white, Math.cos(a) * q, i ? .92 : 1, Math.sin(a) * q, r * (i ? .14 : .2), .06, 0, { n: 9 }); } },
  trampoline(p, o) { const r = o.w; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.cyl(STEEL, Math.cos(a) * r * .93, .3, Math.sin(a) * r * .93, .08, .8, 1.2); } p.cyl(C.ink, 0, .72, 0, r * .93, .12, 0, { n: 20 }).ring(C.yellow, 0, .75, 0, r * .92, .16, 2.4, Q); for (const [x, z, s] of [[0, .2, .42], [-.42, -.28, .16], [-.15, -.48, .16], [.17, -.48, .16], [.43, -.28, .16]]) p.cyl(C.pink, x * r, .8, z * r, s * r * .7, .04, 0, { n: 12 }); },
};
// Das Riesenrad dreht sich, darum liegt das Rad in einem eigenen Netz um seine Achse
export function spinner(p) {
  for (const z of [-.9, .9]) { p.ring(C.pink, 0, 0, z, 10.4, .26, 2.4).ring(C.yellow, 0, 0, z, 6, .18, 1.8); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; p.rod(C.white, [0, 0, z], [Math.cos(a) * 10.4, Math.sin(a) * 10.4, z], .13, 1.4, 5); } }
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; p.orb(GAY[i % 6], Math.cos(a) * 10.4, Math.sin(a) * 10.4, 0, 1.15, 1.15, 1.05, 2.4).orb(C.ink, Math.cos(a) * 10.4, Math.sin(a) * 10.4, .5, .7, .5, .7); }
}
export function drumstick(p, o, low) { const c = [MEAT, 0xc9724a, 0xe8788a][Math.floor(o.rot * 7) % 3]; p.cyl(BONE, 0, 1.5, 0, .3, 3.6, 2, { n: 7 }); for (const s of [-1, 1]) p.orb(BONE, s * .32, .25, 0, .42, .4, .42, 1.8); p.orb(c, 0, 4.3, 0, 1.75, 2.2, 1.7, 2.6); if (!low) p.orb(0xffa9a8, -.85, 4.8, 1.05, .35, .8, .3).cone(c, 0, 2.5, 0, 1.1, 1.8, 0, 9).orb(c, .5, 5.7, -.2, 1.1, 1, 1.1, 2); }
export function mushroom(p, o, low) { const c = [0x9364dc, 0x3fb8b0, 0xe8568c][Math.floor(o.rot * 7) % 3]; p.cyl(0xf3e6d2, 0, 2.2, 0, .55, 4.8, 2.2, { n: 8, top: .7 }).cyl(0xffd9ef, 0, 4.35, 0, 2.5, .25, 0, { n: 12 }).orb(c, 0, 4.45, 0, 2.8, 1.7, 2.8, 2.8); if (!low) { for (let i = 0; i < 7; i++) { const a = i * 2.4, q = i ? 1.7 : 0; p.orb(0xfff3c4, Math.cos(a) * q, 4.45 + 1.7 * Math.sqrt(1 - (q / 2.8) ** 2), Math.sin(a) * q, .45, .14, .45); } p.cyl(0xf3e6d2, 1.3, .6, .6, .16, 1.4, 1.4, { n: 6 }).orb(c, 1.3, 1.35, .6, .65, .45, .65, 1.8); } }
