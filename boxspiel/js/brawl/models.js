// Waffen, Pfoten, Innereien und abgetrennte Teile im gemeinsamen Cartoon-Stil.
import { T, V, C, add, oval, rbox, tube, band, line, group, bake, starShape, profile } from '../art.js';
import { BOXERS } from '../roster.js';
import { makeHead, shoe, shorts } from '../boxers.js';
import { prop, photo } from '../props.js';
import { WEAPONS } from './weapons.js';
import { GUNS } from './grip.js';
import { newBuilders } from './arsenal-models.js';
import { larderBuilders } from './larder-models.js';

const sides = [-1, 1], TAU = Math.PI * 2;
const RED = 0xd3122f, DARK = 0x8d0c28, MEAT = 0xf0566a, BONE = 0xfff3d6;
const turned = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };

export function paw(parent, spec, side) {
  const g = group(parent);
  oval(g, spec.fur, [0, 0, 0], [.108, .1, .115], 2.6, 16);
  for (const k of [-1, 0, 1]) oval(g, spec.fur, [k * .062, .02 - Math.abs(k) * .012, .088], [.04, .05, .04], 1.6, 10);
  oval(g, spec.fur, [-side * .095, -.02, .03], [.042, .045, .06], 1.8, 10);
  turned(add(g, band(.1, .07, .016), spec.suit, [0, 0, -.1], undefined, 2), Math.PI / 2);
  g.name = side === 1 ? 'pawL' : 'pawR';
  return bake(g);
}

const outline = points => new T.Shape(points.map(p => new T.Vector2(...p)));
const builders = {
  ...newBuilders, ...larderBuilders,
  axe: g => { prop(g, 1).scale.setScalar(1.45); },
  machete: g => { prop(g, 0).scale.setScalar(1.45); },
  pizza: g => { prop(g, 3).scale.setScalar(1.45); },
  laser: g => { const p = prop(g, 2); p.rotation.y = Math.PI / 2; p.scale.setScalar(1.5); p.position.set(0, -.2, .18); },
  duck: g => { const p = prop(g, 4); p.rotation.y = Math.PI / 2; p.scale.setScalar(1.35); p.position.set(0, -.2, .2); },
  saw(g) {
    add(g, rbox(.24, .27, .42, .07), 0xff6a3d, [0, 0, .12]);
    add(g, rbox(.26, .1, .3, .04), C.ink, [0, -.12, .1], undefined, 1.5);
    line(g, [[0, .07, -.06], [0, .075, -.18], [0, -.09, -.18], [0, -.095, -.06]], .032, C.ink);
    line(g, [[-.1, -.09, .21], [-.18, -.05, .21], [-.18, .18, .21], [.18, .18, .21], [.18, -.05, .21], [.1, -.09, .21]], .029, C.ink);
    for (const k of sides) { add(g, starShape(5, .07), C.yellow, [k * .124, .02, .12], undefined, 0).rotation.y = k * Math.PI / 2; }
    turned(oval(g, C.steel, [.1, .13, -.03], [.05, .05, .09], 1.5, 12), 0, 0, 0);
    add(g, rbox(.045, .19, 1.02, .02), C.steel, [0, 0, .8], undefined, 2.4);
    add(g, rbox(.06, .09, .86, .02), 0xdfe8ff, [0, 0, .78], undefined, 0);
    for (let i = 0; i < 9; i++) for (const k of sides) turned(add(g, new T.ConeGeometry(.035, .075, 4), C.ink, [0, k * .12, .38 + i * .105], undefined, 0), k > 0 ? .5 : Math.PI - .5);
    for (let i = 0; i < 3; i++) turned(add(g, new T.ConeGeometry(.035, .075, 4), C.ink, [0, (i - 1) * .07, 1.33], undefined, 0), Math.PI / 2);
  },
  hammer(g) {
    add(g, band(.045, 1.15), 0x8a4f35, [0, .34, 0]);
    for (let i = 0; i < 4; i++) add(g, band(.055, .04, .01), C.red, [0, -.14 + i * .09, 0], undefined, 1.2);
    const head = group(g, [0, .98, 0]);
    turned(add(head, band(.2, .56, .05), C.steel, undefined, undefined, 3.2), 0, 0, Math.PI / 2);
    for (const k of sides) turned(add(head, band(.225, .1, .03), 0x5f6f9e, [k * .25, 0, 0], undefined, 2.4), 0, 0, Math.PI / 2);
    for (const k of sides) add(head, starShape(5, .11), C.yellow, [0, 0, k * .205], undefined, 0).rotation.y = k > 0 ? 0 : Math.PI;
  },
  hook(g) {
    add(g, band(.05, .34), 0x5b3a78, [0, .02, 0]);
    for (const k of sides) add(g, band(.062, .035, .01), C.yellow, [0, .02 + k * .13, 0], undefined, 1.4);
    for (let i = 0; i < 6; i++) turned(add(g, new T.TorusGeometry(.04, .014, 6, 12), C.steel, [0, .22 + i * .075, 0], undefined, 1.2), 0, i % 2 ? Math.PI / 2 : 0);
    line(g, [[0, .66, 0], [0, .82, .02], [0, 1.0, .1], [0, 1.08, .26], [0, .98, .4], [0, .84, .4]], .042, C.steel, 2.4);
    turned(add(g, new T.ConeGeometry(.05, .18, 8), 0xf2f6ff, [0, .74, .385], undefined, 2), Math.PI);
    oval(g, RED, [0, .78, .385], [.03, .06, .03], 0, 8);
  },
  flame(g) {
    turned(add(g, band(.15, .52, .07), C.red, [0, -.02, -.06]), Math.PI / 2);
    turned(add(g, band(.155, .07, .02), C.yellow, [0, -.02, -.06], undefined, 1.6), Math.PI / 2);
    turned(add(g, band(.055, .62), C.steel, [0, .04, .5]), Math.PI / 2);
    turned(add(g, tube(.13, .2, .06, 16), C.ink, [0, .04, .86]), Math.PI / 2);
    add(g, rbox(.07, .2, .09, .03), C.ink, [0, -.16, .28]);
    add(g, rbox(.08, .18, .11, .03), C.ink, [0, -.22, -.09]);
    line(g, [[.1, -.05, -.2], [.2, -.15, .05], [.09, -.02, .3]], .02, 0x3f3d66);
    for (const k of sides) add(g, starShape(6, .075, .4), C.yellow, [k * .151, 0, -.06], undefined, 0).rotation.y = k * Math.PI / 2;
  },
  wood(g) {
    add(g, band(.046, 1.1), 0xc77b42, [0, .31, 0], undefined, 2.4);
    add(g, band(.055, .48), 0x753b33, [0, .03, 0], undefined, 1.7);
    for (let i = 0; i < 6; i++) turned(add(g, band(.058, .055, .01), 0xe94b44, [0, -.156 + i * .074, 0], undefined, 1), 0, 0, -.15);
    for (const y of [-.21, .268, .637, .854]) add(g, band(.064, .04, .01), C.yellow, [0, y, 0], undefined, 1.5);
    const head = group(g, [0, .74, 0]), blade = outline([[-.1, -.07], [.12, -.09], [.33, -.21], [.37, 0], [.33, .2], [.12, .09], [-.1, .08]]);
    add(head, new T.ExtrudeGeometry(blade, { depth: .05, bevelSize: .012, bevelThickness: .018, bevelSegments: 2 }), 0x8f9bbd, [0, 0, -.025], undefined, 2.4);
    const edge = outline([[.24, -.15], [.335, -.205], [.375, 0], [.335, .195], [.24, .14], [.275, 0]]);
    for (const k of sides) add(head, new T.ExtrudeGeometry(edge, { depth: .004, bevelEnabled: false }), 0xe8f0ff, [0, 0, k * .046 - .002], undefined, 0);
    for (const k of sides) {
      oval(head, 0x59648d, [0, 0, k * .048], [.041, .041, .016], 1.1, 12);
      oval(head, C.yellow, [0, 0, k * .057], [.023, .023, .014], 0, 12);
    }
  },
  pistol(g) {
    add(g, rbox(.1, .13, .52, .025), 0x7f8bb0, [0, .07, .2]); add(g, rbox(.085, .05, .5, .02), C.ink, [0, .005, .19], undefined, 1.4);
    turned(add(g, rbox(.085, .28, .13, .03), 0x8a4f35, [0, -.1, -.01]), .22);
    turned(add(g, new T.TorusGeometry(.055, .014, 6, 14), C.ink, [0, -.04, .12], undefined, 1), 0, Math.PI / 2);
    turned(add(g, band(.035, .05), C.ink, [0, .08, .47], undefined, 0), Math.PI / 2);
    for (let i = 0; i < 4; i++) add(g, rbox(.104, .09, .014, .004), C.ink, [0, .08, -.02 + i * .032], undefined, 0);
    add(g, rbox(.02, .035, .03, .006), C.yellow, [0, .15, .42], undefined, 1);
  },
  shield(g) {
    const body = group(g, [0, 0, .185]), ring = (r, h, c, w) => turned(add(body, band(r, h, .03), c, undefined, undefined, w), Math.PI / 2);
    ring(.46, .07, 0x8f9bbd, 3); ring(.39, .09, 0x3b7bea, 1.4); ring(.23, .11, C.white, 1.2);
    add(body, starShape(5, .17), C.red, [0, 0, .062], undefined, 0);
    add(body, starShape(5, .15), C.yellow, [0, 0, -.062], undefined, 0).rotation.y = Math.PI;
    for (let i = 0; i < 8; i++) oval(body, C.yellow, [Math.sin(i * TAU / 8) * .425, Math.cos(i * TAU / 8) * .425, .035], [.026, .026, .02], 1.2, 8);
    line(g, [[0, -.145, .15], [0, -.13, .012], [0, .13, .012], [0, .145, .15]], .028, 0x8a4f35, 1.5);
  },
  pan(g) {
    add(g, band(.04, .4), 0x3a3f58, [0, .04, 0]); oval(g, C.yellow, [0, -.17, 0], [.035, .035, .035], 1.4, 10); add(g, rbox(.07, .24, .035, .012), 0x6d7391, [0, .34, 0]);
    const disc = group(g, [0, .68, 0]);
    turned(add(disc, band(.285, .085, .03), 0x565c7c, undefined, undefined, 3), Math.PI / 2);
    for (const k of sides) turned(add(disc, band(.235, .012, .004), k > 0 ? 0x3a3f58 : 0x6d7391, [0, 0, k * .044], undefined, 0), Math.PI / 2);
    add(disc, starShape(5, .135), C.yellow, [0, 0, -.053], undefined, 0).rotation.y = Math.PI;
    oval(disc, C.white, [.02, 0, .055], [.14, .12, .016], 1.3, 14); oval(disc, C.white, [-.08, .07, .055], [.07, .06, .014], 0, 12); oval(disc, 0xffb627, [.03, .01, .07], [.055, .055, .03], 1.2, 12);
  },
  nailer(g) {
    add(g, rbox(.17, .2, .42, .05), 0xffd23f, [0, .05, .12]); turned(add(g, rbox(.1, .26, .12, .03), C.ink, [0, -.14, .02], undefined, 2), .15);
    turned(add(g, band(.085, .2), 0x7f8bb0, [0, .05, .4]), Math.PI / 2); turned(add(g, band(.035, .3), C.steel, [0, .05, .6]), Math.PI / 2);
    add(g, rbox(.07, .32, .12, .02), 0xe2543b, [0, -.16, .3]);
    for (let i = 0; i < 5; i++) add(g, rbox(.08, .012, .1, .004), C.steel, [0, -.28 + i * .05, .3], undefined, 0);
    for (const k of sides) add(g, starShape(4, .06, .35), C.ink, [k * .087, .06, .1], undefined, 0).rotation.y = k * Math.PI / 2;
  },
  bees(g) {
    const hive = group(g, [0, .09, .22]);
    [[.13, -.17], [.19, -.085], [.215, 0], [.18, .09], [.12, .17]].forEach(([r, z], i) => oval(hive, i % 2 ? 0xe8951c : 0xffb938, [0, 0, z], [r, r, .075], 2.2, 16));
    turned(add(hive, band(.07, .05), C.ink, [0, 0, .235], undefined, 1), Math.PI / 2);
    add(g, rbox(.08, .26, .1, .03), 0x8a4f35, [0, -.14, 0]);
    for (const [x, y, z] of [[.19, .27, .28], [-.24, .18, .14], [.06, .33, .08]]) bug(g, x, y, z, .5);
  },
  guitar(g) {
    const body = outline([[-.3, -.26], [-.09, -.12], [.09, -.12], [.3, -.3], [.2, .02], [.26, .27], [.06, .16], [-.06, .16], [-.22, .34], [-.2, .02]]), b = group(g, [0, 0, .08]);
    b.rotation.x = Math.PI / 2; b.scale.setScalar(.95);
    add(b, new T.ExtrudeGeometry(body, { depth: .07, bevelSize: .014, bevelThickness: .014, bevelSegments: 2 }), 0xff3d8b, [0, 0, -.035], undefined, 2.6);
    add(b, starShape(5, .1), C.yellow, [0, -.04, -.052], undefined, 0).rotation.y = Math.PI;
    add(g, rbox(.07, .045, .72, .014), 0x3a2748, [0, .055, .56]); add(g, rbox(.13, .05, .17, .02), C.ink, [0, .055, .97]);
    for (let i = 0; i < 7; i++) add(g, rbox(.072, .012, .012, .003), C.steel, [0, .078, .3 + i * .09], undefined, 0);
    for (const k of sides) for (const z of [.92, .98, 1.04]) oval(g, C.yellow, [k * .085, .055, z], [.022, .022, .022], 1, 8);
    for (const k of [-.02, 0, .02]) line(g, [[k, .085, 0], [k, .085, .95]], .004, C.white);
  },
  tesla(g) {
    turned(add(g, band(.05, .62), 0x54335b, [0, 0, .12]), Math.PI / 2);
    for (let i = 0; i < 5; i++) add(g, new T.TorusGeometry(.085 - i * .008, .024, 8, 18), i % 2 ? 0xe0883a : 0xffb45e, [0, 0, .28 + i * .06], undefined, 1.6);
    oval(g, 0xd8f4ff, [0, 0, .74], [.07, .07, .07], 1.6, 14); oval(g, 0x7ab8ff, [0, 0, -.22], [.075, .075, .075], 2, 12);
    for (const k of sides) { line(g, [[0, 0, .55], [k * .13, 0, .6], [k * .15, 0, .75], [k * .11, 0, .98]], .028, 0xbfd0ff, 2.2); oval(g, C.yellow, [k * .11, 0, 1], [.035, .035, .035], 1.4, 10); }
  },
  gnome(g) {
    turned(add(g, band(.15, .62, .03), 0x4f9d56, [0, .05, .32]), Math.PI / 2);
    for (const z of [.06, .58]) turned(add(g, band(.17, .06, .02), C.yellow, [0, .05, z], undefined, 1.8), Math.PI / 2);
    add(g, rbox(.09, .24, .11, .03), 0x8a4f35, [0, -.16, .08]); dwarf(group(g, [0, .06, .64]), .72);
  },
  lance(g) {
    turned(add(g, band(.045, .42), 0x8d5bd1, [0, 0, -.06]), Math.PI / 2); turned(add(g, tube(.06, .16, .2, 20), C.white, [0, 0, .22]), Math.PI / 2);
    turned(add(g, new T.ConeGeometry(.095, 1.15, 14), 0xfff0c4, [0, 0, .87]), Math.PI / 2);
    line(g, Array.from({ length: 40 }, (_, i) => { const t = i / 39, r = .098 * (1 - t * .96); return [Math.sin(t * 26) * r, Math.cos(t * 26) * r, .32 + t * 1.08]; }), .014, 0xff81ad);
    [0xff4d5e, 0xffb22e, 0xffe94a, 0x5fd35f, 0x4aa8ff, 0xc063ff].forEach((c, i) => line(g, [[.06, .05, -.16], [.05 + i * .012, .16 + i * .014, -.24], [.02, .1 + i * .03, -.42 - i * .02]], .022, c, 1.2));
  },
  bone(g) {
    for (const [x, y] of [[-.07, 0], [.07, 0], [0, .11]]) {
      turned(add(g, band(.045, .78), BONE, [x, y, .46]), Math.PI / 2);
      for (const k of sides) oval(g, BONE, [x + k * .035, y, .87], [.05, .05, .05], 1.8, 10);
    }
    const skull = group(g, [0, .06, .05]);
    oval(skull, BONE, [0, 0, 0], [.18, .17, .19], 2.8, 18);
    for (const k of sides) oval(skull, C.ink, [k * .12, .03, .115], [.045, .055, .04], 0, 10);
    add(g, rbox(.08, .23, .1, .03), 0x8a4f35, [0, -.15, -.02]);
    add(g, rbox(.24, .07, .07, .02), RED, [0, .04, .34], undefined, 1.6);
  },
};
// Zwerg und Biene schauen nach +z
function dwarf(g, s = 1) {
  const m = group(g); m.scale.setScalar(s);
  turned(add(m, new T.ConeGeometry(.15, .36, 14), C.red, [0, .3, 0]), -.12);
  oval(m, 0xffc9a3, [0, .1, .02], [.13, .12, .12], 2, 14); oval(m, 0xff9d86, [0, .09, .15], [.035, .03, .03], 1.2, 10); oval(m, C.white, [0, -.02, .09], [.12, .13, .07], 1.8, 12); oval(m, 0x3b7bea, [0, -.14, 0], [.15, .16, .13], 2.2, 14);
  for (const k of sides) { oval(m, C.ink, [k * .05, .13, .125], [.016, .022, .012], 0, 8); oval(m, C.ink, [k * .07, -.28, .04], [.06, .045, .09], 1.2, 10); }
}
function bug(g, x = 0, y = 0, z = 0, s = 1) {
  const m = group(g, [x, y, z]); m.scale.setScalar(s);
  oval(m, C.yellow, [0, 0, 0], [.07, .065, .1], 2, 10);
  for (const q of [-.03, .03]) oval(m, C.ink, [0, 0, q], [.073, .068, .014], 0, 10);
  for (const k of sides) { oval(m, C.white, [k * .075, .07, -.01], [.065, .012, .04], 1.2, 8); oval(m, C.ink, [k * .03, .025, .09], [.016, .02, .012], 0, 6); }
}
// Geschosse, die keine Waffe sind
export const ammo = {
  gnome(p) { const g = group(p); dwarf(g); return bake(g); },
  bee(p) { const g = group(p); bug(g, 0, 0, 0, 1.5); return bake(g); },
  nail(p) {
    const g = group(p); turned(add(g, band(.022, .38), C.steel, undefined, undefined, 1.6), Math.PI / 2); turned(add(g, band(.055, .025, .006), C.steel, [0, 0, -.19], undefined, 1.4), Math.PI / 2);
    turned(add(g, new T.ConeGeometry(.024, .08, 6), 0xe8f0ff, [0, 0, .22], undefined, 1.2), Math.PI / 2); return bake(g);
  },
  note(p) {
    const g = group(p); for (const k of sides) { oval(g, 0xff3d8b, [k * .2, -.2, 0], [.13, .1, .07], 2.4, 12); add(g, band(.028, .48), 0xff3d8b, [k * .2 + .1, .03, 0], undefined, 1.8); }
    add(g, rbox(.46, .1, .06, .02), 0xff3d8b, [.1, .27, 0]); return bake(g);
  },
  egg(p) { const g = group(p); oval(g, C.white, [0, 0, 0], [.3, .06, .25], 2.4, 14); oval(g, C.white, [.17, 0, .12], [.14, .045, .13], 0, 12); oval(g, 0xffb627, [0, .06, 0], [.11, .08, .11], 1.8, 12); return bake(g); },
  orb(p) { const g = group(p); oval(g, 0xd8f4ff, [0, 0, 0], [.32, .32, .32], 2, 16); for (let i = 0; i < 3; i++) turned(add(g, new T.TorusGeometry(.48, .03, 6, 24), 0x7ab8ff, undefined, undefined, 1.2), i * 1.05, i * .8); return bake(g); },
};
const templates = new Map();
export function weapon(parent, id) {
  const key = 'weapon' + id;
  if (!templates.has(key)) { const root = new T.Group(); builders[WEAPONS[id].id](group(root)); templates.set(key, Object.assign(bake(root), { name: WEAPONS[id].id })); }
  const copy = templates.get(key).clone(); parent.add(copy); return copy;
}

export function weaponImage(renderer, id) {
  return photo(renderer, 'w' + id, scene => {
    const w = weapon(scene, id), gun = GUNS.has(WEAPONS[id].id);
    const turn = group(scene); turn.add(w);
    if (gun) w.rotation.set(-.35, -1.15, 0); else w.rotation.set(.1, .5, -.62);
    const box = new T.Box3().setFromObject(turn), s = box.getSize(V()), mid = box.getCenter(V()), k = .9 / Math.max(s.x, s.y);
    turn.scale.setScalar(k); turn.position.copy(mid).multiplyScalar(-k);
  });
}

// --- Innereien ---
const chunk = (g, color, xyz, size, w = 2, seg = 12) => oval(g, color, xyz, size, w, seg);
const ORGANS = {
  heart(g) {
    for (const k of sides) chunk(g, RED, [k * .045, .04, 0], [.075, .08, .065]);
    chunk(g, RED, [0, -.035, 0], [.08, .1, .06]);
    line(g, [[.02, .09, 0], [.03, .17, .01], [.09, .2, 0]], .022, 0x5a86e0, 1.4);
    line(g, [[-.03, .09, 0], [-.05, .17, 0]], .024, MEAT, 1.4);
    chunk(g, 0xff8f9c, [-.055, .06, .055], [.02, .028, .012], 0, 8);
  },
  brain(g) {
    for (const k of sides) {
      chunk(g, 0xff9fb4, [k * .055, 0, 0], [.07, .085, .115]);
      for (let i = 0; i < 4; i++) line(g, [[k * .03, .075 - i * .02, -.08 + i * .05], [k * .09, .05 - i * .01, -.06 + i * .05], [k * .12, 0, -.04 + i * .045]], .012, 0xd9607f);
    }
    chunk(g, 0xe87c96, [0, -.07, -.06], [.05, .05, .05], 1.5);
  },
  liver(g) { chunk(g, 0x7d1f2e, [0, 0, 0], [.17, .07, .1]); chunk(g, 0x7d1f2e, [.1, .02, 0], [.09, .075, .08]); chunk(g, 0x67a83c, [-.02, -.05, .07], [.035, .04, .03], 1.3); chunk(g, 0xb54a58, [.06, .06, .05], [.04, .012, .02], 0, 8); },
  stomach(g) { chunk(g, 0xf28f8a, [0, 0, 0], [.11, .13, .08]); line(g, [[.03, .1, 0], [.07, .17, 0], [.05, .23, 0]], .03, 0xf28f8a, 1.7); line(g, [[-.07, -.08, 0], [-.15, -.09, 0], [-.19, -.03, 0]], .028, 0xe57672, 1.7); },
  lung(g) { chunk(g, 0xf7a3b0, [0, 0, 0], [.08, .16, .07]); chunk(g, 0xf7a3b0, [.03, -.07, 0], [.08, .09, .07]); line(g, [[-.05, .08, 0], [-.11, .15, 0]], .022, 0xffd7dc, 1.4); },
  kidney(g) { chunk(g, 0xa62b3d, [0, .035, 0], [.055, .055, .04]); chunk(g, 0xa62b3d, [0, -.035, 0], [.055, .055, .04]); line(g, [[-.03, 0, 0], [-.09, -.03, 0]], .012, C.yellow, 1); },
  guts(g) { line(g, Array.from({ length: 15 }, (_, i) => [Math.sin(i * 1.75) * .15, Math.cos(i * 1.3) * .05, i * .052 - .36]), .043, 0xf59aa4, 2); },
  gutsLong(g) { line(g, Array.from({ length: 22 }, (_, i) => [Math.sin(i * .9) * (.1 + i * .007), Math.cos(i * 2.1) * .03, i * .075 - .8]), .038, 0xef8794, 2); },
  ribs(g) {
    add(g, band(.028, .42), BONE, [0, 0, -.1], undefined, 1.6);
    for (let i = 0; i < 4; i++) for (const k of sides) line(g, [[0, .15 - i * .095, -.1], [k * .15, .14 - i * .095, -.04], [k * .16, .12 - i * .095, .08], [k * .05, .1 - i * .095, .14]], .017, BONE, 1.5);
  },
  bone(g) { turned(add(g, band(.028, .3), BONE, undefined, undefined, 1.8), 0, 0, Math.PI / 2); for (const x of sides) for (const y of sides) chunk(g, BONE, [x * .16, y * .026, 0], [.037, .037, .035], 1.5, 10); },
  meat(g) { chunk(g, RED, [0, 0, 0], [.09, .06, .08]); chunk(g, MEAT, [.04, .025, .03], [.05, .04, .045], 1.3, 10); chunk(g, BONE, [-.06, .02, 0], [.045, .018, .018], 1, 8); },
  eyeball(g) { chunk(g, C.white, [0, 0, 0], [.085, .085, .085]); chunk(g, C.ink, [0, 0, .06], [.042, .045, .032], 0, 10); line(g, [[0, 0, -.07], [.03, -.03, -.14], [0, -.02, -.22]], .014, RED, 1); },
  skull(g) {
    chunk(g, BONE, [0, .04, 0], [.2, .19, .21], 2.6, 18); add(g, rbox(.2, .1, .15, .03), BONE, [0, -.13, .08], undefined, 2);
    for (const k of sides) chunk(g, C.ink, [k * .08, .04, .165], [.055, .065, .04], 0, 12);
    for (let i = -1; i <= 1; i++) add(g, rbox(.012, .07, .02, .005), C.ink, [i * .05, -.13, .155], undefined, 0);
  },
};
export const INNARDS = ['heart', 'brain', 'liver', 'stomach', 'lung', 'lung', 'kidney', 'kidney', 'guts', 'gutsLong', 'ribs', 'meat', 'meat', 'meat', 'bone'];
const gore = (g, xyz, r, rot) => { const c = group(g, xyz); turned(c, ...rot); turned(add(c, band(r, .05, .02), DARK, undefined, undefined, 2), Math.PI / 2); chunk(c, RED, [0, 0, .02], [r * .85, r * .8, .03], 0, 14); chunk(c, BONE, [0, 0, .045], [r * .3, r * .3, .035], 1, 10); };

// Teile eines bestimmten Kämpfers, alle um ihren Schwerpunkt gebaut
const BODY = {
  arm(g, spec) { oval(g, spec.fur, [0, 0, -.14], [.1, .095, .27], 2.4, 16); paw(g, spec, 1).position.z = .16; gore(g, [0, 0, -.38], .085, [0, Math.PI, 0]); },
  leg(g, spec) { add(g, band(.08, .34, .02), spec.fur, [0, .12, 0]); add(g, band(.088, .13), C.white, [0, .05, 0]); shoe(g, spec, 1).position.y = -.22; gore(g, [0, .29, 0], .082, [-Math.PI / 2, 0, 0]); },
  upper(g, spec) {
    const torso = profile([[0, -.2], [.25, -.2], [.262, -.1], [.28, .0], [.32, .12], [.308, .22], [.218, .32], [0, .36]]);
    add(g, torso, spec.fur, undefined, [1, 1, .773], 3);
    const cut = group(g, [0, -.2, 0]); cut.scale.z = .773; gore(cut, [0, 0, 0], .25, [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 3; i++) for (const k of sides) line(g, [[k * .05, -.2, .02], [k * (.1 + i * .05), -.29, .04 - i * .05], [k * (.07 + i * .06), -.36, .02 - i * .06]], .03, i % 2 ? MEAT : 0xf59aa4, 1.8);
    add(g, band(.035, .2), BONE, [0, -.3, -.08], undefined, 1.8);
  },
  lower(g, spec) {
    const s = group(g, [0, -.72, 0]); shorts(s, spec);
    const cut = group(g, [0, .19, 0]); cut.scale.z = .8; gore(cut, [0, 0, 0], .255, [-Math.PI / 2, 0, 0]);
    add(g, band(.035, .16), BONE, [0, .28, -.06], undefined, 1.8);
  },
  head(g, spec, id) {
    const h = makeHead(g, id, spec);
    h.pivot.position.set(0, 0, 0); h.smile.parent.remove(h.smile);
    for (const e of h.eyes) e.eyeball.parent.remove(e.eyeball);
    gore(g, [0, id === 3 ? -.22 : -.29, 0], .13, [Math.PI / 2, 0, 0]);
  },
};
export function part(kind, skin = -1) {
  const key = kind + skin;
  if (!templates.has(key)) {
    const g = new T.Group();
    if (ORGANS[kind]) ORGANS[kind](g); else BODY[kind](g, BOXERS[skin], skin);
    templates.set(key, bake(g));
  }
  return templates.get(key).clone();
}

// Baut pro Aufruf ein Teil auf Vorrat, damit der erste Tod nicht ruckelt
const stock = [...WEAPONS.keys()].map(i => () => weapon(new T.Group(), i));
for (const k of Object.keys(ORGANS)) stock.push(() => part(k));
for (const k of Object.keys(BODY)) BOXERS.forEach((_, i) => stock.push(() => part(k, i)));
export const prepare = () => stock.pop()?.();

// Roter Stumpf an einem lebenden Kämpfer
export function stump(parent, r) {
  const g = group(parent);
  chunk(g, DARK, [0, 0, 0], [r, r, r * .6], 2.2);
  chunk(g, RED, [0, 0, r * .3], [r * .85, r * .85, r * .45], 0);
  chunk(g, BONE, [0, 0, r * .75], [r * .3, r * .3, r * .3], 1, 10);
  return bake(g);
}

export function crown(parent) {
  const g = group(parent);
  add(g, band(.25, .14), C.yellow);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU, x = Math.sin(a) * .21, z = Math.cos(a) * .21;
    add(g, new T.ConeGeometry(.085, .2, 6), C.yellow, [x, .15, z], undefined, 2);
    oval(g, RED, [x, .27, z], [.04, .04, .04], 1.5, 10);
    oval(g, C.teal, [Math.sin(a + .5) * .245, 0, Math.cos(a + .5) * .245], [.03, .03, .03], 1, 8);
  }
  return bake(g);
}
export function meteor(parent) {
  const g = group(parent);
  oval(g, 0x5b3340, [0, 0, 0], [.62, .55, .6], 3, 14);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, y = Math.sin(i * 1.7) * .4; oval(g, i % 2 ? 0xff7a2e : 0x41242f, [Math.sin(a) * .48, y, Math.cos(a) * .48], [.17, .15, .17], 1.5, 8); }
  return bake(g);
}
export function sawblade(parent) {
  const g = group(parent);
  const s = new T.Shape(), n = 18;
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, b = (i + .72) / n * TAU;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * .92, Math.sin(a) * .92); s.lineTo(Math.cos(b) * 1.2, Math.sin(b) * 1.2);
  }
  add(g, new T.ExtrudeGeometry(s, { depth: .05, bevelEnabled: false }), C.steel, [0, 0, -.025], undefined, 2.6);
  for (const k of sides) {
    turned(add(g, band(.3, .05, .01), C.red, [0, 0, k * .035], undefined, 1.8), Math.PI / 2);
    chunk(g, RED, [.5, .45, k * .03], [.22, .13, .012], 0, 10);
    chunk(g, RED, [-.55, .2, k * .03], [.1, .2, .012], 0, 10);
  }
  return bake(g);
}
export function boneShot(parent) { const g = group(parent); ORGANS.bone(g); return bake(g); }
export function giantDuck(parent) { const g = group(parent); const d = prop(g, 4); d.scale.setScalar(7); d.position.y = -.5; return g; }

// Ein Zuschauer als eine Geometrie. Weiß wird später je Instanz eingefärbt.
export function fanGeometry(kind) {
  const low = new T.SphereGeometry(1, 7, 5), g = new T.Group(), bit = (c, p, s) => add(g, low, c, p, s, 0), shirt = 0xffffff, skin = 0xfefefe;
  bit(shirt, [0, .22, 0], [.27, .3, .21]);
  bit(skin, [0, .64, 0], [.24, .24, .22]);
  for (const k of sides) {
    bit(C.ink, [k * .085, .67, .19], [.03, .05, .03]);
    bit(skin, kind === 2 ? [k * .12, .95, 0] : [k * .19, .84, 0], kind === 2 ? [.06, .17, .05] : [.09, .09, .06]);
    bit(skin, [k * .33, kind === 1 ? .75 : .42, .1], [.08, .1, .08]);
    if (kind === 1) bit(skin, [k * .31, .55, .06], [.055, .18, .055]);
  }
  bit(kind ? 0x6b1f3c : C.ink, [0, .55, .2], kind ? [.07, .06, .03] : [.05, .025, .03]);
  return bake(g).children[0].geometry;
}
