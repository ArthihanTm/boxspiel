// Die Perks sind kleine Requisiten mit derselben Beleuchtung, Kontur und
// Kamera wie die Waffen. Eine Aufnahme pro Modell reicht für alle Menüs.
import { T, C, group, add, oval, rbox, band, tube, line, bake, starShape } from '../art.js';
import { fitIcon } from '../props.js';

const sides = [-1, 1], TAU = 2 * Math.PI;
const { red, yellow, teal, white, ink, cream, steel, pink, purple, blue, coral } = C;
const plum = 0x4a3875, navy = 0x465484, ruby = 0xb5183e, mint = 0x92fff1, green = 0x83cf52;
const box = (g, color, pos, w, h, d, r = .02, stroke = 2) => add(g, rbox(w, h, d, r), color, pos, undefined, stroke);
const bead = (g, c, pos, r, stroke = 1.5) => oval(g, c, pos, [r, r, r], stroke, 12);
function disc(g, c, pos, r, depth, stroke = 2) {
  const o = add(g, band(r, depth, .018), c, pos, undefined, stroke);
  o.rotation.x = Math.PI / 2;
  return o;
}
function plate(g, color, points, z = 0, depth = .1, stroke = 2.7) {
  const shape = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y)));
  const geo = depth ? new T.ExtrudeGeometry(shape, { depth, bevelSize: .012, bevelThickness: .014, bevelSegments: 2 })
    : new T.ShapeGeometry(shape);
  return add(g, geo, color, [0, 0, z - depth / 2], undefined, stroke);
}
const paint = (g, color, points, z) => plate(g, color, points, z, 0, 0);
const shine = (g, p, r = .07) => add(g, starShape(4, r, .35), white, p, undefined, 0);
function look(g, x, y, z, size = 1, angry = false) {
  for (const k of sides) {
    const eye = group(g, [x * k, y, z]);
    eye.scale.setScalar(size);
    oval(eye, ink, [0, 0, 0], [.046, .068, .036], 0, 12);
    bead(eye, white, [-.01, .023, .031], .016, 0);
    if (angry) box(eye, ink, [0, .069, .021], .181, .043, .034, .014, 0).rotation.z = k * .43;
  }
}
function rays(g, x, y, direction, c = yellow) {
  for (const k of [-1, 0, 1]) {
    const w = k ? .139 : .217;
    box(g, c, [x + direction * w / 2, y + k * .136, .012], w, .043, .049, .02, 1.3).rotation.z = direction * k * .26;
  }
}
function spark(g, p) {
  const s = group(g, p);
  add(s, starShape(7, .146, .51), coral, undefined, undefined, 2);
  add(s, starShape(6, .107, .55), yellow, [0, 0, .01], undefined, 0);
  bead(s, white, [0, 0, .026], .044, 0);
}
function fuse(g, y) {
  const stem = group(g, [.108, y, 0]);
  stem.rotation.z = -.39;
  add(stem, band(.093, .106), navy);
  line(stem, [[0, .051, 0], [.051, .201, 0], [.188, .19, 0]], .025, 0xdfa05c, 1.6);
  spark(stem, [.188, .19, 0]);
}
function drop(g, p, r, c = red) {
  const d = group(g, p);
  d.scale.setScalar(r);
  oval(d, c, [0, 0, 0], [1, 1, .9], 1.7, 14);
  add(d, tube(.035, 1.86, .918, 16), c, [0, 1.33, 0], undefined, 1.65);
  oval(d, white, [-.34, .33, .78], [.16, .31, .09], 0, 10);
}
function chicken(g) {
  oval(g, cream, [0, -.097, 0], [.31, .268, .221], 2.8, 20);
  for (const k of sides) {
    box(g, 0xff8c29, [k * .105, -.361, .014], .053, .123, .052);
    oval(g, 0xffad30, [k * .132, -.432, .059], [.085, .038, .085], 1.9, 12);
    oval(g, white, [k * .293, -.067, 0], [.091, .169, .114], 2.1, 14).rotation.z = -k * .92;
  }
}

const models = {
  sharp(g) {
    plate(g, navy, [[-.115, -.11], [-.115, .32], [.026, .594], [.125, .31], [.101, -.11]]);
    paint(g, 0xb2defb, [[-.108, -.088], [-.109, .317], [.022, .57], [.013, .298], [.008, -.088]], .066);
    paint(g, white, [[.022, .58], [.126, .313], [.097, -.1], [.052, -.1], [.081, .302]], .066);
    add(g, band(.068, .389), ruby, [0, -.311, 0]);
    for (const y of [-.424, -.343, -.262, -.181]) add(g, band(.074, .05), coral, [0, y, 0], undefined, 0).rotation.z = -.22;
    box(g, yellow, [0, -.111, 0], .48, .085, .169, .026, 2.6);
    add(g, band(.091, .072), yellow, [0, -.5, 0]);
    bead(g, teal, [0, -.111, .084], .06);
    shine(g, [.137, .243, .086], .099);
    g.rotation.set(.09, -.27, -.64, 'ZYX');
  },
  light(g) {
    const plume = [[0, -.35], [-.14, -.22], [-.205, -.025], [-.132, -.047], [-.216, .052], [-.214, .187], [-.1, .391], [.112, .59], [.196, .363], [.176, .269], [.096, .204], [.181, .213], [.16, .026], [.07, -.046], [.148, -.03], [.091, -.217]];
    plate(g, 0x88dafa, plume, 0, .055);
    paint(g, white, [[-.019, -.278], [-.139, -.206], [-.19, -.047], [-.107, -.075], [-.204, .061], [-.203, .178], [-.094, .372], [.108, .58], [.001, .211]], .046);
    line(g, [[-.05, -.514, .048], [0, -.038, .049], [.05, .282, .047]], .023, plum, 0);
    box(g, yellow, [-.042, -.442, .05], .082, .164, .067).rotation.z = -.12;
    g.rotation.set(.08, -.17, -.54);
    shine(g, [.32, .305, .05], .091);
  },
  quick(g) {
    const dial = group(g); dial.rotation.z = -.17;
    add(dial, band(.069, .154), navy, [0, .382, 0]);
    add(dial, band(.107, .094), red, [0, .467, 0]);
    disc(dial, navy, [0, 0, 0], .354, .145, 3);
    disc(dial, yellow, [0, 0, .084], .343, .076);
    disc(dial, cream, [0, 0, .13], .277, .041, 1.7);
    for (let j = 0; j < 8; j++) {
      const a = TAU * j / 8;
      box(dial, navy, [.235 * Math.sin(a), .235 * Math.cos(a), .153], .029, .052, .016, .006, 0).rotation.z = -a;
    }
    box(dial, red, [.045, .078, .17], .037, .21, .02, .008, 0).rotation.z = -.51;
    box(dial, ink, [-.062, .008, .17], .142, .043, .02, .008, 0);
    bead(dial, ink, [0, 0, .191], .039, 0);
    rays(g, -.39, 0, -1, teal);
    g.rotation.set(.16, .35, .02);
  },
  vampire(g) {
    plate(g, ruby, [[-.475, .112], [-.314, .218], [-.16, .242], [0, .184], [.16, .242], [.314, .218], [.475, .112], [.304, -.119], [.136, -.183], [-.136, -.183], [-.304, -.119]]);
    oval(g, ink, [0, .031, .074], [.409, .16, .047], 1.75, 20);
    line(g, [[-.411, .104, .111], [-.213, .163, .12], [0, .109, .133], [.213, .163, .12], [.411, .104, .111]], .062, red, 1.55);
    for (const k of sides) {
      add(g, tube(.087, .309, .004, 12), cream, [k * .204, -.05, .151], undefined, 2).rotation.z = -k * .13;
      box(g, white, [k * .052, .068, .127], .098, .082, .037, .014, 1.4);
      drop(g, [k * .182, k > 0 ? -.371 : -.314, .14], k > 0 ? .067 : .047);
    }
    g.rotation.set(.18, -.204, .105);
  },
  heavy(g) {
    add(g, band(.076, .59), 0x9c4d38, [0, -.175, 0]);
    for (const y of [-.467, -.39, -.31, .03]) add(g, band(.087, .049), yellow, [0, y, 0], undefined, 1.4);
    box(g, navy, [0, .221, 0], .565, .385, .353, .046, 2.7);
    for (const k of sides) box(g, steel, [k * .282, .221, 0], .129, .453, .427, .034, 2.3);
    box(g, red, [0, .218, .177], .336, .258, .023, .011, 1.4);
    add(g, starShape(5, .117), yellow, [0, .218, .195], undefined, 0);
    rays(g, .415, .212, 1);
    g.rotation.set(.28, -.39, -.39, 'ZYX');
  },
  bonesaw(g) {
    const saw = group(g, [0, .133, 0]); saw.rotation.z = -.28;
    box(saw, steel, [-.059, 0, 0], .727, .189, .082);
    for (let j = 0; j < 7; j++) add(saw, new T.ConeGeometry(.052, .096, 4), white, [-.364 + .096 * j, -.123, 0], undefined, 1.65).rotation.z = 3.26;
    box(saw, white, [-.066, .042, .044], .585, .034, .012, .005, 0);
    box(saw, red, [.345, 0, 0], .21, .31, .164, .046, 2.45);
    bead(saw, yellow, [.341, 0, .084], .037);
    const bone = group(g, [0, -.203, .102]); bone.rotation.z = .16;
    box(bone, cream, [0, 0, 0], .519, .083, .087, .033);
    for (const k of sides) for (const y of sides) bead(bone, cream, [k * .258, y * .046, 0], .075, 1.95);
    g.rotation.set(.19, .19, .08);
  },
  slip(g) {
    oval(g, ruby, [0, -.23, 0], [.461, .062, .267], 2.7, 18);
    oval(g, red, [-.1, -.213, .066], [.29, .058, .187], 0, 14);
    for (const a of [-1.3, .14, 1.36]) {
      const peel = group(g); peel.rotation.y = a;
      line(peel, [[0, .055, 0], [0, .01, .15], [0, -.119, .29], [0, -.09, .418]], .065, yellow, 2.45);
      line(peel, [[0, .112, 0], [0, .064, .15], [0, -.062, .297], [0, -.029, .418]], .031, cream, 0);
      bead(peel, 0x8b532b, [0, -.089, .418], .064, 1.6);
    }
    line(g, [[0, 0, 0], [.033, .169, 0], [-.059, .31, 0]], .067, yellow, 2.5);
    box(g, 0x784529, [-.066, .319, 0], .12, .082, .135).rotation.z = .5;
    for (const x of [-.31, .295]) drop(g, [x, .07, 0], .052);
    g.rotation.set(.29, .16, -.09);
  },
  sauce(g) {
    add(g, band(.193, .493, .059), red, [0, -.129, 0], undefined, 3);
    add(g, tube(.096, .159, .187, 20), red, [0, .172, 0], undefined, 1.5);
    add(g, band(.103, .226), ruby, [0, .28, 0]);
    add(g, band(.127, .127, .021), green, [0, .412, 0]);
    add(g, band(.106, .037), cream, [0, .338, 0], undefined, 0);
    box(g, cream, [0, -.119, .164], .312, .327, .062, .025);
    const flame = [[-.081, -.219], [-.117, -.142], [-.079, -.051], [-.044, -.112], [.012, .019], [.117, -.128], [.087, -.208], [.012, -.243]];
    paint(g, red, flame, .197);
    paint(g, yellow, [[-.053, -.199], [.014, -.099], [.06, -.192], [.01, -.232]], .201);
    shine(g, [.131, .118, .151], .06);
    g.rotation.set(.18, .24, -.265);
  },
  adrenaline(g) {
    const shape = new T.Shape();
    shape.moveTo(0, -.398);
    shape.bezierCurveTo(-.765, .116, -.266, .639, 0, .261);
    shape.bezierCurveTo(.266, .639, .765, .116, 0, -.398);
    add(g, new T.ExtrudeGeometry(shape, { depth:.142, bevelSize:.045, bevelThickness:.051, bevelSegments:3, curveSegments:15 }), red, [0, 0, -.071], undefined, 3);
    const pulse = [[-.454, .024], [-.205, .024], [-.103, .214], [.021, -.109], [.089, .078], [.166, .024], [.439, .024]];
    for (let j = 1; j < pulse.length; j++) {
      const [x, y] = pulse[j-1], [a, b] = pulse[j];
      box(g, white, [(x+a)*.5, (y+b)*.5, .143], Math.hypot(a-x, b-y)+.026, .051, .021, .008, 0).rotation.z = Math.atan2(b-y, a-x);
    }
    shine(g, [-.265, .252, .138], .083);
    g.rotation.set(.13, -.311, .155);
  },
  hype(g) {
    const horn = group(g, [0, .072, 0]); horn.rotation.z = -Math.PI / 2;
    add(horn, tube(.333, .558, .126, 24), yellow);
    add(horn, band(.352, .086), red, [0, .28, 0]);
    add(horn, band(.291, .026), ruby, [0, .319, 0]);
    add(horn, band(.152, .183), navy, [0, -.307, 0]);
    add(horn, band(.113, .073), red, [0, -.402, 0]);
    box(g, blue, [-.186, -.171, 0], .125, .35, .161, .033).rotation.z = .267;
    add(g, starShape(5, .102), red, [.018, .058, .291], undefined, 0);
    rays(g, .55, .077, 1, teal);
    g.rotation.set(.19, -.435, .26, 'ZYX');
  },
  parts(g) {
    add(g, band(.147, .476, .033), green, [0, .072, 0]);
    add(g, band(.158, .295, .04), 0xce8443, [0, -.24, 0]);
    for (const k of sides) {
      box(g, cream, [0, k * .424, 0], .095, .165, .093, .025, 1.8);
      for (const x of sides) bead(g, cream, [x * .062, k * .504, 0], .067, 1.8);
    }
    add(g, band(.167, .079), plum, [0, -.112, 0], undefined, 1.75);
    for (let i = -1; i <= 1; i++) box(g, yellow, [.094 * i, -.112, .148 + (i === 0 ? .02 : 0)], .023, .126, .025, .009, 0).rotation.z = -.329;
    drop(g, [.26, -.19, .02], .058);
    g.rotation.set(.03, -.199, -.73);
  },
  sender(g) {
    const hand = group(g, [.067, -.043, 0]);
    box(hand, green, [0, 0, 0], .298, .261, .136, .058, 2.6);
    for (let i = 0; i < 4; i++) {
      const a = (i-1.5)*.102;
      oval(hand, green, [.199, a, .014], [.152 - Math.abs(a)*.321, .062, .068], 1.7, 12).rotation.z = a * .97;
    }
    oval(hand, green, [-.015, .166, .012], [.068, .155, .079], 2, 14).rotation.z = .418;
    box(hand, red, [-.149, 0, 0], .119, .332, .183, .033);
    box(hand, yellow, [-.191, 0, 0], .043, .35, .2, .012, 1.5);
    rays(g, -.198, -.046, -1, teal);
    g.rotation.set(.17, -.36, .267);
  },
  chicken(g) {
    chicken(g);
    for (const x of [-.073, 0, .073]) oval(g, red, [x, .361-Math.abs(x)*.45, 0], [.057, .096, .075], 2, 12).rotation.z = -x * 5;
    oval(g, white, [0, .164, 0], [.219, .213, .193], 2.6, 18);
    look(g, .09, .194, .164, .81);
    oval(g, 0xffac1a, [0, .094, .191], [.105, .049, .094], 1.7, 14);
    oval(g, ruby, [0, .045, .176], [.077, .036, .063], 1.4, 12);
    drop(g, [.291, .249, .01], .053, 0x60cbff);
    g.rotation.set(.125, -.23, -.133);
  },
  loan(g) {
    plate(g, blue, [[-.417, -.143], [-.321, .171], [-.176, .34], [.076, .462], [.044, .261], [.188, .041], [.372, -.112], [.302, -.243], [-.21, -.228]]);
    paint(g, 0x95e1ff, [[-.403, -.132], [-.304, .147], [-.18, .33], [.063, .447], [-.133, .222], [-.252, -.078]], .066);
    oval(g, white, [0, -.161, 0], [.455, .119, .164], 2, 18);
    const coin = group(g, [.211, -.162, .193]);
    disc(coin, 0xec8523, [0, 0, 0], .223, .071, 2.6);
    disc(coin, yellow, [0, 0, .038], .187, .032, 1.4);
    add(coin, starShape(5, .154), cream, [0, 0, .057], undefined, 0);
    shine(g, [.246, .224, .01], .091);
    g.rotation.set(.16, .28, .076);
  },
  corpse(g) {
    add(g, starShape(9, .536, .585), 0xff8d37, undefined, undefined, 2.65);
    add(g, starShape(9, .441, .651), yellow, [0, 0, .018], undefined, 0);
    oval(g, cream, [0, .069, .142], [.264, .229, .18], 2.5, 18);
    box(g, cream, [0, -.117, .158], .308, .227, .204, .037, 2.2);
    for (const k of sides) {
      oval(g, ink, [k * .109, .077, .294], [.073, .087, .041], 0, 12).rotation.z = -k * .43;
      box(g, ink, [k * .046, -.193, .26], .024, .076, .017, .007, 0);
    }
    oval(g, ink, [0, -.044, .266], [.033, .043, .021], 0, 12);
    g.rotation.set(.151, .272, -.126);
  },
  meat(g) {
    const crest = [[0, -.48], [-.268, -.255], [-.364, -.008], [-.394, .298], [-.194, .344], [0, .443], [.194, .344], [.394, .298], [.364, -.008], [.268, -.255]];
    plate(g, navy, crest, 0, .126);
    const inset = n => crest.map(([x, y]) => [x * n, y * n]);
    paint(g, steel, inset(.96), .08);
    paint(g, plum, inset(.797), .082);
    for (const k of sides) bead(g, yellow, [k * .304, .237, .085], .036, 1.1);
    const steak = group(g, [0, .019, .099]); steak.rotation.z = .39;
    oval(steak, cream, [0, 0, 0], [.229, .178, .075], 1.9, 18);
    oval(steak, red, [0, 0, .041], [.207, .145, .065], 0, 16);
    disc(steak, cream, [.057, .014, .109], .066, .032, 1.4);
    disc(steak, ruby, [.057, .014, .131], .033, .014, 0);
    g.rotation.set(.132, -.378, -.178);
  },
  grudge(g) {
    oval(g, 0xff514e, [0, 0, 0], [.384, .38, .305], 3, 24);
    look(g, .144, .021, .282, 1.24, true);
    line(g, [[-.131, -.187, .246], [0, -.137, .283], [.131, -.187, .246]], .025, ink, 0);
    const mark = group(g, [-.152, .236, .219]); mark.rotation.set(-.53, -.45, .24);
    box(mark, cream, [0, 0, .012], .138, .033, .016, .007, 0);
    box(mark, cream, [0, 0, .012], .033, .117, .017, .007, 0);
    for (const [x, y, r] of [[-.341, .263, .062], [-.391, .353, .083], [.374, .18, .057]]) bead(g, white, [x, y, 0], r, 1.65);
    g.rotation.set(.074, .257, -.101);
  },
  pinata(g) {
    add(g, band(.019, .211), plum, [0, .414, 0], undefined, 1.5);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6, spike = group(g);
      spike.rotation.z = a;
      add(spike, tube(.014, .261, .11, 8), [teal, pink, yellow][i%3], [0, .302, 0], undefined, 2);
      add(spike, band(.077, .043), cream, [0, .296, 0], undefined, 0);
      bead(spike, [pink, teal, red][i%3], [0, .439, 0], .039, 1.3);
    }
    disc(g, purple, [0, 0, .016], .256, .158, 2.5);
    disc(g, pink, [0, 0, .098], .226, .066, 1.75);
    disc(g, yellow, [0, 0, .142], .164, .045, 1.2);
    add(g, starShape(5, .141), cream, [0, 0, .171], undefined, 0);
    g.rotation.set(.18, .278, -.124);
  },
  rope(g) {
    for (const k of sides) {
      const post = group(g, [k * .338, 0, 0]); post.rotation.z = -k * .128;
      add(post, band(.061, .561), 0xab5936);
      add(post, band(.075, .061), yellow, [0, .211, 0], undefined, 1.6);
      add(post, band(.077, .076), ruby, [0, -.003, 0], undefined, 1.9);
    }
    const knots = [[-.378, .051, .069], [-.277, -.053, .115], [-.151, .071, .117], [-.035, -.071, .117], [.094, .053, .117], [.213, -.093, .12], [.342, .019, .114], [.386, -.078, .084]];
    line(g, knots, .057, 0xf16b87, 2.7);
    line(g, knots.map(([x, y, z]) => [x, y + .027, z + .042]), .014, 0xffafba, 0);
    drop(g, [.214, -.274, .077], .052);
    g.rotation.set(.162, -.161, .236);
  },
  crowd(g) {
    box(g, red, [0, -.107, 0], .613, .464, .484, .039, 2.7);
    box(g, pink, [0, .139, 0], .669, .145, .534, .03, 2.65);
    box(g, yellow, [0, -.055, 0], .129, .577, .554, .021, 1.6);
    box(g, yellow, [0, -.055, 0], .68, .575, .111, .021, 1.3);
    for (const k of sides) {
      const loop = add(g, new T.TorusGeometry(.108, .044, 8, 20), yellow, [k * .127, .291, 0], [1.18, .707, 1], 1.8);
      loop.rotation.z = k * .574;
    }
    bead(g, 0xffa529, [0, .249, .024], .076);
    shine(g, [-.178, -.091, .247]);
    g.rotation.set(.257, -.457, -.088, 'ZYX');
  },
  potato(g) {
    fuse(g, .287);
    oval(g, 0xd99042, [0, -.023, 0], [.309, .363, .259], 3, 22).rotation.z = -.436;
    look(g, .119, .013, .237);
    for (const [x, y] of [[-.083, .215], [-.211, -.093], [.189, -.137], [.213, .142], [-.052, -.242]]) {
      oval(g, 0x9e582f, [x, y, .143], [.031, .023, .055], 0, 10);
    }
    line(g, [[-.072, -.084, .247], [0, -.135, .239], [.09, -.083, .242]], .019, ink, 0);
    g.rotation.set(.11, -.188, -.128);
  },
  laugh(g) {
    fuse(g, .326);
    oval(g, 0x433875, [0, 0, 0], [.347, .347, .347], 2.8, 24);
    for (const k of sides) {
      const x = k * .131;
      line(g, [[x - .071, .043, .279], [x, .112, .313], [x + .071, .04, .294]], .026, white, 0);
    }
    oval(g, ink, [0, -.101, .269], [.192, .128, .083], 0, 16);
    oval(g, red, [.005, -.155, .315], [.111, .053, .034], 0, 12);
    box(g, white, [0, -.035, .334], .262, .05, .04, .014, 0);
    shine(g, [-.159, .192, .247], .079);
    g.rotation.set(.089, .179, .188);
  },
  encore(g) {
    const arc = new T.TorusGeometry(.331, .071, 10, 35, TAU * .84);
    add(g, arc, purple, undefined, undefined, 2.8).rotation.z = 2.505;
    plate(g, teal, [[.111, .491], [-.153, .324], [.111, .17]], .021, .145, 2.2);
    const bolt = [[.017, .228], [-.154, -.048], [-.023, -.043], [-.08, -.237], [.158, .054], [.032, .058], [.112, .228]];
    plate(g, yellow, bolt, .079, .062, 2);
    shine(g, [.325, -.137, .072], .082);
    g.rotation.set(.147, .225, -.067);
  },
  nine(g) {
    for (const k of sides) {
      const ear = group(g, [k * .235, .192, 0]); ear.rotation.z = -k * .427;
      add(ear, new T.ConeGeometry(.161, .31, 4), 0xffa22f, [0, .056, 0], [1, 1, .75], 2.4);
      add(ear, new T.ConeGeometry(.093, .197, 4), pink, [0, .051, .057], [1, 1, .669], 0);
    }
    oval(g, 0xffa83f, [0, -.027, 0], [.351, .282, .248], 2.9, 20);
    for (const k of sides) {
      oval(g, cream, [k * .088, -.128, .215], [.115, .077, .048], 0, 14);
      for (const y of [-.048, -.133]) box(g, ink, [k * .321, y, .177], .168, .021, .023, .007, 0).rotation.z = k * (y + .092)*5;
      oval(g, 0xd66c2a, [k * .065, .178, .153], [.024, .061, .03], 0, 10).rotation.z = k * .249;
    }
    look(g, .128, .003, .217, 1.08);
    oval(g, pink, [0, -.092, .268], [.042, .032, .022], 1.1, 10);
    add(g, new T.TorusGeometry(.128, .021, 6, 20), yellow, [0, .329, .027], [1.322, .376, 1], 1.45);
    g.rotation.set(.124, -.227, .114);
  },
  headless(g) {
    chicken(g);
    add(g, band(.181, .042), ruby, [0, .149, 0], undefined, 2);
    oval(g, red, [0, .161, 0], [.151, .029, .144], 0, 14);
    for (const k of [-1, 0, 1]) drop(g, [k * .13, .312 - Math.abs(k)*.064, 0], k ? .043 : .057);
    g.rotation.set(.232, .31, -.134);
  },
  final(g) {
    add(g, starShape(11, .528, .693), coral, undefined, undefined, 2.43);
    add(g, starShape(11, .467, .706), yellow, [0, 0, .015], undefined, 0);
    oval(g, green, [0, -.021, .187], [.314, .272, .172], 2.8, 20);
    for (const k of sides) {
      const horn = group(g, [k * .207, .124, .184]);
      horn.scale.x = k;
      plate(horn, cream, [[-.057, .045], [.077, .127], [.15, .265], [.192, .128], [.143, -.017], [.055, -.075]], 0, .098, 2.1);
    }
    look(g, .127, .011, .346, 1.056, true);
    oval(g, ink, [0, -.122, .312], [.152, .078, .053], 0, 14);
    oval(g, red, [0, -.165, .352], [.072, .031, .018], 0, 10);
    for (const k of sides) add(g, tube(.039, .083, .002, 8), cream, [k * .076, -.116, .366], undefined, 0);
    g.rotation.set(.046, -.233, -.105);
  },
};

export function perkModel(scene, id) {
  const model = group(scene);
  models[id](model);
  return fitIcon(bake(model));
}
