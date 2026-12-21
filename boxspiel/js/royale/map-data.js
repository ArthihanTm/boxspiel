// Knockout Cay. Reine Meterdaten für Browser und Server, kein DOM und kein Three.js.
// +z zeigt auf der Karte nach unten. Positive Winkel drehen lokales +z nach +x.
const PI = Math.PI, Q = PI / 2, STEP = .3, HEIGHT = 1.8, EPS = 1e-7;
const boxes = [], cylinders = [], ramps = [], chests = [];
const bounds = [
  [-120, -14], [-113, -31], [-115, -46], [-109, -56], [-115, -69], [-109, -85],
  [-100, -91], [-92, -104], [-75, -110], [-61, -104], [-51, -106], [-42, -102],
  [-29, -112], [-15, -115], [-8, -120], [13, -118], [26, -110], [37, -109],
  [47, -100], [65, -105], [78, -100], [86, -92], [97, -85], [106, -71],
  [105, -58], [111, -47], [108, -34], [117, -24], [120, -11], [117, 2],
  [120, 16], [112, 30], [109, 43], [101, 51], [110, 65], [107, 79],
  [95, 87], [87, 99], [74, 104], [59, 100], [46, 106], [34, 103],
  [20, 114], [8, 115], [-7, 120], [-24, 114], [-34, 105], [-45, 102],
  [-57, 109], [-69, 106], [-81, 110], [-95, 101], [-100, 89], [-109, 82],
  [-113, 66], [-106, 53], [-112, 41], [-110, 31], [-118, 17], [-115, 4],
];
const pois = [
  ['plaza', 'Paw Plaza', 0, 0, 29, 3],
  ['lagoon', 'Splash Lagoon', -73, -69, 28, 2],
  ['sugar', 'Sugar Shores', -1, -79, 25, 2],
  ['pier', 'Star Pier', 68, -68, 29, 3],
  ['turbo', 'Turbo Track', 83, 1, 29, 2],
  ['port', 'Plunder Port', 66, 69, 28, 3],
  ['diner', 'Burger Bluff', -3, 78, 25, 1],
  ['pixel', 'Pixel Pit', -70, 69, 28, 2],
  ['ruins', 'Rumble Ruins', -80, 0, 27, 1],
].map(([id, name, x, z, r, tier]) => ({ id, name, x, z, r, tier }));
const finals = [[0, 0], [-37, -37], [37, -37], [37, 37], [-37, 37]];
export const MAP = { id: 'knockout-cay', name: 'Knockout Cay', size: 240, bounds, boxes, cylinders, ramps,
  pois, chests, nav: { nodes: [], links: [] }, finals };

// Separat gehalten, damit Kollisionen und die serialisierbaren Daten keine Renderattribute brauchen.
const skins = new WeakMap();
export const skinOf = solid => skins.get(solid);
function box(skin, x, z, w, d, h, rot = 0, y = 0) {
  const b = { x, z, w, d, h, rot, y };
  // Lokale Typangabe wie im Platzhalter für Gebäude mit begehbarem Dach.
  // Das übertragbare Format der Kollisionskörper bleibt rein numerisch.
  if (['garage', 'lifeguard', 'booth', 'ticket', 'diner', 'arcade', 'cake'].includes(skin))
    Object.defineProperty(b, 'kind', { value: 'house' });
  boxes.push(b); skins.set(b, skin); return b;
}
function drum(skin, x, z, r, h, y = 0) {
  const b = { x, z, r, h, y };
  cylinders.push(b); skins.set(b, skin); return b;
}
const loot = (tier, ...points) => points.forEach(([x, z, y = 0]) => chests.push({ x, z, y, tier }));
const local = (b, u, v) => [b.x + u * Math.cos(b.rot) + v * Math.sin(b.rot), b.z - u * Math.sin(b.rot) + v * Math.cos(b.rot)];
const decks = [];
function deck(skin, x, z, w, d, h, rot, entries, rewards) {
  const top = box(skin, x, z, w, d, h, rot, skin === 'bridge' ? 3.3 : 0);
  const access = [];
  for (const [angle, offset = 0, width = 5] of entries) {
    const across = Math.abs(Math.sin(angle)) > .5;
    const [ex, ez] = local(top, across ? -Math.sign(angle) * w / 2 : offset, across ? offset : -Math.cos(angle) * d / 2);
    const rot = top.rot + angle, len = Math.ceil(h * 2.8);
    const r = { x: ex - Math.sin(rot) * len / 2, z: ez - Math.cos(rot) * len / 2, w: width, d: len, h, rot };
    ramps.push(r); skins.set(r, skin); access.push(r);
  }
  decks.push({ top, access });
  for (const [tier, u, v] of rewards) loot(tier, [...local(top, u, v), h]);
  return top;
}

// Vier Tribünen mit offenen Gassen und vier Aufgängen. Im Ring bleibt ein freier 12-m-Kreis.
for (let i = 0; i < 4; i++) {
  const a = i * Q + PI / 4, dx = Math.sin(a), dz = Math.cos(a);
  deck('stand', 20 * dx, 20 * dz, 13, 7, 2.7, a, [[PI]], [[3, 4, 0]]);
  drum(i % 2 ? 'glove' : 'cup', -22 * dz + 10 * dx, 22 * dx + 10 * dz, 1.7, 4.6);
  box('bumper', Math.sin(i * Q) * 15.4, Math.cos(i * Q) * 15.4, 5, 1.6, 1.05, i * Q);
  loot(2, [dx * 12.2, dz * 12.2]);
}

// Wasserpark mit Badeente, zwei Liegeflächen, Reifen und einem Sprungturm.
deck('pool', -78, -84, 23, 12, 3.2, -.12, [[PI, 3], [-Q]], [[3, -7, 1], [2, 7, -2]]);
const duck = drum('duck', -93, -71, 4, 2.4);
drum('duckHead', duck.x + .68, duck.z + .17, 3.3, 4.9, duck.h);
drum('rings', -61, -63, 2.7, 2.2);
box('lifeguard', -86, -53, 8, 6, 4.1, -.27);
box('float', -69, -55, 8, 2.4, 1.05, .3);
box('float', -63, -73, 2.4, 6.6, 1.05, .12);
loot(2, [-93, -63], [-84, -72], [-60, -70], [-70, -59], [-86, -46]);
loot(1, [-101, -77], [-55, -57]);

// Gestreifte Konditorei mit zwei Eistürmen.
deck('cake', -1, -95, 24, 12, 3.6, 0, [[PI, -8], [PI, 8]], [[3, 0, 1], [2, 9, -2]]);
for (const s of [-1, 1]) {
  drum('cone', s * 17 - 1, -95, 3.35, 7.6);
  drum('macaron', s * 16 - 1, -74, 2.5, 1.16);
  box('wafer', s * 9 - 1, -63, 8, 2, 1.95, s * .22);
}
drum('gum', 1, -69, 1.65, 2.8);
loot(2, [-2, -88], [-14, -66], [13, -69], [-23, -85], [20, -88]);
loot(1, [1, -104], [0, -60]);

// Die Radachse liegt vor der Küste. Der Steg bleibt in der Spielfläche.
deck('pier', 79, -79, 29, 10, 2.3, -PI / 4, [[PI, -9], [PI, 9]], [[3, 0, -2], [2, 12, 1]]);
box('ticket', 52, -78, 7, 6, 3.6, .28);
box('ticket', 78, -51, 7, 6, 3.6, -.31);
drum('carousel', 58, -56, 4.2, 2.25);
drum('rings', 80, -59, 1.9, 1.1);
box('bumper', 54, -67, 2.5, 6, 1, -.21);
loot(3, [73, -69], [54, -86]);
loot(2, [61, -83], [55, -61], [87, -52], [64, -51], [93, -69]);
loot(1, [49, -72]);

// Durchfahrt unter der Brücke: die Platte beginnt auf 3,30 m, die Rampen sind massiv.
deck('bridge', 83, -12, 22, 7, 4, 0, [[Q], [-Q]], [[3, 1, 0]]);
for (const s of [-1, 1]) box('pierPost', 83 + s * 8, -12, 1.9, 6, 3.3);
box('garage', 84, 23, 18, 7, 4.1);
box('car', 68, 13, 3.25, 5.2, 1.18, -.4);
box('car', 101, 10, 3.25, 5.2, 1.18, .68);
for (const x of [74, 91]) drum('tires', x, 4, 2.3, 1.95);
box('barrier', 94, -21, 8, 1.7, 1, .12);
loot(2, [78, -6.5], [97, -24], [68, -22], [106, 15], [83, 17], [74, 9]);
loot(1, [86, -33], [58, 12]);

// Piratenschiff. Der Mast berührt das Deck, der Laderaum ist geschlossen.
const ship = deck('ship', 83, 66, 13, 30, 2.85, .39, [[Q, -7], [Q, 8], [-Q, 2]],
  [[3, 3.4, 10], [3, -3, -11], [2, 3, -4]]);
drum('mast', ship.x, ship.z, .78, 16.5, ship.h);
box('cargo', 55, 67, 6.5, 3.6, 2.6, -.32);
box('cargo', 62, 84, 7, 4.2, 2.6, .37);
drum('barrel', 62, 55, 2.3, 3);
drum('barrel', 56, 81, 1.55, 1.18);
loot(3, [58, 74], [90, 88]);
loot(2, [64, 60], [51, 65], [74, 87], [95, 56], [64, 90]);
loot(1, [49, 81]);

// Drive-in mit Dachterrasse und Milchshakes.
deck('diner', -3, 94, 26, 12, 3.45, 0, [[0, -9], [0, 9]], [[2, -8, 0], [2, 8, 0]]);
drum('burger', -3, 94, 4.3, 8.7, 3.45);
drum('shake', 17, 84, 2.1, 4);
box('fries', -22, 85, 4.7, 4, 3.6, -.12);
box('car', 11, 67, 3, 5.5, 1.2, -.55);
box('car', -18, 67, 3, 5.5, 1.2, .6);
box('counter', -5, 69, 8, 2.3, 1.1, .13);
loot(1, [-23, 79], [22, 78], [-1, 85], [-13, 63], [6, 65], [9, 103]);
loot(2, [-16, 103]);

// Halle mit Joysticks, Pixelwänden und Synthwave-Laufsteg.
deck('arcade', -80, 82, 22, 12, 3.4, .24, [[0, -5], [-Q]], [[3, 5, 1], [2, -7, 2]]);
drum('stick', -90, 63, 2.9, 3.2);
drum('stick', -56, 84, 2.9, 3.2);
box('cabinet', -65, 55, 8, 5.7, 5.6, -.3);
box('cabinet', -52, 69, 6, 5.3, 4.2, -.61);
box('pixel', -65, 71, 2.25, 6, 1.1, -.23);
loot(2, [-95, 71], [-78, 60], [-65, 61], [-58, 72], [-51, 83], [-76, 94]);
loot(1, [-50, 60], [-92, 54]);

// Dschungeltempel und versunkene Säulen.
deck('temple', -95, 0, 13, 25, 3.85, 0, [[-Q, -8], [-Q, 8], [0]], [[3, -1, -8], [2, 3, 8]]);
box('idol', -96, 0, 7.5, 7, 11.3, 0, 3.85);
for (const s of [-1, 1]) {
  drum('totem', -71, s * 12, 2.35, s > 0 ? 5.4 : 3.2);
  box('stone', -62, s * 5, 6, 2.65, 1.15, s * .27);
  box('stone', -85, s * 21, 9, 4.6, 2.5, -s * .27);
}
loot(1, [-77, -16], [-76, 18], [-61, 0], [-106, -5], [-100, 18], [-91, -24]);
loot(2, [-86, 1], [-67, -12]);

// Deckung zwischen den Attraktionen, abseits der durchgehenden Wege.
for (const [x, z, a] of [[-40, -14, .21], [13, -42, -.17], [44, 14, -.31], [-12, 45, .32],
  [19, 42, -.29], [41, -13, .54], [-14, -45, -.38], [-45, 13, .23]]) {
  box('booth', x, z, 7.5, 4.5, 3.25, a);
  loot(1, [x + 4 * Math.sin(a), z + 4 * Math.cos(a)]);
}
for (const [x, z, a] of [[-41, -55, .3], [51, -47, .84], [55, 33, -.55], [-47, 53, -.63],
  [30, -58, .31], [-59, -33, -.28], [-53, 28, .24], [32, 54, -.15],
  [-36, -2, .1], [2, -35, 1.42], [35, 2, .23], [-3, 36, 1.78]])
  box('hedge', x, z, 2.65, 7.6, 1.92, a);
for (const [x, z, a] of [[-27, -50, -.63], [48, -25, .45], [26, 50, .2], [-49, 25, -.88],
  [21, -41, -.46], [-21, 39, .25], [-32, -21, -.08], [27, 24, .21],
  [-36, -83, -.3], [40, -88, .32], [31, 82, .74], [-37, 83, -.36],
  [-91, 36, .54], [87, 38, -.2], [87, -39, -.48], [-87, -34, .57]])
  box('crate', x, z, 3.5, 3.1, 1.14, a);
loot(2, [-30, -38], [38, -44], [35, 30], [-32, 43]);
loot(1, [-76, -36], [-42, -74], [35, -79], [79, -38], [80, 43], [38, 82], [-35, 75], [-86, 34]);

// Küste. Streifen nach z reduzieren den Strahltest auf meist zwei Seiten.
const CELL = 10, N = MAP.size / CELL, HALF = MAP.size / 2;
const band = v => Math.max(0, Math.min(N - 1, Math.floor((v + HALF) / CELL)));
const strips = Array.from({ length: N }, () => []);
const shore = bounds.map(([x, z], i) => {
  const [a, b] = bounds[(i + 1) % bounds.length], dx = a - x, dz = b - z;
  const length = Math.hypot(dx, dz);
  const edge = { x, z, dx, dz, b, nx: -dz / length, nz: dx / length, inv: 1 / (length * length) };
  for (let j = band(Math.min(z, b)); j <= band(Math.max(z, b)); j++) strips[j].push(edge);
  return edge;
});
export function inside(x, z) {
  if (Math.abs(x) <= 83 && Math.abs(z) <= 83) return true;
  if (Math.abs(x) > HALF || Math.abs(z) > HALF) return false;
  let hit = false;
  for (const e of strips[band(z)]) {
    const px = x - e.x, pz = z - e.z, side = e.dx * pz - e.dz * px;
    if (Math.abs(side) <= EPS) {
      const t = (px * e.dx + pz * e.dz) * e.inv;
      if (t >= -EPS && t <= 1 + EPS) return true;
    }
    if ((e.z > z) !== (e.b > z) && side * e.dz > 0) hit = !hit;
  }
  return hit;
}
const clamp = (t, a, b) => Math.max(a, Math.min(b, t));
function coast(p, radius) {
  if (Math.max(Math.abs(p.x), Math.abs(p.z)) + radius < 83) return;
  let best = Infinity, index = 0, u = 0;
  for (let i = 0; i < shore.length; i++) {
    const e = shore[i], x = p.x - e.x, z = p.z - e.z;
    const t = clamp((x * e.dx + z * e.dz) * e.inv, 0, 1);
    const d = (x - t * e.dx) ** 2 + (z - t * e.dz) ** 2;
    if (d < best) { best = d; index = i; u = t; }
  }
  if (best >= radius * radius && inside(p.x, p.z)) return;
  const e = shore[index], r = radius + EPS;
  let x = e.x + u * e.dx, z = e.z + u * e.dz;
  if (best > EPS && inside(p.x, p.z)) {
    // In Buchten rollt der Rand des Kämpfers um die Ecke.
    const k = r / Math.sqrt(best);
    x += (p.x - x) * k; z += (p.z - z) * k;
  } else { x += e.nx * r; z += e.nz * r; }
  // An konvexen Ecken die zweite Kante mit berücksichtigen.
  const n = shore[(index + (u < .5 ? shore.length - 1 : 1)) % shore.length];
  const dot = n.nx * e.nx + n.nz * e.nz;
  const missing = r - (x - n.x) * n.nx - (z - n.z) * n.nz;
  if (missing > 0 && (u < .5 ? n.dx * e.dz - n.dz * e.dx : e.dx * n.dz - e.dz * n.dx) > 0) {
    const k = missing / (1 - dot * dot);
    x += k * (n.nx - dot * e.nx); z += k * (n.nz - dot * e.nz);
  }
  p.x = x; p.z = z;
}

// Jeder Körper wird einmal in die überdeckten Zellen einsortiert. Mit Puffer
// für Kämpfer genügt eine einzige Zelle pro Abfrage, auch bei gedrehten Quadern.
const cells = Array.from({ length: N * N }, () => []), solids = [];
const nearby = (x, z) => cells[band(x) + band(z) * N];
const PAD = 2;
function register(b, ramp = false) {
  const c = Math.cos(b.rot ?? 0), s = Math.sin(b.rot ?? 0);
  const w = b.r ?? b.w / 2, d = b.r ?? b.d / 2;
  const rx = PAD + (b.r ?? (Math.abs(c) * w + Math.abs(s) * d));
  const rz = PAD + (b.r ?? (Math.abs(c) * d + Math.abs(s) * w));
  const body = { x: b.x, z: b.z, y: b.y ?? 0, h: b.h, r: b.r ?? 0, w, d, c, s, slope: ramp ? b.h / b.d : 0 };
  solids.push(body);
  for (let j = band(b.z - rz); j <= band(b.z + rz); j++)
    for (let i = band(b.x - rx); i <= band(b.x + rx); i++) cells[i + j * N].push(body);
}
for (const b of boxes) register(b);
for (const b of cylinders) register(b);
for (const b of ramps) register(b, true);

// Höhe einer senkrechten Säule an (x,z). Null bedeutet kein Hindernis.
function surface(b, x, z) {
  const dx = x - b.x, dz = z - b.z;
  if (b.r) return dx * dx + dz * dz <= b.r * b.r + EPS ? b.h : 0;
  if (Math.abs(b.c * dx - b.s * dz) > b.w + EPS) return 0;
  const v = b.s * dx + b.c * dz;
  if (Math.abs(v) > b.d + EPS) return 0;
  return b.slope ? clamp((v + b.d) * b.slope, 0, b.h) : b.h;
}
export function groundAt(x, z, y = Infinity) {
  let top = 0;
  for (const b of nearby(x, z)) {
    if (b.h <= top || b.y > y + STEP) continue;
    const h = surface(b, x, z);
    if (h > top && h <= y + STEP + EPS) top = h;
  }
  return top;
}
export function blocked(x, y, z) {
  if (y < 0 || !inside(x, z)) return true;
  for (const b of nearby(x, z)) if (b.y <= y && b.h > y && surface(b, x, z) > y + EPS) return true;
  return false;
}
function eject(p, b, y, r) {
  if (y + STEP >= b.h - EPS || y + HEIGHT <= b.y) return;
  const dx = p.x - b.x, dz = p.z - b.z;
  if (b.r) {
    const sum = b.r + r, d2 = dx * dx + dz * dz;
    if (d2 >= sum * sum) return;
    const k = d2 ? (sum + EPS) / Math.sqrt(d2) : 0;
    p.x = b.x + (d2 ? dx * k : sum + EPS); p.z = b.z + dz * k;
    return;
  }
  const u = b.c * dx - b.s * dz, v = b.s * dx + b.c * dz;
  if (Math.abs(u) >= b.w + r || Math.abs(v) >= b.d + r) return;
  // Nur der oberhalb der Schritthöhe liegende Rampenteil ist eine Wand.
  const lo = b.slope ? Math.max(-b.d, (y + STEP) / b.slope - b.d) : -b.d;
  let a = u - clamp(u, -b.w, b.w), q = v - clamp(v, lo, b.d);
  const d2 = a * a + q * q;
  if (d2 && d2 >= r * r) return;
  if (d2) {
    const k = (r + EPS) / Math.sqrt(d2) - 1;
    a *= k; q *= k;
  } else {
    // Hinter der hohen Kante steht immer das Deck. Einen tief im Körper
    // gelandeten Spieler seitlich lösen, statt ihn in die Fuge zu drücken.
    const side = b.w - Math.abs(u), end = b.slope ? Infinity : b.d - v, start = v - lo;
    if (side < end && side < start) a = (u < 0 ? -1 : 1) * (side + r + EPS);
    else q = start < end ? -(start + r + EPS) : end + r + EPS;
  }
  p.x += b.c * a + b.s * q; p.z += -b.s * a + b.c * q;
}
export function pushOut(x, z, y, radius = .42) {
  const p = { x, z };
  for (let n = 0; n < 18; n++) { // meist ein Durchgang, mehr an schrägen Innenecken
    coast(p, radius);
    const a = p.x, b = p.z;
    for (const obj of radius <= PAD ? nearby(a, b) : solids) eject(p, obj, y, radius);
    if (p.x === a && p.z === b) break;
  }
  return p;
}

// Kleine Gruppen statt eines gleichmäßigen Baumrasters. Die 8 Hauptwege,
// Ausgänge der Rampen und die Schlusskreise bleiben frei.
const starts = ramps.map(r => local(r, 0, -r.d / 2 - 1));
function plant(kind, x, z, radius, height) {
  const safe = radius + 1.65;
  if (Math.abs(x) < 4.5 || Math.abs(z) < 4.5 || Math.abs(Math.abs(x) - Math.abs(z)) < 5) return;
  if (Math.hypot(x, z) < 28 || finals.some(([u, v]) => Math.hypot(u - x, v - z) < 13.6 + radius)) return;
  if (pois.some(p => Math.hypot(p.x - x, p.z - z) < 5 + radius)) return;
  if (chests.some(c => Math.hypot(c.x - x, c.z - z) < 2.6 + radius)) return;
  if (starts.some(([u, v]) => Math.hypot(u - x, v - z) < 4 + radius)) return;
  const p = pushOut(x, z, 0, safe);
  if (p.x === x && p.z === z) register(drum(kind, x, z, radius, height));
}
// Einzelpalmen am Außenrand der Zielgeraden, damit die Fahrbahn frei bleibt.
plant('palm', 115, -11, .7, 8);
plant('palm', 115, 7, .7, 6);
for (const [x, z] of [
  [-99, -58], [-90, -44], [-86, -97], [-64, -97], [-51, -84], [-46, -65],
  [-36, -94], [-30, -59], [-14, -106], [18, -106], [30, -91], [41, -69],
  [59, -92], [96, -59], [68, -44], [95, -40],
  [105, 36], [95, 47], [66, 44], [50, 55], [55, 93], [80, 96], [98, 74],
  [35, 96], [26, 68], [18, 106], [-18, 108], [-29, 90], [-31, 61], [-48, 93],
  [-72, 99], [-99, 81], [-98, 55], [-83, 47], [-61, 43], [-103, 28],
  [-108, 13], [-107, -18], [-96, -29], [-70, -46], [-55, -15], [-30, -12],
  [-20, -30], [-12, -56], [13, -31], [24, -19], [47, -55], [57, -11],
  [51, 6], [37, 22], [44, 51], [18, 28], [9, 56], [-19, 53], [-29, 18], [-57, 14],
]) {
  const angle = x * 2 + z;
  plant('palm', x, z, .7, 5 + Math.abs(x + z) % 4);
  plant('rock', x + Math.round(5 * Math.sin(angle)), z + Math.round(5 * Math.cos(angle)), 1.9, 1.15 + Math.abs(x) % 3 * .62);
  plant('bush', x - Math.round(5 * Math.cos(angle)), z + Math.round(5 * Math.sin(angle)), 1.62, 1.04);
}

// Das Wegenetz wird nur beim Modulstart erstellt. Eine Kante ist immer
// beidseitig begehbar, ohne dass der Bot springen oder eine Wand streifen muss.
function clear(x, z, y, margin) {
  if (!inside(x, z)) return false;
  for (const b of nearby(x, z)) {
    if (b.h <= y + EPS || b.y >= y + HEIGHT) continue;
    const dx = x - b.x, dz = z - b.z;
    if (b.r) {
      if (dx * dx + dz * dz < (b.r + margin) ** 2) return false;
    } else if (Math.abs(dx * b.c - dz * b.s) < b.w + margin && Math.abs(dx * b.s + dz * b.c) < b.d + margin) return false;
  }
  return true;
}
function buildNav({ nodes, links }) {
  const levels = [], rails = [];
  const add = (x, z, y = 0, floor = null) => {
    levels.push(floor);
    return nodes.push([x, z, y]) - 1;
  };
  for (const p of pois) add(p.x, p.z);
  for (const [x, z] of finals.slice(1)) add(x, z);
  for (const c of chests) {
    const roof = c.y && decks.find(({ top }) => {
      if (top.h !== c.y) return false;
      const dx = c.x - top.x, dz = c.z - top.z, a = Math.cos(top.rot), b = Math.sin(top.rot);
      return Math.abs(dx * a - dz * b) <= top.w / 2 && Math.abs(dx * b + dz * a) <= top.d / 2;
    });
    add(c.x, c.z, c.y, roof?.top);
  }
  for (const { top, access } of decks) {
    // Umlauf um Masten und Dachaufbauten. Diese Punkte liegen alle auf demselben konvexen Deck.
    for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) {
      const [x, z] = local(top, u * (top.w / 2 - 1.4), v * (top.d / 2 - 1.4));
      if (clear(x, z, top.h, .76) && !nodes.some(([a, b, y]) => y === top.h && (a - x) ** 2 + (b - z) ** 2 < 6)) add(x, z, top.h, top);
    }
    for (const r of access) {
      const bottom = add(...local(r, 0, -r.d / 2 - 1));
      const landing = add(...local(r, 0, r.d / 2 + 1), r.h, top);
      rails.push([bottom, landing, r]);
    }
  }

  // Engstellen an Tribünen, Rampen und zwischen Küste und Gebäuden.
  for (const [x, z] of [[31, 14], [29, 35], [-17, -100], [-110, 9],
    [-55, -84], [95, -74], [76, -96], [68, 99], [-16, 82], [-78, 68]]) add(x, z);

  // Versetzte Reihen für freie Flächen.
  for (let j = -11; j <= 11; j++) for (let i = -10; i <= 10; i++) {
    const x = 11 * i + (j & 1) * 5.5, z = j * 10;
    if (!clear(x, z, 0, 1.4)) continue;
    const p = pushOut(x, z, 0, 1.9);
    if (p.x !== x || p.z !== z || nodes.some(([a, b, y]) => !y && (a - x) ** 2 + (b - z) ** 2 < 21)) continue;
    add(x, z);
  }
  for (const [i, j, r] of rails) {
    const toe = add(...local(r, 0, -r.d / 2), 0, r);
    const lip = add(...local(r, 0, r.d / 2), r.h, r);
    links.push([i, toe], [toe, lip], [lip, j]);
  }

  // Nahe Nachbarn derselben Ebene verbinden. Die Enden einer Rampe
  // haben ausschließlich die drei oben konstruierten Verbindungen.
  const count = nodes.length - 2 * rails.length;
  for (let i = 0; i < count; i++) {
    const [x, z, y] = nodes[i];
    for (let j = i + 1; j < count; j++) {
      if (levels[i] !== levels[j]) continue;
      const dx = nodes[j][0] - x, dz = nodes[j][1] - z, d2 = dx * dx + dz * dz;
      if (d2 > 17 * 17 || d2 < .001) continue;
      const steps = Math.ceil(Math.sqrt(d2) * 2);
      let ok = true;
      for (let k = 0; k <= steps; k++) {
        const a = x + dx * k / steps, b = z + dz * k / steps;
        if (!clear(a, b, y, .66)) { ok = false; break; }
        if (Math.max(Math.abs(a), Math.abs(b)) > 82 && k % 2 === 1) {
          const p = pushOut(a, b, y, 1);
          if (a !== p.x || b !== p.z) { ok = false; break; }
        }
      }
      if (ok) links.push([i, j]);
    }
  }
}
buildNav(MAP.nav);
