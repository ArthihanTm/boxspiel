// Modelle der dritten Waffenlieferung. Hiebwaffen zeigen nach +y, alles andere nach +z. Handpunkte stehen in grip.js.
import { T, C, add, oval, rbox, tube, band, line, group, bake, starShape } from '../art.js';

const sides = [-1, 1], TAU = Math.PI * 2;
const turned = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const CRUST = 0xd98f3f, CRUMB = 0xffe6b0, GREEN = 0x4fae5a, LEAF = 0x2f8044, FUR = 0xd98a4e, BELLY = 0xffdcae, ICE = 0xdff4ff, ROT = 0x8fcf6a, RED = 0xd3122f, GOLD = 0xf0b63a;

function loaf(g, len) { // Baguette entlang +y, Mitte im Ursprung
  oval(g, CRUST, [0, 0, 0], [.13, len / 2, .115], 2.8, 18);
  for (const k of sides) for (let i = -2; i <= 2; i++) turned(oval(g, CRUMB, [0, i * len * .155, k * .088], [.085, .03, .035], 1.2, 10), 0, 0, k * .55);
  for (const k of sides) oval(g, 0xb56d28, [0, k * len * .44, 0], [.07, .07, .065], 0, 10);
}
function cactus(g, s = 1) { // steht auf +y
  const c = group(g); c.scale.setScalar(s);
  oval(c, GREEN, [0, .5, 0], [.19, .5, .18], 2.8, 18);
  for (const [k, y] of [[-1, .42], [1, .58]]) { turned(oval(c, GREEN, [k * .24, y, 0], [.15, .075, .075], 2.2, 12), 0, 0, 0); oval(c, GREEN, [k * .35, y + .14, 0], [.08, .18, .08], 2.2, 12); }
  for (const x of [-.09, 0, .09]) oval(c, LEAF, [x, .5, .155 - Math.abs(x) * .4], [.012, .4, .02], 0, 8);
  for (let i = 0; i < 22; i++) { const a = i * 2.4, y = .1 + i / 22 * .82, r = .185 * Math.sqrt(Math.max(.1, 1 - ((y - .5) / .5) ** 2)); const p = group(c, [Math.sin(a) * r, y, Math.cos(a) * r]); p.rotation.set(0, a, 0); turned(add(p, new T.ConeGeometry(.013, .09, 5), CRUMB, [0, 0, .035], undefined, 0), Math.PI / 2); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; oval(c, C.pink, [Math.sin(a) * .06, 1.01, Math.cos(a) * .06], [.05, .035, .05], 1.2, 8); } oval(c, C.yellow, [0, 1.03, 0], [.035, .03, .035], 0, 8);
  for (const k of sides) oval(c, C.ink, [k * .06, .68, .16], [.024, .036, .018], 0, 8); line(c, [[-.05, .58, .172], [0, .61, .18], [.05, .58, .172]], .011, C.ink);
}
function boxing(g, color = C.red, r = .15) { // Handschuh nach +z
  oval(g, color, [0, 0, 0], [r, r * .95, r * 1.1], 2.6, 16); oval(g, color, [-r * .8, r * .25, -r * .1], [r * .4, r * .42, r * .6], 2, 10); turned(add(g, band(r * .72, r * .6, .01), C.white, [0, 0, -r * 1.15], undefined, 2), Math.PI / 2);
  turned(oval(g, 0xff9c8b, [r * .27, r * .82, r * .4], [r * .39, r * .048, r * .16], 0, 10), .43, 0, -.28);
  turned(add(g, band(r * .74, r * .22, .006), C.yellow, [0, 0, -r * 1.18], undefined, 0), Math.PI / 2);
}
function clown(g) { // Gesicht nach +z
  oval(g, 0xfff3e6, [0, 0, 0], [.17, .18, .16], 2.6, 18); oval(g, C.red, [0, -.01, .165], [.05, .05, .05], 1.6, 12);
  for (const k of sides) { for (const [x, y] of [[.17, .08], [.2, -.02], [.14, .16]]) oval(g, 0xff8a1f, [k * x, y, -.02], [.075, .075, .075], 1.8, 10); oval(g, C.teal, [k * .07, .06, .135], [.045, .06, .03], 0, 10); oval(g, C.ink, [k * .065, .055, .158], [.022, .03, .018], 0, 8); }
  line(g, [[-.09, -.07, .125], [0, -.115, .14], [.09, -.07, .125]], .02, C.red); turned(add(g, new T.ConeGeometry(.08, .2, 12), C.yellow, [0, .24, -.01], undefined, 2.2), -.1); oval(g, C.pink, [0, .35, -.02], [.035, .035, .035], 1.2, 8);
}
function crate(g, s) { // Kiste mit Sternen
  add(g, rbox(s, s, s, .04), 0xff4f7b, [0, 0, 0]); for (const y of sides) add(g, rbox(s * 1.06, s * .12, s * 1.06, .02), C.yellow, [0, y * s * .46, 0], undefined, 2);
  for (const k of sides) { add(g, starShape(5, s * .27), C.yellow, [k * s * .515, 0, 0], undefined, 0).rotation.y = k * Math.PI / 2; add(g, starShape(5, s * .27), C.yellow, [0, 0, k * s * .515], undefined, 0).rotation.y = k > 0 ? 0 : Math.PI; }
}
function coil(g, from, to, r, turns, thick = .018) { // Sprungfeder entlang +z
  line(g, Array.from({ length: turns * 6 + 1 }, (_, i) => { const a = i / 6 * TAU; return [Math.cos(a) * r, Math.sin(a) * r, from + (to - from) * i / (turns * 6)]; }), thick, C.steel, 1.2);
}
function roo(g) { // schaut nach +z, Boxhandschuhe voraus
  oval(g, FUR, [0, .02, .08], [.19, .24, .2], 2.8, 20); oval(g, BELLY, [0, -.02, .2], [.13, .17, .1], 0, 14); oval(g, 0xc27840, [0, -.1, .285], [.1, .075, .035], 1.6, 12);
  oval(g, FUR, [0, .3, .17], [.13, .12, .14], 2.6, 18); oval(g, BELLY, [0, .265, .29], [.08, .065, .08], 2, 14); oval(g, C.ink, [0, .295, .365], [.035, .025, .025], 0, 8);
  for (const k of sides) {
    turned(oval(g, FUR, [k * .085, .49, .12], [.045, .14, .035], 2.2, 12), 0, 0, -k * .22); turned(oval(g, 0xffb3a0, [k * .085, .49, .148], [.022, .1, .015], 0, 10), 0, 0, -k * .22);
    oval(g, C.ink, [k * .062, .34, .285], [.02, .028, .016], 0, 8); turned(add(g, rbox(.07, .018, .02, .005), C.ink, [k * .06, .385, .285], undefined, 0), 0, 0, k * .45);
    line(g, [[k * .15, .12, .12], [k * .23, .07, .28], [k * .14, .1, .45]], .042, FUR, 2); boxing(group(g, [k * .13, .11, .57]), C.red, .115);
    oval(g, FUR, [k * .15, -.17, .06], [.085, .11, .12], 2.2, 12); oval(g, 0xc27840, [k * .15, -.26, .17], [.055, .035, .13], 2, 10);
  }
  line(g, [[0, -.1, -.08], [0, -.18, -.25], [0, -.08, -.42]], .05, FUR, 2);
}
function cone(g, color, y) { oval(g, color, [0, y, 0], [.13, .12, .13], 2.2, 14); oval(g, color, [.08, y - .07, .04], [.045, .05, .045], 1.4, 8); }
function van(g) { // Front nach +z, Länge etwa 1
  add(g, rbox(.46, .44, .72, .06), 0xfff6e3, [0, .06, -.06]); add(g, rbox(.48, .1, .74, .03), C.pink, [0, -.07, -.06], undefined, 2); add(g, rbox(.42, .28, .26, .06), C.pink, [0, -.02, .38]);
  add(g, rbox(.36, .17, .029, .012), 0x80ddff, [0, .16, .31], undefined, 1.6);
  add(g, rbox(.42, .039, .034, .013), C.red, [0, -.14, .504], undefined, 1.4);
  for (const k of sides) {
    // Beide Verkaufsfenster sind beim Drehen auf dem Podest zu sehen.
    const side = group(g, [k * .23, .112, -.097]);
    add(side, rbox(.023, .19, .405, .009), 0x456297, undefined, undefined, 1.6);
    add(side, rbox(.018, .148, .372, .006), 0x89eaff, [k * .011, 0, 0], undefined, 0);
    for (const z of [-.094, -.035]) turned(add(side, rbox(.006, .144, .027, .002), C.white, [k * .022, 0, z], undefined, 0), .45);
    add(side, rbox(.082, .03, .445, .009), C.teal, [k * .018, -.104, 0], undefined, 1);
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * .063, color = i % 2 ? C.cream : 0xff537d;
      turned(add(side, rbox(.122, .031, .065, .01), color, [k * .041, .112, z], undefined, 0), 0, 0, -k * .32);
      oval(side, color, [k * .091, .084, z], [.015, .039, .032], 1, 8);
    }
    oval(g, C.white, [k * .218, .017, .38], [.012, .026, .041], 0, 10);
  }
  for (const x of sides) for (const z of [-.28, .33]) { turned(add(g, band(.1, .07), C.ink, [x * .22, -.2, z], undefined, 2), 0, 0, Math.PI / 2); turned(add(g, band(.05, .08), C.yellow, [x * .22, -.2, z], undefined, 0), 0, 0, Math.PI / 2); }
  for (const k of sides) oval(g, C.yellow, [k * .14, -.02, .51], [.04, .04, .02], 1.4, 10); line(g, [[-.08, -.09, .515], [0, -.115, .52], [.08, -.09, .515]], .012, C.ink);
  const t = group(g, [0, .28, .153]); t.scale.setScalar(.95);
  turned(add(t, new T.ConeGeometry(.108, .227, 12), 0xe59945, [0, .103, 0], undefined, 2), Math.PI);
  cone(t, 0xff7da7, .26); cone(t, 0x61ebcf, .4);
  for (let j = 0; j < 10; j++) {
    const a = TAU * j / 10;
    turned(add(t, rbox(.046, .015, .014, .004), [C.red, C.white, C.yellow][j % 3], [.118 * Math.sin(a), .44, .118 * Math.cos(a)], undefined, 0), 0, a, j % 2 ? -.53 : .58);
  }
  oval(t, RED, [0, .54, 0], [.05, .05, .05], 1.4, 10);
}
function scoop(g) { oval(g, 0xff9fc6, [0, 0, 0], [.24, .22, .24], 2.6, 16); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; oval(g, 0xff9fc6, [Math.sin(a) * .17, -.12, Math.cos(a) * .17], [.08, .07, .08], 1.6, 8); } for (let i = 0; i < 9; i++) { const a = i * 2.4; turned(add(g, rbox(.06, .02, .02, .005), [C.teal, C.yellow, C.white][i % 3], [Math.sin(a) * .16, .13 + .04 * Math.sin(i), Math.cos(a) * .16], undefined, 0), 0, a, .4); } }
function snowball(g, r) { oval(g, 0xf4fbff, [0, 0, 0], [r, r, r], 2.8, 18); for (let i = 0; i < 9; i++) { const a = i * 2.4, b = Math.sin(i * 1.9) * .8; oval(g, i % 3 ? ICE : 0xb9dcf2, [Math.sin(a) * Math.cos(b) * r * .9, Math.sin(b) * r * .9, Math.cos(a) * Math.cos(b) * r * .9], [r * .2, r * .2, r * .2], 0, 8); } }
function dartShape(g, color, s) { turned(add(g, band(.014 * s, .3 * s), C.steel, [0, 0, .06 * s], undefined, 1.4), Math.PI / 2); turned(add(g, new T.ConeGeometry(.02 * s, .1 * s, 6), 0xe8f0ff, [0, 0, .25 * s], undefined, 1.2), Math.PI / 2); oval(g, color, [0, 0, .06 * s], [.035 * s, .035 * s, .06 * s], 1.4, 10); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; turned(oval(g, i % 2 ? color : C.yellow, [Math.sin(a) * .035 * s, Math.cos(a) * .035 * s, -.12 * s], [.02 * s, .05 * s, .07 * s], 1.2, 8), 0, 0, -a); } }
function horseshoe(g, r) { // Öffnung nach +y
  add(g, new T.TorusGeometry(r, r * .3, 10, 28, Math.PI), C.red, [0, 0, 0]).rotation.z = Math.PI;
  for (const k of sides) { add(g, band(r * .3, r * .7), C.red, [k * r, r * .34, 0]); add(g, band(r * .31, r * .42), C.steel, [k * r, r * .85, 0], undefined, 2.2); }
}

export const larderBuilders = {
  baguette(g) {
    loaf(group(g, [0, .42, 0]), 1.15);
    add(g, tube(.129, .24, .093, 18), C.cream, [0, .025, 0], undefined, 1.8);
    add(g, band(.137, .077), C.cream, [0, .134, 0], undefined, 1.7);
    for (const k of sides) add(g, band(.138, .023, .004), k < 0 ? C.blue : C.red, [0, .134 + k * .026, 0], undefined, 0);
    for (const k of sides) {
      oval(g, C.ink, [k * .041, .707, .092], [.013, .02, .009], 0, 10);
      turned(oval(g, 0x984b2a, [k * .045, .739 + .009 * k, .083], [.031, .008, .009], 0, 10), 0, 0, k * .3);
      turned(oval(g, 0x743d28, [k * .032, .661, .099], [.043, .015, .008], 0, 10), 0, 0, k * .24);
    }
  },
  cactus(g) { add(g, tube(.13, .2, .09, 16), 0xc8683a, [0, .02, 0]); add(g, band(.145, .06, .012), 0xe07d48, [0, .12, 0], undefined, 2); cactus(group(g, [0, .12, 0]), .86); },
  blowgun(g) {
    turned(add(g, tube(.036, 1.1, .036, 14), 0xc8a24c, [0, 0, .42]), Math.PI / 2); for (const z of [-.04, .22, .5, .78]) turned(add(g, band(.046, .035, .01), 0x8d6a24, [0, 0, z], undefined, 1.4), Math.PI / 2);
    turned(add(g, tube(.06, .09, .036, 14), C.ink, [0, 0, .97], undefined, 2), Math.PI / 2); turned(add(g, band(.05, .06, .012), 0x7bd13a, [0, 0, -.14], undefined, 1.8), Math.PI / 2);
    for (const z of [.052, .64]) {
      turned(add(g, band(.042, .114), 0x4a305d, [0, 0, z], undefined, 1.3), Math.PI / 2);
      for (const k of sides) turned(add(g, band(.045, .031, .005), k < 0 ? C.teal : C.red, [0, 0, z + k * .027], undefined, 0), 1.78);
    }
    turned(add(g, band(.066, .035), 0xa3e14e, [0, 0, 1.006], undefined, 1.3), Math.PI / 2);
    turned(add(g, band(.042, .023), C.ink, [0, 0, 1.02], undefined, 0), Math.PI / 2);
    for (const k of sides) turned(oval(g, k > 0 ? C.red : C.teal, [k * .05, -.1, .5], [.028, .09, .012], 1.4, 8), 0, 0, k * .35); dartShape(group(g, [0, .075, .18]), 0x7bd13a, .7);
  },
  jack(g) { crate(group(g, [0, 0, .12]), .4); coil(g, .32, .52, .09, 3); clown(group(g, [0, 0, .62])); line(g, [[.2, 0, .12], [.29, 0, .12], [.29, .1, .12]], .016, C.steel, 1.2); oval(g, C.yellow, [.29, .12, .12], [.03, .03, .03], 1.4, 8); },
  snow(g) {
    turned(add(g, tube(.16, .62, .12, 20), 0x6fb7e8, [0, .02, .36]), Math.PI / 2); for (const z of [.12, .62]) turned(add(g, band(.18, .07, .02), C.white, [0, .02, z], undefined, 2), Math.PI / 2);
    oval(g, 0x4f8fd0, [0, .02, .02], [.16, .16, .16], 2.4, 16); add(g, rbox(.07, .2, .09, .02), C.ink, [0, -.16, .02], undefined, 2); oval(g, C.ink, [0, .02, .665], [.115, .115, .02], 0, 14); snowball(group(g, [0, .03, .63]), .1);
    add(g, rbox(.08, .174, .105, .025), 0x314681, [0, -.154, .42], undefined, 1.5);
    for (const z of [.176, .563]) turned(add(g, band(z < .3 ? .141 : .161, .031), 0x387aca, [0, .02, z], undefined, 1.4), Math.PI / 2);
    for (const k of sides) {
      const flake = group(g, [k * .15, .016, .364]);
      flake.rotation.y = k * Math.PI / 2;
      oval(flake, 0x3273c5, [0, 0, 0], [.112, .112, .019], 1.2, 14);
      add(flake, starShape(6, .093, .42), C.white, [0, 0, .021], undefined, 0);
      add(flake, starShape(6, .041), C.teal, [0, 0, .023], undefined, 0);
    }
    for (const [x, z] of [[-.07, .2], [.06, .3], [0, .42], [-.05, .52]]) oval(g, 0xf4fbff, [x, .155, z], [.07, .035, .07], 1.4, 10); snowball(group(g, [0, .25, .05]), .12);
  },
  roo,
  magnet(g) {
    add(g, band(.043, .62), 0x39355b, [0, .02, 0]);
    for (const y of [-.26, -.2, .16, .28]) add(g, band(.055, .045, .012), C.yellow, [0, y, 0], undefined, 1.6);
    horseshoe(group(g, [0, .62, 0]), .24);
    // Polarität auch ohne Farbe erkennbar
    for (const k of sides) {
      for (const y of [.7, .773]) add(g, band(.079, .037, .006), k < 0 ? C.blue : C.red, [k * .24, y, 0], undefined, 0);
      for (const z of sides) {
        add(g, rbox(.089, .025, .014, .005), C.white, [k * .24, .63, z * .069], undefined, 0);
        if (k > 0) add(g, rbox(.025, .089, .014, .005), C.white, [k * .24, .63, z * .069], undefined, 0);
      }
    }
    oval(g, C.cream, [-.22, .886, .027], [.089, .035, .053], 1.4, 8);
    oval(g, 0xf0566a, [.21, .89, .04], [.08, .06, .06], 1.6, 10);
  },
  icecream(g) { van(group(g, [0, .1, .28])); },
  zombie(g) { // greift nach oben
    oval(g, 0xfff3d6, [0, -.16, 0], [.045, .1, .045], 1.8, 10); oval(g, RED, [0, -.05, 0], [.11, .07, .1], 2.2, 14); add(g, band(.1, .46, .04), ROT, [0, .2, 0]); oval(g, ROT, [0, .46, .01], [.1, .1, .1], 2.4, 14); turned(add(g, band(.085, .36, .035), ROT, [0, .62, .02]), .1);
    for (const [y, a] of [[.12, .2], [.34, -.3]]) { turned(add(g, rbox(.13, .016, .02, .004), C.ink, [0, y, .1], undefined, 0), 0, 0, a); for (const k of [-1, 0, 1]) turned(add(g, rbox(.014, .055, .02, .004), C.ink, [k * .04, y + k * Math.tan(a) * .04, .102], undefined, 0), 0, 0, a); }
    oval(g, ROT, [0, .86, .03], [.12, .11, .08], 2.4, 14); for (let i = 0; i < 4; i++) { const x = -.09 + i * .06; line(g, [[x, .9, .03], [x * 1.3, 1.02, .05], [x * 1.35, 1.08, .12]], .026, ROT, 1.8); oval(g, 0x3f5a2a, [x * 1.35, 1.09, .145], [.02, .025, .03], 1, 8); } line(g, [[.1, .84, .03], [.19, .9, .07], [.2, .97, .12]], .028, ROT, 1.8);
    oval(g, 0xf0566a, [.07, .24, .075], [.045, .06, .03], 1.2, 8); oval(g, 0xd4e8b0, [-.06, .66, .075], [.03, .03, .02], 0, 8);
  },
  mirror(g) {
    add(g, band(.042, .5), GOLD, [0, .04, 0]); for (const y of [-.2, .05, .25]) add(g, band(.058, .04, .012), 0xb98bff, [0, y, 0], undefined, 1.6); oval(g, C.red, [0, -.26, 0], [.05, .05, .05], 1.8, 10);
    const h = group(g, [0, .68, 0]); add(h, new T.TorusGeometry(.29, .05, 10, 32), GOLD, [0, 0, 0], [.85, 1.1, 1]); for (const k of sides) { oval(h, 0xbfe0ff, [0, 0, k * .012], [.235, .31, .02], 0, 24); turned(add(h, rbox(.04, .4, .004, .001), 0xffffff, [-.06, .02, k * .034], undefined, 0), 0, 0, -.5); turned(add(h, rbox(.018, .26, .004, .001), 0xffffff, [.04, -.02, k * .034], undefined, 0), 0, 0, -.5); }
    for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 3.6, p = group(h, [Math.sin(a) * .27, Math.cos(a) * .35, 0]); p.rotation.z = -a; add(p, new T.ConeGeometry(.045, .17, 4), 0xdfeaff, [0, .07, 0], [1, 1, .5], 2); }
    const s = group(h, [0, -.36, .02]); oval(s, 0xfff3d6, [0, 0, 0], [.07, .07, .06], 1.8, 10); for (const k of sides) oval(s, C.ink, [k * .028, .005, .052], [.018, .022, .012], 0, 8);
    for (const k of sides) {
      add(h, new T.TorusGeometry(.273, .014, 6, 30), 0xe94d83, [0, 0, k * .05], [.85, 1.1, 1], 1);
      add(h, starShape(4, .06, .32), C.white, [.118, .124, k * .035], undefined, 0).rotation.y = k < 0 ? Math.PI : 0;
      for (const x of sides) oval(h, C.purple, [x * .245, 0, k * .04], [.031, .042, .019], 1.2, 10);
    }
  },
};

const made = build => parent => { const g = group(parent); build(g); return bake(g); };
export const larderAmmo = {
  scoop: made(scoop),
  snow: made(g => snowball(g, 1)), // wird auf die Größe der Kugel gebracht
  dart: made(g => dartShape(g, 0x7bd13a, 1.5)), spore: made(g => { dartShape(g, 0xb06ad9, 2.4); oval(g, 0x7bd13a, [0, 0, .12], [.14, .14, .14], 2, 12); }),
  needle: made(g => { turned(add(g, new T.ConeGeometry(.045, .55, 6), CRUMB, [0, 0, .1], undefined, 1.8), Math.PI / 2); oval(g, GREEN, [0, 0, -.17], [.06, .06, .05], 1.4, 8); }),
  loaf: made(g => loaf(g, 2.6)), plant: made(g => { cactus(g, 2.1); oval(g, 0xd8a862, [0, 0, 0], [.6, .09, .6], 2, 14); }),
  box: made(g => { crate(group(g, [0, .3, 0]), .6); add(g, rbox(.64, .06, .64, .02), C.yellow, [0, .63, 0], undefined, 2); }),
  puppet: made(g => { const c = group(g); c.scale.setScalar(2.6); clown(c); }),
  glove: made(g => boxing(g, C.red, .23)), spring: made(g => coil(g, 0, 1, .1, 7, .016)),
  roo: made(g => { const k = group(g, [0, .78, -.15]); k.scale.setScalar(2.35); roo(k); }),
  truck: made(g => { const k = group(g, [0, .95, 0]); k.scale.setScalar(3.1); van(k); }),
  thorn: made(g => { turned(add(g, new T.ConeGeometry(.022, .26, 5), CRUMB, [0, 0, .1], undefined, 1.4), Math.PI / 2); }),
};
