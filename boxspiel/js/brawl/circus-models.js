// Modelle der vierten Waffenlieferung. Hiebwaffen zeigen nach +y, alles andere nach +z. Handpunkte stehen in grip.js.
import { T, C, add, oval, rbox, tube, band, line, group, bake, starShape } from '../art.js';

const sides = [-1, 1], TAU = Math.PI * 2;
const turned = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const HIDE = 0xf5bd4a, SPOT = 0x9a5a24, MUZZLE = 0xffe3ad, HOOF = 0x5a3a26, GOLD = 0xffcb3d, COIN = 0xe09a1e, PIG = 0xff9dbf, SNOUT = 0xff7aa8;

// Flecken rund um ein Rohr entlang +z oder +y
function spots(g, r, from, to, n, up = false) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, at = from + (to - from) * (i + .5) / n, s = .8 + .35 * Math.sin(i * 5.1), x = Math.sin(a) * r, y = Math.cos(a) * r;
    const o = group(g, up ? [x, at, y] : [x, y, at]); if (up) o.rotation.y = a; else o.rotation.set(0, 0, -a);
    if (up) oval(o, SPOT, [0, 0, 0], [r * .4 * s, r * .52 * s, r * .1], 0, 9); else oval(o, SPOT, [0, 0, 0], [r * .4 * s, r * .1, r * .56 * s], 0, 9);
  }
}
function giraffeHead(g) { // schaut nach +z, das Maul ist die Mündung
  oval(g, HIDE, [0, .02, .02], [.105, .11, .15], 2.6, 18); oval(g, MUZZLE, [0, -.02, .16], [.078, .07, .1], 2.2, 16);
  turned(add(g, band(.043, .05, .012), C.ink, [0, -.02, .25], undefined, 1.6), Math.PI / 2);
  for (const k of sides) {
    oval(g, C.ink, [k * .035, .024, .238], [.012, .01, .012], 0, 8);
    oval(g, C.white, [k * .083, .065, .075], [.032, .042, .038], 1.6, 12); oval(g, C.ink, [k * .1, .065, .093], [.018, .027, .02], 0, 10); oval(g, C.white, [k * .108, .077, .103], [.007, .009, .008], 0, 6);
    turned(oval(g, HIDE, [k * .15, .075, -.05], [.08, .035, .024], 1.8, 12), 0, k * .35, k * .3);
    line(g, [[k * .045, .11, -.02], [k * .055, .2, -.035]], .017, HIDE, 1.6); oval(g, HOOF, [k * .057, .215, -.037], [.029, .029, .029], 1.6, 10);
    line(g, [[k * .062, .115, .05], [k * .1, .118, .075], [k * .122, .1, .1]], .009, C.ink); // Lider
  }
  for (const [x, y, z] of [[.04, .117, .06], [-.045, .112, .03], [0, .127, 0]]) oval(g, SPOT, [x, y, z], [.024, .01, .026], 0, 8);
}
function giraffe(g) {
  const neck = turned(add(g, tube(.052, .86, .088, 18), HIDE, [0, .03, .47]), Math.PI / 2); neck.name = 'neck';
  spots(group(g, [0, .03, 0]), .068, .1, .82, 15);
  for (let i = 0; i < 9; i++) turned(add(g, rbox(.026, .06, .072, .01), HOOF, [0, .118 - i * .0035, .1 + i * .083], undefined, 1), .12); // Mähne
  giraffeHead(group(g, [0, .05, .94]));
  // Rumpf als Gehäuse, Schwanz als Schulterstütze
  oval(g, HIDE, [0, 0, -.02], [.1, .115, .19], 2.8, 18); for (const [k, y, z] of [[1, .03, .04], [-1, .05, -.05], [1, -.03, -.09], [-1, -.03, .06]]) oval(g, SPOT, [k * .092, y, z], [.016, .037, .045], 0, 9);
  line(g, [[0, .03, -.19], [0, .05, -.3], [0, -.03, -.4]], .03, HIDE, 2); oval(g, HOOF, [0, -.07, -.42], [.05, .085, .055], 2, 12);
  for (const z of [-.09, .3]) { add(g, tube(.03, .16, .036, 10), HIDE, [0, -.13, z], undefined, 2); add(g, tube(.04, .05, .046, 10), HOOF, [0, -.22, z], undefined, 1.8); } // Beine als Griffe
  // Zielfernrohr
  for (const z of [.02, .16]) add(g, rbox(.022, .06, .03, .006), 0x39355b, [0, .15, z], undefined, 1);
  turned(add(g, tube(.036, .3, .036, 14), 0x39355b, [0, .197, .09], undefined, 2), Math.PI / 2);
  for (const z of [-.06, .24]) turned(add(g, band(.048, .06, .012), z < 0 ? C.ink : 0x5a5590, [0, .197, z], undefined, 1.8), Math.PI / 2);
  oval(g, 0x8df1ff, [0, .197, .268], [.036, .036, .012], 0, 14);
}
function coil(g, from, to, r, turns, thick) { line(g, Array.from({ length: turns * 7 + 1 }, (_, i) => { const a = i / 7 * TAU; return [Math.cos(a) * r, from + (to - from) * i / (turns * 7), Math.sin(a) * r]; }), thick, C.steel, 1.4); }
function pogo(g) { // Lenker unten, Feder und Gummifuß oben: zugeschlagen wird mit dem Fuß
  add(g, tube(.042, .62, .042, 14), 0x4b78f0, [0, .29, 0]); for (const [y, c] of [[.12, C.yellow], [.47, C.yellow]]) add(g, band(.05, .05, .01), c, [0, y, 0], undefined, 1.6);
  turned(add(g, tube(.028, .5, .028, 12), C.steel, [0, -.04, 0], undefined, 2), 0, 0, Math.PI / 2);
  for (const k of sides) {
    turned(add(g, tube(.045, .15, .045, 14), C.red, [k * .2, -.04, 0], undefined, 2), 0, 0, Math.PI / 2); oval(g, C.yellow, [k * .28, -.04, 0], [.024, .046, .046], 1.6, 10);
    for (let i = 0; i < 3; i++) line(g, [[k * .283, -.04, 0], [k * (.31 + i * .012), -.1 - i * .035, (i - 1) * .06]], .009, [C.teal, C.white, C.pink][i]); // Lamettabänder
    add(g, rbox(.17, .034, .1, .012), C.yellow, [k * .11, .58, 0], undefined, 2); for (const x of [.07, .12, .17]) add(g, rbox(.018, .012, .09, .004), C.ink, [k * x, .56, 0], undefined, 0);
  }
  add(g, starShape(5, .062), C.yellow, [0, .3, .044], undefined, .8); add(g, starShape(5, .062), C.yellow, [0, .3, -.044], undefined, .8).rotation.y = Math.PI;
  add(g, tube(.022, .36, .022, 10), C.steel, [0, .76, 0], undefined, 1.6); coil(g, .61, .95, .062, 5, .015);
  add(g, band(.075, .035, .01), 0x39355b, [0, .94, 0], undefined, 1.6); add(g, tube(.088, .11, .07, 16), C.red, [0, 1.01, 0], undefined, 2.2); oval(g, C.red, [0, 1.065, 0], [.088, .032, .088], 1.6, 14);
}
function coin(g, pos, r = .05, rot = [0, 0, 0]) { const c = group(g, pos); c.rotation.set(...rot); add(c, tube(r, .018, r, 16), GOLD, [0, 0, 0], undefined, 1.4); for (const k of sides) add(c, tube(r * .68, .004, r * .68, 14), COIN, [0, k * .01, 0], undefined, 0); return c; }
function pig(g) { // Porzellanschwein, schaut nach +z, Schlitz oben
  oval(g, PIG, [0, 0, 0], [.2, .185, .235], 2.8, 22); oval(g, 0xffc3d8, [.075, .1, .1], [.05, .035, .04], 0, 10);
  oval(g, SNOUT, [0, -.005, .24], [.083, .066, .05], 2.2, 16); for (const k of sides) oval(g, 0xb03a66, [k * .03, 0, .286], [.013, .022, .008], 0, 8);
  add(g, rbox(.022, .02, .13, .006), C.ink, [0, .184, -.02], undefined, 0); add(g, rbox(.05, .012, .16, .006), SNOUT, [0, .179, -.02], undefined, .8);
  for (const k of sides) {
    turned(add(g, new T.ConeGeometry(.055, .11, 4), PIG, [k * .115, .185, .1], [1, 1, .5], 2), .25, k * .4, -k * .35); turned(add(g, new T.ConeGeometry(.03, .06, 4), SNOUT, [k * .116, .178, .124], [1, 1, .4], 0), .25, k * .4, -k * .35);
    oval(g, C.white, [k * .083, .07, .19], [.031, .038, .02], 1.4, 12); oval(g, C.ink, [k * .08, .07, .206], [.016, .023, .012], 0, 8); turned(add(g, rbox(.066, .015, .018, .005), C.ink, [k * .083, .118, .194], undefined, 0), 0, 0, k * .4);
    oval(g, SNOUT, [k * .135, .01, .172], [.03, .02, .02], 0, 10);
    for (const z of [-.12, .11]) add(g, tube(.045, .09, .05, 10), SNOUT, [k * .105, -.185, z], undefined, 1.8);
    add(g, starShape(4, .062), C.white, [k * .199, 0, -.02], undefined, 0).rotation.y = k * Math.PI / 2; add(g, starShape(4, .04), GOLD, [k * .206, 0, -.02], undefined, 0).rotation.y = k * Math.PI / 2;
  }
  line(g, [[-.05, -.07, .222], [0, -.09, .226], [.05, -.07, .222]], .009, C.ink);
  line(g, [[0, .03, -.23], [.05, .06, -.26], [.03, .11, -.28], [-.03, .08, -.29], [0, .03, -.31]], .015, SNOUT, 1.2);
}
function piggy(g) { // Schwein auf einem Stiel aus Münzrollen
  add(g, tube(.03, .44, .03, 10), 0x7a4a1e, [0, .05, 0], undefined, 1.4);
  for (let i = 0; i < 11; i++) add(g, tube(.052 + (i % 3) * .003, .028, .052, 14), i % 2 ? GOLD : COIN, [(i % 2 ? 1 : -1) * .003, -.13 + i * .035, 0], undefined, 1.2);
  add(g, tube(.07, .035, .07, 14), 0x7a4a1e, [0, .262, 0], undefined, 1.8); pig(group(g, [0, .51, 0]));
  coin(g, [0, .725, -.02], .052, [0, 0, Math.PI / 2]);
}

export const circusBuilders = { giraffe, pogo, piggy };
const made = build => parent => { const g = group(parent); build(g); return bake(g); };
const PARTY = [C.pink, C.yellow, C.teal, 0xb98bff];
export const circusAmmo = {
  // Ein Meter Giraffenhals entlang +y, oben schließt das nächste Stück an
  neck: made(g => { add(g, tube(.17, 1.04, .17, 18), HIDE, [0, .5, 0]); spots(g, .168, 0, 1, 9, true); for (let i = 0; i < 6; i++) add(g, rbox(.05, .15, .11, .02), HOOF, [0, .09 + i * .167, -.2], undefined, 1.4); }),
  head: made(g => { const h = group(g, [0, .02, .06]); h.scale.setScalar(2.5); giraffeHead(h); oval(g, HIDE, [0, -.05, 0], [.2, .24, .2], 2.4, 16); }),
  coin: made(g => coin(g, [0, 0, 0], .13)),
  // Turm der Hüpfburg
  ...Object.fromEntries(PARTY.map((color, i) => ['tower' + i, made(g => {
    oval(g, color, [0, .55, 0], [.52, .75, .52], 2.8, 18); oval(g, C.white, [0, 1.2, 0], [.5, .16, .5], 2.4, 18); oval(g, color, [0, 1.6, 0], [.42, .42, .42], 2.6, 18);
    turned(add(g, new T.ConeGeometry(.5, .85, 18), PARTY[(i + 1) % 4], [0, 2.3, 0], undefined, 2.6)); oval(g, C.yellow, [0, 2.76, 0], [.1, .1, .1], 1.8, 10);
    for (let n = 0; n < 6; n++) { const a = n / 6 * TAU; oval(g, C.white, [Math.sin(a) * .44, .72, Math.cos(a) * .44], [.1, .1, .1], 1.2, 8); }
  })])),
  ...Object.fromEntries(PARTY.map((color, i) => ['roll' + i, made(g => { add(g, tube(1, 1, 1, 14), color, [0, 0, 0], undefined, 2.4); add(g, tube(1.03, .16, 1.03, 14), C.white, [0, 0, 0], undefined, 0); })])),
};
