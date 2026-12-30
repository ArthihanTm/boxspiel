// Prime Cut: Gelände der neuen Insel. Ein umgefallener Champion-Bulle liegt im Meer, Kopf im Westen, Beine im Süden.
// Ohne Three.js, läuft auch auf dem Server. Die Höhen liegen auf einem festen Raster:
// Boden im Bild und Boden in den Regeln sind dieselben Dreiecke.
export const LAKE = null, VOLCANO = null, RIVER = []; // gibt es nur auf der alten Insel
export const SIZE = 640, HALF = SIZE / 2, CELL = 4, N = SIZE / CELL, WATER = 2;

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
// Weiches Zufallsrauschen, überall gleich, von -1 bis 1
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}
// Weiche Kurve durch Punkte mit beliebig vielen Koordinaten
export const curve = (pts, step = 3) => {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(...p[2].map((v, c) => v - p[1][c])) / step));
    for (let k = 0; k < n; k++) { const t = k / n; out.push(p[0].map((_, c) => .5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t))); }
  }
  out.push(pts.at(-1)); return out;
};

// --- Umriss ---
// Formen als Abstand zum Rand, innen positiv
const capsule = (x, z, ax, az, bx, bz, r0, r1 = r0) => { const ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)); return mix(r0, r1, t) - Math.hypot(x - ax - ex * t, z - az - ez * t); };
const ellipse = (x, z, cx, cz, rx, rz, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot), u = (x - cx) * c - (z - cz) * s, v = (x - cx) * s + (z - cz) * c, k = Math.hypot(u / rx, v / rz), l = Math.hypot(u / (rx * rx), v / (rz * rz)); return l < 1e-9 ? Math.min(rx, rz) : clamp(k * (1 - k) / l, -400, Math.min(rx, rz)); };
const join = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; }; // weich zusammenwachsen
const TAIL = curve([[222, -78], [262, -112], [290, -84], [283, -40], [264, -12], [268, 14]]);
const tail = (x, z) => { let d = Infinity; for (const [a, b] of TAIL) d = Math.min(d, (a - x) ** 2 + (b - z) ** 2); return 10 - Math.sqrt(d); };
export function body(x, z) {
  let d = join(ellipse(x, z, -78, -22, 100, 92), ellipse(x, z, 36, -18, 130, 88), 40); d = join(d, ellipse(x, z, 150, -28, 90, 88), 40);
  d = join(d, ellipse(x, z, -94, -72, 86, 66), 30); d = join(d, ellipse(x, z, 166, -62, 78, 66), 30); // Buckel und Hinterteil
  d = join(d, capsule(x, z, -120, -52, -196, -74, 62, 50), 34); d = join(d, capsule(x, z, -208, -74, -262, -28, 47, 35), 18); // Hals, Kopf
  d = join(d, capsule(x, z, -196, -30, -240, 22, 24, 15), 12); // Unterkiefer
  d = Math.min(d, -capsule(x, z, -290, 14, -224, -14, 13, 7)); // Maul
  d = join(d, capsule(x, z, -110, 50, -138, 112, 38, 25), 24); d = join(d, capsule(x, z, -138, 112, -178, 146, 25, 22), 12); d = Math.max(d, ellipse(x, z, -206, 162, 46, 36, .5), capsule(x, z, -192, 122, -166, 112, 14, 13)); // linkes Bein mit Handschuh
  d = join(d, capsule(x, z, -34, 60, -46, 176, 36, 25), 20); d = Math.max(d, capsule(x, z, -46, 178, -74, 190, 25, 18)); // Gipsbein
  d = join(d, capsule(x, z, 122, 44, 116, 176, 42, 26), 22); d = Math.max(d, capsule(x, z, 114, 184, 88, 192, 24, 17)); // Schimmelbein
  d = join(d, capsule(x, z, 194, 24, 250, 142, 46, 28), 24); d = Math.max(d, capsule(x, z, 252, 150, 232, 168, 25, 18)); // Grillbein
  if (x > 200 && z < 60) d = Math.max(d, tail(x, z), ellipse(x, z, 268, 26, 15, 20)); // Schwanz mit Quaste
  d = join(d, 37 - Math.hypot(x - 76, z - 62), 10); // Gürtelschnalle, steht über den Bauch hinaus
  return d + noise(x * .045, z * .045) * 1.6;
}
// Flaches Wasser zwischen den Beinen, im Maul und hinter dem Schwanz. Man kann hindurchwaten, darum ist kein Bein eine Sackgasse.
const SHOALS = [[-286, 12, -222, -14, 11, 8], [-168, 160, -72, 166, 24, 24], [-92, 92, -112, 146, 26, 28], [-12, 112, 88, 114, 28, 28], [158, 92, 188, 150, 24, 28], [236, 10, 264, 26, 16, 14], [254, -66, 252, -14, 24, 20]];
export const shoal = (x, z) => { let d = -Infinity; for (const s of SHOALS) d = Math.max(d, capsule(x, z, ...s)); return d; };
const reach = (x, z) => Math.max(body(x, z), shoal(x, z));

// Höhenlinie 0 einer Funktion: die längste geschlossene Linie, einmal rundherum
export function outline(f, S = 5) {
  const n = Math.round(SIZE / S), v = new Float32Array((n + 1) ** 2), at = (i, j) => v[j * (n + 1) + i], next = new Map();
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v[j * (n + 1) + i] = f(i * S - HALF, j * S - HALF) || 1e-3;
  // Kante zwischen zwei Rasterpunkten: Nummer und Stelle, an der die Linie sie schneidet
  const spots = new Map(), cross = (i, j, a, b) => { const [p, q, r, s] = i * 1e3 + j < a * 1e3 + b ? [i, j, a, b] : [a, b, i, j], key = (q * (n + 1) + p) * 2 + (r > p ? 1 : 0); if (!spots.has(key)) { const t = at(p, q) / (at(p, q) - at(r, s)); spots.set(key, [(p + (r - p) * t) * S - HALF, (q + (s - q) * t) * S - HALF]); } return key; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], on = c.map(([a, b]) => at(a, b) > 0), cuts = [];
    for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; if (on[k] !== on[q]) cuts.push([cross(...c[k], ...c[q]), on[k]]); } // on: hier läuft man hinaus
    // Innen liegt immer auf derselben Seite, dann hängen die Stücke von selbst aneinander
    if (cuts.length === 2) { const [a, b] = cuts[0][1] ? cuts : [cuts[1], cuts[0]]; next.set(b[0], a[0]); }
    else if (cuts.length === 4) { const o = cuts[0][1] ? cuts : [...cuts.slice(1), cuts[0]]; next.set(o[3][0], o[0][0]); next.set(o[1][0], o[2][0]); }
  }
  let best = []; const seen = new Set();
  for (const start of next.keys()) { if (seen.has(start)) continue; const loop = []; for (let k = start; k !== undefined && !seen.has(k); k = next.get(k)) { seen.add(k); loop.push(spots.get(k)); } if (loop.length > best.length) best = loop; }
  // Sehr kurze Kanten weg, auf Zentimeter gerundet
  const out = []; for (const [x, z] of best) { const l = out.at(-1); if (!l || Math.hypot(l[0] - x, l[1] - z) > S * .44) out.push([Math.round(x * 100) / 100 + 0, Math.round(z * 100) / 100 + 0]); }
  return out;
}
export const bounds = outline(reach);

// Der Bulle ist nicht rund: ein Raster merkt sich je Feld die Kanten in der Nähe und ob die Feldmitte an Land liegt
const FIELD = 8, F = SIZE / FIELD, near = Array.from({ length: F * F }, () => []), depth = new Float32Array(F * F);
const edges = bounds.map(([ax, az], i) => { const [bx, bz] = bounds[(i + 1) % bounds.length], ex = bx - ax, ez = bz - az, l = Math.hypot(ex, ez); return { ax, az, bx, bz, ex, ez, l2: l * l, nx: -ez / l, nz: ex / l }; });
const crosses = (e, x, z) => (e.bz > z) !== (e.az > z) && x < (e.ax - e.bx) * (z - e.bz) / (e.az - e.bz) + e.bx;
const odd = (x, z) => { let on = false; for (const e of edges) if (crosses(e, x, z)) on = !on; return on; };
{ const [x, z] = [(edges[0].ax + edges[0].bx) / 2 + edges[0].nx * .01, (edges[0].az + edges[0].bz) / 2 + edges[0].nz * .01]; if (!odd(x, z)) for (const e of edges) { e.nx = -e.nx; e.nz = -e.nz; } } // Normalen zeigen an Land
const gapTo = (e, x, z) => { const t = clamp(((x - e.ax) * e.ex + (z - e.az) * e.ez) / e.l2), px = e.ax + e.ex * t, pz = e.az + e.ez * t; return [Math.hypot(x - px, z - pz), px, pz]; };
for (let j = 0; j < F; j++) for (let i = 0; i < F; i++) {
  const x = (i + .5) * FIELD - HALF, z = (j + .5) * FIELD - HALF; let d = Infinity;
  for (const e of edges) { const [g] = gapTo(e, x, z); if (g < d) d = g; if (g < FIELD * 1.75) near[j * F + i].push(e); } // reicht für jeden Punkt im Feld bis 8 m Abstand
  depth[j * F + i] = odd(x, z) ? d : -d;
}
const field = (x, z) => clamp(Math.floor((z + HALF) / FIELD), 0, F - 1) * F + clamp(Math.floor((x + HALF) / FIELD), 0, F - 1);
export function inside(x, z) {
  if (!(Math.abs(x) < HALF && Math.abs(z) < HALF)) return false;
  const k = field(x, z), d = depth[k]; if (Math.abs(d) > FIELD * .71) return d > 0;
  // Vom Punkt zur Feldmitte laufen und die Randkanten zählen
  const mx = (k % F + .5) * FIELD - HALF, mz = (Math.floor(k / F) + .5) * FIELD - HALF, ux = mx - x, uz = mz - z; let on = d > 0;
  for (const e of near[k]) { const q = ux * e.ez - uz * e.ex; if (!q) continue; const wx = e.ax - x, wz = e.az - z, t = (wx * e.ez - wz * e.ex) / q, s = (wx * uz - wz * ux) / q; if (t >= 0 && t < 1 && s >= 0 && s < 1) on = !on; }
  return on;
}
// Nächste Stelle am Rand: [Abstand, x, z, Kante]
function shore(x, z) {
  let list = Math.abs(x) < HALF && Math.abs(z) < HALF ? near[field(x, z)] : edges, best = [Infinity, 0, 0, null]; if (!list.length) list = edges;
  for (const e of list) { const g = gapTo(e, x, z); if (g[0] < best[0]) best = [g[0], g[1], g[2], e]; }
  return best;
}
// Abstand zum Rand, innen positiv. Weiter als ein paar Felder weg reicht der Wert der Feldmitte.
export function coast(x, z) {
  if (Math.abs(x) < HALF && Math.abs(z) < HALF) { const k = field(x, z); if (!near[k].length) return depth[k]; }
  const [d] = shore(x, z); return inside(x, z) ? d : -d;
}
// Zurück auf die Insel, mindestens margin vom Rand. Negativ erlaubt so viel Abstand draußen, etwa am Fallschirm.
export function keep(x, z, margin) {
  if (Math.abs(x) < HALF && Math.abs(z) < HALF && depth[field(x, z)] > margin + FIELD * .71) return { x, z };
  for (let n = 0; n < 8; n++) {
    const [d, px, pz, e] = shore(x, z), on = inside(x, z); if ((on ? d : -d) >= margin) break;
    let nx = e.nx, nz = e.nz; if (d > 1e-4) { const k = on ? 1 / d : -1 / d; nx = (x - px) * k; nz = (z - pz) * k; } // gerade weg vom nächsten Randpunkt, auch an Ecken
    x = px + nx * (margin + 1e-6); z = pz + nz * (margin + 1e-6);
  }
  return { x, z };
}

// --- Feste Punkte, um die sich Gelände und Orte drehen ---
export const HOOK = [-92, -62], HEART = [-72, 26], BUCKLE = [76, 62], EYE = [-212, -92], STATION = [176, -56], GLOVE = [-206, 162], GRILL = [232, 126], NOSTRILS = [[-257, -62, 7.5], [-273, -43, 6.5]];
export const canyon = x => -26 - Math.sin(x * .035) * 5; // Mitte der Rippenschlucht

// --- Teilstücke wie auf der Schneidetafel, das erste passende gilt ---
export const CUTS = [
  { id: 'glove', poly: [[-158, 108], [-150, 142], [-166, 170], [-160, 230], [-320, 230], [-320, 104]] },
  { id: 'wraps', poly: [[-172, 66], [-96, 82], [-104, 300], [-320, 300], [-320, 70]] },
  { id: 'cast', poly: [[-96, 82], [10, 80], [14, 230], [-104, 230]] },
  { id: 'mould', poly: [[70, 80], [172, 72], [176, 100], [180, 240], [70, 240]] },
  { id: 'grill', poly: [[172, 72], [330, 60], [330, 240], [180, 240], [176, 100]] },
  { id: 'spa', poly: [[-330, -130], [-252, -104], [-236, -56], [-226, -24], [-330, 0]] },
  { id: 'head', poly: [[-330, -200], [-140, -200], [-168, -120], [-172, -20], [-186, 60], [-330, 60]] },
  { id: 'chuck', poly: [[-168, -120], [-140, -200], [-48, -200], [-50, -50], [-60, -8], [-172, -6]] },
  { id: 'brisket', poly: [[-172, -6], [-60, -8], [-22, 16], [-14, 90], [-96, 90], [-190, 80]] },
  { id: 'fat', poly: [[-48, -200], [118, -200], [112, -52], [-50, -50]] },
  { id: 'ribs', poly: [[-50, -50], [112, -52], [112, 12], [-22, 16], [-60, -8]] },
  { id: 'belt', poly: [[-22, 16], [112, 12], [112, 100], [10, 100], [-14, 90]] },
  { id: 'rump', poly: [[118, -200], [340, -200], [340, -8], [112, -8], [112, -52]] },
  { id: 'shorts', poly: [[112, -8], [340, -8], [340, 80], [172, 84], [70, 84], [112, 60]] },
];
const within = (poly, x, z) => { let on = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [c, e] = poly[j]; if (b > z !== e > z && x < (c - a) * (z - b) / (e - b) + a) on = !on; } return on; };
export const cutAt = (x, z) => (Math.hypot(x - BUCKLE[0], z - BUCKLE[1]) < 37 ? 'belt' : CUTS.find(q => within(q.poly, x, z))?.id ?? 'chuck');
export const beach = (x, z) => body(x, z) < 5 + noise(x * .08, z * .08) * 2;

// --- Wege --- w: Breite, kind: Belag
export const ROADS = [
  { id: 'neck', w: 6, pts: curve([[-244, -50], [-222, -62], [-190, -58], [-156, -66], [-122, -60]]) },
  { id: 'jaw', w: 5, pts: curve([[-190, -58], [-186, -34], [-200, -12], [-222, 10]]) },
  { id: 'gut', w: 7, kind: 'steel', pts: curve([[-68, -60], [-50, -58], [-41, -44], ...[-34, -10, 16, 42, 68, 94].map(x => [x, canyon(x)]), [118, -30], [140, -44]]) },
  { id: 'chest', w: 6, pts: curve([[-108, -36], [-122, -12], [-112, 14], [-118, 44], [-132, 82], [-142, 110], [-168, 134]]) },
  { id: 'vein', w: 5, pts: curve([[-112, 14], [-102, 24]]) },
  { id: 'shin', w: 6, kind: 'plaster', pts: curve([[-46, 40], [-34, 66], [-44, 94], [-40, 122], [-48, 150], [-52, 182]]) },
  { id: 'belly', w: 6, pts: curve([[-34, 66], [-6, 62], [18, 72], [44, 62]]) },
  { id: 'flank', w: 5, pts: curve([[-48, 6], [-20, 12], [10, 4], [38, 14], [70, 6], [102, 12], [124, 26]]) },
  { id: 'hip', w: 5, pts: curve([[106, 62], [124, 66], [132, 84], [120, 108], [124, 134], [112, 158], [110, 184]]) },
  { id: 'thigh', w: 6, kind: 'coal', pts: curve([[124, 66], [154, 58], [182, 66], [204, 60], [212, 84], [230, 104], [240, 134], [244, 156]]) },
  { id: 'seam', w: 5, pts: curve([[124, 26], [150, 20], [176, 30], [204, 24], [206, 60]]) },
  { id: 'seat', w: 5, pts: curve([[196, -30], [208, -8], [204, 24]]) },
  { id: 'back', w: 7, kind: 'snow', pts: curve([[-66, -84], [-60, -94], [-40, -90], [-16, -86], [6, -92], [40, -84], [78, -92], [112, -82], [138, -64]]) },
  { id: 'tail', w: 4, pts: curve([[222, -78], [246, -96], [264, -106], [284, -88], [286, -60], [274, -26], [266, 8]]) },
];
const toLine = (pts, x, z) => { let d = Infinity; for (const [a, b] of pts) { const q = (a - x) ** 2 + (b - z) ** 2; if (q < d) d = q; } return Math.sqrt(d); };
export const roadGap = (x, z) => { let d = Infinity; for (const r of ROADS) d = Math.min(d, toLine(r.pts, x, z) - r.w / 2); return d; };
// Gegenden mit den Namen, die Gras und Boden kennen, als Gewichte
export const BIOMES = ['meadow', 'city', 'snow', 'ash', 'desert', 'swamp', 'meat', 'beach'];
const LIKE = { head: 'meadow', fat: 'snow', mould: 'swamp', grill: 'ash', rump: 'city', cast: 'city', wraps: 'city', belt: 'desert', chuck: 'desert', glove: 'meat' };
export const biomeAt = (x, z) => (beach(x, z) ? 'beach' : LIKE[cutAt(x, z)] ?? 'meat');
export function biomes(x, z) { const w = new Float32Array(BIOMES.length); w[BIOMES.indexOf(biomeAt(x, z))] = 1; return w; }
// Woraus der Boden ist: danach richten sich Schritte, Funken und Spritzer
const SOIL = { head: 'grass', fat: 'snow', mould: 'grass', cast: 'stone', wraps: 'stone', grill: 'stone', rump: 'stone', shorts: 'wood' };
export function soil(x, z) { if (heightAt(x, z) < WATER - .05) return 'water'; if (beach(x, z)) return 'sand'; const r = ROADS.find(r => toLine(r.pts, x, z) < r.w / 2); return r?.kind === 'steel' ? 'metal' : SOIL[cutAt(x, z)] ?? 'sand'; }

// --- Höhen ---
const dome = (x, z, cx, cz, r, h) => h * smooth(1, 0, Math.hypot(x - cx, z - cz) / r);
function raw(x, z) {
  const d = body(x, z), s = shoal(x, z), p = Math.max(d, s); if (p < 0) return Math.max(-4, .9 + p * .25);
  let y = d < 0 ? .9 : 1.6 + 3 * smooth(0, 9, d) + 2.2 * smooth(12, 60, d); if (d < 6) y = Math.max(y, mix(.9, 1.2 + .12 * noise(x * .11, z * .11), smooth(0, 7, s)));
  if (d <= 0) return y;
  const dry = smooth(5, 18, d); // am Strand bleibt es flach
  y += dome(x, z, -92, -58, 86, 19) + dome(x, z, 168, -44, 82, 18); // Buckel und Hinterteil
  y += 9.5 * smooth(0, 22, d) * smooth(-4, -34, z) * smooth(-70, -30, x) * smooth(130, 100, x); // Rückgrat
  y += 8 * smooth(-58, -34, x) * smooth(112, 92, x) * smooth(38, 14, z) * smooth(-8, 15, z); // Flanke südlich der Rippen
  y = mix(y, 4.6, smooth(18, 10, Math.abs(z - canyon(x))) * smooth(-66, -44, x) * smooth(120, 98, x)); // Rippenschlucht
  { const c = Math.hypot(x - HEART[0], z - HEART[1]); y = mix(y, 6.2, smooth(33, 24, c)); y += 3.2 * smooth(7, 0, Math.abs(c - 32)); } // Herzgrube mit Wall
  { const b = Math.hypot(x - BUCKLE[0], z - BUCKLE[1]); y = mix(y, 9.6, smooth(36, 30, b)); } // Gürtelschnalle
  { const k = ellipse(x, z, ...STATION, 58, 34); y = mix(y, 17, smooth(-14, 2, k)); } // Bahnhof
  { const k = ellipse(x, z, ...GLOVE, 38, 28, .5); y = mix(y, 6.6, smooth(-12, 3, k)); } // Handschuh
  { const c = Math.hypot(x - EYE[0], z - EYE[1]); y += 4.5 * smooth(18, 13, c) * smooth(4, 9, c); } // Augenlid
  for (const [a, b, r] of NOSTRILS) y = mix(y, 2.6, smooth(r + 6, r, Math.hypot(x - a, z - b))); // Nasenlöcher
  { const k = capsule(x, z, 214, 100, 244, 146, 15, 14); y = mix(y, 2.9, smooth(-7, 1, k)); } // Kohlegrube
  // Kleine Wellen: Muskelstränge, Hosenfalten, Speck. Wer in der Senke läuft, ist von der Seite gedeckt.
  const cut = cutAt(x, z), wave = (w, a, fx, fz) => a * (.5 + .5 * Math.sin((x * fx + z * fz) * Math.PI * 2 / w + 1.6 * noise(x * .03, z * .03)));
  let bump = noise(x / 34, z / 34) * 1 + noise(x / 15 + 7, z / 15) * .55;
  if (cut === 'shorts') bump += wave(23, 4.6, .93, .36); else if (cut === 'brisket' || cut === 'chuck') bump += wave(19, 2.1, .8, -.6); else if (cut === 'fat') bump += 2.1 * Math.abs(noise(x / 12, z / 12 + 4)); else if (cut === 'mould') bump += 2.2 * Math.abs(noise(x / 11 + 9, z / 11)); else if (cut === 'head' || cut === 'spa') bump += wave(21, 1.9, .5, .87); else if (cut === 'belt') bump += wave(18, 1.7, 1, .1);
  const flat = Math.min(smooth(24, 38, Math.hypot(x - HOOK[0], z - HOOK[1])), smooth(27, 40, Math.hypot(x - HEART[0], z - HEART[1])), smooth(34, 42, Math.hypot(x - BUCKLE[0], z - BUCKLE[1])), smooth(4, -14, ellipse(x, z, ...STATION, 58, 34)), smooth(9, 20, Math.abs(z - canyon(x)) + (x < -60 || x > 116 ? 30 : 0)));
  return y + bump * dry * flat;
}
export const heights = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) heights[j * (N + 1) + i] = raw(i * CELL - HALF, j * CELL - HALF);

// Zu steile Hänge rutschen ab, damit man überall hoch- und runterkommt
export function settle(stay) {
  for (let n = 0, moved = true; moved && n < 60; n++) {
    moved = false;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const k = j * (N + 1) + i, low = Math.min(i ? heights[k - 1] : 99, i < N ? heights[k + 1] : 99, j ? heights[k - N - 1] : 99, j < N ? heights[k + N + 1] : 99) + CELL * .8;
      if (heights[k] > low + 1e-3 && !stay?.[k]) { heights[k] = low; moved = true; }
    }
  }
}
settle();

// Höhe an einer Stelle, auf dem Dreieck des Rasters
export function heightAt(x, z) {
  const u = clamp((x + HALF) / CELL, 0, N - 1e-6), v = clamp((z + HALF) / CELL, 0, N - 1e-6), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (N + 1) + i;
  const p = heights[k + 1], q = heights[k + N + 1];
  if (a + b <= 1) { const o = heights[k]; return o + (p - o) * a + (q - o) * b; }
  const o = heights[k + N + 2]; return o + (q - o) * (1 - a) + (p - o) * (1 - b);
}
export function normalAt(x, z) { const e = 1, a = heightAt(x - e, z) - heightAt(x + e, z), b = heightAt(x, z - e) - heightAt(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; }

// Ebene Fläche für ein Haus oder einen Platz. Der Rand läuft weich ins Gelände aus. Gibt die Höhe zurück.
export function terrace(x, z, w, d, rot = 0, y = heightAt(x, z), soft = 10) {
  const c = Math.cos(rot), s = Math.sin(rot), pad = CELL * 1.45, far = Math.hypot(w, d) / 2 + pad + soft;
  const lo = v => Math.max(0, Math.floor((v - far + HALF) / CELL)), hi = v => Math.min(N, Math.ceil((v + far + HALF) / CELL));
  for (let j = lo(z); j <= hi(z); j++) for (let i = lo(x); i <= hi(x); i++) {
    const dx = i * CELL - HALF - x, dz = j * CELL - HALF - z, u = Math.max(0, Math.abs(dx * c - dz * s) - w / 2 - pad), v = Math.max(0, Math.abs(dx * s + dz * c) - d / 2 - pad), k = j * (N + 1) + i;
    heights[k] = mix(y, heights[k], smooth(0, soft, Math.hypot(u, v)));
  }
  return y;
}
// Wege quer eben, längs mit sanfter Steigung
for (const r of [...ROADS].reverse()) {
  const h = r.pts.map(([x, z]) => heightAt(x, z)), soft = h.map((_, i) => { const list = h.slice(Math.max(0, i - 4), i + 5); return list.reduce((a, b) => a + b, 0) / list.length; }), over = new Map();
  r.pts.forEach(([x, z], n) => {
    const at = v => Math.round((v + HALF) / CELL);
    for (let j = at(z) - 2; j <= at(z) + 2; j++) for (let i = at(x) - 2; i <= at(x) + 2; i++) { const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z), k = j * (N + 1) + i, old = over.get(k); if (!old || d < old.d) over.set(k, { d, y: soft[n] }); }
  });
  for (const [k, { d, y }] of over) heights[k] = mix(y, heights[k], smooth(r.w / 2 + 1, 8, d));
}
// Terrassen am Ufer dürfen das Meer nicht anheben. firm(x, z): hier steht ein Haus, der Boden bleibt
export function shores(firm) { const stay = new Uint8Array(heights.length); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = i * CELL - HALF, z = j * CELL - HALF, d = coast(x, z), k = j * (N + 1) + i; if (d < 0) heights[k] = Math.min(heights[k], Math.max(-4, .9 + d * .25)); else if (firm(x, z)) stay[k] = 1; } settle(stay); }
