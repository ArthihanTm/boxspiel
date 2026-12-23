// Aussehen der neuen Figuren: Axolotl, Gleithörnchen, Waschbär und Kugelfisch.
// Gleiche Maße wie in boxers.js, Kopf um den Ursprung, +z nach vorne, k = 1 ist die eigene linke Seite.
import { T, C, V, group, oval, add, band, line, rbox } from './art.js';

const sides = [-1, 1], UP = V(0, 1, 0);
const tilt = (p, c, xyz, size, rot, width = 0) => { const o = oval(p, c, xyz, size, width, 16); o.rotation.set(...rot); return o; };
const cone = (p, c, xyz, r, h, dir, width = 1.4, seg = 8) => { const o = add(p, new T.ConeGeometry(r, h, seg), c, xyz, undefined, width); o.quaternion.setFromUnitVectors(UP, V(...dir).normalize()); return o; };
const smileLine = (p, w, y = 0) => line(p, [[-w, .022 + y, -.03], [-w * .55, -.018 + y, .004], [0, -.032 + y, .014], [w * .55, -.018 + y, .004], [w, .022 + y, -.03]], .009);

const GILL = 0xe8437f, DARK = 0x3a3550, SNOW = 0xfff3e2, SPOT = 0xf08a2c;
// Stacheln gleichmäßig um eine Kugel, vorne bleibt das Gesicht frei
const spikes = (p, n, [x, y, z], [rx, ry, rz], h, keep) => {
  for (let i = 0; i < n; i++) {
    const v = 1 - 2 * (i + .5) / n, a = i * 2.39996, r = Math.sqrt(1 - v * v), d = [Math.cos(a) * r, v, Math.sin(a) * r];
    if (keep(d)) cone(p, 0xfff2c4, [x + d[0] * rx, y + d[1] * ry, z + d[2] * rz], .036, h, d, 1.5, 6);
  }
};

const axel = {
  belly: 0xffdce8, eyes: { x: .15, y: .03, z: .232 }, jaw: [0, -.085, .272], neck: -.26,
  face(g, fur) {
    oval(g, fur, [0, 0, 0], [.372, .272, .285], 3.6, 38);
    for (const k of sides) {
      tilt(g, 0xff7fae, [k * .235, -.072, .2], [.058, .027, .012], [0, k * .75, 0]);
      for (const j of [0, 1]) oval(g, 0xe27aa6, [k * (.07 + j * .045), .17 - j * .035, .228 - j * .012], [.013, .013, .008], 0, 8);
    }
  },
  tuft(g) { // drei gefiederte Kiemen auf jeder Seite
    for (const k of sides) for (const [a, len, z] of [[.95, .25, -.04], [.32, .3, -.07], [-.35, .23, -.05]]) {
      const dx = Math.cos(a) * k, dy = Math.sin(a), x = k * .3, y = .03 + a * .1;
      line(g, [[x, y, z], [x + dx * len * .5, y + dy * len * .5 + .02, z - .03], [x + dx * len, y + dy * len + .05, z - .03]], .029, GILL, 2);
      for (let i = 1; i < 6; i++) for (const s of sides) { const q = i / 5.2 * len; tilt(g, 0xff6fa0, [x + dx * q - dy * s * .035, y + dy * q + Math.abs(dx) * s * .035 + .035 * i / 5, z - .03], [.017, .042, .015], [0, 0, a * k + (s > 0 ? -k * .5 : k * .5 + Math.PI)], 1); }
    }
  },
  mouth(upper, smile) { for (const k of sides) oval(upper, 0xd3608f, [k * .03, -.02, .287], [.008, .008, .005], 0, 8); smileLine(smile, .16); tilt(smile, 0xff6f92, [.055, -.045, .012], [.034, .03, .014], [0, 0, .2], 1.3); },
  tail(g, fur) { // flacher Ruderschwanz
    tilt(g, fur, [0, .02, -.2], [.085, .085, .25], [.25, 0, 0], 2.4); const fin = new T.Shape(); fin.moveTo(0, -.02); fin.quadraticCurveTo(.2, .24, .5, .13); fin.quadraticCurveTo(.62, .02, .48, -.1); fin.quadraticCurveTo(.2, -.17, 0, -.02);
    const o = add(g, new T.ExtrudeGeometry(fin, { depth: .025, bevelThickness: .01, bevelSize: .012, bevelSegments: 2 }), 0xff86b4, [.012, .02, -.08], undefined, 2.2); o.rotation.y = Math.PI / 2;
  },
  nose(g, fur) { oval(g, fur, [0, .005, -.06], [.16, .052, .12], 2.5, 28); oval(g, 0xff6f92, [0, -.03, -.045], [.12, .036, .1], 1.4, 24); for (const k of sides) oval(g, 0xd3608f, [k * .04, .05, -.01], [.009, .007, .01], 0, 8); },
  far(blob, s) { for (const k of sides) for (const y of [1.44, 1.66, 1.88]) blob(GILL, [k * .47, y, -.04], [.16, .07, .06]); },
};

const nutmeg = {
  belly: SNOW, eyes: { x: .118, y: .035, z: .255 }, jaw: [0, -.13, .3], neck: -.29,
  face(g, fur) {
    oval(g, fur, [0, 0, 0], [.325, .308, .29], 3.6, 38);
    for (const k of sides) {
      tilt(g, 0x6b4630, [k * .125, .03, .2], [.125, .125, .068], [0, k * .35, 0]); // dunkle Augenringe
      tilt(g, SNOW, [k * .13, -.12, .19], [.13, .1, .1], [0, k * .3, 0], 1.6);
      oval(g, fur, [k * .215, .272, -.05], [.09, .12, .06], 3); oval(g, 0xf0b79a, [k * .218, .272, -.008], [.053, .078, .03], 1.2);
      for (const j of [0, 1]) line(g, [[k * .2, -.1 - j * .035, .24], [k * .31, -.085 - j * .055, .245], [k * .39, -.075 - j * .08, .22]], .0045);
    }
  },
  tuft(g, spec) { // Fliegerbrille auf der Stirn
    add(g, band(.315, .06, .02), 0x7a3f2a, [0, .165, 0], [1, 1, .91], 2).rotation.x = -.18;
    for (const k of sides) { const o = group(g, [k * .096, .198, .247]); o.rotation.set(Math.PI / 2 - .55, 0, -k * .25); add(o, band(.088, .05, .015), spec.trim, undefined, undefined, 2); add(o, band(.064, .056, .012), 0x6fd8f2, undefined, undefined, 1); }
    for (const x of [-.03, .03]) cone(g, 0x8f6343, [x, .33, -.02], .035, .13, [x * 6, 1, -.25], 2);
  },
  mouth(upper, smile) { oval(upper, 0x4a2b2f, [0, -.062, .3], [.04, .029, .03], 1.2, 16); smileLine(smile, .07); for (const k of sides) add(smile, rbox(.033, .052, .018, .007), C.white, [k * .018, -.052, .01], undefined, 1.2); },
  tail(g) { // breiter, flacher Schwanz als Steuerruder
    tilt(g, 0xa47650, [0, .1, -.2], [.115, .07, .22], [.75, 0, 0], 2.4); tilt(g, 0x8f6343, [0, .36, -.36], [.15, .24, .065], [-.25, 0, 0], 2.6); tilt(g, SNOW, [0, .53, -.33], [.085, .11, .055], [-.2, 0, 0], 1.6);
  },
  nose(g, fur) { oval(g, SNOW, [0, .004, -.06], [.125, .052, .11], 2.4, 28); oval(g, 0x4a2b2f, [0, .05, -.012], [.034, .02, .025], 1, 16); for (const k of sides) line(g, [[k * .09, .03, -.05], [k * .19, .045, -.05], [k * .27, .035, -.07]], .004); },
  far(blob, s) { for (const k of sides) blob(s.fur, [k * .25, 1.96, 0], [.11, .16, .08]); blob(0x8f6343, [0, 1.25, -.42], [.19, .38, .1]); },
};

const rico = {
  belly: 0xdfe5ee, eyes: { x: .11, y: .025, z: .26 }, jaw: [0, -.128, .318], neck: -.29,
  face(g, fur) {
    oval(g, fur, [0, 0, 0], [.33, .306, .288], 3.6, 38);
    for (const k of sides) {
      tilt(g, DARK, [k * .145, .018, .193], [.158, .098, .082], [0, k * .42, -k * .3]); // die Maske
      tilt(g, SNOW, [k * .15, .138, .2], [.108, .033, .05], [-.35, k * .45, -k * .22]);
      tilt(g, SNOW, [k * .27, -.1, .09], [.085, .075, .1], [0, k * .5, k * .4], 1.8);
      cone(g, fur, [k * .215, .285, -.05], .1, .2, [k * .38, 1, 0], 3, 12); cone(g, DARK, [k * .216, .272, -.008], .06, .13, [k * .38, 1, 0], 1, 12);
    }
    tilt(g, SNOW, [0, -.112, .215], [.13, .1, .1], [0, 0, 0], 1.7);
  },
  tuft(g) { for (const x of [-.06, 0, .06]) tilt(g, 0x6d7488, [x, .3 - Math.abs(x) * .3, .02], [.035, .085, .04], [-.5, 0, -x * 5], 2); },
  mouth(upper, smile) { oval(upper, C.ink, [0, -.07, .316], [.052, .038, .04], 1, 18); oval(upper, 0x80799d, [-.014, -.053, .345], [.018, .008, .006], 0, 10); smileLine(smile, .08); cone(smile, C.white, [.05, -.032, .008], .014, .036, [0, -1, 0], 1); },
  tail(g, fur) { // geringelt
    for (let i = 0; i < 6; i++) tilt(g, i % 2 ? DARK : fur, [0, -.02 + i * i * .017, -.1 - i * .085 + i * i * .004], [.095 + Math.sin(i / 5 * Math.PI) * .045, .095 + Math.sin(i / 5 * Math.PI) * .045, .07], [.12 * i, 0, 0], 2.2);
  },
  nose(g, fur) { oval(g, SNOW, [0, .004, -.06], [.115, .052, .115], 2.4, 28); oval(g, C.ink, [0, .054, -.006], [.044, .026, .03], 1, 18); oval(g, 0x80799d, [-.013, .076, -.012], [.013, .005, .008], 0, 10); for (const k of sides) oval(g, DARK, [k * .1, .012, -.115], [.05, .04, .05], 0, 12); },
  far(blob, s) { for (const k of sides) blob(s.fur, [k * .25, 1.97, -.02], [.1, .17, .08]); blob(DARK, [0, 1.68, .13], [.36, .1, .26]); blob(DARK, [0, .95, -.42], [.13, .13, .22]); blob(s.fur, [0, 1.08, -.66], [.12, .14, .16]); },
};

const puff = {
  belly: 0xfff4d8, eyes: { x: .152, y: .055, z: .235 }, jaw: [0, -.1, .3], neck: -.3,
  face(g, fur) {
    oval(g, fur, [0, 0, 0], [.368, .33, .31], 3.6, 38); oval(g, 0xfff4d8, [0, -.13, .075], [.3, .2, .24], 0);
    for (const [x, y, z, r] of [[-.12, .25, .14, .042], [.06, .285, .1, .05], [.19, .2, .16, .03], [-.24, .17, .1, .032], [-.02, .31, -.06, .04]]) oval(g, SPOT, [x, y, z], [r, r * .8, r], 0, 12);
    for (const k of sides) { const f = tilt(g, 0xff9d3c, [k * .39, -.03, -.03], [.1, .075, .025], [0, k * .5, k * .35], 2.2); for (const j of [-1, 0, 1]) line(f, [[-k * .4, j * .2, 1.05], [k * .75, j * .55, .75]], .05); }
  },
  tuft(g) { const fin = new T.Shape(); fin.moveTo(-.12, 0); fin.quadraticCurveTo(-.09, .15, .05, .17); fin.quadraticCurveTo(.02, .07, .12, 0); fin.lineTo(-.12, 0); add(g, new T.ExtrudeGeometry(fin, { depth: .03, bevelThickness: .012, bevelSize: .014, bevelSegments: 2 }), 0xff9d3c, [-.015, .305, -.03], undefined, 2.2).rotation.y = Math.PI / 2; },
  mouth(upper, smile) { // Kussmund mit zwei Zahnplatten
    for (const k of sides) oval(upper, 0xb06f1a, [k * .025, -.03, .3], [.007, .007, .005], 0, 8);
    oval(smile, 0xff8f78, [0, -.02, .012], [.078, .058, .042], 1.9); oval(smile, 0x631e35, [0, -.02, .037], [.047, .03, .022], 1); for (const k of sides) add(smile, rbox(.026, .02, .012, .005), C.white, [k * .014, -.008, .056], undefined, .8);
  },
  tail(g) { tilt(g, 0xff9d3c, [0, .06, -.1], [.045, .05, .1], [0, 0, 0], 2); for (const a of [-.6, 0, .6]) tilt(g, 0xff9d3c, [0, .06 + a * .16, -.25], [.022, .058, .13], [a, 0, 0], 2); },
  // Stacheln, die beim Aufblähen herausfahren
  headSpikes: g => spikes(g, 46, [0, 0, 0], [.38, .345, .325], .2, d => d[2] < .45 || d[1] > .72), bodySpikes: g => spikes(g, 44, [0, 1.09, 0], [.31, .3, .25], .2, d => d[1] > -.75 && Math.abs(d[0]) < .93),
  nose(g, fur) { oval(g, fur, [0, .004, -.075], [.15, .055, .115], 2.5, 28); oval(g, 0xff8f78, [0, .005, .015], [.075, .044, .042], 1.6, 20); for (const x of [-.07, .02, .09]) oval(g, SPOT, [x, .052, -.09], [.02, .008, .02], 0, 10); },
  far(blob, s) { blob(0xff9d3c, [0, 2.02, -.02], [.05, .14, .13]); for (const k of sides) blob(0xff9d3c, [k * .47, 1.6, -.03], [.12, .1, .05]); },
};

export const CREATURES = { 4: axel, 5: nutmeg, 6: rico, 7: puff };
// Flughaut zwischen Arm und Bein, eine Seite. Wird beim Segeln eingeblendet und mit dem Arm gespannt.
export function flap(parent, k) {
  const s = new T.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(k * .35, .02, k * .74, .1); s.quadraticCurveTo(k * .44, -.36, k * .3, -.82); s.quadraticCurveTo(k * .1, -.7, k * .02, -.62); s.lineTo(0, 0);
  return add(parent, new T.ExtrudeGeometry(s, { depth: .02, bevelThickness: .008, bevelSize: .01, bevelSegments: 1 }), 0xe5b98f, [k * .14, 1.27, -.06], undefined, 2.2);
}
