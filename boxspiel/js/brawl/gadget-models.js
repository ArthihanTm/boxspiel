// Modelle der fünften Waffenlieferung. Hiebwaffen zeigen nach +y, alles andere nach +z. Handpunkte stehen in grip.js.
import { T, C, add, oval, rbox, tube, band, line, group, bake, starShape } from '../art.js';
import { FORT, WALL } from './walls.js';

const sides = [-1, 1], TAU = Math.PI * 2, Q = Math.PI / 2;
const turned = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const box = (g, color, size, pos, r = .02, width = 1.6) => add(g, rbox(...size, r), color, pos, undefined, width);
const wheel = (g, r, depth, color, pos, width = 1.8) => turned(add(g, tube(r, depth, r, 18), color, pos, undefined, width), 0, 0, Q);
const barrel = (g, r0, r1, len, color, pos, width = 2) => turned(add(g, tube(r1, len, r0, 18), color, pos, undefined, width), Q); // r0 hinten, r1 vorne
const DARK = 0x39355b, WOOD = 0x8a5228, PLANK = 0xb9743a, CONCRETE = 0xa9adb8, WET = 0x8b90a0, SHEET = 0xeef4ff, PAPER = 0xfbfcff, FOLD = 0xccd8f2;

function cement(g) { // Trommel auf einem Gestell, die Öffnung ist die Mündung
  const drum = group(g, [0, .1, .1]);
  barrel(drum, .12, .235, .26, C.coral, [0, 0, -.06], 2.6); barrel(drum, .235, .235, .12, C.yellow, [0, 0, .13], 2.6); barrel(drum, .235, .13, .24, C.coral, [0, 0, .31], 2.6);
  turned(add(drum, band(.15, .06, .015), C.ink, [0, 0, .44], undefined, 1.8), Q); turned(oval(drum, WET, [0, 0, .455], [.125, .125, .03], 0, 18));
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; turned(add(drum, rbox(.05, .02, .17, .008), C.cream, [Math.sin(a) * .238, Math.cos(a) * .238, .13], undefined, 0), 0, .5, -a); }
  line(drum, [[.02, -.13, .46], [.03, -.2, .48], [.02, -.27, .47]], .03, WET, 1.4); oval(drum, WET, [.02, -.29, .47], [.04, .05, .036], 1.4, 12);
  for (const k of sides) { box(g, DARK, [.035, .24, .07], [k * .26, -.02, .2], .01); wheel(g, .035, .05, C.yellow, [k * .275, .1, .2]); wheel(g, .1, .05, C.ink, [k * .19, -.17, .3]); wheel(g, .045, .06, C.yellow, [k * .195, -.17, .3], 1.2); }
  box(g, DARK, [.5, .045, .08], [0, -.13, .2], .012); box(g, 0x4b78f0, [.17, .15, .15], [0, -.02, -.1], .03, 2); for (const y of [.015, -.02, -.055]) box(g, C.ink, [.1, .012, .01], [0, y, -.18], .003, 0);
  add(g, tube(.028, .16, .032, 10), C.ink, [0, -.19, -.07], undefined, 1.6); add(g, tube(.028, .14, .032, 10), C.ink, [0, -.21, .38], undefined, 1.6);
}
function washer(g) { // Bullauge nach vorne
  box(g, SHEET, [.42, .46, .36], [0, .05, .16], .045, 2.8); box(g, 0xc7d6f5, [.38, .085, .02], [0, .225, .345], .01, 1);
  turned(add(g, band(.145, .05, .016), C.steel, [0, .02, .35], undefined, 2.2), Q); turned(oval(g, 0x3f9fe0, [0, .02, .358], [.118, .118, .022], 0, 20)); oval(g, 0x9be4ff, [-.035, .055, .378], [.05, .03, .008], 0, 12);
  for (const [x, y, c] of [[.05, -.02, C.red], [-.05, -.045, C.yellow], [.02, .055, C.pink]]) oval(g, c, [x, y, .374], [.034, .022, .012], 0, 10);
  turned(add(g, tube(.032, .03, .032, 14), C.coral, [.13, .225, .362], undefined, 1.4), Q); for (const x of [-.13, -.075]) oval(g, x < -.1 ? 0x6fe08a : C.yellow, [x, .225, .36], [.017, .017, .01], .8, 10);
  box(g, C.steel, [.03, .06, .03], [.16, .02, .37], .01, 1.2); for (const k of sides) box(g, C.ink, [.07, .04, .3], [k * .14, -.195, .16], .012, 1.2);
  line(g, [[.17, .1, -.02], [.19, .02, -.13], [.1, -.13, -.16], [.05, -.05, -.2]], .026, DARK, 1.4); // Abwasserschlauch
  for (const [x, z, r] of [[-.12, .1, .05], [-.03, .16, .065], [.08, .08, .055], [.14, .19, .04]]) oval(g, PAPER, [x, .285, z], [r, r * .8, r], 1.4, 12);
  line(g, [[.03, .3, .02], [.06, .36, .02], [.14, .33, .03]], .03, C.red, 1.5); line(g, [[.055, .355, .02], [.09, .35, .025]], .033, C.white, 0); // eine Socke hängt heraus
}
function bungee(g) { // Griff mit aufgewickeltem Seil, der Haken schwingt oben
  add(g, tube(.036, .3, .042, 14), DARK, [0, 0, 0], undefined, 2); for (let i = 0; i < 4; i++) add(g, band(.042, .022, .006), C.red, [0, -.1 + i * .06, 0], undefined, .8); oval(g, C.yellow, [0, -.17, 0], [.05, .035, .05], 1.8, 14);
  add(g, band(.056, .04, .01), C.yellow, [0, .16, 0], undefined, 1.8);
  const at = Array.from({ length: 53 }, (_, i) => { const a = i / 52, q = a * TAU * 6; return [Math.cos(q) * .15, .22 + a * .34, Math.sin(q) * .055]; });
  line(g, at, .021, C.red, 1.6); for (let i = 3; i < 53; i += 7) oval(g, C.yellow, at[i], [.026, .026, .026], 0, 8);
  line(g, [at.at(-1), [.1, .64, .02], [.02, .7, 0], [0, .78, 0]], .021, C.red, 1.6); add(g, band(.034, .07, .008), C.yellow, [0, .8, 0], undefined, 1.6);
  line(g, [[0, .83, 0], [.0, .9, 0], [.05, .96, 0], [.11, .93, 0], [.115, .87, 0], [.075, .845, 0]], .021, C.steel, 1.8);
}
function paint(g) {
  add(g, tube(.036, .3, .044, 14), C.yellow, [0, .02, 0], undefined, 2); add(g, band(.046, .03, .008), C.coral, [0, .15, 0], undefined, 1.2); oval(g, C.coral, [0, -.13, 0], [.05, .03, .05], 1.6, 12);
  line(g, [[0, .16, 0], [0, .33, 0], [.05, .4, 0], [.27, .4, 0], [.3, .46, 0], [.3, .6, 0], [.26, .62, 0]], .018, C.steel, 1.6);
  wheel(g, .1, .46, 0xff6fd0, [0, .62, 0], 2.6); for (const k of sides) { wheel(g, .103, .035, 0xffb0e6, [k * .2, .62, 0], 0); wheel(g, .045, .02, C.cream, [k * .236, .62, 0], 1.2); }
  for (const [x, l] of [[-.17, .1], [-.07, .05], [.03, .14], [.14, .07]]) { line(g, [[x, .56, .085], [x, .53 - l, .09]], .02, 0xff6fd0, 1); oval(g, 0xff6fd0, [x, .52 - l, .09], [.026, .034, .024], 1, 10); }
  oval(g, 0xffd6f3, [-.08, .67, .085], [.09, .018, .012], 0, 10);
}
function sheet(g, points, color) { // ein gefaltetes Stück Papier, von beiden Seiten sichtbar
  const p = new T.BufferGeometry(), v = [], push = (...i) => { for (const k of i) v.push(...points[k]); };
  for (let i = 1; i < points.length - 1; i++) { push(0, i, i + 1); push(0, i + 1, i); }
  p.setAttribute('position', new T.Float32BufferAttribute(v, 3)); p.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); p.computeVertexNormals(); return add(g, p, color, undefined, undefined, 0);
}
function glider(g, s = 1) { // Nase nach +z
  for (const k of sides) {
    sheet(g, [[0, .03 * s, .42 * s], [k * .3 * s, .06 * s, -.3 * s], [k * .035 * s, .03 * s, -.3 * s]], PAPER); sheet(g, [[0, .03 * s, .42 * s], [k * .035 * s, .03 * s, -.3 * s], [0, -.12 * s, -.26 * s]], FOLD);
    line(g, [[0, .032 * s, .42 * s], [k * .3 * s, .062 * s, -.3 * s], [k * .035 * s, .032 * s, -.3 * s]], .008 * s, C.ink); line(g, [[k * .012 * s, .034 * s, .38 * s], [k * .16 * s, .05 * s, -.29 * s]], .004 * s, 0x9fb2dd);
  }
  line(g, [[0, .02 * s, .42 * s], [0, -.12 * s, -.26 * s], [0, .03 * s, -.3 * s]], .008 * s, C.ink);
}
function plane(g) { const p = turned(group(g, [0, .1, .16]), -.12); glider(p, 1.05); for (const k of sides) turned(add(p, starShape(5, .045), k > 0 ? C.red : 0x508dff, [k * .13, .056, -.16], undefined, 0), -Q + .1, 0, 0); }
function remote(g) { // liegt flach in der Hand, die Leuchtdiode zeigt nach vorne
  box(g, DARK, [.15, .075, .46], [0, .03, .1], .025, 2.6); box(g, 0x5a5590, [.125, .012, .42], [0, .07, .1], .008, 0);
  oval(g, C.red, [-.035, .08, .27], [.02, .012, .02], .8, 10); oval(g, 0x6fe08a, [.035, .08, .27], [.02, .012, .02], .8, 10);
  turned(add(g, tube(.046, .014, .046, 18), C.steel, [0, .08, .17], undefined, 1), 0); add(g, tube(.02, .018, .02, 12), DARK, [0, .083, .17], undefined, 0);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) box(g, r === 3 ? [C.yellow, C.teal, C.pink][c] : C.white, [.028, .014, .026], [(c - 1) * .04, .08, .09 - r * .044], .005, 0);
  turned(add(g, tube(.026, .03, .03, 12), C.red, [0, .035, .335], undefined, 1.6), Q); oval(g, 0xffb3b8, [0, .035, .355], [.018, .018, .012], 0, 10);
  line(g, [[.05, .06, .3], [.07, .2, .33], [.1, .34, .35]], .009, C.steel, 1.2); oval(g, C.red, [.1, .35, .35], [.02, .02, .02], 1.2, 10); // Antenne
  box(g, C.ink, [.06, .13, .07], [0, -.07, .01], .02, 1.8);
}
function cuckoo(g) { // Kuckucksuhr auf einem Stiel
  add(g, tube(.032, .46, .038, 12), WOOD, [0, .04, 0], undefined, 2); add(g, band(.042, .03, .008), C.yellow, [0, .2, 0], undefined, 1.2);
  const h = group(g, [0, .5, 0]); box(h, WOOD, [.36, .34, .22], [0, 0, 0], .02, 2.6); for (const y of [-.1, 0, .1]) box(h, PLANK, [.33, .07, .005], [0, y, .112], .004, 0);
  for (const k of sides) { turned(box(h, 0x5f8f3f, [.32, .05, .3], [k * .115, .235, 0], .014, 2.4), 0, 0, -k * .72); turned(oval(h, 0x7db84f, [k * .19, .12, .125], [.03, .06, .014], 1.2, 10), 0, 0, k * .6); }
  turned(add(h, tube(.115, .03, .115, 22), C.cream, [0, -.045, .125], undefined, 2), Q); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; box(h, C.ink, [.01, i % 3 ? .012 : .026, .006], [Math.sin(a) * .094, -.045 + Math.cos(a) * .094, .143], .002, 0).rotation.z = -a; }
  line(h, [[0, -.045, .148], [.045, .0, .148]], .008, C.ink); line(h, [[0, -.045, .148], [-.02, .04, .148]], .006, C.red); oval(h, C.yellow, [0, -.045, .15], [.014, .014, .01], 0, 8);
  box(h, C.ink, [.12, .1, .02], [0, .135, .112], .01, 1.2); const b = group(h, [0, .135, .16]); // der Vogel schaut heraus
  oval(b, C.teal, [0, 0, 0], [.045, .045, .06], 1.8, 14); turned(add(b, new T.ConeGeometry(.018, .06, 8), C.coral, [0, -.005, .08], undefined, 1.2), Q); for (const k of sides) oval(b, C.ink, [k * .026, .016, .044], [.008, .01, .008], 0, 8); line(b, [[0, .04, 0], [0, .07, -.01], [.02, .08, -.015]], .009, C.yellow);
  for (const k of sides) { line(h, [[k * .1, -.17, .04], [k * .1, -.27 - k * .03, .04]], .006, C.yellow); oval(h, WOOD, [k * .1, -.31 - k * .03, .04], [.024, .05, .024], 1.4, 10); }
}
export const gadgetBuilders = { cement, washer, bungee, paint, plane, remote, cuckoo };

const made = build => parent => { const g = group(parent); build(g); return bake(g); };
function sock(g, color, stripe) { line(g, [[0, .2, -.05], [0, .06, -.045], [0, -.02, -.02], [0, -.05, .07], [0, -.05, .14]], .062, color, 2); line(g, [[0, .1, -.047], [0, .13, -.048]], .066, stripe, 0); oval(g, stripe, [0, -.05, .16], [.058, .056, .05], 0, 12); add(g, band(.068, .05, .012), stripe, [0, .2, -.05], undefined, 1.6); }
const SOCKS = [[C.red, C.white], [C.blue, C.yellow], [0x7ad98a, C.white], [C.pink, C.purple], [C.yellow, C.coral], [C.white, C.red]];
function jumbo(g) {
  turned(oval(g, SHEET, [0, 0, 0], [.52, .52, 1.75], 3, 24)); oval(g, 0x508dff, [0, .3, -.1], [.36, .3, 1.35], 0, 20); oval(g, C.ink, [0, .3, 1.3], [.27, .1, .22], 0, 14);
  for (const k of sides) {
    turned(box(g, C.white, [1.9, .09, .62], [k * 1.15, -.08, -.1], .04, 2.8), 0, k * .32, k * .06); box(g, C.red, [.1, .24, .5], [k * 2.05, .05, -.4], .04, 2);
    for (const x of [.8, 1.4]) { barrel(g, .13, .17, .44, C.steel, [k * x, -.24, .16 - x * .16], 2.2); turned(oval(g, C.ink, [k * x, -.24, .385 - x * .16], [.13, .13, .02], 0, 14)); }
    turned(box(g, C.white, [.75, .07, .34], [k * .42, .12, -1.6], .03, 2.4), 0, k * .3, 0); for (let i = 0; i < 6; i++) oval(g, 0x9be4ff, [k * .485, .1, .75 - i * .27], [.03, .07, .06], 1, 10);
  }
  turned(box(g, C.red, [.08, .75, .5], [0, .55, -1.5], .04, 2.6), -.35); oval(g, C.red, [0, -.05, 1.68], [.13, .13, .12], 2, 14);
  line(g, [[-.25, -.18, 1.45], [0, -.27, 1.52], [.25, -.18, 1.45]], .03, C.ink); // ein Grinsen
  for (const x of [-.75, 0, .75]) line(g, [[x, -.45, -.05], [x, -1.2, -.05], [x + .1, -1.35, -.05], [x + .2, -1.25, -.05]], .035, DARK, 1.6); // Haken für Fahrgäste
}
// Eine Mauer: grauer Beton mit Fugen, darauf frische Kleckse. Die Tiefe im Boden gehört dazu.
function wall(g) {
  const h = WALL.h + 1.2; box(g, CONCRETE, [WALL.hw * 2, h, WALL.hd * 2], [0, h / 2 - 1.2, 0], .06, 3.2); box(g, 0xc7cbd6, [WALL.hw * 2 + .1, .16, WALL.hd * 2 + .1], [0, WALL.h - .06, 0], .05, 2.6);
  for (const s of sides) { for (const y of [.62, 1.24, 1.86]) box(g, WET, [WALL.hw * 2 - .12, .035, .02], [0, y, s * WALL.hd], .004, 0); [[-1.1, .3], [.4, .3], [-.3, .92], [1.2, .92], [-1.2, 1.55], [.3, 1.55], [-.4, 2.1], [1.1, 2.1]].forEach(([x, y]) => box(g, WET, [.035, .6, .02], [x, y, s * WALL.hd], .004, 0)); }
  for (const [x, y, r, s] of [[-1.5, 2.2, .16, 1], [1.4, 1.5, .13, 1], [.7, 2.25, .19, -1], [-1.2, .7, .14, -1]]) { oval(g, WET, [x, y, s * WALL.hd], [r, r * .8, .05], 1.4, 12); line(g, [[x, y, s * (WALL.hd + .02)], [x, y - r * 2.2, s * (WALL.hd + .02)]], .035, WET); }
}
const slit = (g, w, d, h) => { box(g, CONCRETE, [w, h, d], [0, 0, 0], .05, 3); const n = Math.max(1, Math.round(w / 1.1)); for (let i = 0; i < n; i++) for (const s of sides) box(g, WET, [.035, Math.max(.1, h - .16), .02], [(i + .5) / n * w - w / 2, 0, s * d / 2], .004, 0); };
export const gadgetAmmo = {
  splat: made(g => { oval(g, WET, [0, 0, 0], [.2, .17, .24], 2.4, 16); for (const [x, y, z] of [[.13, .08, -.1], [-.12, .1, -.06], [.02, -.1, -.18], [-.08, -.06, .15]]) oval(g, CONCRETE, [x, y, z], [.09, .08, .09], 1.4, 10); }),
  ...Object.fromEntries(SOCKS.map((c, i) => ['sock' + i, made(g => sock(g, ...c))])),
  suds: made(g => { for (const [x, y, z, r] of [[0, 0, 0, .24], [.17, .1, -.08, .14], [-.16, .08, -.06, .15], [.04, -.16, -.1, .13], [-.05, .19, -.02, .12]]) { oval(g, 0xe9f8ff, [x, y, z], [r, r, r], 1.6, 14); oval(g, 0xffffff, [x - r * .35, y + r * .4, z + r * .7], [r * .3, r * .2, r * .15], 0, 8); } }),
  plane: made(g => glider(g, 1.5)), jumbo: made(jumbo), slab: made(wall),
  // Die Teile des Bunkers, in der Reihenfolge aus walls.js
  ...Object.fromEntries(['long', 'side', 'back'].flatMap((name, n) => ['low', 'high', 'full'].map((part, j) => [name + part, made(g => { const S = FORT.s + FORT.d; slit(g, [2 * S, 2 * (FORT.s - FORT.d), S - FORT.door][n], FORT.d * 2, [FORT.low + 1.2, FORT.h - FORT.high, FORT.h + 1.2][j]); })]))),
  anchor: made(g => { add(g, tube(.05, .3, .07, 10), DARK, [0, .12, 0], undefined, 2); turned(add(g, new T.TorusGeometry(.1, .03, 8, 18), C.yellow, [0, .3, 0], undefined, 1.8)); }),
  foam: made(g => { oval(g, 0xf4faff, [0, 0, 0], [.97, .97, .97], 0, 36); for (let i = 0; i < 90; i++) { const y = i / 89 * 1.06 - .06, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)) * .95, s = .11 + .055 * Math.sin(i * 3.7); oval(g, i % 7 ? 0xf8fcff : 0xdcf1fd, [Math.sin(a) * r, y * .95, Math.cos(a) * r], [s, s, s], 0, 10); } }),
};
