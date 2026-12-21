// Das Gelände der Insel: Küste, Höhen, Fluss, Straßen und Biome. Ohne Three.js, läuft auch auf dem Server.
// Die Höhen liegen auf einem festen Raster. Boden im Bild und Boden in den Regeln sind dieselben Dreiecke.
export const SIZE = 600, HALF = SIZE / 2, CELL = 4, N = SIZE / CELL, WATER = 2;

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a + (b - a) * k;

// Weiches Zufallsrauschen, überall gleich, von -1 bis 1
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
export function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1;
}

// --- Küste ---
// Von der Mitte aus sieht man jeden Randpunkt. So lässt sich „drin oder draußen“ mit einer Kante klären.
const EDGES = 96, STEP = Math.PI * 2 / EDGES;
const reach = a => 266 + 13 * Math.sin(2 * a + .5) + 9 * Math.sin(3 * a + 2.2) + 7 * Math.sin(5 * a + 1) + 4 * Math.sin(11 * a);
export const bounds = Array.from({ length: EDGES }, (_, i) => { const r = Math.min(292, reach(i * STEP)); return [Math.cos(i * STEP) * r, Math.sin(i * STEP) * r].map(v => Math.round(v * 100) / 100 + 0); });
const edges = bounds.map(([x, z], i) => { const [u, v] = bounds[(i + 1) % EDGES], l = Math.hypot(u - x, v - z); return { x, z, nx: -(v - z) / l, nz: (u - x) / l }; });
const sector = (x, z) => { const a = Math.atan2(z, x); return Math.floor((a < 0 ? a + Math.PI * 2 : a) / STEP) % EDGES; };
// Abstand zur Küste, innen positiv
export function coast(x, z) {
  if (x * x + z * z < 48400) return 220 - Math.hypot(x, z) + 8;
  const k = sector(x, z); let d = Infinity;
  for (let i = -1; i <= 1; i++) { const e = edges[(k + i + EDGES) % EDGES]; d = Math.min(d, (x - e.x) * e.nx + (z - e.z) * e.nz); }
  return d;
}
export const inside = (x, z) => { if (x * x + z * z < 48400) return true; const e = edges[sector(x, z)]; return (x - e.x) * e.nx + (z - e.z) * e.nz >= 0; };
export function keep(x, z, margin) { // zurück auf die Insel
  if (x * x + z * z < 45000) return { x, z };
  for (let n = 0; n < 3; n++) {
    const k = sector(x, z);
    for (let i = -1; i <= 1; i++) { const e = edges[(k + i + EDGES) % EDGES], d = (x - e.x) * e.nx + (z - e.z) * e.nz; if (d < margin) { x += e.nx * (margin - d + 1e-7); z += e.nz * (margin - d + 1e-7); } }
  }
  return { x, z };
}

// Buchten: flaches Wasser frisst sich in die Insel. Man kann hindurchwaten.
const BAYS = [[-238, 112, 36], [250, -56, 38], [252, 118, 27], [-66, -266, 32], [186, 236, 46], [-214, 226, 42], [-268, -52, 24], [98, -264, 30], [86, 262, 26], [16, -262, 20]];
export const bayGap = (x, z) => { let d = Infinity; for (const [a, b, r] of BAYS) d = Math.min(d, Math.hypot(x - a, z - b) - r); return d + 7 * noise(x / 19 + 11, z / 19); };

// --- Biome ---
export const BIOMES = ['meadow', 'city', 'snow', 'ash', 'desert', 'swamp', 'meat', 'beach'];
const SEEDS = [
  ['city', 5, 0], ['snow', -30, -215], ['snow', -125, -205], ['snow', 60, -215], ['ash', 170, -150], ['ash', 215, -90],
  ['desert', 170, 135], ['desert', 235, 95], ['desert', 115, 205], ['swamp', -165, 170], ['swamp', -110, 225], ['meat', -215, 5], ['meat', -215, 80], ['meat', -235, -60],
  ['meadow', -140, -100], ['meadow', -80, 60], ['meadow', 5, 120], ['meadow', 80, -110], ['meadow', -30, -110], ['meadow', 110, 45], ['meadow', 170, -10], ['meadow', 20, 180], ['beach', 22, 248], ['beach', 70, 238],
].map(([kind, x, z]) => ({ kind: BIOMES.indexOf(kind), x, z }));
// Gewichte der Biome an einer Stelle. Die Grenzen sind ausgefranst statt gerade.
export function biomes(x, z) {
  const u = x + 27 * noise(x / 44, z / 44 + 9) + 5 * noise(x / 11 + 3, z / 11), v = z + 27 * noise(x / 44 + 40, z / 44) + 5 * noise(x / 11, z / 11 + 70), out = new Float32Array(BIOMES.length);
  let best = Infinity;
  for (const s of SEEDS) { s.d = Math.hypot(u - s.x, v - s.z); best = Math.min(best, s.d); }
  let sum = 0;
  for (const s of SEEDS) { const k = Math.max(0, 1 - (s.d - best) / 15); if (k > out[s.kind]) out[s.kind] = k; }
  for (const k of out) sum += k;
  const c = Math.min(coast(x, z), bayGap(x, z)) + 4 * noise(x / 14, z / 14), sand = out[BIOMES.indexOf('snow')] > 0 || out[BIOMES.indexOf('ash')] > 0 ? 0 : 1 - smooth(9, 20, c);
  for (let i = 0; i < out.length; i++) out[i] = out[i] / sum * (1 - sand);
  out[7] += sand;
  return out;
}
export const biomeAt = (x, z) => { const w = biomes(x, z); return BIOMES[w.indexOf(Math.max(...w))]; };

// --- Linien: Fluss und Straßen ---
const line = pts => { // weiche Kurve durch die Punkte, alle 3 m ein Punkt
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 3));
    for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(c => .5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t))); }
  }
  out.push(pts.at(-1)); return out;
};
export const RIVER = line([[-72, -140], [-88, -112], [-84, -80], [-101, -45], [-98, 0], [-92, 45], [-104, 90], [-128, 128], [-132, 175], [-122, 215], [-128, 262]]);
export const LAKE = { x: -66, z: -152, r: 21 };
// Paw City ist ein Pfotenabdruck: ein Ballen als Ringstraße, vier Zehen als Kreisel, dazwischen krumme Gassen
const loop = (x, z, rx, rz, wob = 0, turn = 0) => { const n = 10, p = Array.from({ length: n + 3 }, (_, i) => { const a = (i % n) / n * Math.PI * 2 + turn, k = 1 + wob * Math.sin(a * 3 + x) + wob * .7 * Math.sin(a * 2 + z); return [x + Math.cos(a) * rx * k, z + Math.sin(a) * rz * k]; }); return line(p); };
export const TOES = [[-50, -26, 13], [-20, -62, 14], [32, -64, 13], [66, -30, 14]], PAD = [6, 16, 41, 29];
export const ROADS = [ // w: Breite. dirt: Erdweg, sonst Asphalt. city: mit Gehweg
  { id: 'pad', city: true, w: 8, pts: loop(...PAD, .09) },
  ...TOES.map(([x, z, r], i) => ({ id: 'toe' + i, city: true, w: 6.5, pts: loop(x, z, r, r * (.86 + .1 * i), .05, i) })),
  { id: 'lane0', city: true, w: 7, pts: line([[-28, 2], [-33, -8], [-40, -16]]) }, { id: 'lane1', city: true, w: 7, pts: line([[-7, -12], [-15, -27], [-13, -48]]) },
  { id: 'lane2', city: true, w: 7, pts: line([[20, -12], [21, -30], [30, -51]]) }, { id: 'lane3', city: true, w: 7, pts: line([[41, -1], [48, -14], [56, -20]]) },
  { id: 'back0', city: true, w: 7, pts: line([[-45, -39], [-42, -52], [-33, -58]]) }, { id: 'back1', city: true, w: 7, pts: line([[-7, -68], [6, -76], [19, -69]]) }, { id: 'back2', city: true, w: 7, pts: line([[44, -58], [55, -56], [60, -43]]) },
  { id: 'west', w: 7, pts: line([[-34, 18], [-52, 12], [-66, 3], [-82, 0], [-98, 0], [-122, -10], [-146, 4], [-170, -2], [-192, 8]]) },
  { id: 'north', w: 7, pts: line([[6, -76], [-4, -96], [-24, -112], [-16, -132], [-34, -150], [-26, -172]]) },
  { id: 'ash', w: 7, pts: line([[79, -34], [94, -30], [98, -50], [114, -62], [110, -78], [118, -92]]) },
  { id: 'east', w: 7, pts: line([[47, 18], [70, 8], [88, 14], [112, -2], [138, 10], [160, -4], [200, 6]]) },
  { id: 'south', w: 7, pts: line([[36, 38], [58, 46], [70, 64], [96, 60], [112, 82], [108, 102], [126, 116]]) },
  { id: 'burbs', w: 7, pts: line([[4, 45], [-8, 66], [10, 88], [27, 108], [8, 132], [-13, 154], [12, 178], [8, 194], [18, 206]]) },
  { id: 'cul0', w: 6.5, pts: line([[27, 108], [46, 98], [60, 112], [53, 134], [66, 150], [84, 150]]) }, { id: 'cul1', w: 6.5, pts: line([[8, 132], [-14, 122], [-30, 134], [-50, 142], [-55, 162], [-38, 174]]) },
  { id: 'dust', w: 9, dirt: true, pts: line([[126, 116], [142, 106], [156, 117], [164, 135], [184, 140], [194, 128]]) },
  { id: 'mill', w: 5, dirt: true, pts: line([[-192, 8], [-184, -20], [-196, -44], [-172, -62], [-152, -82]]) },
  { id: 'farm', w: 5, dirt: true, pts: line([[-120, -100], [-85, -100], [-64, -122], [-40, -104], [-24, -112]]) },
  { id: 'meat', w: 5, dirt: true, pts: line([[-196, 30], [-184, 56], [-206, 82], [-180, 104], [-190, 126], [-172, 146]]) },
  { id: 'moss', w: 5, dirt: true, pts: line([[-146, 165], [-128, 160], [-90, 140], [-72, 150], [-55, 146]]) },
  { id: 'fair', w: 5, dirt: true, pts: line([[-8, 66], [-24, 78], [-34, 70], [-46, 84]]) },
  { id: 'dune', w: 5, dirt: true, pts: line([[84, 150], [98, 134], [114, 136], [126, 116]]) },
  { id: 'coast', w: 5, dirt: true, pts: line([[200, 24], [212, 54], [190, 70], [198, 96], [182, 112], [194, 128]]) },
  { id: 'scar', w: 5, dirt: true, pts: line([[136, -84], [152, -72], [150, -50], [176, -46], [180, -24], [204, -8]]) },
  { id: 'snow', w: 5, dirt: true, pts: line([[-26, -172], [-44, -174], [-56, -192], [-40, -200], [-20, -192], [-6, -178], [-26, -172]]) },
];
const toLine = (pts, x, z) => { let d = Infinity; for (const [a, b] of pts) d = Math.min(d, (a - x) ** 2 + (b - z) ** 2); return Math.sqrt(d); };
export const roadGap = (x, z) => { let d = Infinity; for (const r of ROADS) d = Math.min(d, toLine(r.pts, x, z) - r.w / 2); return d; };
export const riverGap = (x, z) => Math.min(toLine(RIVER, x, z) - 4, Math.hypot(x - LAKE.x, z - LAKE.z) - LAKE.r);

// --- Höhen ---
export const PEAKS = [{ x: -118, z: -212, r: 74, h: 36 }, { x: 52, z: -226, r: 62, h: 27 }, { x: -170, z: -178, r: 46, h: 15 }];
export const VOLCANO = { x: 176, z: -168, r: 88, rim: 21, h: 40, floor: 25 };
function raw(x, z) {
  const w = biomes(x, z), hills = noise(x / 58, z / 58) * 4.6 + noise(x / 25 + 7, z / 25) * 1.5;
  let h = Math.max(3, 5.8 + hills * (1 - w[1]));
  h += w[6] * 1.8 * Math.sin(x / 7 + 3 * noise(x / 30, z / 30)) * Math.abs(noise(x / 28 + 5, z / 28)); // Fleischland: wulstig
  h += w[2] * (2.4 + 1.6 * noise(x / 34, z / 34 + 5)); // Schnee: höher und welliger
  h += w[4] * (.6 + 1.5 * Math.abs(noise(x / 40 + z / 90, z / 22))); // Dünen
  h += w[6] * 1.6 * noise(x / 24, z / 24 + 3);
  h = mix(h, 2.75 + 1.15 * noise(x / 17, z / 17 + 60), Math.min(1, w[5] * 1.25)); // Sumpf mit flachen Tümpeln
  for (const p of PEAKS) { const d = Math.hypot(x - p.x, z - p.z) / p.r; if (d < 1) h += p.h * (1 - smooth(0, 1, d)) * (1 + .13 * noise(x / 13, z / 13)); }
  const v = VOLCANO, d = Math.hypot(x - v.x, z - v.z);
  if (d < v.r) h = Math.max(h, d < v.rim ? mix(v.floor, v.h, smooth(8, v.rim, d)) : mix(h, v.h, (1 - (d - v.rim) / (v.r - v.rim)) ** 1.25) + .8 * noise(x / 9, z / 9));
  const lake = Math.hypot(x - LAKE.x, z - LAKE.z); // zugefrorener See
  h = mix(3.4, h, smooth(LAKE.r, LAKE.r + 24, lake));
  const river = toLine(RIVER, x, z); if (lake > LAKE.r) h = mix(1.25, h, smooth(3, 17, river));
  const bay = bayGap(x, z); if (bay < 26) h = mix(1.15, h, smooth(-3, 26, bay));
  const c = coast(x, z); // zum Strand hin flach
  if (c < -2) return Math.max(-3, 1.6 + (c + 2) * .16);
  return c < 34 ? Math.min(h, mix(1.6, Math.max(h, 2.6), smooth(-2, 34, c))) : h;
}
export const heights = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) heights[j * (N + 1) + i] = raw(i * CELL - HALF, j * CELL - HALF);

// Zu steile Hänge rutschen ab, damit man überall hoch- und runterkommt
for (let n = 0, moved = true; moved && n < 60; n++) {
  moved = false;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const k = j * (N + 1) + i, low = Math.min(i ? heights[k - 1] : 99, i < N ? heights[k + 1] : 99, j ? heights[k - N - 1] : 99, j < N ? heights[k + N + 1] : 99) + CELL * .8;
    if (heights[k] > low + 1e-3) { heights[k] = low; moved = true; }
  }
}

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
// Straßen quer eben, längs mit sanfter Steigung
for (const r of [...ROADS].reverse()) {
  const h = r.pts.map(([x, z]) => heightAt(x, z)), soft = h.map((_, i) => { const list = h.slice(Math.max(0, i - 6), i + 7); return list.reduce((a, b) => a + b, 0) / list.length; });
  const over = new Map();
  r.pts.forEach(([x, z], n) => {
    if (toLine(RIVER, x, z) < 19) return; // über den Fluss führen Brücken
    const at = v => Math.round((v + HALF) / CELL);
    for (let j = at(z) - 3; j <= at(z) + 3; j++) for (let i = at(x) - 3; i <= at(x) + 3; i++) {
      const d = Math.hypot(i * CELL - HALF - x, j * CELL - HALF - z), k = j * (N + 1) + i, old = over.get(k);
      if (!old || d < old.d) over.set(k, { d, y: soft[n] });
    }
  });
  for (const [k, { d, y }] of over) heights[k] = mix(y, heights[k], smooth(r.w / 2 + 1.5, 11, d));
}
