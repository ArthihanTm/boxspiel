// PRIME CUT: der gefallene Champion-Bulle als Insel
import { C, T, TAU, Q, clamp, mix, smooth, noise, capsule, ellipse, smax, curve, pathGap, WATER } from './studio.js';
import { rngOf, STEEL, STEELD, BONE, INK, PAPER, CARD, RED, tube, lathe, chain, boxring, sausage, cleaver, tooth, bone, steps, steak } from './bits.js';
const TAIL = curve([[222, -78], [262, -112], [292, -84], [284, -40], [262, -14], [268, 14]]), HOOK = [-92, -62], HEART = [-72, 26], BUCKLE = [76, 62];
const EYE = [-212, -92];
function field(x, z) {
  let d = smax(ellipse(x, z, -78, -22, 100, 92), ellipse(x, z, 40, -14, 130, 78), 40); d = smax(d, ellipse(x, z, 150, -28, 90, 88), 40);
  d = smax(d, capsule(x, z, -120, -52, -196, -74, 62, 50), 34); d = smax(d, capsule(x, z, -208, -74, -262, -28, 47, 35), 18); // Hals, Kopf
  d = smax(d, capsule(x, z, -196, -30, -240, 22, 24, 15), 12); // Unterkiefer
  d = Math.min(d, -capsule(x, z, -290, 14, -224, -14, 13, 7) ); // Maul
  for (const h of [[[-206, -112], [-232, -140], [-222, -176]], [[-176, -116], [-172, -150], [-142, -172]]]) d = smax(d, Math.max(capsule(x, z, ...h[0], ...h[1], 15, 11), capsule(x, z, ...h[1], ...h[2], 11, 4)), 8);
  d = smax(d, capsule(x, z, -110, 50, -138, 112, 38, 25), 24); d = smax(d, capsule(x, z, -138, 112, -178, 146, 25, 22), 12); d = Math.max(d, ellipse(x, z, -206, 162, 46, 36, .5)); d = Math.max(d, capsule(x, z, -192, 122, -166, 112, 14, 13)); // linkes Bein, Handschuh
  d = smax(d, capsule(x, z, -34, 60, -46, 176, 36, 25), 20); d = Math.max(d, capsule(x, z, -46, 178, -74, 190, 25, 18)); // Gipsbein
  d = smax(d, capsule(x, z, 122, 44, 116, 176, 42, 26), 22); d = Math.max(d, capsule(x, z, 114, 184, 88, 192, 24, 17)); // Schimmelbein
  d = smax(d, capsule(x, z, 194, 24, 250, 142, 46, 28), 24); d = Math.max(d, capsule(x, z, 252, 150, 232, 168, 25, 18)); // Grillbein
  d = Math.max(d, 9 - pathGap(TAIL, x, z)); d = Math.max(d, ellipse(x, z, 268, 26, 15, 20)); // Schwanz
  return d + noise(x * .045, z * .045) * 1.6;
}
const dome = (x, z, cx, cz, r, h) => h * smooth(1, 0, Math.hypot(x - cx, z - cz) / r);
function height(x, z) {
  const d = field(x, z); if (d < 0) return WATER + Math.max(-7, d * .22);
  let y = WATER + 2.6 * smooth(0, 7, d) + 2.2 * smooth(10, 60, d) + noise(x * .02, z * .02) * .8 * smooth(6, 30, d);
  y += dome(x, z, -92, -58, 86, 19) + dome(x, z, 168, -44, 82, 19); // Buckel und Hinterteil
  const back = smooth(0, 22, d) * smooth(-4, -34, z) * smooth(-70, -30, x) * smooth(130, 100, x); y += 9.5 * back; // Rückgrat
  const south = smooth(20, 44, Math.abs(z + 28)) ; const flank = smooth(-58, -34, x) * smooth(112, 92, x) * smooth(38, 10, z) * smooth(-16, 0, z); y += 8 * flank;
  const c = smooth(17, 10, Math.abs(z + 26 + Math.sin(x * .035) * 5)) * smooth(-66, -44, x) * smooth(120, 98, x); y = mix(y, 4.6, c); // Rippenschlucht
  const crater = Math.hypot(x - HEART[0], z - HEART[1]); y = mix(y, 6.5, smooth(33, 25, crater)); y += 3 * smooth(6, 0, Math.abs(crater - 32)); // Herzgrube
  { const u = (x - 160) * .93 + (z - 22) * .36, k = smooth(108, 126, x) * smooth(236, 214, x) * smooth(-16, -4, z) * smooth(74, 58, z); y += k * 2.6 * Math.sin(u * .27); } // Falten der Hose
  y += 4.5 * smooth(17, 13, Math.hypot(x - EYE[0], z - EYE[1])) * smooth(4, 9, Math.hypot(x - EYE[0], z - EYE[1])); // Augenlid
  { const b = Math.hypot(x - BUCKLE[0], z - BUCKLE[1]); y = mix(y, 9.6, smooth(35, 30, b)); }
  return y;
}
const inside = (poly, x, z) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, e] = poly[j]; if (b > z !== e > z && x < (c - a) * (z - b) / (e - b) + a) on = !on; } return on; };
// Teilstücke wie auf der Schneidetafel, das erste passende gilt
const G = [[-172, 66], [-96, 82], [-104, 300], [-320, 300], [-320, 70]], CUTS = [
  { id: 'glove', c: 0xd8283f, poly: [[-158, 108], [-150, 142], [-166, 170], [-160, 230], [-320, 230], [-320, 104]] },
  { id: 'wraps', c: 0xf4e6cf, poly: G },
  { id: 'cast', c: 0xf6f7fb, poly: [[-96, 82], [10, 80], [14, 230], [-104, 230]] },
  { id: 'mould', c: 0x7fb58c, poly: [[70, 80], [172, 72], [176, 100], [180, 240], [70, 240]] },
  { id: 'grill', c: 0x6b3a35, poly: [[172, 72], [330, 60], [330, 240], [180, 240], [176, 100]] },
  { id: 'spa', c: 0xffa9b8, poly: [[-330, -130], [-252, -104], [-236, -56], [-226, -24], [-330, 0]] },
  { id: 'head', c: 0xff8f9d, poly: [[-330, -200], [-140, -200], [-168, -120], [-172, -20], [-186, 60], [-330, 60]] },
  { id: 'chuck', c: 0xffab52, poly: [[-168, -120], [-140, -200], [-48, -200], [-50, -50], [-60, -8], [-172, -6]] },
  { id: 'brisket', c: 0xe85a78, poly: [[-172, -6], [-60, -8], [-22, 16], [-14, 90], [-96, 90], [-190, 80]] },
  { id: 'fat', c: 0xfdf3dc, poly: [[-48, -200], [118, -200], [112, -52], [-50, -50]] },
  { id: 'ribs', c: 0xd84a55, poly: [[-50, -50], [112, -52], [112, 12], [-22, 16], [-60, -8]] },
  { id: 'belt', c: 0xffc845, poly: [[-22, 16], [112, 12], [112, 100], [10, 100], [-14, 90]] },
  { id: 'rump', c: 0x9db4d6, poly: [[118, -200], [340, -200], [340, -8], [112, -8], [112, -52]] },
  { id: 'shorts', c: 0x3f78e0, poly: [[112, -8], [340, -8], [340, 80], [172, 84], [70, 84], [112, 60]] },
];
const cutAt = (x, z) => CUTS.find(q => inside(q.poly, x, z));
const rail = curve([[-86, -76], [-56, -84], [-10, -78], [44, -74], [96, -72], [140, -66], [176, -58]], 11);
export default {
  name: 'Prime Cut', size: 660, cells: 330, cliff: 0xc65a68, steep: .74, height,
  color(x, z, y) {
    const d = field(x, z); if (d < 5 + noise(x * .08, z * .08) * 2) return 0xffe2b8; const q = cutAt(x, z), n = noise(x * .05, z * .05); let c = q?.c ?? 0xff9aa5;
    if (q?.id === 'shorts') { const s = Math.abs(((x * .93 + z * .36) % 24 + 24) % 24 - 12); c = s < 3.6 ? 0xfdf8ee : c; }
    if (q?.id === 'ribs' && y < 8) c = 0xf08a86;
    if (q?.id === 'chuck' && n > .38) c = 0xffbe74; if (q?.id === 'mould' && n > .2) c = 0xa9d4a0; if (q?.id === 'grill') { const s = Math.abs(((x * .8 - z * .6) % 17 + 17) % 17 - 8.5); c = s < 2 ? 0x3a2030 : n > .3 ? 0x86483c : c; }
    if (q?.id === 'fat' && n > .3) c = 0xfff9ec; if (q?.id === 'rump' && n > .35) c = 0xb4c6e2;
    return c;
  },
  paint(g) {
    const line = (pts, w, c, dash) => { g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash ?? []); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); g.setLineDash([]); };
    const clip = new Path2D(); // Schnittlinien nur an Land
    for (const q of CUTS) { const l = [...q.poly, q.poly[0]]; for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 7); for (let k = 0; k < n; k += 2) { const s = t => [mix(a[0], b[0], t), mix(a[1], b[1], t)], u = s(k / n), v = s(Math.min(1, (k + 1.1) / n)); if (field(...u) > 3 && field(...v) > 3) line([u, v], 1.7, '#2a1157'); } } }
    // Wege: Sägemehl auf Blockbrettern
    const road = (pts, w = 5.4, c = '#fbe3b4', e = '#c98a54') => { const p = curve(pts, 5).filter(q => field(...q) > 1); line(p, w + 1, e); line(p, w, c); };
    road([[-236, -58], [-196, -66], [-150, -62], [-120, -58]]); road([[-196, -66], [-196, -30], [-222, 8]]); road([[-66, -60], [-48, -34], [-10, -30], [40, -22], [90, -30], [122, -30], [150, -44]], 6.5, '#ffd0c0', '#a8323f'); road([[-112, -34], [-118, 0], [-116, 40], [-134, 104], [-172, 138]]);
    road([[-100, 10], [-60, 62], [-38, 92], [-44, 150], [-52, 184]]); road([[-40, 66], [10, 68], [46, 64]]); road([[106, 64], [122, 78], [118, 130], [112, 180]], 5.4, '#e6e3bd', '#5f8a6a'); road([[118, 74], [170, 68], [204, 62], [226, 96], [246, 140]], 5.4, '#d9a07a', '#3a2030'); road([[190, -30], [206, 10], [206, 60]]); road([[-60, -88], [0, -88], [60, -86], [120, -76]], 5, '#ffffff', '#d9c3a0'); road([[-14, -80], [20, -112], [40, -88]], 3.5, '#d9ecff', '#a9c3e8');
    // Marktplatz, Herzgrube, Gürtelschnalle
    g.fillStyle = '#ffe9c4'; g.beginPath(); g.arc(...HOOK, 25, 0, TAU); g.fill(); line(curve(Array.from({ length: 25 }, (_, i) => [HOOK[0] + Math.cos(i / 24 * TAU) * 25, HOOK[1] + Math.sin(i / 24 * TAU) * 25]), 3), 1.4, '#a85a2a');
    g.fillStyle = '#b81f3d'; g.beginPath(); g.arc(...HEART, 24, 0, TAU); g.fill(); for (const [r, c] of [[33.5, '#a8651d'], [32, '#ffd95e'], [27, '#e0982b'], [25.6, '#fff0a8']]) { g.fillStyle = c; g.beginPath(); g.arc(...BUCKLE, r, 0, TAU); g.fill(); }
    line([[118, -90], [116, -40], [114, 20], [118, 70]], 9, '#fdf8ee'); // Hosenbund
    // Gleise
    for (const o of [[[136, -78], [214, -66]], [[134, -58], [220, -46]], [[136, -38], [220, -26]]]) { line(o, 4, '#6f7a9c'); line(o, 2.6, '#b89a7a', [1, 1.4]); for (const s of [-1, 1]) line(o.map(([x, z]) => [x, z + s * 1]), .5, '#2a1157'); }
  },
  places: [
    { t: 'CHOP TOWN', x: -92, z: -62 }, { t: 'THE RIB CAGE', x: 30, z: -26 }, { t: 'HEARTBREAK HOTEL', x: HEART[0], z: HEART[1] }, { t: 'MOLAR MARINA', x: -218, z: 4 }, { t: 'SNOUT SPA', x: -262, z: -52 }, { t: 'LEFT HOOK', x: -206, z: 162 }, { t: "ST. SHANK'S", x: -48, z: 150 }, { t: 'THE BUCKLE', x: BUCKLE[0], z: BUCKLE[1] }, { t: 'LOW BLOW', x: 176, z: 30 }, { t: 'FAT CHANCE', x: 34, z: -92 }, { t: 'RUMP STATION', x: 176, z: -56 }, { t: 'MEDIUM RARE', x: 236, z: 130 }, { t: 'BEST BEFORE', x: 114, z: 150 }],
  build(L) {
    const { pen, at, house, prop, heightAt: hy, signs, flatten } = L, r = rngOf(7), pick = a => a[Math.floor(r() * a.length)];
    const near = (x, z) => [x, hy(x, z), z];
    for (const [x, z, w, d, st, f, sg, ro] of [[-140, 26, 11, 9, 'brick', 2, null, 1.2], [-150, -6, 10, 9, 'shop', 1, null, 1.6], [-148, 52, 9, 8, 'western', 1, null, 1.1], [-24, 34, 10, 9, 'hotel', 2, null, -1.4], [-130, 72, 10, 8, 'cabin', 1, null, 1], [-38, 92, 10, 9, 'shop', 1, null, -1.4], [-10, 6, 11, 9, 'brick', 2, null, 0], [30, 2, 11, 8, 'factory', 1, null, 0], [66, 4, 10, 8, 'brick', 2, null, 0], [116, 106, 9, 8, 'cabin', 1, null, 1.5], [204, 0, 11, 9, 'western', 2, null, 1], [192, -8, 9, 8, 'hut', 1, null, 0], [-60, 178, 10, 8, 'shop', 1, null, 0]]) house({ x, z, w, d, style: st, floors: f, sign: sg, rot: ro, roof: st === 'cabin' || st === 'hut' ? 'gable' : 'flat', tone: Math.floor(r() * 6) });
    // — Fleischerhaken —
    { const [hx, hz] = HOOK, y = hy(hx, hz), p = pen.at(hx, y, hz, .5);
      tube(p, STEEL, [[-13, 13, 0], [-15.5, 5.5, 0], [-11, -3, 0], [-2, -6.5, 0], [7.5, -3, 0], [11, 6, 0], [8, 17, 0], [1.5, 27, 0], [0, 38, 0], [0, 54, 0]], t => t < .1 ? .25 + t * 20 : 2.35, 3.4, 90, 14);
      p.ring(STEEL, 0, 58, 0, 4.4, 1.35, 3.2); for (const k of [47, 49.4]) p.cyl(STEELD, 0, k, 0, 2.9, 1, 2); chain(p, STEELD, [0, 62, 0], [20, 60, 6], 2.6, -5); chain(p, STEELD, [20, 60, 6], [31, 25, 9], 2.6, 0);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; p.orb(0xd8324c, Math.cos(a) * 12.5, .1, Math.sin(a) * 4, 3.6, 1.3, 3, 2); } // Einstichstelle
      for (const [x, z] of [[-20, 0], [20, 6]]) boxring(at(hx + x * .72, hz + z + (x < 0 ? 15 : -17), .5), 7); }
    // — Chop Town —
    const town = [['shop', 'CHOP SHOP', 13, 10, 2], ['brick', 'BUTCHER', 12, 11, 3], ['western', 'OFFAL GOOD', 12, 9, 2], ['shop', 'BEEF & CO', 13, 10, 1], ['tower', 'PRIME INN', 12, 12, 4], ['brick', 'TENDER', 11, 10, 2], ['shop', 'NICE CUTS', 13, 10, 2], ['western', 'SALOIN', 13, 10, 2], ['tower', null, 11, 11, 3], ['brick', 'BONE BANK', 13, 11, 2]];
    town.forEach(([style, sign, w, d, floors], i) => { const a = i / town.length * TAU + .22, R = 39 + (i % 2) * 5, x = HOOK[0] + Math.cos(a) * R * 1.08, z = HOOK[1] + Math.sin(a) * R * .92; house({ x, z, rot: Math.atan2(HOOK[0] - x, HOOK[1] - z), w, d, floors, style, sign, tone: i, roof: 'flat', wide: i % 3 ? [] : [0], ...(sign === 'PRIME INN' ? { top: 24 } : {}) }); });
    for (const [x, z, w, d, st, f] of [[-146, -34, 11, 9, 'western', 1], [-150, -92, 11, 9, 'shop', 2], [-62, -112, 10, 9, 'brick', 2], [-106, -124, 11, 9, 'western', 2], [-134, -118, 10, 9, 'tower', 3], [-120, -14, 11, 9, 'shop', 1], [-90, -6, 10, 8, 'western', 1]]) house({ x, z, w, d, style: st, floors: f, rot: Math.atan2(HOOK[0] - x, HOOK[1] - z), roof: 'flat', tone: Math.floor(r() * 6) });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .5; prop(i % 3 ? 'stand' : 'umbrella', HOOK[0] + Math.cos(a) * 20, HOOK[1] + Math.sin(a) * 20, { w: 3.4, rot: -a, tone: i % 5 }); }
    cleaver(at(-126, -76, .5, hy(-126, -76) + 1.2), 1.15); at(-126, -76, .5).cyl(0xb67f4c, 0, 1.2, 0, 7, 3, 2.6);
    // — Die Schiene mit Haken —
    const top = rail.map(([x, z], i) => [x, Math.max(hy(x, z) + 9, 24 + 3 * Math.sin(i * .5)), z]);
    tube(pen, STEEL, top, .55, 2.2, 90, 8); top.forEach((q, i) => { if (i % 3 === 0) { const y = hy(q[0], q[2]); for (const s of [-1, 1]) pen.rod(0x5a4a8a, [q[0], y - 1, q[2] + s * 4], [q[0], q[1] + .4, q[2]], .42, 1.8); } else if (i % 3 === 1) { const [x, y, z] = q; tube(pen, STEEL, [[x, y, z], [x, y - 1.6, z], [x + 1, y - 2.6, z], [x, y - 3.6, z], [x - 1, y - 2.8, z]], .2, 1.4, 14, 6); if (i % 2) pen.at(x, y - 6.2, z, i).sculpt('ham', 0, 1.3); else for (let k = 0; k < 3; k++) sausage(pen, [0xc9603f, 0xe0785a, 0xb84a3a][k], [x - 1.4 + k * 1.4, y - 3.4, z], [x - .9 + k * 1.4, y - 6.8, z + .3], .6); } });
    // — Rippenkäfig: Rippen über der Schlucht, Zellen in den Wänden —
    for (let i = 0; i < 9; i++) { const x = -40 + i * 17, zc = -26 - Math.sin(x * .035) * 5, R = 24 - Math.abs(i - 4) * .8; tube(pen, BONE, Array.from({ length: 15 }, (_, k) => { const a = -.28 + k / 14 * (Math.PI + .56); return [x + Math.sin(a) * 3.5, 6 + Math.sin(a) * R * .92, zc + Math.cos(a) * R]; }), t => 1.35 + .75 * Math.sin(t * Math.PI), 3, 40, 9);
      if (i % 2) { const s = i % 4 === 1 ? 1 : -1; house({ x: x + 8.5, z: zc + s * 5.5, w: 8, d: 6, floors: 1, style: 'factory', roof: 'flat', rot: s > 0 ? Math.PI : 0, y: 4.6, ground: false, sign: ['CELL 13', 'PAROLE', 'HOLE', 'WARDEN'][(i - 1) / 2], doors: [0, 1] }); } else for (const s of [-1, 1]) pen.at(x + 6, 4.6, zc + s * 9).slab(0x7f86ad, 0, 0, 6, 1.1, 0, 2.2, 2.2); }
    for (let i = 0; i < 16; i++) { const x = -46 + i * 9.6 + r() * 3, z = -26 - Math.sin(x * .035) * 5 + (r() - .5) * 13; { const k = pick(['crate', 'crate', 'barrel', 'container']), big = k === 'container'; prop(k, x, z, { w: big ? 2.5 : 1.7, d: big ? 6.2 : 1.7, h: big ? 2.6 : 1.5, rot: big ? .3 * i : r() * 6, tone: i % 5 }); }; }
    for (const x of [-52, 108]) { const zc = -26 - Math.sin(x * .035) * 5; for (const s of [-1, 1]) pen.at(x, 3, zc + s * 11).slab(0x6d74a6, 0, 0, 4.4, 4.4, 0, 17, 2.8).box(C.yellow, 0, 17.6, 0, 5.4, 1.4, 5.4, 2.4); pen.box(0x3a3158, x, 17, zc, 1.4, 2.6, 18, 2.4); }
    // — Das Herz —
    { const [x, z] = HEART, y = hy(x, z), p = pen.at(x, y, z, .35); p.orb(0xd3122f, -5.2, 13, 0, 8.6, 9.6, 7.8, 3.4).orb(0xd3122f, 5.2, 13, 0, 8.6, 9.6, 7.8, 3.4).orb(0xc21030, 0, 7.4, 0, 9.4, 9.4, 7.8, 3).orb(0xc21030, 0, 1.8, 0, 6, 6.4, 5.4, 3); tube(p, 0x4f8fe0, [[-4, 20, 0], [-6, 26, 0], [-13, 28, 1], [-19, 22, 3], [-21, 8, 6], [-24, 0, 8]], 1.9, 2.6, 40, 10); tube(p, 0xff6a7a, [[4, 20, 0], [5, 28, 0], [12, 31, -2], [19, 25, -5], [22, 12, -8], [26, 0, -10]], 2.1, 2.6, 40, 10); tube(p, 0xff6a7a, [[0, 20, 2], [0, 25, 5], [4, 24, 13], [6, 14, 20], [8, 0, 26]], 1.6, 2.4, 40, 10); p.lit(1).orb(0xff8494, -7.4, 16.6, 5.2, 2.6, 2.2, 1.6);
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3, X = x + Math.cos(a) * 42, Z = z + Math.sin(a) * 40; if (Z < -4) continue; house({ x: X, z: Z, rot: Math.atan2(x - X, z - Z), w: 13, d: 9, floors: 2 + i % 2, style: 'hotel', roof: 'flat', tone: 0, sign: i === 1 ? 'HEARTBREAK' : i === 3 ? 'HOTEL' : null }); } p.lit(2).box(C.pink, 0, 0, 0, .1, .1, .1); }
    // — Maul-Hafen —
    for (const [x, z, a, s, u] of [[-203, -20, 1, 1, 0], [-214, -8, 1, 1.1, 0], [-226, 4, 1, 1, 0], [-238, 14, 1, .9, 0], [-222, -34, -.6, 1.15, 0], [-236, -28, -.6, 1, 0], [-250, -20, -.7, .95, 0], [-262, -10, -.7, .8, 0]]) tooth(at(x, z, a, Math.max(1.5, hy(x, z) - .5)), 7 * s, 7.5 * s, 6 * s, u ? C.yellow : 0xfffaf0);
    tooth(at(-226, 4, 1, hy(-226, 4) - .4), 7.2, 8, 6.2, C.yellow);
    tube(pen, 0xff5f7e, [[-206, 6, -26], [-222, 4.8, -16], [-240, 3.2, -4], [-262, 1.6, 6], [-276, 2.6, 13]], t => 5.6 - t * 1.6, 2.6, 40, 12); house({ x: -186, z: -28, w: 12, d: 10, floors: 2, roof: 'flat', style: 'shop', sign: 'FLOSS & BOSS', rot: -1.1, tone: 1 }); house({ x: -208, z: -46, w: 10, d: 8, style: 'warehouse', floors: 1, roof: 'flat', rot: -.6 }); house({ x: -178, z: -92, w: 10, d: 9, style: 'suburb', floors: 2, roof: 'gable', rot: .4, tone: 2 }); house({ x: -190, z: -56, w: 9, d: 8, style: 'hut', rot: 2, tone: 2 });
    for (const [x, z, a] of [[-262, 24, 2], [-276, 34, 1], [-284, 4, 2.4]]) prop('boat', x, z, { y: 1.7, w: 2.3, rot: a, s: 1.4 }); for (const [x, z, a] of [[-244, 24, -.8], [-222, 36, -.4]]) at(x, z, a, 2.8).box(0xb67f4c, 0, 0, 8, 3.4, .4, 20, 1.8);
    // Auge, Ohr, Nasenring
    { const p = at(EYE[0], EYE[1], .2); p.orb(0xfffaf0, 0, -1, 0, 9.4, 5.4, 9.4, 3); for (const a of [.78, -.78]) p.at(0, 4.6, 0, a).box(INK, 0, 0, 0, 10, .9, 2.4, 2); }
    { const y = hy(-276, -36); pen.ring(0xffc845, -284, y + 1, -36, 10, 1.7, 3.2, 0, .9).orb(C.white, -278, y + 9, -42, .8); }
    for (const [x, z, s] of [[-258, -62, 6], [-272, -46, 5]]) { const y = hy(x, z); pen.cyl(0xb8455e, x, y + .1, z, s, .8, 2.4, { n: 24 }).cyl(0x7fe6ee, x, y + .55, z, s * .84, .1, 0, { n: 24 }); for (let k = 0; k < 6; k++) pen.orb(0xf4fdff, x + (r() - .5) * 3, y + 3 + k * 2.4, z + (r() - .5) * 3, 1.5 + k * .42, 1.3 + k * .36, 1.5 + k * .42, 1.8); }
    house({ x: -244, z: -84, w: 14, d: 10, floors: 2, style: 'hotel', roof: 'flat', sign: 'SNOUT SPA', rot: -.6 }); house({ x: -230, z: -58, w: 9, d: 8, style: 'hut', rot: -1 });
    // Hörner
    for (const [b, m, e] of [[[-204, 7, -112], [-240, 26, -146], [-214, 52, -196]], [[-178, 7, -116], [-166, 28, -158], [-120, 46, -190]]]) tube(pen, 0xf0e2c4, [b, m, e], t => 9.5 * (1 - t) ** .8 + .5, 3.2, 40, 14);
    // — Linker Haken: Boxhandschuh —
    { const p = pen.at(-210, 0, 166, .5); p.orb(0xcf1b38, 0, 1, 0, 40, 17, 30, 3.8).orb(0xe2364a, -25, 5, -4, 20, 13, 24, 3); tube(p, 0xcf1b38, [[22, 6, -28], [6, 10, -36], [-14, 8, -34]], t => 9 * Math.sin(.4 + t * 2.3) ** .5, 3, 24, 12); p.at(36, 3, 0, 0, 1, 0, .1).box(0xfff6e3, 0, 4, 0, 8, 19, 42, 3); boxring(pen.at(-204, 17.6, 160, .5), 13, PAPER); boxring(pen.at(-228, 16.2, 178, .5), 8); }
    house({ x: -152, z: 118, w: 13, d: 11, floors: 2, style: 'brick', roof: 'flat', sign: 'GYM', rot: 1, tone: 0 }); house({ x: -122, z: 92, w: 11, d: 9, floors: 1, style: 'shop', roof: 'flat', sign: 'JAB BAR', rot: 1.2, tone: 4 });
    // — St. Shank's: Gips mit Unterschriften —
    house({ x: -36, z: 116, w: 24, d: 15, floors: 3, style: 'hotel', roof: 'flat', sign: "ST. SHANK'S", rot: Q, tone: 1 }); house({ x: -60, z: 150, w: 14, d: 11, floors: 2, style: 'brick', roof: 'flat', sign: 'MORGUE', rot: Q }); house({ x: -36, z: 168, w: 13, d: 10, floors: 1, style: 'shop', roof: 'flat', sign: 'STITCHES', rot: -Q, tone: 1 }); { const p = at(-38, 116, 0, hy(-36, 116) + 14); p.box(C.red, 0, 0, 0, 2.6, 8, 2.6, 2.4).box(C.red, 0, 0, 0, 2.6, 2.6, 8, 2.4); }
    for (const [x, z] of [[-56, 96], [-20, 96], [-26, 142], [-66, 172]]) prop('truck', x, z, { rot: r() * 6, tone: 0 }); for (const s of [-1, 1]) { const p = pen.at(-28 + s * 5, hy(-28, 186), 192); p.rod(0xb67f4c, [0, 0, 0], [0, 17, -8], .7, 2.2, 8).rod(0xb67f4c, [0, 17, -8], [-2.6 * s, 17, -8], .8, 2.2); }
    // — Gürtelschnalle —
    { const [x, z] = BUCKLE, y = hy(x, z), p = pen.at(x, y, z); lathe(p, 0xffc845, [[31.8, -4], [31, 1.4], [29, 3.2], [25.4, 3.2], [24.8, 1.6], [0, 1.6]], 3.2, 44); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; p.gem([C.red, C.teal, C.white][i % 3], Math.cos(a) * 28, 3.9, Math.sin(a) * 28, 1.6, 1.5, 1.6, 2.2); } house({ x, z, w: 18, d: 15, floors: 3, style: 'neon', roof: 'flat', sign: 'CASINO', y: y + 1.6, ground: false, wide: [0], tone: 0 }); { const q = p.at(0, 14, 0); q.lit(1).cyl(0xffd95e, 0, 9, 0, 8, 1.8, 3.2, { rx: Q }).box(INK, 0, 9, 1.1, 4.4, 1, .2).box(INK, 0, 11, 1.1, 1.3, 5.6, .2); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const a = -.5 + k * .42; q.leaf(0xffc845, s * (9.4 * Math.cos(a)), 9 + 9.4 * Math.sin(a), 0, 3.4, 2, 1.6, s * 1.2, -1); } } }
    for (const [x, z, s, st] of [[24, 44, 'PAWN', 'neon'], [6, 34, 'BET', 'shop'], [4, 58, 'LOANS', 'brick'], [42, 28, 'TICKETS', 'shop'], [90, 26, null, 'tower']]) house({ x, z, w: 11, d: 10, floors: 2, style: st, roof: 'flat', sign: s, rot: 1.3 });
    // — Low Blow: Buden in den Falten —
    for (let i = 0; i < 13; i++) { const x = 130 + (i % 5) * 20 + r() * 6, z = 6 + Math.floor(i / 5) * 22 + r() * 5; if (field(x, z) < 12) continue; house({ x, z, w: 7 + r() * 2.5, d: 6 + r() * 2, floors: i % 4 === 1 ? 2 : 1, style: pick(['hut', 'cabin', 'western']), rot: -.37 + (i % 2) * Math.PI, tone: i, roof: i % 3 ? 'gable' : 'flat', sign: i === 6 ? 'LOW BLOW' : null }); }
    // — Speckpiste —
    house({ x: 44, z: -80, w: 13, d: 10, floors: 2, style: 'chalet', sign: 'FAT CHANCE', rot: 0 }); house({ x: -28, z: -92, w: 9, d: 8, style: 'chalet', rot: .4 }); house({ x: 88, z: -88, w: 9, d: 8, style: 'chalet', rot: -.3 }); for (let i = 0; i < 9; i++) { const x = -40 + i * 18 + r() * 8, z = -100 + r() * 10; if (field(x, z) > 6) at(x, z, r() * 6).orb(0xfffaf0, 0, 1, 0, 4 + r() * 3, 3 + r() * 2.4, 4 + r() * 2, 2.6); } for (let i = 0; i < 10; i++) { const x = -20 + r() * 110, z = -104 + r() * 30; if (field(x, z) > 6) pen.at(x, hy(x, z), z).cone(0xffe0a8, 0, 4, 0, 1.9, 8, 2).cone(0xfffaf0, 0, 5.5, 0, 1.2, 5, 0); }
    // — Bahnhof —
    house({ x: 166, z: -98, w: 26, d: 11, floors: 2, style: 'brick', roof: 'flat', sign: 'RUMP STATION', rot: .12, wide: [0] }); for (const [a, b, z0] of [[[140, -78], [208, -67.5], 0], [[146, -57], [214, -47], 1], [[140, -38], [200, -29], 2]]) for (let i = 0; i < 6; i++) { if ((i + z0) % 5 === 3 && z0) continue; const t = (i + .5) / 6, x = mix(a[0], b[0], t), z = mix(a[1], b[1], t), rot = Q - Math.atan2(b[1] - a[1], b[0] - a[0]); i === 0 && z0 !== 1 ? at(x, z, rot, hy(x, z)).slab(0x3d4a94, 0, 0, 3, 8, .6, 3.4, 2.6).cyl(0x3d4a94, 0, 2.8, -2, 1.3, 5, 2.4, { rx: Q }).cyl(INK, 0, 5, -3.4, .5, 2, 2).box(C.yellow, 0, .7, -4.6, 3.2, .8, .6, 2) : prop(i % 3 ? 'container' : 'container', x, z, { w: 2.8, d: 9, h: 3.2, rot, tone: (i + z0) % 5, y: hy(x, z) + .5 }); }
    prop('crane', 222, -58, { rot: 2.4 }); house({ x: 228, z: -84, w: 12, d: 14, style: 'warehouse', roof: 'gable', wide: [0], rot: -.6, stock: 4.6 }); house({ x: 142, z: -20, w: 10, d: 8, style: 'factory', roof: 'flat', floors: 2, rot: 1 });
    // — Grill —
    { const p = pen; for (let i = 0; i < 9; i++) { const t = i / 8, x = mix(200, 252, t), z = mix(78, 150, t); p.at(x, hy(x, z) + 3.6, z, -.62).rod(STEELD, [-25, 0, 0], [25, 0, 0], .7, 2.2, 8); } for (const s of [-1, 1]) p.rod(STEELD, [200 + s * 20.5, 8, 76 - s * 14.6], [252 + s * 20.5, 8.6, 152 - s * 14.6], 1, 2.4, 8); for (let i = 0; i < 30; i++) { const x = 190 + r() * 76, z = 76 + r() * 86; if (field(x, z) > 4) p.lit(1).gem(pick([0xff6a2a, 0xffa23a, 0x5a2a34, 0xe0402a]), x, hy(x, z) + .3, z, 1.4 + r() * 1.4, 1.1, 1.4 + r() * 1.2, 1.6, r() * 6); } house({ x: 218, z: 92, w: 12, d: 10, floors: 2, style: 'brick', roof: 'flat', sign: 'WELL DONE', rot: 1, tone: 1 }); house({ x: 244, z: 132, w: 11, d: 9, floors: 1, style: 'factory', roof: 'flat', sign: 'SAUCE', rot: 1.2 }); prop('chimney', 262, 112); prop('chimney', 226, 152, {}); }
    // — Schimmel —
    for (let i = 0; i < 15; i++) { const x = 92 + r() * 48, z = 96 + r() * 98, s = 1.2 + r() * 2.8; if (field(x, z) > 7) at(x, z, r() * 6).cyl(0xf3ecd2, 0, 3 * s * .6, 0, .55 * s, 4 * s, 2.4, { top: .8 }).orb(pick([0x5fae9a, 0x9364dc, 0x7fc06a, 0xd9dc7a]), 0, 4.3 * s * .8, 0, 2.6 * s, 1.5 * s, 2.6 * s, 3); } house({ x: 104, z: 128, w: 10, d: 9, floors: 1, style: 'cabin', sign: 'BEST BEFORE', rot: 1.4 }); house({ x: 128, z: 162, w: 9, d: 8, floors: 2, roof: 'flat', style: 'cabin', rot: -1.4 }); house({ x: 100, z: 188, w: 9, d: 8, style: 'hut', rot: .6 });
    // Schwanzquaste, verstreute Deckung an den Wegen
    for (let i = 0; i < 12; i++) at(262 + r() * 14, 18 + r() * 20, r() * 6).cone(0x4a2a3a, 0, 2.6, 0, 1.6, 6.5, 2);
    for (let i = 0; i < 760; i++) { const x = (r() - .5) * 600, z = (r() - .5) * 400, d = field(x, z); if (d < 7) continue; const q = cutAt(x, z)?.id, y = hy(x, z), e = Math.abs(hy(x + 2, z) - hy(x - 2, z)) + Math.abs(hy(x, z + 2) - hy(x, z - 2)); if (e > 4 || Math.hypot(x - HOOK[0], z - HOOK[1]) < 30 || Math.hypot(x - BUCKLE[0], z - BUCKLE[1]) < 36 || Math.hypot(x - HEART[0], z - HEART[1]) < 34) continue; const p = pen.at(x, y, z, r() * 6);
      if (q === 'head' || q === 'spa') { r() < .6 ? tube(p, 0x9a4a3a, [[0, -.5, 0], [.3, 2, 0], [1.4, 4.2, .4]], t => .4 * (1 - t * .8), 1.6, 10, 6) : p.orb(0xff7f92, 0, .2, 0, 2.4, 1.3, 2, 2); }
      else if (q === 'chuck' || q === 'brisket' || q === 'belt' || q === 'wraps') r() < .4 ? prop('crate', x, z, { w: 1.8, d: 1.8, h: 1.6, rot: r() * 6 }) : r() < .5 ? bone(p.at(0, .7, 0, 0, 1, 0, .1), 4, .5) : steak(p, .9 + r() * .5);
      else if (q === 'fat') p.orb(0xfff6e0, 0, .3, 0, 2.6, 1.6, 2.2, 2.2); else if (q === 'glove') { if (z < 128) prop('barrel', x, z, { tone: 0 }); } else if (q === 'shorts') prop(pick(['crate', 'barrel', 'logs']), x, z, { w: 1.8, d: 1.8, h: 1.6, rot: r() * 6, tone: i % 5 }); else if (q === 'ribs') r() < .5 ? steak(p) : bone(p.at(0, .7, 0), 4, .5); else if (q === 'rump') prop(pick(['container', 'crate', 'barrel']), x, z, { w: 2.4, d: 6, h: 2.6, rot: r() * 6, tone: i % 5 }); else if (q === 'mould') p.orb(pick([0x5f9f7a, 0x8fc79a]), 0, .2, 0, 2.2, 1.2, 2, 2); else if (q === 'grill') p.gem(0x4a2a34, 0, .6, 0, 2, 1.5, 1.8, 2.2); else if (q === 'cast') prop(pick(['crate', 'barrel', 'bench']), x, z, { w: 1.8, d: 1.8, h: 1.5, rot: r() * 6 }); }
    L.fighters.push(...L.k.crew ?? []);
  },
  crew: [],
};
