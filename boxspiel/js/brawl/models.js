// Waffen, Pfoten, Innereien und abgetrennte Teile im gemeinsamen Cartoon-Stil.
import { wearCoat } from './coats.js';
import { T, V, C, add, oval, rbox, tube, band, line, group, bake, starShape, profile, clamp } from '../art.js';
import { BOXERS } from '../roster.js';
import { makeHead, shoe, shorts } from '../boxers.js';
import { CREATURES } from '../creatures.js';
import { prop, fitIcon } from '../props.js';
import { WEAPONS } from './weapons.js';
import { GUNS } from './grip.js';
import { newBuilders } from './arsenal-models.js';
import { larderBuilders } from './larder-models.js';
import { circusBuilders } from './circus-models.js';
import { gadgetBuilders } from './gadget-models.js';

const sides = [-1, 1], TAU = Math.PI * 2;
const RED = 0xd3122f, DARK = 0x8d0c28, MEAT = 0xf0566a, BONE = 0xfff3d6;
const turned = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };

export function paw(parent, spec, side) {
  const g = group(parent);
  oval(g, spec.fur, [0, 0, -.019], [.107, .103, .102], 2.6, 18);
  for (const k of [-1, 0, 1]) {
    const knuckle = oval(g, spec.fur, [side * .015, k * .059, .064 - Math.abs(k) * .01], [.085, .044, .054], 1.4, 12);
    knuckle.rotation.y = side * .22;
  }
  oval(g, spec.fur, [-side * .083, .031, .042], [.048, .066, .054], 1.8, 12).rotation.z = -side * .55;
  turned(add(g, band(.105, .085, .016), spec.suit, [0, 0, -.107], undefined, 2), Math.PI / 2);
  turned(add(g, band(.106, .016, .004), C.cream, [0, 0, -.12], undefined, 0), Math.PI / 2);
  g.name = side === 1 ? 'pawL' : 'pawR';
  return bake(g);
}

const outline = points => new T.Shape(points.map(p => new T.Vector2(...p)));
const decal = (parent, points, color, z = 0) => add(parent, new T.ShapeGeometry(outline(points)), color, [0, 0, z], undefined, 0);
const collar = (g, z, r, h, color, y = 0, stroke = 1.4) =>
  turned(add(g, band(r, h, .01), color, [0, y, z], undefined, stroke), Math.PI / 2);
const builders = {
  ...newBuilders, ...larderBuilders, ...circusBuilders, ...gadgetBuilders,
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
    for (const k of sides) add(g, starShape(5, .067), C.yellow, [k * .124, .018, .089], undefined, 0).rotation.y = k * Math.PI / 2;
    for (const z of [.46, .55, .64]) turned(add(g, rbox(.068, .083, .039, .009), C.ink, [0, 0, z], undefined, 0), -.43);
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
    const disc = (x, r, w, color, stroke) => turned(add(head, band(r, w, .018), color, [x, 0, 0], undefined, stroke), 0, 0, Math.PI / 2);
    disc(0, .197, .56, 0x465182, 3.2);
    for (const k of sides) {
      disc(k * .165, .202, .053, C.red, 1.4);
      disc(k * .203, .218, .036, C.yellow, 1.4);
      disc(k * .265, .231, .098, 0x849acc, 2.4);
      disc(k * .314, .165, .016, 0x424970, 1.6);
      add(head, starShape(5, .118), C.yellow, [0, 0, k * .201], undefined, 0).rotation.y = k > 0 ? 0 : Math.PI;
      add(head, starShape(5, .122), C.steel, [k * .324, 0, 0], undefined, 0).rotation.y = k * Math.PI / 2;
    }
    for (const y of [-.22, .224, .75]) add(g, band(.067, .05), C.yellow, [0, y, 0], undefined, 1.6);
  },
  hook(g) {
    add(g, band(.05, .34), 0x5b3a78, [0, .02, 0]);
    for (const k of sides) add(g, band(.062, .035, .01), C.yellow, [0, .02 + k * .13, 0], undefined, 1.4);
    for (let i = 0; i < 6; i++) turned(add(g, new T.TorusGeometry(.04, .014, 6, 12), C.steel, [0, .22 + i * .075, 0], undefined, 1.2), 0, i % 2 ? Math.PI / 2 : 0);
    line(g, [[0, .66, 0], [0, .82, .02], [0, 1.0, .1], [0, 1.08, .26], [0, .98, .4], [0, .84, .4]], .042, C.steel, 2.4);
    turned(add(g, new T.ConeGeometry(.05, .18, 8), 0xf2f6ff, [0, .74, .385], undefined, 2), Math.PI);
    add(g, band(.057, .054), C.yellow, [0, .672, 0], undefined, 1.4);
    add(g, band(.056, .08), C.red, [0, .738, .007], undefined, 1.4);
    add(g, band(.055, .07), 0x505884, [0, .831, .391], undefined, 1.6);
    for (const k of sides) line(g, [[k * .041, .859, .034], [k * .041, 1.014, .113], [k * .041, 1.073, .229]], .008, C.white);
  },
  flame(g) {
    turned(add(g, band(.15, .52, .07), C.red, [0, -.02, -.06]), Math.PI / 2);
    turned(add(g, band(.155, .07, .02), C.yellow, [0, -.02, -.06], undefined, 1.6), Math.PI / 2);
    turned(add(g, band(.055, .62), C.steel, [0, .04, .5]), Math.PI / 2);
    turned(add(g, tube(.13, .2, .06, 16), C.ink, [0, .04, .86]), Math.PI / 2);
    add(g, rbox(.07, .2, .09, .03), C.ink, [0, -.16, .28]);
    add(g, rbox(.08, .18, .11, .03), C.ink, [0, -.22, -.09]);
    line(g, [[.1, -.05, -.2], [.2, -.15, .05], [.09, -.02, .3]], .02, 0x3f3d66);
    collar(g, -.236, .147, .041, 0x5d4270, -.02);
    collar(g, .114, .15, .044, 0x5d4270, -.02);
    for (const z of [.237, .411, .677]) collar(g, z, .073, .047, 0x39456a, .04);
    collar(g, .73, .083, .055, C.yellow, .04);
    collar(g, .93, .132, .049, 0xad4051, .04);
    collar(g, .956, .096, .019, C.coral, .04, 0);
    collar(g, .973, .066, .021, 0xffef72, .04, 0);
    for (const k of sides) {
      const side = group(g, [k * .157, -.015, -.06]);
      side.rotation.y = k * Math.PI / 2;
      oval(side, 0x9a2240, [0, 0, 0], [.103, .103, .02], 1.2, 14);
      decal(side, [[0,-.077],[-.061,-.044],[-.071,.019],[-.04,-.005],[.001,.094],[.061,.015],[.06,-.045]], C.yellow, .021);
      decal(side, [[0,-.071],[-.034,-.037],[0,.017],[.031,-.043]], C.cream, .023);
    }
  },
  wood(g) {
    // Breite Axtbacke mit geschliffener Schneide, lackiertem Rücken und Keil.
    add(g, band(.047, 1.1), 0xc97940, [0, .31, 0], undefined, 2.6);
    add(g, band(.055, .48), 0x753b33, [0, .03, 0], undefined, 1.6);
    for (let i = 0; i < 6; i++) turned(add(g, band(.059, .057, .009), i % 2 ? C.red : 0xff7344, [0, -.157 + i * .074, 0], undefined, 0), 0, 0, -.145);
    for (const y of [-.21, .268, .614, .868]) add(g, band(.066, .042, .009), C.yellow, [0, y, 0], undefined, 1.65);
    for (const k of sides) {
      line(g, [[.02, .31, .043 * k], [.031, .45, .036 * k], [.014, .57, .045 * k]], .0055, 0x995130);
      line(g, [[-.023, .34, .042 * k], [-.03, .4, .039 * k], [-.024, .49, .041 * k]], .004, 0xffbc67);
    }
    const head = group(g, [0, .744, 0]);
    const blade = [[-.105, -.081], [.06, -.09], [.153, -.115], [.296, -.214], [.357, -.109],
      [.382, .012], [.371, .12], [.341, .211], [.198, .137], [.102, .105], [-.104, .107]];
    add(head, new T.ExtrudeGeometry(outline(blade), { depth: .079, bevelSize: .012, bevelThickness: .014, bevelSegments: 2 }), 0x495586, [0, 0, -.0395], undefined, 2.9);
    add(head, rbox(.066, .217, .132, .018), 0x8597c0, [-.105, .012, 0], undefined, 1.8);
    add(head, rbox(.016, .159, .088, .006), 0x505e90, [-.137, .012, 0], undefined, 0);
    for (const y of [-.029, .053]) oval(head, C.yellow, [-.146, y, 0], [.006, .018, .018], 0, 10);
    for (const k of sides) {
      const side = group(head, [0, 0, k * .055]); side.scale.z = k;
      decal(side, [[.204, -.144], [.296, -.214], [.357, -.109], [.382, .012], [.371, .12], [.341, .211], [.247, .161], [.274, .024], [.25, -.084]], 0xcbddfa);
      decal(side, [[.296, -.214], [.357, -.109], [.382, .012], [.371, .12], [.341, .211], [.342, .095], [.345, .01], [.324, -.108]], C.white, .001);
      decal(side, [[.278, .119], [.368, .047], [.375, .09], [.262, .164]], C.white, .001);
      decal(side, [[-.058, .045], [.085, .061], [.217, .105], [.235, .145], [.099, .098], [-.058, .099]], 0x97b6e0);
      oval(side, C.ink, [0, .005, .005], [.055, .055, .018], 0, 12);
      oval(side, C.yellow, [0, .005, .014], [.04, .04, .019], 0, 12);
      add(side, starShape(4, .061, .43), C.yellow, [.159, .002, .005], undefined, 0);
    }
  },
  pistol(g) {
    // Unverwechselbare kurze Silhouette, breiter Schlitten, Messingmündung.
    const grip = turned(group(g, [0, -.1, -.01]), .22);
    add(grip, rbox(.099, .303, .146, .032), 0x303354);
    add(grip, rbox(.118, .05, .165, .014), C.yellow, [0, -.14, 0], undefined, 1.8);
    for (const k of sides) {
      add(grip, rbox(.018, .2, .113, .008), 0xef4152, [k * .047, -.015, 0], undefined, 0);
      oval(grip, C.yellow, [k * .057, -.064, 0], [.008, .019, .019], 0, 10);
    }
    add(g, rbox(.117, .08, .495, .021), 0x373558, [0, .012, .175], undefined, 2);
    add(g, rbox(.132, .136, .52, .029), 0x5d6c9b, [0, .091, .184], undefined, 2.7);
    add(g, rbox(.114, .036, .445, .014), 0x99abd3, [0, .151, .186], undefined, 0);
    line(g, [[0, .01, .025], [0, -.094, .081], [0, -.083, .175], [0, -.006, .194]], .014, C.ink);
    line(g, [[0, .02, .1], [0, -.042, .101], [0, -.057, .13]], .011, C.yellow);
    for (const k of sides) {
      add(g, rbox(.026, .047, .074, .008), C.ink, [k * .037, .175, -.022], undefined, 1);
      for (let i = 0; i < 3; i++) turned(add(g, rbox(.009, .081, .017, .004), C.ink, [k * .066, .09, -.031 + i * .037], undefined, 0), .3);
      add(g, rbox(.012, .034, .19, .005), C.red, [k * .064, .085, .286], undefined, 0);
      add(g, starShape(5, .051), C.yellow, [k * .068, .092, .137], undefined, 0).rotation.y = k * Math.PI / 2;
    }
    turned(add(g, band(.076, .083, .015), C.yellow, [0, .083, .427], undefined, 1.8), Math.PI / 2);
    turned(add(g, band(.05, .036, .007), C.ink, [0, .083, .482], undefined, 1.2), Math.PI / 2);
    add(g, rbox(.032, .05, .045, .009), C.red, [0, .175, .385], undefined, 1.4);
  },
  shield(g) {
    const body = group(g, [0, 0, .19]);
    const disc = (r, depth, z, color, width) => turned(add(body, band(r, depth, .021), color, [0, 0, z], undefined, width), Math.PI / 2);
    disc(.455, .085, 0, 0x3d497b, 3.4);
    disc(.439, .056, .025, 0xffb333, 1.5);
    disc(.377, .042, .046, 0x253363, 1.6);
    disc(.352, .04, .055, 0x418bff, 0);
    disc(.23, .036, .073, 0x26335a, 1.7);
    disc(.207, .034, .085, C.red, 0);
    // Pfotenemblem mit Sternen und radial angeordneten Nieten.
    oval(body, C.cream, [0, -.05, .105], [.107, .081, .021], 1.5, 18);
    for (const k of sides) {
      oval(body, C.cream, [k * .1, .034, .106], [.033, .045, .017], 1, 12).rotation.z = -k * .38;
      oval(body, C.cream, [k * .039, .086, .106], [.031, .044, .017], 1, 12);
    }
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, x = Math.sin(a), y = Math.cos(a);
      oval(body, 0xffffa2, [x * .408, y * .408, .055], [.023, .023, .02], 1.3, 12);
      add(body, starShape(i % 2 ? 4 : 5, i % 2 ? .03 : .055), i % 2 ? 0x8eeaff : C.white, [x * .29, y * .29, .078], undefined, 0).rotation.z = -a;
    }
    disc(.345, .035, -.037, 0x596ca6, 1.7);
    disc(.266, .025, -.047, 0x343651, 1.2);
    for (const k of sides) add(g, rbox(.1, .086, .04, .018), C.yellow, [0, k * .145, .119], undefined, 1.8);
    line(g, [[0, -.145, .12], [0, -.13, 0], [0, .13, 0], [0, .145, .12]], .031, 0x9e4c36, 1.5);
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
    add(g, rbox(.151, .17, .057, .017), 0x3f4262, [0, .046, -.088], undefined, 1.8);
    add(g, rbox(.137, .021, .21, .009), 0xffee94, [0, .147, .104], undefined, 0);
    add(g, rbox(.129, .053, .152, .015), C.coral, [0, -.255, .003], undefined, 1.6);
    collar(g, .46, .091, .045, 0x363655, .05);
    collar(g, .52, .064, .076, 0xff6936, .05);
    collar(g, .732, .045, .052, C.ink, .05);
    for (const k of sides) {
      for (let i = 0; i < 3; i++) turned(add(g, rbox(.014, .122, .026, .004), 0x403359, [k * .084, .05, .166 + i * .049], undefined, 0), -.38);
      add(g, starShape(4, .066, .35), C.ink, [k * .087, .06, .056], undefined, 0).rotation.y = k * Math.PI / 2;
    }
  },
  bees(g) {
    const hive = group(g, [0, .09, .22]);
    [[.13, -.17], [.19, -.085], [.215, 0], [.18, .09], [.12, .17]].forEach(([r, z], i) => oval(hive, i % 2 ? 0xe8951c : 0xffb938, [0, 0, z], [r, r, .075], 2.2, 16));
    turned(add(hive, band(.07, .05), C.ink, [0, 0, .235], undefined, 1), Math.PI / 2);
    add(g, rbox(.08, .26, .1, .03), 0x8a4f35, [0, -.14, 0]);
    add(g, rbox(.078, .177, .084, .028), 0x70372b, [0, -.127, .32], undefined, 1.9);
    collar(hive, .23, .091, .037, 0xa54914);
    collar(hive, .245, .066, .058, C.ink);
    for (const k of sides) {
      oval(hive, C.ink, [k * .143, .071, .124], [.021, .034, .031], 0, 10);
      oval(hive, C.white, [k * .157, .082, .138], [.008, .011, .011], 0, 8);
      oval(hive, C.pink, [k * .181, .024, .077], [.009, .017, .032], 0, 8);
      oval(hive, 0xffe585, [k * .209, .033, -.011], [.008, .069, .025], 0, 10);
    }
    for (const [x, y, z] of [[.19, .27, .28], [-.24, .18, .14], [.06, .33, .08]]) bug(g, x, y, z, .5);
  },
  guitar(g) {
    const body = outline([[-.3, -.26], [-.09, -.12], [.09, -.12], [.3, -.3], [.2, .02], [.26, .27], [.06, .16], [-.06, .16], [-.22, .34], [-.2, .02]]), b = group(g, [0, 0, .08]);
    b.rotation.x = Math.PI / 2; b.scale.setScalar(.95);
    add(b, new T.ExtrudeGeometry(body, { depth: .07, bevelSize: .014, bevelThickness: .014, bevelSegments: 2 }), 0xff3d8b, [0, 0, -.035], undefined, 2.6);
    add(b, starShape(5, .102), C.yellow, [0, -.04, -.052], undefined, 0).rotation.y = Math.PI;
    const plate = group(b, [0, 0, -.051]); plate.rotation.y = Math.PI;
    decal(plate, [[-.263,-.248],[-.075,-.063],[-.075,.134],[-.218,.226],[-.154,.033]], 0xa42665);
    decal(plate, [[.071,.022],[.117,.124],[.196,.217],[.169,.042],[.227,-.17]], C.cream);
    for (const y of [.042, .121]) add(b, rbox(.106, .04, .026, .006), 0x443972, [0, y, -.062], undefined, 1.1);
    for (const x of [.108, .16]) oval(b, C.yellow, [x, -.05, -.058], [.017, .017, .01], 1, 10);
    add(g, rbox(.07, .045, .72, .014), 0x3a2748, [0, .055, .56]); add(g, rbox(.13, .05, .17, .02), C.ink, [0, .055, .97]);
    for (let i = 0; i < 7; i++) add(g, rbox(.072, .012, .012, .003), C.steel, [0, .078, .3 + i * .09], undefined, 0);
    for (const k of sides) for (const z of [.92, .98, 1.04]) oval(g, C.yellow, [k * .085, .055, z], [.022, .022, .022], 1, 8);
    for (const k of [-.02, 0, .02]) line(g, [[k, .085, 0], [k, .085, .95]], .004, C.white);
  },
  tesla(g) {
    turned(add(g, band(.05, .62), 0x54335b, [0, 0, .12]), Math.PI / 2);
    for (let i = 0; i < 5; i++) add(g, new T.TorusGeometry(.085 - i * .008, .024, 8, 18), i % 2 ? 0xe0883a : 0xffb45e, [0, 0, .28 + i * .06], undefined, 1.6);
    oval(g, 0xd8f4ff, [0, 0, .74], [.07, .07, .07], 1.6, 14); oval(g, 0x7ab8ff, [0, 0, -.22], [.075, .075, .075], 2, 12);
    collar(g, .24, .105, .063, 0x45529b);
    for (const z of [-.124, .087, .157, .54]) collar(g, z, .056, .036, C.teal);
    for (const k of sides) {
      line(g, [[0, 0, .55], [k * .13, 0, .6], [k * .15, 0, .75], [k * .11, 0, .98]], .028, 0xbfd0ff, 2.2);
      oval(g, C.yellow, [k * .11, 0, 1], [.043, .043, .043], 1.4, 10);
      line(g, [[k * .11, 0, .98], [k * .038, 0, .887], [k * .074, 0, .86], [0, 0, .755]], .012, 0x4eeeff, .8);
    }
    add(g, new T.TorusGeometry(.079, .012, 6, 18), 0x42cdff, [0, 0, .74], undefined, 1).rotation.x = Math.PI / 2;
  },
  gnome(g) {
    turned(add(g, band(.15, .62, .03), 0x4f9d56, [0, .05, .32]), Math.PI / 2);
    for (const z of [.06, .58]) turned(add(g, band(.17, .06, .02), C.yellow, [0, .05, z], undefined, 1.8), Math.PI / 2);
    for (const z of [.118, .517]) collar(g, z, .153, .031, 0x2a6649, .05);
    add(g, rbox(.081, .161, .09, .018), 0x7d4331, [0, -.128, .495], undefined, 1.8);
    for (const k of sides) {
      const plant = group(g, [k * .153, .046, .3]);
      plant.rotation.y = k * Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU;
        turned(oval(plant, C.cream, [.062 * Math.sin(a), .062 * Math.cos(a), 0], [.034, .048, .014], 1, 8), 0, 0, -a);
      }
      oval(plant, C.yellow, [0, 0, .013], [.042, .042, .018], 1, 10);
    }
    add(g, rbox(.09, .24, .11, .03), 0x8a4f35, [0, -.16, .08]); dwarf(group(g, [0, .06, .64]), .72);
  },
  lance(g) {
    turned(add(g, band(.045, .42), 0x8d5bd1, [0, 0, -.06]), Math.PI / 2); turned(add(g, tube(.06, .16, .2, 20), C.white, [0, 0, .22]), Math.PI / 2);
    turned(add(g, new T.ConeGeometry(.095, 1.15, 14), 0xfff0c4, [0, 0, .87]), Math.PI / 2);
    collar(g, .153, .167, .05, C.yellow);
    collar(g, .31, .103, .055, C.teal);
    collar(g, .355, .1, .029, 0xe45397);
    collar(g, -.251, .063, .052, C.yellow);
    for (let i = 0; i < 6; i++) {
      const a = TAU * i / 6;
      oval(g, 0xff64a3, [.123 * Math.sin(a), .123 * Math.cos(a), .254], [.031, .031, .032], 1, 8);
    }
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
    for (const k of sides) {
      oval(skull, C.ink, [k * .12, .03, .115], [.045, .055, .04], 0, 12);
      oval(skull, C.red, [k * .153, .037, .132], [.015, .023, .015], 0, 10);
      turned(add(skull, rbox(.019, .024, .113, .006), 0x695278, [k * .133, .077, .091], undefined, 0), .36);
      for (const z of [.052, .095, .138]) add(skull, rbox(.07, .065, .04, .012), BONE, [k * .124, -.081, z], undefined, 1.4);
    }
    for (const z of [.287, .617]) {
      collar(g, z, .138, .047, 0x493c60, .044);
      collar(g, z + .032, .139, .022, C.red, .044, 0);
    }
    add(g, rbox(.084, .118, .097, .021), 0x894231, [0, -.09, .42], undefined, 1.6);
    add(g, rbox(.08, .23, .1, .03), 0x8a4f35, [0, -.15, -.02]);
  },
};
// Zwerg und Biene schauen nach +z
function dwarf(g, s = 1) {
  const m = group(g); m.scale.setScalar(s);
  turned(add(m, new T.ConeGeometry(.15, .36, 14), C.red, [0, .3, 0]), -.12);
  add(m, band(.141, .045, .009), 0xb12342, [0, .16, .013], undefined, 1.3);
  oval(m, C.yellow, [0, .475, -.02], [.025, .025, .025], 1.3, 8);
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
// coat: Nummer des Skins aus economy.js oder -1
export function weapon(parent, id, coat = -1) {
  const key = 'weapon' + id + '/' + coat;
  if (!templates.has(key)) { const root = new T.Group(); builders[WEAPONS[id].id](group(root)); templates.set(key, Object.assign(bake(root), { name: WEAPONS[id].id })); if (coat >= 0) wearCoat(root, coat); }
  const copy = templates.get(key).clone(); parent.add(copy); return copy;
}

// Profil für schmale Läufe, Dreiviertelansicht für Körper und Embleme.
const ICONS = {
  shield: [.12, -.29, -.12], pizza: [-.32, .27, -.28], hammer: [.18, -.25, -.64],
  hook: [.08, 1.3, -.63], axe: [.1, -.25, -.56], wood: [.02, -.24, -.61],
  moon: [.01, -.15, -.56], pan: [.2, .32, -.58], goose: [.1, .95, -.36],
  mower: [.28, .75, .12], bowling: [-.28, 2.84, .27], guitar: [1.35, .06, 2.22],
  lance: [.04, 1.18, .67], plunger: [.04, 1.07, .62], flame: [.08, 1.14, .64],
  trident: [-1.28, .2, -.59], tesla: [-1.26, .14, -.68], voodoo: [-.04, 2.59, -.22],
  icecream: [.19, -.88, -.15], jack: [.16, .76, .23], roo: [.1, .92, .1],
  gnome: [.23, 1.03, .39], duck: [.12, 1.02, .15], shark: [.14, 1.19, .25],
  laser: [.12, 1.28, .21], snow: [.13, 1.03, .36], saw: [.25, 1.38, .69],
};
export function iconModel(scene, id, coat) {
  const w = weapon(scene, id, coat), name = WEAPONS[id].id;
  const angles = ICONS[name] ?? (GUNS.has(name) ? [.17, 1.26, .52] : [.1, .23, -.49]);
  w.rotation.set(...angles, 'ZYX');
  fitIcon(w);
}

// Waffen und Köpfe für die Stange im Menü. Alles liegt in einem Feld von 1 x 1, oben bleibt Platz für den Haken.
// Seine Spitze kommt auf Höhe GRIP in der Mitte nach vorn. Dorthin rückt die Mitte von dem, was auf dieser Höhe liegt, damit er
// wirklich etwas fasst: Flosse, Kamm, Krone und Bärenschädel sitzen alle anders. Gibt den Punkt an der Oberfläche zurück.
const GRIP = .2775, corner = [0, 0, 0].map(() => V());
// Schnitt durch das Modell, entlang x bei einer Höhe (axis 1) oder entlang der Höhe bei einem x (axis 0): Strecken aus [Ort, Tiefe, Ort, Tiefe]
function cut(model, axis, at) {
  const out = [], along = axis ? 'x' : 'y', across = axis ? 'y' : 'x';
  model.traverseVisible(mesh => {
    if (!mesh.isMesh || mesh.material.side === T.BackSide) return; const { attributes: { position }, index } = mesh.geometry, n = (index ?? position).count, e = mesh.matrixWorld.elements, side = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) side[i] = e[axis] * position.getX(i) + e[axis + 4] * position.getY(i) + e[axis + 8] * position.getZ(i) + e[axis + 12] - at;
    for (let i = 0; i < n; i += 3) {
      const id = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k), up = id.map(k => side[k] > 0); if (up[0] === up[1] && up[1] === up[2]) continue;
      id.forEach((k, q) => corner[q].fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld)); const ends = [];
      for (let q = 0; q < 3; q++) { const a = corner[q], b = corner[(q + 1) % 3]; if (up[q] === up[(q + 1) % 3]) continue; const k = (at - a[across]) / (b[across] - a[across]); ends.push(a[along] + (b[along] - a[along]) * k, a.z + (b.z - a.z) * k); }
      out.push(ends);
    }
  });
  return out;
}
// Vorderste Stelle der Oberfläche in einem Schnitt
const front = (lines, at) => { let z; for (const [a, za, b, zb] of lines) if (a <= at !== b <= at) { const d = za + (zb - za) * (at - a) / (b - a); if (!(z > d)) z = d; } return z; };
// Gibt den senkrechten Schnitt in der Mitte zurück
function hangFrom(model, room) {
  const box = new T.Box3().setFromObject(model, true), size = box.getSize(V()), k = Math.min(room / size.y, .84 / size.x), free = .465 - size.x * k / 2, center = -(box.min.x + box.max.x) / 2 * k;
  model.scale.setScalar(k); model.position.set(center, .355 - box.max.y * k, 0);
  const middle = () => {
    model.updateMatrixWorld(true); const solid = new Uint8Array(102); let best = null, from = -1;
    for (const [a, , b] of cut(model, 1, GRIP)) for (let i = Math.max(0, Math.round((Math.min(a, b) + .5) * 100)); i <= Math.min(100, Math.round((Math.max(a, b) + .5) * 100)); i++) solid[i] = 1;
    for (let i = 0; i < 102; i++) if (solid[i]) { if (from < 0) from = i; } else if (from >= 0) { const mid = (from + i - 1) / 200 - .5; if (best === null || Math.abs(mid) < Math.abs(best)) best = mid; from = -1; }
    model.position.x = clamp(model.position.x - (best ?? 0), center - free, center + free); model.updateMatrixWorld(true); return cut(model, 0, 0);
  };
  let lines = middle();
  // Ragt nur seitlich etwas hoch, etwa Kiemen, rückt das Stück nach, bis der Haken genug zu fassen hat
  let top = -1; for (const [a, , b] of lines) top = Math.max(top, a, b);
  if (top > GRIP - .08 && top < GRIP + .045) { model.position.y += GRIP + .045 - top; lines = middle(); }
  return lines;
}
export function hungWeapon(scene, id, coat) {
  const name = WEAPONS[id].id, gun = GUNS.has(name), all = group(scene), spin = group(all), w = weapon(spin, id, coat);
  if (gun) w.rotation.x = Math.PI / 2 + .1;
  spin.rotation.set(.06, gun ? 1.35 : name === 'shield' ? -.35 : -.5, .05);
  if (name === 'voodoo') all.rotation.z = -Math.PI / 2; // liegt sonst flach am Haken
  hangFrom(all, .83);
}
// Kopf am Haken, alles aus einem Stück. Aus dem Inneren des abgerissenen Halses ragt ein einfacher Knochen, wie ihn ein Hund bekommt.
// Ohne Blut quellen Füllwatte und eine Sprungfeder heraus.
export function hungHead(scene, id, blood) {
  const all = group(scene), h = makeHead(all, id, BOXERS[id]), neck = group(all, [0, CREATURES[id]?.neck ?? (id === 3 ? -.22 : -.29), 0]);
  h.pivot.position.set(0, 0, 0); h.pivot.rotation.set(.06, -.26, .05); h.surprised.visible = false;
  for (const e of h.eyes) { e.cross.visible = false; e.brow.rotation.z = e.k * .3; }
  if (blood) {
    const { fur } = BOXERS[id]; add(neck, band(.17, .1, .03), fur, [0, 0, 0], undefined, 2.4);
    const bone = group(neck, [0, -.06, 0]); bone.rotation.set(.1, -.25, .06); add(bone, band(.066, .56), BONE, [0, -.17, 0], undefined, 2.4);
    for (const side of [-1, 1]) chunk(bone, BONE, [side * .1, -.465, 0], [.1, .087, .084], 2.4, 14);
    chunk(bone, BONE, [0, -.425, .008], [.1, .045, .08], 0, 12); // verbindet die Knubbel ohne Kante
    chunk(bone, RED, [0, -.06, .004], [.076, .09, .076], 0, 14); for (const [x, y, long] of [[-.04, -.15, .055], [.01, -.19, .085], [.046, -.14, .04]]) chunk(bone, RED, [x, y, .05], [.02, long, .024], 0, 10);
    // Von innen nach außen: Knochen, rohes Fleisch, darüber zerrissene Haut
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .2; chunk(neck, i % 3 ? RED : MEAT, [Math.sin(a) * .1, -.085 - (i * 5 % 3) * .014, Math.cos(a) * .075], [.062, .06, .05], 1.8, 10); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + .35, long = .03 + (i * 7 % 4) * .02, o = add(neck, new T.ConeGeometry(.066, .07 + long, 7), fur, [Math.sin(a) * .15, -.06 - long * .5, Math.cos(a) * .115], undefined, 2); o.rotation.set(Math.PI - Math.cos(a) * .22, 0, Math.sin(a) * -.22); }
  } else {
    line(neck, Array.from({ length: 34 }, (_, i) => [Math.sin(i * .95) * .085, .02 - i * .0165, Math.cos(i * .95) * .085]), .021, 0xaab6dc, 2.2);
    for (let i = 0; i < 6; i++) chunk(neck, C.white, [Math.sin(i * 1.05) * .12, -.04 - (i % 2) * .05, Math.cos(i * 1.05) * .08], [.085, .07, .07], 1.8);
  }
  const lines = hangFrom(all, .83), hole = front(lines, GRIP); if (!blood || hole === undefined) return;
  // Die Hakenspitze bricht vorn durch den Schädel, von dort läuft es übers Gesicht
  const run = [0, .022, .044, .066].map((d, i) => [i % 2 * .006, GRIP - d, front(lines, GRIP - d) + .004]).filter(p => p[2] === p[2]); chunk(scene, RED, [0, GRIP - .004, hole], [.036, .028, .014], 0, 12); if (run.length > 1) line(scene, run, .0085, RED, 0);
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
  lower(g, spec, id) {
    const s = group(g, [0, -.72, 0]); shorts(s, spec);
    CREATURES[id]?.tail(group(s, [0, .86, -.17]), spec.fur);
    const cut = group(g, [0, .19, 0]); cut.scale.z = .8; gore(cut, [0, 0, 0], .255, [-Math.PI / 2, 0, 0]);
    add(g, band(.035, .16), BONE, [0, .28, -.06], undefined, 1.8);
  },
  head(g, spec, id) {
    const h = makeHead(g, id, spec);
    h.pivot.position.set(0, 0, 0); h.smile.parent.remove(h.smile);
    for (const e of h.eyes) e.eyeball.parent.remove(e.eyeball);
    gore(g, [0, CREATURES[id]?.neck ?? (id === 3 ? -.22 : -.29), 0], .13, [Math.PI / 2, 0, 0]);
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
