// Modelle der zweiten Waffenlieferung. Hiebwaffen zeigen nach +y, alles andere nach +z. Handpunkte stehen in grip.js.
import { T, C, add, oval, rbox, tube, band, line, group, bake, starShape } from '../art.js';

const sides = [-1, 1];
const turned = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };
const outline = points => new T.Shape(points.map(p => new T.Vector2(...p)));
const WOOD = 0xc98243, RUBBER = 0xf2374a, SHARK = 0x579beb, CLOTH = 0xd79b61, STONE = 0xd9d6ec, CRATER = 0xb4afd0;

function cup(g, z = 0) {
  turned(add(g, band(.079, .075, .012), 0x9e2934, [0, 0, z - .01], undefined, 1.6), Math.PI / 2);
  turned(add(g, tube(.07, .2, .13, 20), RUBBER, [0, 0, z + .06]), -Math.PI / 2);
  add(g, new T.TorusGeometry(.133, .035, 8, 24), 0xff6056, [0, 0, z + .16], undefined, 2);
  turned(add(g, band(.12, .02, .005), 0x8d2135, [0, 0, z + .15], undefined, 0), Math.PI / 2);
  add(g, new T.TorusGeometry(.063, .011, 6, 16), RUBBER, [0, 0, z + .162], undefined, 0);
  line(g, [[-.043, .118, z + .19], [0, .126, z + .195], [.036, .12, z + .19]], .009, C.cream);
}
function bird(g) { // Kopf nach +y
  oval(g, C.white, [0, .34, -.02], [.2, .27, .18], 2.6, 18); oval(g, 0xe4dfcf, [0, .16, -.1], [.12, .15, .08], 1.6, 12);
  for (const k of sides) { oval(g, 0xf3efe2, [k * .18, .33, -.04], [.06, .2, .13], 1.8, 12); line(g, [[k * .06, .1, 0], [k * .05, -.12, .01]], .022, 0xff9a2e, 1.4); oval(g, 0xff9a2e, [k * .07, -.16, .05], [.06, .025, .09], 1.4, 10); }
  line(g, [[0, .52, .03], [.02, .7, .1], [-.02, .88, .05], [0, 1.02, .06]], .062, C.white, 2.4);
  // Kleine Fliege am langen Hals
  add(g, band(.082, .055), C.red, [.014, .66, .084], undefined, 1.5);
  for (const k of sides) turned(oval(g, C.red, [k * .055, .655, .159], [.065, .038, .034], 1.3, 10), 0, 0, k * .33);
  oval(g, C.yellow, [.008, .655, .188], [.028, .03, .02], 1, 10);
  oval(g, C.white, [0, 1.06, .08], [.1, .1, .12], 2.2, 14);
  turned(add(g, new T.ConeGeometry(.06, .22, 10), 0xff9a2e, [0, 1.15, .15], [1, 1, .6], 2), .55); turned(add(g, new T.ConeGeometry(.045, .16, 10), 0xe87d1a, [0, 1.07, .22], [1, 1, .6], 1.6), 1.25);
  for (const k of sides) { oval(g, C.ink, [k * .075, 1.09, .13], [.024, .03, .022], 0, 8); turned(add(g, rbox(.07, .02, .03, .006), C.ink, [k * .065, 1.13, .15], undefined, 0), 0, 0, k * .5); }
}
function fish(g) { // Maul nach +z
  oval(g, SHARK, [0, .02, .3], [.2, .2, .46], 2.8, 20); oval(g, 0xf1f6ff, [0, -.06, .34], [.165, .14, .4], 0, 16);
  turned(add(g, new T.ConeGeometry(.12, .3, 4), SHARK, [0, .26, .24], [.35, 1, 1], 2.2), -.45);
  for (const k of sides) {
    turned(add(g, new T.ConeGeometry(.1, .3, 4), SHARK, [k * .23, -.06, .34], [.4, 1, 1], 2), 0, 0, k * 2); oval(g, C.ink, [k * .165, .08, .58], [.025, .035, .035], 0, 8);
    oval(g, C.white, [k * .185, .094, .591], [.007, .01, .011], 0, 8);
    turned(oval(g, C.ink, [k * .148, .124, .56], [.011, .014, .064], 0, 10), .4);
    for (let i = 0; i < 3; i++) turned(oval(g, [0x2b64c4, 0x3477d8, 0x418ce4][i], [k * .194, .014, .436 - i * .045], [.008, .047, .011], 0, 8), .29);
  }
  turned(add(g, new T.ConeGeometry(.1, .32, 4), SHARK, [0, .13, -.2], [.35, 1, 1], 2), -.8); turned(add(g, new T.ConeGeometry(.08, .22, 4), SHARK, [0, -.07, -.18], [.35, 1, 1], 2), Math.PI + .8);
  const mouth = group(g, [0, -.045, .68]); oval(mouth, 0x8d0c28, [0, 0, 0], [.14, .075, .08], 2, 14);
  for (let i = 0; i < 6; i++) for (const k of sides) turned(add(mouth, new T.ConeGeometry(.02, .055, 4), C.white, [-.1 + i * .04, k * .04, .06 - Math.abs(i - 2.5) * .012], undefined, 0), k > 0 ? Math.PI : 0);
}
function luna(g, r) {
  oval(g, STONE, [0, 0, 0], [r, r, r], 3, 24);
  for (const [a, b, s] of [[.75, .55, .24], [1.5, -.3, .2], [2.6, .6, .24], [3.6, -.5, .3], [4.7, .25, .2], [5.6, -.6, .22], [.9, -.8, .16]]) {
    const x = Math.sin(a) * Math.cos(b), y = Math.sin(b), z = Math.cos(a) * Math.cos(b);
    oval(g, CRATER, [x * r * .95, y * r * .95, z * r * .95], [r * s, r * s, r * .09], 0, 14).quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(x, y, z));
  }
  for (const k of sides) {
    oval(g, C.ink, [k * r * .28, r * .12, r * .935], [r * .085, r * .135, r * .055], 0, 12);
    oval(g, C.white, [k * r * .28, r * .164, r * .984], [r * .036, r * .04, r * .012], 0, 8);
    turned(oval(g, 0xff929f, [k * r * .46, -r * .128, r * .867], [r * .124, r * .06, r * .04], 0, 12), 0, k * .5);
  }
  line(g, [[-r * .3, -r * .22, r * .95], [0, -r * .36, r * .95], [r * .3, -r * .22, r * .95]], r * .035, C.ink);
}
function alley(g, r) {
  oval(g, 0x4f62dc, [0, 0, 0], [r, r, r], 3, 28);
  // Die Grifflöcher liegen tangential auf der Kugel. Für die Embleme
  // schwenkt jede Fläche zur Normalen ihres eigenen Mittelpunkts.
  const badge = (x, y, sign) => {
    const z = sign * Math.sqrt(1 - x * x - y * y);
    const face = group(g, [x * r, y * r, z * r]);
    face.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(x, y, z));
    face.scale.setScalar(r);
    return face;
  };
  for (const [x, y] of [[-.205, .55], [.205, .55], [0, .16]]) {
    const hole = badge(x, y, -1);
    oval(hole, 0x8ba9ff, [0, -.018, -.01], [.147, .164, .022], 0, 12);
    oval(hole, C.ink, [0, 0, 0], [.14, .14, .022], 0, 12);
  }
  for (const k of sides) {
    const emblem = badge(k * .76, -.17, 1);
    add(emblem, starShape(5, .41), C.yellow, [0, 0, .003], undefined, 0);
    add(emblem, starShape(5, .215), C.coral, [0, 0, .008], undefined, 0);
    add(badge(k * .53, .44, 1), starShape(4, .15, .33), C.white, [0, 0, .003], undefined, 0);
  }
  turned(oval(badge(.53, .42, -1), 0xb4d6ff, [0, 0, -.012], [.078, .19, .026], 0, 12), 0, 0, .61);
}
function clip(parent, s = 1) {
  const g = group(parent); g.scale.setScalar(s);
  add(g, rbox(.3, .04, .04, .01), C.steel, [0, 0, -.08], undefined, 2); for (const k of sides) add(g, rbox(.04, .04, .24, .01), 0xe8f0ff, [k * .13, 0, .04], undefined, 2);
}

export const newBuilders = {
  plunger(g) {
    turned(add(g, band(.035, 1.0), WOOD, [0, 0, .32]), Math.PI / 2); oval(g, C.yellow, [0, 0, -.19], [.05, .05, .05], 1.6, 10);
    turned(add(g, band(.046, .38), 0x304477, [0, 0, .017], undefined, 1.7), Math.PI / 2);
    for (let i = 0; i < 6; i++) turned(add(g, band(.049, .042, .008), i === 5 ? C.yellow : C.teal, [0, 0, -.14 + .063 * i], undefined, 0), Math.PI / 2 + .18);
    for (const z of [.636, .71]) turned(add(g, band(.046, .035, .008), C.yellow, [0, 0, z], undefined, 1.2), Math.PI / 2);
    cup(g, .8);
  },
  stapler(g) {
    add(g, rbox(.14, .05, .84, .02), C.ink, [0, -.07, .24], undefined, 2); add(g, rbox(.1, .05, .7, .015), C.steel, [0, .005, .28], undefined, 1.6);
    turned(add(g, rbox(.16, .13, .8, .05), 0xff5f6d, [0, .1, .24]), -.07); turned(add(g, rbox(.12, .03, .5, .01), 0xffc1c6, [0, .165, .26], undefined, 0), -.07);
    turned(add(g, band(.07, .18), 0x7f8bb0, [0, .03, -.13], undefined, 1.8), 0, 0, Math.PI / 2); clip(group(g, [0, .03, .7]), .42);
    for (const k of sides) {
      oval(g, C.yellow, [k * .093, .03, -.13], [.009, .04, .04], 1.2, 12);
      oval(g, C.white, [k * .079, .135, .52], [.015, .051, .049], 1.35, 12);
      oval(g, C.ink, [k * .092, .132, .536], [.009, .029, .025], 0, 10);
      for (let i = 0; i < 3; i++) turned(add(g, rbox(.009, .073, .025, .003), 0xbb2542, [k * .08, .103, -.036 + .047 * i], undefined, 0), .3);
      add(g, starShape(4, .051, .39), C.cream, [k * .082, .117, .326], undefined, 0).rotation.y = k * Math.PI / 2;
    }
  },
  goose: bird,
  mower(g) {
    turned(add(g, band(.03, .56), C.ink, [0, 0, 0]), 0, 0, Math.PI / 2);
    for (const k of sides) { line(g, [[k * .25, 0, 0], [k * .24, -.2, .28], [k * .2, -.46, .72]], .022, C.steel, 1.8); turned(add(g, band(.042, .13), C.red, [k * .2, 0, 0], undefined, 1.4), 0, 0, Math.PI / 2); }
    const d = group(g, [0, -.56, .98]);
    add(d, rbox(.62, .16, .62, .06), 0x4fae45); add(d, rbox(.64, .05, .64, .02), 0x2f7a31, [0, -.09, 0], undefined, 1.6);
    add(d, band(.15, .16), C.ink, [0, .15, 0], undefined, 2); add(d, starShape(5, .11), C.yellow, [0, .24, 0], undefined, 0).rotation.x = -Math.PI / 2; line(d, [[.1, .2, -.1], [.2, .3, -.12]], .02, C.red, 1);
    for (const x of sides) for (const z of sides) { turned(add(d, band(.12, .07), C.ink, [x * .34, -.06, z * .23], undefined, 2), 0, 0, Math.PI / 2); turned(add(d, band(.06, .08), C.yellow, [x * .34, -.06, z * .23], undefined, 0), 0, 0, Math.PI / 2); }
    for (let i = 0; i < 5; i++) turned(add(d, new T.ConeGeometry(.045, .13, 4), C.steel, [-.22 + i * .11, -.07, .36], undefined, 1.4), Math.PI / 2);
    for (const [x, z] of [[-.16, .14], [.2, .05], [.05, .28]]) oval(d, 0xd3122f, [x, .085, z], [.08, .012, .05], 0, 8);
  },
  bowling(g) { alley(group(g, [0, .1, .26]), .25); },
  shark(g) {
    const b = group(g, [0, .04, .42]); b.scale.setScalar(1.05); fish(b); add(b, new T.TorusGeometry(.2, .03, 8, 22), C.red, [0, .02, .12], undefined, 1.8);
    oval(b, C.yellow, [0, -.2, .13], [.045, .045, .03], 1.4, 10); line(g, [[0, 0, -.12], [0, -.1, .1], [0, -.06, .3], [0, .24, .5]], .02, C.red, 1.6); add(g, new T.TorusGeometry(.08, .022, 8, 16), C.red, [0, .02, -.1], undefined, 1.6);
  },
  trident(g) {
    turned(add(g, band(.036, 1.2), 0x2b6f86, [0, 0, .26]), Math.PI / 2); for (let i = 0; i < 4; i++) turned(add(g, band(.046, .03, .008), C.yellow, [0, 0, -.14 + i * .1], undefined, 1.2), Math.PI / 2);
    add(g, new T.TorusGeometry(.13, .03, 8, 26), 0xff9a3c, [0, 0, .86], undefined, 1.8); add(g, new T.TorusGeometry(.08, .02, 8, 22), 0x2ee0c0, [0, 0, .86], undefined, 1);
    for (const k of sides) line(g, [[k * .1, 0, .88], [k * .2, 0, .98], [k * .19, 0, 1.22]], .028, 0x2ee0c0, 2);
    turned(add(g, band(.028, .3), 0x2ee0c0, [0, 0, 1.06], undefined, 2), Math.PI / 2);
    turned(add(g, band(.052, .16), 0x234b67, [0, 0, .75], undefined, 1.5), Math.PI / 2);
    for (const z of [.66, .8]) turned(add(g, band(.061, .037, .009), C.yellow, [0, 0, z], undefined, 1), Math.PI / 2);
    for (const k of [-1, 0, 1]) {
      const arm = group(g, [k * .19, 0, 1.18]);
      turned(add(arm, band(.046, .068, .008), 0xffae31, undefined, undefined, 1.6), Math.PI / 2);
      turned(add(arm, new T.OctahedronGeometry(.066), 0xb7ffff, [0, 0, .068], [1, .72, k ? 2.2 : 3.14], 2), 0, 0, .48);
    }
    oval(g, C.yellow, [0, 0, .921], [.071, .073, .09], 1.4, 10);
  },
  voodoo(g) { // schaut seinen Besitzer an
    const d = group(g, [0, .1, .14]);
    oval(d, CLOTH, [0, 0, 0], [.105, .135, .08], 2.4, 14); oval(d, CLOTH, [0, .21, 0], [.12, .115, .1], 2.4, 16);
    for (const k of sides) {
      oval(d, CLOTH, [k * .13, .04, 0], [.075, .04, .04], 2, 10); oval(d, CLOTH, [k * .055, -.15, 0], [.042, .075, .042], 2, 10);
      for (const a of [.8, -.8]) turned(add(d, rbox(.07, .014, .012, .003), C.ink, [k * .045, .225, -.098], undefined, 0), 0, 0, a);
    }
    add(d, rbox(.09, .01, .01, .002), C.ink, [0, .165, -.095], undefined, 0); for (let i = 0; i < 4; i++) add(d, rbox(.01, .03, .01, .002), C.ink, [-.036 + i * .024, .165, -.097], undefined, 0);
    for (const x of [-.02, .02]) oval(d, 0xd3122f, [x, .02, -.078], [.028, .028, .012], 0, 8); turned(add(d, rbox(.038, .038, .01, .003), 0xd3122f, [0, -.002, -.08], undefined, 0), 0, 0, Math.PI / 4);
    for (const [x, y, z, a, c] of [[.07, .3, -.05, -.5, C.red], [-.1, .06, -.08, .9, C.yellow], [.08, -.05, -.07, -1.1, C.teal]]) { const p = turned(group(d, [x, y, z]), -.5, 0, a); add(p, band(.007, .2), C.steel, [0, .1, 0], undefined, 1); oval(p, c, [0, .21, 0], [.028, .028, .028], 1.4, 8); }
    for (let i = 0; i < 5; i++) line(d, [[-.06 + i * .03, .3, 0], [-.09 + i * .045, .38 + (i % 2) * .03, .01]], .012, 0x6b2f8f, 1);
  },
  scythe(g) {
    line(g, [[0, -.36, 0], [.03, 0, 0], [-.02, .45, 0], [0, 1.0, 0]], .036, 0x3a2748, 2.4); turned(add(g, band(.022, .18), 0x3a2748, [0, .3, .08], undefined, 1.6), Math.PI / 2);
    const blade = outline([[-.07, .95], [.1, 1.12], [.36, 1.13], [.62, 1.0], [.8, .74], [.55, .9], [.32, .96], [.08, .9]]), edge = outline([[.8, .74], [.55, .9], [.32, .96], [.08, .9], [.1, .94], [.34, 1.0], [.58, .94]]);
    add(g, new T.ExtrudeGeometry(blade, { depth: .035, bevelSize: .01, bevelThickness: .012, bevelSegments: 2 }), 0x8f7bd8, [0, 0, -.018], undefined, 2.6);
    for (const k of sides) add(g, new T.ExtrudeGeometry(edge, { depth: .004, bevelEnabled: false }), 0xf0eaff, [0, 0, k * .034 - .002], undefined, 0);
    const s = group(g, [0, 1.02, 0]);
    oval(s, C.cream, [0, .02, 0], [.113, .109, .102], 2.1, 16);
    add(s, rbox(.112, .067, .14, .015), C.cream, [0, -.07, 0], undefined, 1.4);
    for (const k of sides) {
      for (const x of sides) {
        oval(s, C.ink, [x * .044, .02, k * .087], [.031, .036, .021], 0, 10);
        oval(s, C.red, [x * .044, .02, k * .107], [.011, .012, .006], 0, 8);
        add(s, rbox(.01, .026, .005, .001), C.ink, [x * .017, -.089, k * .071], undefined, 0);
      }
      for (const [x, y, r] of [[.211, 1.044, .057], [.328, 1.072, .029]]) add(g, starShape(4, r, .34), C.white, [x, y, k * .032], undefined, 0).rotation.y = k > 0 ? 0 : Math.PI;
    }
    for (const y of [-.33, -.24, .599, .71, .815]) add(g, band(.048, .055, .009), y === -.33 || y === .815 ? C.yellow : C.purple, [y < 0 ? .006 : -.012, y, 0], undefined, 1.4);
  },
  moon(g) {
    add(g, band(.045, .36), 0x3b2f6b, [0, .02, 0]); for (const k of sides) add(g, band(.056, .035, .01), C.yellow, [0, .02 + k * .14, 0], undefined, 1.4);
    for (let i = 0; i < 6; i++) turned(add(g, new T.TorusGeometry(.04, .014, 6, 12), C.steel, [0, .24 + i * .07, 0], undefined, 1.2), 0, i % 2 ? Math.PI / 2 : 0);
    luna(group(g, [0, .95, 0]), .32);
  },
};

const made = build => parent => { const g = group(parent); build(g); return bake(g); };
export const newAmmo = {
  plunger: made(g => { turned(add(g, band(.03, .7), WOOD, [0, 0, -.35], undefined, 2), Math.PI / 2); cup(g); }),
  suction: made(g => { turned(add(g, band(.03, .5), WOOD, [0, 0, .42], undefined, 2), Math.PI / 2); cup(turned(group(g, [0, 0, .24]), 0, Math.PI, 0)); }), // sitzt im Gesicht
  staple: made(g => clip(g, 1.1)),
  goose: made(g => bird(group(g, [0, -.2, 0]))),
  ball: made(g => alley(g, .42)), bigball: made(g => alley(g, 1.8)),
  meat: made(g => { oval(g, 0xd3122f, [0, 0, 0], [.13, .09, .12], 2, 10); oval(g, 0xf0566a, [.05, .04, .04], [.07, .05, .06], 1.2, 8); oval(g, 0xfff3d6, [-.1, .02, 0], [.07, .025, .025], 1.2, 8); }),
  fin: made(g => turned(add(g, new T.ConeGeometry(.36, .85, 4), SHARK, [0, .25, 0], [.25, 1, 1], 2.6), -.3)),
  jaws: made(g => { const b = turned(group(g), -Math.PI / 2); b.scale.setScalar(2.6); fish(b); }),
  luna: made(g => luna(g, 4.2)),
  pin: made(g => { add(g, band(.02, .55), C.steel, [0, .28, 0], undefined, 1.6); oval(g, 0xb06ad9, [0, .58, 0], [.085, .085, .085], 2, 12); }),
};
