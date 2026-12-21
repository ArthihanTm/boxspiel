// Einzelne Dinge und Pflanzen. Jede Zeichnung steht am Boden, vorn ist +z.
// Maße kommen aus map-data.js, damit Bild und Kollision zusammenpassen.
import { C } from '../art.js';
import { WONDERS, drumstick, mushroom } from './wonders.js';

const Q = Math.PI / 2, TAU = Math.PI * 2, WOOD = 0xb67f4c, DARK = 0x7a4a2e, STEEL = 0x8f92ad, GREY = 0x6b6a85, LEAF = 0x5fb545;
const GAY = [C.red, C.blue, C.yellow, C.teal, C.white], BOXES = [0xe8604c, 0x4f8fe0, 0xf2b93f, 0x43b3a0, 0x9364dc];
// Dinge, die nur aus der Nähe gezeichnet werden
export const SMALL = new Set(['sofa', 'bed', 'table', 'shelf', 'counter', 'desk', 'fridge', 'bench', 'barrel', 'tire', 'trough', 'pump', 'fire', 'machine', 'umbrella', 'stand']);

const wheels = (p, x, z, r = .42) => { for (const a of [-1, 1]) for (const b of [-1, 1]) p.cyl(C.ink, a * x, r, b * z, r, .32, 0, { rz: Q }).cyl(C.white, a * (x + .17), r, b * z, r * .5, .02, 0, { rz: Q }); };
export const DRAW = {
  crate(p, o) { p.slab(0xd39a5c, 0, 0, o.w, o.d, 0, o.h, 2.2); for (const y of [.12, o.h - .12]) p.box(0x9c6339, 0, y, 0, o.w + .07, .2, o.d + .07, 0); for (const s of [-1, 1]) for (const q of [-1, 1]) p.box(0x9c6339, s * (o.w / 2 - .08), o.h / 2, q * (o.d / 2 - .08), .2, o.h, .2, 0); },
  container(p, o) { const c = BOXES[o.tone]; p.slab(c, 0, 0, o.w, o.d, 0, o.h, 2.6); for (let i = -4; i <= 4; i++) p.box(C.ink, 0, o.h / 2, i * .68, o.w + .03, o.h - .5, .07, 0); for (const s of [-1, 1]) p.box(C.white, s * .1, o.h / 2, o.d / 2 + .03, .06, o.h - .3, .05, 0).box(c, s * (o.w / 2 - .06), o.h / 2, 0, .2, o.h + .06, o.d + .06, 0); },
  car(p, o) { const c = GAY[o.tone]; p.slab(c, 0, 0, 2, 4.4, .35, .95, 2.4).box(0xcdeffc, 0, 1.18, -.25, 1.7, .5, 2.1, 2).box(c, 0, 1.42, -.25, 1.74, .1, 2, 1.6); for (const s of [-1, 1]) p.box(C.yellow, s * .7, .7, 2.2, .35, .22, .08).box(C.red, s * .7, .7, -2.2, .35, .2, .08); p.box(C.ink, 0, .45, 2.2, 1.8, .16, .12); wheels(p, .92, 1.35); },
  truck(p, o) { const c = BOXES[o.tone]; p.slab(c, 0, 2.2, 2.4, 2.4, .5, 2.4, 2.4).box(0xcdeffc, 0, 1.85, 3.4, 2, .8, .1, 1.4).slab(C.cream, 0, -1.1, 2.5, 4.7, .75, 2.9, 2.4).box(c, 0, 1.7, -1.1, 2.54, .4, 4.72, 0).box(C.ink, 0, .6, 3.45, 2.3, .25, .15); for (const z of [-2.5, -1.4, 2.3]) for (const s of [-1, 1]) p.cyl(C.ink, s * 1.05, .5, z, .5, .4, 0, { rz: Q }); },
  bus(p) { p.slab(C.yellow, 0, 0, 2.6, 9, .45, 2.9, 2.6).box(0xcdeffc, 0, 2.1, 0, 2.64, .8, 8, 0).box(C.ink, 0, 1.3, 0, 2.66, .12, 9.02, 0).box(C.white, 0, 2.95, 0, 2.3, .12, 8.4, 0); for (let i = -3; i <= 3; i++) p.box(C.yellow, 0, 2.1, i * 1.15, 2.67, .82, .16, 0); wheels(p, 1.15, 3, .5); },
  tractor(p) { p.slab(0x4fae4a, 0, .7, 1.1, 2, .7, 1.5, 2.2).slab(0x4fae4a, 0, -.8, 1.3, 1.2, .8, 2.1, 2.2).box(C.yellow, 0, 2.15, -.8, 1.6, .12, 1.4, 1.6).cyl(C.ink, .3, 1.9, 1.1, .07, .9); for (const s of [-1, 1]) p.cyl(C.ink, s * .9, .8, -.9, .8, .42, 0, { rz: Q, n: 14 }).cyl(C.yellow, s * 1.12, .8, -.9, .4, .03, 0, { rz: Q }).cyl(C.ink, s * .75, .42, 1.2, .42, .3, 0, { rz: Q }); },
  fence(p, o) { for (const y of [.42, .85]) p.box(C.white, 0, y, 0, o.w, .13, .08, 1.3); for (let i = 0; i < 8; i++) p.box(C.white, (i / 7 - .5) * (o.w - .2), .55, .05, .2, 1.1, .07, 0); },
  hedge(p, o) { p.slab(0x4fa845, 0, 0, o.w, o.d, 0, o.h, 2.2); for (let i = 0; i < 6; i++) p.orb(i % 2 ? 0x66c152 : 0x5ab54b, (i / 5 - .5) * (o.w - .7), o.h - .08, (i % 2 - .5) * .3, .42, .26, .42); },
  bench(p, o) { p.box(WOOD, 0, .45, .05, o.w, .1, .6, 1.6).box(WOOD, 0, .72, -.28, o.w, .28, .08, 1.4); for (const s of [-1, 1]) p.box(GREY, s * .85, .22, 0, .1, .45, .55); },
  dumpster(p, o) { p.slab(0x3f9f77, 0, 0, o.w, o.d, .15, 1.2, 2.2).box(0x2f7a5c, 0, 1.28, 0, o.w + .1, .16, o.d + .1, 1.6).box(0x2f7a5c, 0, .7, .71, o.w, .1, .06); },
  sofa(p, o) { const c = BOXES[o.tone]; p.slab(c, 0, 0, o.w, o.d, .1, .45, 2).box(c, 0, .6, -.36, o.w, .5, .28, 1.8); for (const s of [-1, 1]) p.box(c, s * (o.w / 2 - .14), .5, 0, .28, .4, o.d, 1.6).box(C.cream, s * .5, .52, .1, .85, .16, .7); },
  bed(p, o) { p.slab(WOOD, 0, 0, o.w, o.d, .1, .32, 1.8).box(C.white, 0, .44, 0, o.w - .1, .22, o.d - .1).box(BOXES[o.tone], 0, .48, .35, o.w - .02, .22, 1.5, 1.4).box(C.white, 0, .6, -.8, 1.1, .18, .45, 1.2).box(WOOD, 0, .55, -1.1, o.w, .9, .1, 1.6); },
  table(p, o) { p.box(WOOD, 0, .78, 0, o.w, .12, o.d, 1.8); for (const a of [-1, 1]) for (const b of [-1, 1]) p.box(DARK, a * (o.w / 2 - .14), .37, b * (o.d / 2 - .14), .12, .74, .12); p.cyl(C.white, .3, .87, .1, .2, .05).cyl(C.red, -.4, .94, -.1, .12, .24); },
  shelf(p, o) { p.box(DARK, 0, o.h / 2, -.26, o.w, o.h, .06).box(WOOD, -o.w / 2 + .05, o.h / 2, 0, .1, o.h, o.d, 1.6).box(WOOD, o.w / 2 - .05, o.h / 2, 0, .1, o.h, o.d, 1.6); for (let i = 0; i < 4; i++) { p.box(WOOD, 0, .1 + i * .65, 0, o.w, .08, o.d); if (i < 3) for (let k = 0; k < 6; k++) p.box(BOXES[(k + i + o.tone) % 5], -o.w / 2 + .32 + k * .35, .35 + i * .65, .02, .27, .36 + (k * 7 + i) % 3 * .05, .36); } },
  counter(p, o) { p.slab(0xf2d3a0, 0, 0, o.w, o.d, 0, .95, 2).box(BOXES[o.tone], 0, 1, 0, o.w + .12, .12, o.d + .12, 1.6).box(C.ink, .8, 1.2, 0, .45, .35, .35); },
  desk(p, o) { p.box(0xe8d5b8, 0, .74, 0, o.w, .1, o.d, 1.8).box(0xc9b394, .6, .36, 0, .5, .72, .75).box(0xc9b394, -.8, .36, 0, .1, .72, .75).box(C.ink, -.1, 1.05, -.15, .75, .48, .06, 1.2).box(0x8fd9ff, -.1, 1.05, -.11, .65, .38, .02).box(C.white, -.1, .81, .2, .6, .04, .2); },
  fridge(p, o) { p.slab(C.white, 0, 0, o.w, o.d, 0, o.h, 2).box(C.ink, 0, 1.25, .41, o.w - .04, .03, .02).box(STEEL, .32, 1.6, .43, .06, .45, .06).box(STEEL, .32, .8, .43, .06, .5, .06); },
  machine(p, o) { p.slab(0x7f86ad, 0, 0, o.w, o.d, 0, 1.3, 2.2).box(C.yellow, 0, 1.38, 0, o.w + .06, .16, o.d + .06).cyl(STEEL, -.5, 1.65, 0, .4, .5, 1.6).box(C.ink, .5, .8, .82, .7, .5, .05).box(0x7af0b0, .5, .85, .85, .5, .25, .02).orb(C.red, .75, 1.55, 0, .14); },
  hay(p, o) { p.slab(0xf0c757, 0, 0, o.w, o.d, 0, o.h, 2.2); for (const s of [-1, 1]) p.box(0xc4893f, s * .55, o.h / 2, 0, .09, o.h + .03, o.d + .03); },
  logs(p, o) { const r = o.h / 3.6, w = o.w; for (const [z, y] of [[-r * 2, r], [0, r], [r * 2, r], [-r, r * 2.7], [r, r * 2.7]]) if (Math.abs(z) < o.d / 2 + .1) p.cyl(0x9b613c, 0, y, z, r, w, 1.8, { rz: Q, n: 9 }).cyl(0xf0cf98, 0, y, z, r * .8, w + .03, 0, { rz: Q, n: 9 }); },
  stand(p, o) { p.slab(0xf2d3a0, 0, .5, o.w, .8, 0, 1, 2); for (const a of [-1, 1]) for (const b of [-1, 1]) p.box(C.white, a * 1.5, 1.3, b * .9, .12, 2.6, .12, 1.2); for (let i = 0; i < 8; i++) p.box(i % 2 ? C.white : C.coral, (i / 7 - .5) * 3, 2.55, 0, .44, .12, 2.3, 0); },
  trough(p, o) { p.slab(DARK, 0, 0, o.w, o.d, 0, .7, 2).box(0x6fd4ee, 0, .7, 0, o.w - .2, .05, o.d - .2); },
  tomb(p, o) { p.slab(STEEL, 0, 0, o.w, o.d, 0, .9, 2).cyl(STEEL, 0, .9, 0, .55, o.d, 1.8, { rx: Q }); },
  pump(p, o) { p.slab(C.red, 0, 0, o.w, o.d, 0, 1.7, 2.2).box(C.white, 0, 1.25, .36, .7, .5, .04).box(C.ink, .55, .9, 0, .12, .6, .16); },
  boat(p, o) { p.slab(BOXES[o.tone], 0, -.4, o.w, 4.6, .1, 1, 2.2).cone(BOXES[o.tone], 0, .55, 2.4, 1.2, 1.2, 0, 4, Math.PI / 4).box(C.white, 0, 1.02, -.4, o.w + .1, .14, 4.7, 1.6).box(WOOD, 0, .95, -.8, 2, .1, .5).box(WOOD, 0, .95, .8, 2, .1, .5); },
  pillarbox(p, o) { p.slab(0x9fa38f, 0, 0, o.w, o.d, 0, o.h, 2.4).box(0x86a35c, 0, o.h, 0, o.w + .14, .2, o.d + .14, 1.4).box(0x7f8672, 0, o.h * .45, 0, o.w + .05, .12, o.d + .05).box(0x86a35c, .2, .25, 0, o.w + .06, .5, o.d * .6); },
  sandbags(p) { for (let i = 0; i < 9; i++) p.orb(0xd9bd84, (i % 4 - 1.5) * .72 + (i > 3 ? .3 : 0), .25 + Math.floor(i / 4) * .3, 0, .42, .2, .34, 1.4); },
  goal(p, o) { for (const s of [-1, 1]) p.cyl(C.white, s * 2.4, 1.1, 0, .08, 2.2, 1.4); p.cyl(C.white, 0, 2.2, 0, .08, 4.9, 1.4, { rz: Q }); for (let i = -4; i <= 4; i++) p.box(0xe8f0ff, i * .5, 1.1, -.12, .03, 2.1, .03); for (let i = 1; i < 5; i++) p.box(0xe8f0ff, 0, i * .45, -.12, 4.8, .03, .03); },
  blimp(p) { p.orb(C.coral, 0, 3.6, 0, 3.1, 3, 8.2, 3).ring(C.yellow, 0, 3.6, 0, 3.05, .16, 1.6).ring(C.yellow, 0, 3.6, 4, 2.68, .16, 1.6).ring(C.yellow, 0, 3.6, -4, 2.68, .16, 1.6).slab(DARK, 0, 0, 2.6, 5.5, 0, 1.6, 2.2).box(0xcdeffc, 0, 1.1, 0, 2.66, .5, 4.6); for (const a of [0, Q]) p.at(0, 3.6, -7.4, 0, 1, 0, a).box(C.purple, 0, 0, 0, 5.4, .3, 1.9, 2.2); for (const s of [-1, 1]) p.box(DARK, s * 1.7, 1.2, 1, .8, .7, 1.4, 1.6).box(C.cream, s * 1.7, 1.2, 1.8, .16, 2, .08, 1.2, 0, 0, .6); },
  crane(p, o) { for (const a of [-1, 1]) for (const b of [-1, 1]) p.box(C.yellow, a, 11, b, .28, 22, .28, 2); for (let y = 1; y < 21; y += 2.4) for (const s of [-1, 1]) p.rod(C.yellow, [-1, y, s], [1, y + 2.4, s], .09).rod(C.yellow, [s, y, 1], [s, y + 2.4, -1], .09); p.box(C.yellow, -9, 22.4, 0, 26, .9, 1.4, 2.4).box(C.coral, 0, 21.3, 0, 2.8, 2.2, 2.8, 2.4).box(GREY, 3.6, 21.6, 0, 2, 2, 2, 2).rod(C.ink, [-17, 22, 0], [-17, 12, 0], .07).slab(BOXES[1], -17, 0, 2.6, 6.4, 9, 11.7, 2.4); },
  barrel(p, o) { const c = BOXES[o.tone]; p.cyl(c, 0, .6, 0, .48, 1.2, 2, { n: 12 }); for (const y of [.3, .85]) p.cyl(C.ink, 0, y, 0, .5, .07, 0, { n: 12 }); },
  lamp(p, o) { p.cyl(GREY, 0, 2.5, 0, .1, 5, 1.6).cyl(GREY, 0, .2, 0, .22, .4, 1.2).rod(GREY, [0, 4.9, 0], [0, 5.1, 1.3], .07, 1.2).box(C.yellow, 0, 5, 1.4, .36, .16, .6, 1.4); },
  tire(p) { for (let i = 0; i < 3; i++) p.ring(C.ink, 0, .2 + i * .32, 0, .5, .2, 0, Q); },
  silo(p, o) { p.cyl(0xd9dcec, 0, 5, 0, 2.8, 10, 2.6, { n: 16 }).orb(C.red, 0, 10, 0, 2.85, 1.7, 2.85, 2.4); for (let y = 2; y < 10; y += 2) p.cyl(STEEL, 0, y, 0, 2.86, .12, 0, { n: 16 }); p.box(STEEL, 0, 5, 2.85, .6, 10, .1); },
  tank(p, o) { p.cyl(0xf4efe4, 0, 3, 0, 4, 6, 2.6, { n: 18 }).cyl(C.coral, 0, 4.6, 0, 4.04, .7, 0, { n: 18 }).cyl(STEEL, 0, 6.1, 0, 3.6, .2, 1.4, { n: 18 }); },
  chimney(p, o) { p.cyl(0xc9594a, 0, 10.5, 0, 2, 21, 2.6, { n: 12, top: .7 }); for (const y of [15.5, 18.5]) p.cyl(C.white, 0, y, 0, 1.62, 1.3, 0, { n: 12, top: .95 }); p.cyl(C.ink, 0, 21, 0, 1.2, .1, 0, { n: 12 }); },
  cooling(p, o) { p.cyl(0xe4dfee, 0, 4.5, 0, 7.5, 9, 2.8, { n: 20, top: .72 }).cyl(0xe4dfee, 0, 12, 0, 5.4, 6, 2.6, { n: 20, top: 1.16 }).cyl(C.ink, 0, 15, 0, 5.7, .1, 0, { n: 20 }).cyl(C.coral, 0, 13.7, 0, 6.05, .9, 0, { n: 20, top: 1.03 }); },
  tower(p) { p.cyl(C.coral, 0, 4.5, 0, .5, 9, 2.2).box(C.yellow, 0, 9, 0, 1.4, .8, 1.4, 2); },
  fountain(p, o) { p.cyl(0xd6d2e6, 0, .45, 0, 4.2, .9, 2.4, { n: 20 }).cyl(0x62d9ee, 0, .9, 0, 3.7, .06, 0, { n: 20 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.orb(0xdcfaff, Math.cos(a) * 2.5, 1.1, Math.sin(a) * 2.5, .28, .5, .28); } },
  statue(p) { p.cyl(0xd6d2e6, 0, 1.1, 0, 1.3, 2.2, 2.2).orb(C.yellow, 0, 3.4, 0, 1.05, 1.25, .95, 2.4).orb(C.yellow, 0, 5.1, 0, .85, .8, .8, 2.2); for (const s of [-1, 1]) p.cone(C.yellow, s * .5, 5.9, 0, .3, .7, 1.6, 4).orb(C.red, s * 1.45, 4.1 + s * .7, .5, .55, .55, .55, 2).rod(C.yellow, [s * .8, 3.7, 0], [s * 1.4, 4.1 + s * .6, .45], .25); },
  umbrella(p, o) { p.cyl(C.white, 0, 1.3, 0, .07, 2.6, 1.2).cone(BOXES[o.tone], 0, 2.6, 0, 1.7, .8, 2, 8).box(C.white, 1.4, .25, .4, .7, .1, 1.9, 1.4).box(BOXES[o.tone], 1.4, .55, -.6, .7, .08, .8, 1.2, 0, .8); },
  fire(p) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; p.gem(STEEL, Math.cos(a) * .7, .14, Math.sin(a) * .7, .22, .18, .22, 1.2); } for (const a of [0, 1, 2]) p.at(0, .2, 0, a).box(DARK, 0, 0, 0, 1.1, .16, .16); p.cone(C.coral, 0, .6, 0, .35, .8, 1.4, 6).cone(C.yellow, 0, .5, .05, .2, .5, 0, 6); },
  pole(p) { p.cyl(DARK, 0, 3.2, 0, .12, 6.4, 1.4); },
  light(p) { p.cyl(C.white, 0, 9, 0, 3.2, 18, 2.8, { n: 16, top: .68 }); for (const [y, r] of [[3.4, 3.1], [9.4, 2.75], [15.2, 2.42]]) p.cyl(C.red, 0, y, 0, r, 2.8, 0, { n: 16, top: .95 }); p.cyl(C.ink, 0, 18.1, 0, 3, .35, 2, { n: 16 }).cyl(C.yellow, 0, 19.2, 0, 1.6, 2, 2, { n: 12 }).cone(C.red, 0, 21, 0, 2.2, 1.7, 2.2, 12); },
  mast(p) { for (let y = 0; y < 30; y += 3) { const r = 1.05 * (1 - y / 34), q = 1.05 * (1 - (y + 3) / 34), c = y / 3 % 2 ? C.white : C.red; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.rod(c, [a * r, y, b * r], [a * q, y + 3, b * q], .1, 1.4).rod(c, [a * r, y, b * r], [-b * q, y + 3, a * q], .06); } p.orb(C.red, 0, 30.4, 0, .5, .5, .5, 1.8).cyl(C.cream, 1, 22, 0, 1.3, .4, 2, { rz: Q }); },
  mesa(p, o) { let y = 0; const n = 5; for (let i = 0; i < n; i++) { const h = o.h / n; p.cyl([0xd9824f, 0xf0b070, 0xc96f45, 0xe89a5c, 0xf0b878][i], 0, y + h / 2 - (i ? 0 : 1), 0, o.w + (i % 2 ? .1 : .45) - i * .04, h + (i ? 0 : 2), i === n - 1 ? 2.6 : 1.8, { n: 14 }); y += h; } for (let i = 0; i < 6; i++) { const a = i * 1.1 + .3; p.gem(0xd9824f, Math.cos(a) * (o.w + .7), .5, Math.sin(a) * (o.w + .7), 1.3, 1.1, 1.3, 1.6, a); } },
  temple(p, o) { p.slab([0xa9ad96, 0xb5b89f, 0xc2c4aa][o.tone], 0, 0, o.w, o.d, 0, o.h, 2.8).box(0x86a35c, 0, o.h - .1, 0, o.w + .2, .28, o.d + .2, 1.6); for (let i = -2; i <= 2; i++) for (const [x, z] of [[i * o.w * .2, o.d / 2], [i * o.w * .2, -o.d / 2], [o.w / 2, i * o.d * .2], [-o.w / 2, i * o.d * .2]]) p.box(0x8f947c, x, o.h - 1.1, z, .7, .7, .12 + (Math.abs(x) >= o.w / 2 - .1 ? .6 : 0)); },
  steps(p, o) { const n = 7; for (let i = 0; i < n; i++) p.slab(i % 2 ? 0xc2c4aa : 0xb0b39a, 0, ((i + .5) / n - .5) * o.d, o.w, o.d / n + .01, -.4, o.h * (i + 1) / n, 0); for (const s of [-1, 1]) p.at(s * (o.w / 2 + .18), o.h / 2, 0, 0, 1, -Math.atan2(o.h, o.d)).box(0x8f947c, 0, 0, 0, .36, .5, Math.hypot(o.d, o.h), 1.8); },
  dirtramp(p, o) { const w = o.w / 2, d = o.d / 2, h = o.h; p.faces(0xe0935a, [[[-w, 0, -d], [-w, h, d], [w, h, d], [w, 0, -d]], [[-w, -2, -d], [-w, -2, d], [-w, h, d], [-w, 0, -d]], [[w, -2, d], [w, -2, -d], [w, 0, -d], [w, h, d]], [[w, -2, d], [w, h, d], [-w, h, d], [-w, -2, d]]], 0); for (let i = 1; i < 9; i++) p.box(0xc4703f, 0, h * i / 9 + .04, -d + o.d * i / 9, o.w - .5, .1, .22, 0); for (const s of [-1, 1]) p.rod(0xc4703f, [s * w, .05, -d], [s * w, h + .05, d], .2, 1.8); },
  watch(p) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) p.box(DARK, a * 2.7, 3.2, b * 2.7, .4, 7.4, .4, 1.8);
    p.box(WOOD, 0, 3.27, 0, 6, .25, 6, 2.2).box(WOOD, 1.1, 6.67, 0, 3.8, .25, 6, 2.2).box(WOOD, -1.9, 6.67, 2.5, 2.2, .25, 1, 2);
    const slope = (x, z, w, d, y0, y1, back) => { const n = 9, q = p.at(x, 0, z, back ? Math.PI : 0); for (let i = 0; i < n; i++) q.box(i % 2 ? WOOD : 0xa56f42, 0, y0 + (y1 - y0) * (i + 1) / n - .1, ((i + .5) / n - .5) * d, w, .22, d / n + .06, 0); for (const s of [-1, 1]) q.rod(DARK, [s * w / 2, y0, -d / 2], [s * w / 2, y1, d / 2], .12, 1.4); };
    slope(1.6, 5.7, 2.4, 5.4, 0, 3.4, true); slope(-1.9, -.4, 1.8, 4.8, 3.4, 6.8, false);
    p.box(C.red, 2.9, 7.9, 0, .06, 1.5, .06, 1.4).box(C.coral, 2.9, 8.4, .6, .05, .6, 1.2, 1.4);
  },
};

Object.assign(DRAW, WONDERS);

const FOLIAGE = { oak: [0x5fbf4a, 0x72cf55, 0x4fae45], pine: [0x3f8f6a, 0x4a9f76, 0x378060], palm: [0x58bd4f, 0x6ccb58, 0x4dac49] };
export function plant(p, o, low) {
  const f = FOLIAGE[o.kind], c = f?.[Math.floor(o.rot * 7) % 3];
  if (o.kind === 'drumstick') drumstick(p, o, low);
  else if (o.kind === 'mushroom') mushroom(p, o, low);
  else if (o.kind === 'oak') { p.cyl(0x9b613c, 0, 1.5, 0, .42, 3.4, 1.8, { n: 7, top: .7 }).orb(c, 0, 4.2, 0, 2.1, 1.75, 2.1, 2.4); if (!low) p.orb(c, 1.15, 3.6, .7, 1.25, 1.05, 1.25, 2).orb(f[(Math.floor(o.rot * 7) + 1) % 3], -.8, 5.1, -.5, 1.3, 1.1, 1.3, 2); }
  else if (o.kind === 'pine') { p.cyl(0x7a4a2e, 0, .8, 0, .4, 2, 1.6, { n: 7 }); for (const [y, r, h] of low ? [[3.4, 1.8, 4.6]] : [[2.3, 1.95, 2.4], [3.8, 1.55, 2.2], [5.2, 1.05, 2]]) p.cone(c, 0, y, 0, r, h, 2, 9).cone(C.white, 0, y + h * .24, 0, r * .56, h * .54, 0, 9, .3); }
  else if (o.kind === 'palm') { for (let i = 0; i < 4; i++) p.cyl(i % 2 ? 0xb98452 : 0xa87445, Math.sin(i * .4) * .1, .8 + i * 1.45, 0, .3 - i * .025, 1.55, 1.6, { n: 7, top: .85 }); for (let i = 0; i < 7; i++) { const q = p.at(.1, 6.2, 0, i / 7 * TAU); q.box(c, 0, .1, .9, .62, .1, 1.7, 1.5, 0, .05).box(c, 0, -.35, 2.3, .5, .09, 1.4, 1.4, 0, .75); } for (const s of [-1, 1]) p.orb(DARK, s * .25, 5.95, .2, .2, .2, .2, 1); }
  else if (o.kind === 'dead') { p.cyl(0x4a3a48, 0, 2, 0, .34, 4.6, 1.8, { n: 6, top: .4 }); for (let i = 0; i < 4; i++) { const a = i * 1.7, y = 2 + i * .7; p.rod(0x4a3a48, [0, y, 0], [Math.cos(a) * 1.3, y + 1.1, Math.sin(a) * 1.3], .1, 1.3, 5); } }
  else if (o.kind === 'cactus') { const g = 0x58ad5c; p.cyl(g, 0, 1.5, 0, .4, 3, 2.2, { n: 9 }).orb(g, 0, 3, 0, .4, .4, .4, 2).orb(C.pink, 0, 3.4, 0, .17); for (const [s, y] of [[-1, 1.3], [1, 1.8]]) p.rod(g, [0, y, 0], [s * .95, y, 0], .22, 1.8, 7).cyl(g, s * .95, y + .5, 0, .23, 1.1, 1.8, { n: 7 }).orb(g, s * .95, y + 1.05, 0, .23, .23, .23, 1.6); }
}
const STONE = { snow: 0xc4d3ee, ash: 0x584a5c, desert: 0xd9935f, swamp: 0x7d86a8, meat: 0xc94f66, beach: 0xd9cbb5 };
export function rock(p, o) { const c = STONE[o.biome] ?? 0xa9a6bd; p.gem(c, 0, o.h * .42, 0, o.size * 1.08, o.h * .62, o.size * 1.02, 2.2); if (o.size > 1.3) p.gem(c, o.size * .7, o.h * .16, o.size * .4, o.size * .45, o.h * .3, o.size * .45, 1.6); if (o.biome === 'snow') p.orb(C.white, 0, o.h * .86, 0, o.size * .7, o.h * .2, o.size * .66); }
export function tuft(p, o) {
  const b = o.biome, k = Math.floor(o.rot * 10) % 5;
  if (b === 'snow') return p.orb(C.white, 0, .05, 0, .7, .22, .55);
  if (b === 'ash') return p.gem(0x4a3d4e, 0, .12, 0, .3, .22, .3, 1);
  if (b === 'desert' || b === 'beach') { for (let i = 0; i < 4; i++) p.at(0, 0, 0, i * 1.6).box(b === 'desert' ? 0xc99a4f : 0x9fc46a, 0, .28, .14, .06, .6, .06, 0, 0, .45); return p; }
  if (b === 'swamp' && k < 3) { for (let i = 0; i < 4; i++) { const a = i * 1.7; p.box(0x5f8f4a, Math.cos(a) * .2, .6, Math.sin(a) * .2, .06, 1.3, .06); if (i < 2) p.cyl(DARK, Math.cos(a) * .2, 1.25, Math.sin(a) * .2, .09, .35); } return p; }
  if (b === 'meat' && k === 0) return p.orb(C.white, 0, .3, 0, .34, .34, .34, 1.4).orb(C.teal, 0, .4, .24, .17, .17, .12).orb(C.ink, 0, .42, .33, .08, .08, .05); // ein Auge schaut zu
  if (b === 'meat' && k < 3) return p.at(0, .12, 0, 0, 1, 0, .3).box(0xfff0d2, 0, 0, 0, .8, .14, .14, 1).orb(0xfff0d2, .4, .05, 0, .15).orb(0xfff0d2, -.4, .05, 0, .15);
  const c = b === 'meat' ? 0xb83a58 : b === 'swamp' ? 0x57b39a : LEAF; for (let i = 0; i < 5; i++) { const a = i * 1.26; p.at(Math.cos(a) * .16, 0, Math.sin(a) * .16, -a + Q).cone(c, 0, .25, 0, .1, .6, 0, 4); }
  if (k > 2 && b === 'meadow') for (let i = 0; i < 3; i++) p.orb([C.white, C.yellow, C.pink][(i + k) % 3], Math.cos(i * 2.1) * .3, .5, Math.sin(i * 2.1) * .3, .1);
}
