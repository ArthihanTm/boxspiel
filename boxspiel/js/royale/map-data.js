// Rampage Island: Städte, Häuser, Beute und Wegenetz. Ohne Three.js, läuft auch auf dem Server.
// Das Gelände kommt aus land.js. Hier stehen Körper darauf, alle Höhen sind absolut.
import { makeRng } from '../rng.js';
import { SIZE, HALF, WATER, LAKE, VOLCANO, bounds, inside, coast, keep, heightAt, terrace, biomeAt, noise, roadGap, riverGap, bayGap, ROADS, TOES, PAD } from './land.js';

const PI = Math.PI, Q = PI / 2, TAU = PI * 2, WALL = .3, BODY = 1.78;
const rng = makeRng(2026), pick = list => list[Math.floor(rng() * list.length)];

export const MAP = { id: 'rampage-island', name: 'Rampage Island', size: SIZE, bounds, boxes: [], cylinders: [], ramps: [], pois: [], chests: [], pads: [], nav: { nodes: [], links: [] }, finals: [] };
// Was die Ansicht zusätzlich wissen muss: Häuser mit ihren Öffnungen und einzelne Dinge
export const VIEW = { buildings: [], props: [], streets: [], bridges: [], plants: [] };

const spin = (o, lx, lz) => { const c = Math.cos(o.rot ?? 0), s = Math.sin(o.rot ?? 0); return [o.x + lx * c + lz * s, o.z - lx * s + lz * c]; };
const tidy = v => Math.round(v * 1000) / 1000 + 0; // + 0 macht aus -0 eine 0
// slab: Decke oder Boden. Man steht darauf und stößt sich den Kopf, wird aber nie seitlich weggeschoben.
// lip: am Ende einer Rampe schon etwas unter der Kante durchlassen
function box(x, z, w, d, y, h, rot = 0, slab = false) { const b = { x: tidy(x), z: tidy(z), w: tidy(w), d: tidy(d), h: tidy(h), rot: tidy(rot), y: tidy(y) }; if (slab) b.slab = true; MAP.boxes.push(b); return b; }
function cylinder(x, z, r, y, h) { const b = { x: tidy(x), z: tidy(z), r, h: tidy(h), y: tidy(y) }; MAP.cylinders.push(b); return b; }
function ramp(x, z, w, d, y, h, rot = 0) { const b = { x: tidy(x), z: tidy(z), w: tidy(w), d: tidy(d), h: tidy(h), rot: tidy(rot), y: tidy(y) }; MAP.ramps.push(b); return b; }
const wish = []; // Wegpunkte, die es auf jeden Fall geben soll: [x, z, y, Haus]
const node = (x, z, y, home) => wish.push([x, z, y, home]);
const chest = (x, z, y, tier, rot = 0) => { MAP.chests.push({ x: tidy(x), z: tidy(z), y: tidy(y), tier, rot: tidy(rot) }); };
const poi = (id, name, x, z, r, tier) => MAP.pois.push({ id, name, x, z, r, tier });

// --- Einzelne Dinge ---
// [Breite, Tiefe, Höhe] oder [Radius, Höhe]
const THINGS = {
  crate: [1.4, 1.4, 1.25], container: [2.6, 6.4, 2.7], car: [2, 4.4, 1.4], truck: [2.5, 7, 2.9], fence: [4, .25, 1.1], hedge: [4, .9, 1.25], bench: [2.2, .7, .75], dumpster: [2.4, 1.4, 1.4], sandbags: [3, .8, 1],
  sofa: [2.4, 1, .85], bed: [1.7, 2.3, .7], table: [1.9, 1.2, .85], shelf: [2.4, .6, 2.1], counter: [3, .8, 1.05], desk: [1.8, .9, .85], fridge: [.9, .8, 2], machine: [2.2, 1.6, 1.9], hay: [2, 1.2, 1.1],
  logs: [5, 2, 1.7], stand: [3.2, 2, 2.6], bus: [2.6, 9, 3], tractor: [2.2, 3.6, 2.1], trough: [2.6, .9, .8], tomb: [1.1, .4, 1.3], pump: [1, .7, 1.7], boat: [2.4, 6, 1.1], pillarbox: [1.2, 1.2, 4.2], blimp: [6, 15, 4.6], crane: [2.4, 2.4, 22], goal: [5, .3, 2.2],
  barrel: [.5, 1.2], lamp: [.16, 5], tire: [.75, 1], silo: [2.8, 11], tank: [4, 6], chimney: [2, 21], cooling: [7.5, 15], tower: [.55, 9], fountain: [4.2, .9], statue: [1.3, 5], umbrella: [.14, 2.6], fire: [.8, .4], pole: [.14, 6.4], light: [3.2, 21], mast: [1.1, 30],
  donut: [2.4, 4.6], burger: [2.4, 3.2], pizza: [2.4, 3.4], duck: [3.4, 6.2], ham: [1.7, 5.4], tooth: [1.5, 3.6], skull: [2.6, 4.4], axe: [1.6, 9, 7.5], ufo: [7.5, 2.6], scrap: [2.2, 1.6, 1.1],
};
function prop(kind, x, z, o = {}) {
  const size = THINGS[kind], y = o.y ?? heightAt(x, z), round = size.length === 2, [w, d, h] = o.size ?? (round ? [size[0], size[0], size[1]] : size), rot = o.rot ?? 0;
  const p = { kind, x: tidy(x), z: tidy(z), y: tidy(y), rot: tidy(rot), w, d, h, tone: o.tone ?? Math.floor(rng() * 5) };
  VIEW.props.push(p);
  if (round) cylinder(x, z, w, y - .5, y + h); else box(x, z, w, d, y - .5, y + h, rot);
  return p;
}

// --- Häuser ---
// Vorn ist lokal +z. Seiten: 0 vorn, 1 rechts, 2 hinten, 3 links.
// doors: Seiten mit Tür, wide: Seiten mit Tor, floors: Stockwerke, roof: 'gable' oder 'flat', climb: Treppe aufs Dach
const homes = [];
function house(o) {
  const b = { rot: 0, floors: 1, roof: 'gable', climb: false, doors: [0, 2], wide: [], stock: 3.4, style: 'suburb', tier: 1, loot: 1, stuff: ['table', 'sofa', 'shelf', 'bed'], tone: Math.floor(rng() * 6), glass: 1, top: 0, ...o };
  const { x, z, rot, w, d, stock: H } = b, id = homes.length, run = H * 1.5, first = -d / 2 + WALL + 1.45, lane = w / 2 - WALL - .95;
  // Nachbarn, deren Vorplätze sich berühren, stehen auf derselben Höhe
  const next = homes.find(o => Math.hypot(o.x - x, o.z - z) < (Math.max(o.w, o.d) + Math.max(w, d)) / 2 + 13);
  const y = b.y ?? terrace(x, z, w + 1.5, d + 1.5, rot, next?.y), base = y + .12; b.y = y; b.base = base; b.walls = []; homes.push(b); VIEW.buildings.push(b);
  b.slabs = [];
  const at = (lx, lz) => spin(b, lx, lz), level = k => base + k * H, slabs = (lx, lz, sw, sd, top, thick = .22) => { b.slabs.push({ x: lx, z: lz, w: sw, d: sd, top, thick }); box(...at(lx, lz), sw, sd, top - thick, top, rot, true); };
  slabs(0, 0, w, d, base, .7);
  const stairs = b.floors + (b.climb ? 1 : 0) - 1, side = k => (k % 2 ? 1 : -1);
  for (let k = 0; k < b.floors; k++) {
    const y0 = level(k), y1 = level(k + 1), clear = [[0, 0, 1.5, 1.5]], spots = []; // clear: Rechtecke, die frei bleiben [x, z, Breite, Tiefe]
    // An beiden Enden jeder Treppe bleibt auch der Weg zur Raummitte frei
    if (k < stairs) { const q = side(k); clear.push([q * lane, q * (-first - run / 2), 2.3, run + 3], [q * (lane - 2), q * (-first + .5), 4.4, 2]); }
    if (k > 0) { const q = side(k - 1); clear.push([q * lane, q * (-first - run / 2), 2.6, run + 3], [q * (lane - 2), q * (-first - run - .7), 4.4, 1.9]); }
    // Wände: Pfosten, Brüstungen und ein durchgehender Sturz
    for (let s = 0; s < 4; s++) {
      const front = s % 2 === 0, L = front ? w : d - 2 * WALL, off = (front ? d : w) / 2 - WALL / 2, sign = s === 0 || s === 1 ? 1 : -1, opens = [];
      const door = k === 0 && b.doors.includes(s), gate = k === 0 && b.wide.includes(s);
      const n = Math.max(1, Math.floor((L - 1) / 3.1)), gap = L / n;
      if (gate) opens.push({ a: 0, w: Math.min(4.4, L - 2), low: 0, high: Math.min(H - .45, 3.6), type: 'gate' });
      else if (door) opens.push({ a: b.shift ?? (front && stairs > 0 ? 0 : (Math.floor(rng() * 3) - 1) * Math.max(0, Math.min(1.6, L / 2 - 3.4))), w: 1.8, low: 0, high: 2.7, type: 'door' });
      for (let i = 0; i < n; i++) {
        const a = (i + .5) * gap - L / 2;
        if (rng() > b.glass || opens.some(p => Math.abs(p.a - a) < (p.w + 1.7) / 2 + .35)) continue;
        opens.push({ a, w: 1.6, low: .8, high: 2.95, type: 'window' });
      }
      opens.sort((p, q) => p.a - q.a);
      const wall = (a, len, lo, hi) => len > .02 && box(...at(front ? a : sign * off, front ? sign * off : a), front ? len : WALL, front ? WALL : len, lo, hi, rot);
      const high = Math.max(2.7, ...opens.map(p => p.high)); let from = -L / 2;
      for (const p of opens) {
        wall((from + p.a - p.w / 2) / 2, p.a - p.w / 2 - from, y0 - .1, y0 + high);
        if (p.low) wall(p.a, p.w, y0 - .1, y0 + p.low);
        if (p.high < high - .01) wall(p.a, p.w, y0 + p.high, y0 + high);
        from = p.a + p.w / 2;
        if (p.type !== 'window') {
          const out = off + 1.9, into = off - 1.5; clear.push(front ? [p.a, sign * (off - 1.3), p.w + .6, 2.8] : [sign * (off - 1.3), p.a, 2.8, p.w + .6]);
          node(...at(front ? p.a : sign * out, front ? sign * out : p.a), null, -1 - id); spots.push(front ? [p.a, sign * into] : [sign * into, p.a]);
          if (p.type === 'gate' || L > 9) spots.push(front ? [p.a, sign * into * .45] : [sign * into * .45, p.a]);
        }
      }
      wall((from + L / 2) / 2, L / 2 - from, y0 - .1, y0 + high);
      wall(0, L, y0 + high, y1);
      b.walls.push({ k, s, L, opens });
    }
    // Decke, bei einer Treppe mit Loch
    if (k < stairs) {
      const q = side(k), start = q * -first, end = start - q * run, hole = start - q * 1.5, inner = q * (lane - .97), rest = w / 2 + Math.abs(inner);
      // q < 0: Treppe links, steigt nach vorn. q > 0: rechts, steigt nach hinten.
      slabs(q < 0 ? inner + rest / 2 : inner - rest / 2, 0, rest + .08, d, y1); // etwas Überlappung, sonst klafft eine Fuge
      const lx = q * (w / 2 + Math.abs(inner)) / 2, lw = w / 2 - Math.abs(inner);
      for (const [a, c] of [[-q * -d / 2, hole], [end, -q * d / 2]]) slabs(lx, (a + c) / 2, lw + .08, Math.abs(c - a), y1);
      ramp(...at(q * lane, (start + end) / 2), 1.8, run, y0, y1, rot + (q < 0 ? 0 : PI));
      spots.push([q * lane, start + q * .75], [q * (lane - 2), start + q * .3]);
      b.stairs ??= []; b.stairs.push({ x: q * lane, z: (start + end) / 2, w: 1.8, d: run, y0, y1, flip: q > 0 });
    } else slabs(0, 0, w + (b.roof === 'flat' ? 0 : .6), d + (b.roof === 'flat' ? 0 : .6), y1);
    if (k > 0) { const q = side(k - 1), end = q * -first - q * run; spots.push([q * lane, end - q * .75], [q * (lane - 2), end - q * .5]); }
    // Trennwand mit Durchgang in großen Räumen
    let split = null;
    if (b.split && w >= 11) {
      split = rng() < .5 ? -1.4 : 1.4; const hole = (rng() < .5 ? -1 : 1) * d * .14, g = 1.2;
      for (const [a, c] of [[-d / 2 + WALL, hole - g], [hole + g, d / 2 - WALL]]) box(...at(split, (a + c) / 2), .2, c - a, y0 - .1, y1 - .22, rot);
      box(...at(split, hole), .2, g * 2, y0 + 2.7, y1 - .22, rot);
      (b.inner ??= []).push({ x: split, hole, g, y0, y1: y1 - .22 }); clear.push([split, hole, 4, 2.6], [split, 0, .3, d]); spots.push([split, hole], [split - 1.5, hole], [split + 1.5, hole]);
    }
    // Möbel und Truhen an die Wände, ohne Wege zuzustellen
    const fits = (cx, cz, cw, cd, gap) => Math.abs(cx) + cw / 2 < w / 2 - WALL && Math.abs(cz) + cd / 2 < d / 2 - WALL && clear.every(([a, c, e, g]) => Math.abs(a - cx) > (e + cw) / 2 + gap || Math.abs(c - cz) > (g + cd) / 2 + gap);
    const place = (cw, cd, gap, use) => {
      for (let i = 0; i < 26; i++) {
        const s = Math.floor(rng() * 4), front = s % 2 === 0, sign = s === 0 || s === 1 ? 1 : -1, L = (front ? w : d) / 2 - WALL - cw / 2 - .1, a = (rng() * 2 - 1) * L, off = (front ? d : w) / 2 - WALL - cd / 2 - .06;
        const cx = front ? a : sign * off, cz = front ? sign * off : a, size = front ? [cw, cd] : [cd, cw];
        if (!fits(cx, cz, ...size, gap)) continue;
        clear.push([cx, cz, ...size]); use(cx, cz, [PI, -Q, 0, Q][s]); return true;
      }
      return false;
    };
    const count = b.lootAt ? b.lootAt[k] ?? 0 : k === 0 || rng() < .75 ? b.loot : 0;
    for (let i = 0; i < count; i++) place(1.5, 1.3, .55, (cx, cz, turn) => { const [px, pz] = at(cx * (1 - .25 / w), cz * (1 - .25 / d)); chest(px, pz, y0, Math.min(3, b.tier + (rng() < .14 ? 1 : 0)), rot + turn); spots.push([cx * .99, cz * .99]); });
    if (b.stuff.length) for (let i = 0; i < Math.round(w * d / 24); i++) { const kind = pick(b.stuff), [tw, td] = THINGS[kind].length === 2 ? [THINGS[kind][0] * 2, THINGS[kind][0] * 2] : THINGS[kind]; place(tw, td, .5, (cx, cz, turn) => prop(kind, ...at(cx, cz), { y: y0, rot: rot + turn })); }
    const nx = Math.max(1, Math.round((w - 3) / 4.4)), nz = Math.max(1, Math.round((d - 3) / 4.4));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) spots.push([(w - 3) * ((i + .5) / nx - .5), (d - 3) * ((j + .5) / nz - .5)]);
    for (const [lx, lz] of spots) node(...at(lx, lz), y0, id * 8 + k);
  }
  // Dach
  const roof = level(b.floors);
  if (b.roof === 'gable') {
    b.pitch = b.pitch ?? Math.min(4.2, w * .27); // First läuft von vorn nach hinten
    for (const s of [-1, 1]) ramp(...at(s * (w + .6) / 4, 0), d + .6, (w + .6) / 2, roof - .01, roof + b.pitch, rot - s * Q);
  } else if (!b.top) {
    const rail = (lx, lz, rw, rd) => box(...at(lx, lz), rw, rd, roof - .1, roof + .8, rot);
    rail(0, d / 2 - .15, w, .3); rail(0, -d / 2 + .15, w, .3); rail(w / 2 - .15, 0, .3, d - .6); rail(-w / 2 + .15, 0, .3, d - .6);
    if (b.climb) {
      const k = b.floors - 1, q = side(k), end = q * -first - q * run, spot = [q * -(w / 2 - 2.2), 0]; node(...at(q * lane, end - q * .75), roof, id * 8 + 7); node(...at(q * (lane - 2.2), end - q * .4), roof, id * 8 + 7); node(...at(...spot), roof, id * 8 + 7); node(...at(0, end / 2), roof, id * 8 + 7); node(...at(0, 0), roof, id * 8 + 7);
      chest(...at(...spot), roof, Math.min(3, b.tier + 1), rot);
    }
  } else box(x, z, w - 1.6, d - 1.6, roof - .1, y + b.top, rot); // Hochhaus: darüber geht es nur noch zum Anschauen weiter
  return b;
}

// Ein Ort mit eigenem Koordinatensystem
const site = (x, z, rot = 0) => {
  const o = { x, z, rot }, at = (lx, lz) => spin(o, lx, lz);
  return { at, house: (lx, lz, turn, b) => { const [hx, hz] = at(lx, lz); return house({ x: hx, z: hz, rot: rot + turn, ...b }); }, prop: (kind, lx, lz, b = {}) => prop(kind, ...at(lx, lz), { ...b, rot: rot + (b.rot ?? 0) }), chest: (lx, lz, tier, y) => { const [cx, cz] = at(lx, lz); chest(cx, cz, y ?? heightAt(cx, cz), tier, rng() * TAU); } };
};
const row = (n, use) => { for (let i = 0; i < n; i++) use(i); };
const OFFICE = ['desk', 'desk', 'shelf', 'sofa'], SHOP = ['counter', 'shelf', 'shelf', 'crate'], HALL = ['crate', 'machine', 'barrel', 'crate', 'shelf'], HOME = ['table', 'sofa', 'shelf', 'bed', 'fridge'];

// --- Zufällig, aber passend: Häuser und Dinge entlang krummer Wege ---
const feet = []; // Plätze unter Rampen, werden am Ende noch einmal geebnet
const taken = [[222, 12, 42], [128, -92, 38], [88, 92, 17], [-58, 100, 34], [20, 214, 34],
  [100, -28, 11], [-128, 44, 11], [176, 52, 11], [-88, 178, 11], [-206, -118, 11], [86, 116, 11]]; // Wachtürme // Kreise, die frei bleiben: [x, z, r]
const road = id => ROADS.find(r => r.id === id);
const corners = (b, m = 0) => [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([a, c]) => spin(b, a * (b.w / 2 + m), c * (b.d / 2 + m)));
function apart(a, b, gap) { // Abstand zweier gedrehter Rechtecke, geprüft auf allen vier Achsen
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > (Math.hypot(a.w, a.d) / 2 + Math.hypot(b.w, b.d) / 2 + gap) ** 2) return true;
  for (const rot of [a.rot, a.rot + Q, b.rot, b.rot + Q]) {
    const c = Math.cos(rot), s = Math.sin(rot), half = o => Math.abs(Math.cos(o.rot) * c + Math.sin(o.rot) * s) * o.w / 2 + Math.abs(Math.sin(o.rot) * c - Math.cos(o.rot) * s) * o.d / 2;
    if (Math.abs(dx * c - dz * s) > half(a) + half(b) + gap) return true;
  }
  return false;
}
const roomy = (b, gap, curb) => coast(b.x, b.z) > 15 && riverGap(b.x, b.z) > Math.max(b.w, b.d) / 2 + 5 && bayGap(b.x, b.z) > 12 && homes.every(h => apart(b, h, gap)) && taken.every(([x, z, r]) => corners(b).every(([u, v]) => Math.hypot(u - x, v - z) > r)) && corners(b).every(([u, v]) => roadGap(u, v) > curb);
// Stellt jedes Haus an eine zufällige freie Stelle am Weg, die Tür zeigt ungefähr zur Straße
function along(ids, list, { near = 2.6, far = 6, turn = .2, gap = 3.2, after } = {}) {
  for (const spec of list) for (let i = 0; i < 700; i++) {
    const r = road(pick(ids)), k = 1 + Math.floor(rng() * (r.pts.length - 2)), [x, z] = r.pts[k], [u, v] = r.pts[k + 1], l = Math.hypot(u - x, v - z) || 1, side = rng() < .5 ? -1 : 1, nx = side * (v - z) / l, nz = -side * (u - x) / l;
    const off = r.w / 2 + near + (far - near) * rng() * (i / 700 + .3) + spec.d / 2, b = { ...spec, x: x + nx * off, z: z + nz * off, rot: Math.atan2(-nx, -nz) + (rng() - .5) * 2 * turn };
    const beside = homes.filter(h => Math.hypot(h.x - b.x, h.z - b.z) < (Math.max(h.w, h.d) + Math.max(b.w, b.d)) / 2 + 13); if (beside.some(h => Math.abs(h.y - beside[0].y) > .02)) continue; // zwischen zwei Höhen baut niemand
    if (!roomy(b, gap, 1.6)) continue;
    const h = house(b); after?.(h, site(h.x, h.z, h.rot)); break;
  }
}
// Kleinkram am Straßenrand oder auf der Fahrbahn (off negativ)
function litter(ids, kinds, n, off, o = {}) {
  for (let j = 0, i = 0; j < n && i < n * 40; i++) {
    const r = road(pick(ids)), k = 1 + Math.floor(rng() * (r.pts.length - 2)), [x, z] = r.pts[k], [u, v] = r.pts[k + 1], a = Math.atan2(u - x, v - z), side = rng() < .5 ? -1 : 1, d = r.w / 2 + off, px = x + side * Math.cos(a) * d, pz = z - side * Math.sin(a) * d, kind = pick(kinds), [w, t] = THINGS[kind].length === 2 ? [THINGS[kind][0] * 2, THINGS[kind][0] * 2] : THINGS[kind];
    const b = { x: px, z: pz, w, d: t, rot: a + (o.turn ?? .25) * (rng() - .5) * 2 + (kind === 'lamp' ? side * -Q : 0) };
    if (off > 0 && !corners(b).every(([p, q]) => roadGap(p, q) > .3) || !homes.every(h => apart(b, h, 1.7)) || taken.some(t => Math.hypot(t[0] - px, t[1] - pz) < t[2]) || VIEW.props.some(p => Math.hypot(p.x - px, p.z - pz) < (o.space ?? 5)) || MAP.chests.some(c => Math.hypot(c.x - px, c.z - pz) < 2.5)) continue;
    prop(kind, px, pz, { rot: b.rot }); j++;
  }
}
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const size = (a, b) => Math.round((a + rng() * (b - a)) * 2) / 2;
// Riesiges Essen auf dem Dach
const topper = (b, kind) => { const y = b.base + b.floors * b.stock; prop(kind, b.x, b.z, { y, rot: b.rot }); };
// Sprungpilz oder Trampolin: wer darauf tritt, fliegt
const pad = (x, z, r = 1.5, power = 16, kind = 'shroom') => { const y = heightAt(x, z), h = .85; VIEW.props.push({ kind, x: tidy(x), z: tidy(z), y: tidy(y), rot: tidy(rng() * TAU), w: r, d: r, h, tone: Math.floor(rng() * 5) }); cylinder(x, z, r, y - .5, y + h); MAP.pads.push({ x: tidy(x), z: tidy(z), y: tidy(y + h), r, power }); taken.push([x, z, r + 1.5]); };

// Paw City: ein Pfotenabdruck aus krummen Straßen, Häuser kreuz und quer
{
  const [px, pz] = PAD, all = ROADS.filter(r => r.city).map(r => r.id); poi('city', 'Paw City', 6, -16, 78, 3);
  const flat = { roof: 'flat', style: 'tower', stuff: OFFICE, tier: 2 }, shop = { ...flat, style: 'shop', stuff: SHOP, tier: 1 };
  // Der Ballen: Hochhaus, Brunnen und Marktplatz
  house({ x: px - 11, z: pz + 1, rot: .42, ...flat, w: 20, d: 20, floors: 3, doors: [0, 1, 2, 3], loot: 2, tier: 3, top: 46, sign: 'PAW TOWER', tone: 5, shift: 0 });
  prop('fountain', px + 15, pz - 4); prop('statue', px + 15, pz - 4); for (const [x, z, r] of [[11, 8, .3], [18, 9, -.5], [24, 3, 1.1], [5, -13, .1]]) prop('stand', px + x, pz + z, { rot: r }); chest(px + 20, pz - 10, heightAt(px + 20, pz - 10), 3); chest(px + 8, pz + 13, heightAt(px + 8, pz + 13), 2);
  taken.push([px + 17, pz + 1, 14], ...TOES.map(([x, z]) => [x, z, 9]));
  // In jeder Zehe steht etwas anderes
  const [a, b, c, d] = TOES; prop('donut', a[0], a[1], { rot: .8 }); prop('axe', b[0], b[1], { rot: 2.2 }); pad(c[0], c[1], 3, 21, 'trampoline'); prop('ham', d[0], d[1], { rot: .5 });
  [a, b, c, d].forEach(([x, z, r], i) => { const q = 1.2 + i * 2, u = x + Math.cos(q) * r * .5, v = z + Math.sin(q) * r * .5; chest(u, v, heightAt(u, v), i % 2 ? 2 : 3, q); });
  const big = [
    { ...shop, w: 25, d: 18, floors: 2, wide: [0], doors: [1, 2, 3], loot: 3, tier: 2, sign: 'MEGA MALL', shift: 0 }, { ...flat, w: 23, d: 15, floors: 4, climb: true, loot: 2, sign: 'HOSPITAL', tone: 4, split: true, shift: 0 },
    { ...shop, w: 18, d: 17, stock: 5, wide: [0], doors: [1, 3], loot: 2, tier: 2, sign: 'CINEMA', style: 'neon', stuff: ['sofa', 'sofa', 'counter'], shift: 0 }, { ...shop, w: 20, d: 14, floors: 2, wide: [0], doors: [1, 2, 3], climb: true, sign: 'FIRE DEPT', style: 'brick', shift: 0 },
    { ...shop, w: 16, d: 11, sign: 'DINER', style: 'neon', loot: 2, top0: 'burger' }, { ...shop, w: 14, d: 14, floors: 2, climb: true, sign: 'BANK', tier: 2, style: 'brick' },
  ];
  const small = [['PIZZA', 'pizza'], ['DONUTS', 'donut'], ['BUTCHER', 'ham'], ['TOYS', 'duck'], ['DENTIST', 'tooth'], ['BOOKS'], ['GYM'], ['PET SHOP', 'skull']].map(([sign, top0], i) => ({ ...shop, w: size(10, 13), d: size(10, 13), sign, top0, tone: i, style: i % 4 === 3 ? 'brick' : 'shop' }));
  const blocks = Array.from({ length: 13 }, (_, i) => ({ ...flat, w: size(10, 15), d: size(10, 15), floors: 2 + Math.floor(rng() * 4), climb: rng() < .75, style: pick(['tower', 'tower', 'brick', 'neon']), stuff: rng() < .5 ? OFFICE : HOME, split: rng() < .5, tone: i }));
  const crown = b => { if (b.top0) topper(b, b.top0); };
  along(all, big, { after: crown, far: 9 }); along(all, shuffle([...small, ...blocks]), { after: crown, turn: .32, far: 9 });
  litter(all, ['car', 'car', 'car', 'bus', 'truck'], 13, -1.4, { space: 12, turn: .4 }); litter(all, ['lamp'], 34, 1.1, { space: 7, turn: 0 }); litter(all, ['dumpster', 'crate', 'bench', 'hedge', 'barrel', 'hedge'], 26, 2.2, { turn: 1 });
}
// Sunny Suburbs: Gärten an Kurven und Sackgassen
{
  poi('suburbs', 'Sunny Suburbs', 10, 132, 62, 2); const ids = ['burbs', 'cul0', 'cul1'];
  const list = Array.from({ length: 15 }, (_, i) => { const wide = rng() < .6; return { w: wide ? size(11, 13.5) : size(9.5, 10.5), d: size(9.5, 11.5), floors: rng() < .3 ? 1 : rng() < .85 ? 2 : 3, split: wide, stuff: HOME, style: rng() < .8 ? 'suburb' : 'farm', tone: i }; });
  taken.push([46, 120, 9]);
  along(ids, list, { near: 4, far: 13, turn: .45, gap: 5, after(b, g) {
    const n = homes.length; for (const [lx, lz, r] of [[-b.w / 2 - 3, -2, Q], [-b.w / 2 - 3, -6.2, Q], [-b.w / 4, -b.d / 2 - 4.5, 0], [b.w / 4, -b.d / 2 - 4.5, 0], [b.w / 2 + 3, -4, Q]]) { const [x, z] = g.at(lx, lz); if (rng() < .8 && roadGap(x, z) > 3 && homes.every((h, i) => i === n - 1 || apart({ x, z, w: 4, d: 4, rot: b.rot }, h, 2))) prop('fence', x, z, { rot: b.rot + r }); }
  } });
  pad(46, 120, 2.2, 18, 'trampoline'); litter(ids, ['car', 'car', 'truck'], 7, -1.2, { space: 14, turn: .5 }); litter(ids, ['hedge', 'bench', 'lamp', 'goal'], 14, 2.4, { space: 7, turn: .8 });
}
// Sugar Beach: Hotel, Strandhütten und ein Steg
{
  poi('beach', 'Sugar Beach', 20, 214, 44, 2);
  house({ x: 52, z: 212, rot: -.25, w: 28, d: 13, floors: 4, climb: true, roof: 'flat', style: 'hotel', split: true, stuff: ['bed', 'bed', 'sofa', 'table'], loot: 2, tier: 2, sign: 'GRAND PAW', shift: 0 });
  [[-6, 214, .3], [-24, 226, .5], [-44, 217, .4], [2, 235, 0], [22, 236, -.1]].forEach(([x, z, r]) => house({ x, z, rot: r + PI, w: 9, d: 9, style: 'hut', stuff: ['table', 'crate'], pitch: 3 }));
  row(9, i => prop('umbrella', -30 + i * 9 + rng() * 3, 243 + rng() * 5)); prop('stand', 14, 222, { rot: PI }); prop('boat', -14, 246, { rot: .7 }); prop('boat', 44, 243, { rot: -.5 });
  const y = 3.1; for (let i = 0; i < 4; i++) { const b = box(70, 226 + i * 7, 5, 7.05, y - .4, y, 0, true); VIEW.bridges.push({ ...b, kind: 'pier' }); } terrace(70, 220, 6, 5, 0, y - .1, 6); chest(70, 249.5, y, 3, PI); node(70, 246, y); node(70, 236, y); node(70, 227, y);
}
// Dusty Gulch: Westernstadt an einer Schlangenlinie, Tafelberge ringsum
{
  poi('gulch', 'Dusty Gulch', 162, 128, 52, 2);
  const mesas = [[222, 84, 15, 10, Q], [112, 184, 13, 8, .4], [214, 158, 10, 12, -.5], [142, 200, 9, 7, 0], [170, 176, 6.5, 5, PI]];
  for (const [x, z, r, h, turn] of mesas) {
    const e = terrace(x, z, r * 2, r * 2, 0, undefined, 9), top = e + h, len = h * 1.9; VIEW.props.push({ kind: 'mesa', x, z, y: e, w: r, d: r, h, rot: 0, tone: 0 }); cylinder(x, z, r, e - 3, top).lip = .7;
    const [rx, rz] = spin({ x, z, rot: turn }, 0, -(r + len / 2 - .1)); terrace(rx, rz, 5, len + 4, turn, e, 7); feet.push([rx, rz, 5, len + 4, turn, e, 6]); const p = ramp(rx, rz, 5, len, e - .2, top, turn); VIEW.props.push({ ...p, kind: 'dirtramp', h: p.h - p.y, tone: 0 }); taken.push([x, z, r + 6], [rx, rz, len / 2 + 5]);
    chest(x, z, top, h > 9 ? 3 : 2, turn); node(...spin({ x, z, rot: turn }, 0, -r + 1.5), top); node(x + 2, z + 2, top); for (const t of [.25, .5, .75]) { const q = -(r - .1 + len * t); node(...spin({ x, z, rot: turn }, 0, q), p.y + (top - p.y) * (1 - t)); } node(...spin({ x, z, rot: turn }, 0, -(r + len - .2)), null); node(...spin({ x, z, rot: turn }, 0, -(r + len + 2)), null);
  }
  const list = shuffle(['SALOON', 'BANK', 'SHERIFF', 'BARBER', 'STORE', 'HOTEL', 'SMITH', 'MAYOR', 'TAXIDERMY']).map(sign => { const two = rng() < .45; return { w: size(9.5, 13), d: size(10, 12.5), floors: two ? 2 : 1, climb: two || rng() < .4, roof: 'flat', style: 'western', stuff: ['table', 'barrel', 'counter', 'crate'], sign, loot: two ? 2 : 1, tier: two ? 2 : 1, glass: .8, shift: 0 }; });
  along(['dust', 'coast', 'dune'], list, { near: 3.4, far: 8, turn: .28 }); litter(['dust'], ['trough', 'barrel', 'crate', 'barrel', 'sandbags'], 11, 1.2, { space: 3.4, turn: .8 });
}
// Port Plunder: Lagerhallen, Containerstapel, Kran
{
  poi('port', 'Port Plunder', 222, 12, 50, 3);
  terrace(222, 12, 48, 74, 0, 4, 9); VIEW.streets.push({ x: 222, z: 12, w: 54, d: 80, yard: true });
  const hall = { roof: 'gable', style: 'warehouse', stock: 5.2, wide: [0, 2], doors: [1], stuff: HALL, loot: 3, tier: 2, glass: .5, y: 4, pitch: 2.4 };
  house({ x: 207, z: -14, rot: Q, w: 16, d: 20, ...hall }); house({ x: 207, z: 36, rot: Q, w: 16, d: 20, ...hall, tone: 2 }); house({ x: 206, z: 11, rot: Q, w: 11, d: 11, floors: 2, climb: true, roof: 'flat', style: 'brick', stuff: OFFICE, y: 4, sign: 'HARBOR' });
  const stack = (x, z, r, n) => row(n, k => prop('container', x + (k ? .3 : 0), z, { y: 4 + k * 2.7, rot: r + [.12, -.2, .3, -.08, .22, -.3][Math.abs(x * 3 + z) % 6 | 0] * (k ? 1.6 : 1) }));
  [[226, -16, 0, 2], [230, -16, 0, 1], [234, -15, 0, 3], [226, -6, 0, 1], [236, -5, Q, 2], [226, 10, 0, 1], [231, 12, 0, 2], [226, 24, Q, 1], [236, 24, Q, 3], [226, 36, 0, 2], [230, 37, 0, 1], [235, 40, .1, 1]].forEach(a => stack(...a));
  prop('crane', 242, 6, { y: 4 }); prop('barrel', 221, 2, { y: 4 }); prop('barrel', 222.2, 2.4, { y: 4 }); prop('truck', 219, 20, { y: 4, rot: .1 });
  for (const [x, z, t] of [[230.4, -9, 2], [231, 5, 2], [240, 16, 3], [229, 30, 1], [240, 33, 2], [222, -24, 1]]) chest(x, z, 4, t, rng() * TAU);
}
// Ember Works: Fabrik am Fuß des Vulkans
{
  poi('works', 'Ember Works', 128, -92, 42, 3);
  terrace(128, -98, 58, 40, 0, undefined, 14); const s = site(128, -98), y = heightAt(128, -98); VIEW.streets.push({ x: 128, z: -98, w: 62, d: 44, yard: true });
  s.house(-17, -4, 0, { w: 20, d: 24, stock: 5.4, roof: 'flat', style: 'factory', wide: [0, 2], doors: [1, 3], stuff: ['machine', 'machine', 'crate', 'barrel'], loot: 3, tier: 2, y, sign: 'EMBER' });
  s.house(8, -9, 0, { w: 15, d: 15, floors: 2, stock: 4, climb: true, roof: 'flat', style: 'factory', stuff: HALL, tier: 2, y, tone: 3 }); s.prop('cooling', 24, -10); s.prop('chimney', -30, -14); s.prop('chimney', -30, -6); s.prop('tank', 10, 10); s.prop('tank', 20, 11);
  s.prop('crate', 0, 9); s.prop('crate', 1.6, 8.4, { rot: .4 }); s.prop('truck', -2, 15, { rot: Q }); s.chest(1, -1, 2); s.chest(15, 5, 3); s.chest(27, 3, 2); s.chest(-29, 2, 1);
}
// Vulkan: Kraterboden mit bester Beute und eine Forschungsstation am Hang
{
  const v = VOLCANO; poi('crater', 'Mount Boom', v.x, v.z, 34, 3);
  for (const a of [.4, 2.5, 4.6]) chest(v.x + Math.cos(a) * 5, v.z + Math.sin(a) * 5, heightAt(v.x + Math.cos(a) * 5, v.z + Math.sin(a) * 5), 3, -a);
  house({ x: 226, z: -112, rot: 2.6, w: 12, d: 12, floors: 2, climb: true, roof: 'flat', style: 'factory', stuff: OFFICE, tier: 2, sign: 'LAB' }); house({ x: 124, z: -196, rot: .9, w: 10, d: 10, style: 'factory', roof: 'flat', stuff: HALL, tier: 2 });
}
// Frostfang: Skidorf unter dem Gipfel, Lodge am zugefrorenen See
{
  poi('frost', 'Frostfang', -26, -184, 44, 2);
  const chalet = { style: 'chalet', stuff: HOME, pitch: 4.4 };
  house({ x: -26, z: -204, rot: 0, w: 19, d: 14, floors: 3, ...chalet, split: true, loot: 2, tier: 2, sign: 'LODGE', shift: 0 });
  [[-52, -184, .9, 2], [0, -190, -.7, 2], [-8, -166, -1.4, 1], [-44, -166, 1.5, 1], [18, -172, -.9, 1], [-58, -206, .5, 1]].forEach(([x, z, r, floors]) => house({ x, z, rot: r, w: 11, d: 10.5, floors, ...chalet }));
  prop('fire', -26, -184); prop('bench', -26, -181); prop('bench', -29, -184, { rot: Q }); prop('logs', -38, -192, { rot: .4 }); chest(-22, -184, heightAt(-22, -184), 1); chest(LAKE.x - 6, LAKE.z + 6, heightAt(LAKE.x - 6, LAKE.z + 6), 3); chest(-118, -212, heightAt(-118, -212), 3); chest(52, -226, heightAt(52, -226), 3);
  for (const [x, z] of [[-118, -212], [52, -226]]) node(x + 1, z + 1, null);
}
// Barkley Farm
{
  poi('farm', 'Barkley Farm', -146, -96, 46, 2);
  house({ x: -160, z: -104, rot: .1, w: 15, d: 20, stock: 5, wide: [0, 2], doors: [], style: 'barn', stuff: ['hay', 'hay', 'crate', 'trough'], loot: 3, glass: .4, pitch: 5, tier: 2 });
  house({ x: -134, z: -114, rot: .1, w: 12, d: 16, stock: 4.6, wide: [0, 2], doors: [], style: 'barn', stuff: ['hay', 'hay', 'machine'], loot: 2, glass: .4, pitch: 4 }); house({ x: -138, z: -84, rot: PI, w: 12, d: 11, floors: 2, split: true, stuff: HOME, style: 'farm' });
  prop('silo', -147, -118); prop('silo', -153, -120); prop('tractor', -148, -96, { rot: .8 }); row(9, i => prop('hay', -118 + (i % 3) * 6 + rng() * 2, -92 + Math.floor(i / 3) * 6 + rng() * 2, { rot: rng() * 3 })); row(6, i => prop('fence', -176, -90 + i * 4.2, { rot: Q })); chest(-114, -80, heightAt(-114, -80), 1); chest(-172, -92, heightAt(-172, -92), 1);
  VIEW.streets.push({ x: -108, z: -76, w: 34, d: 22, rot: .15, field: true }, { x: -178, z: -122, w: 26, d: 22, rot: .15, field: true });
}
// Maple Mill: Sägewerk und Waldhütten
{
  poi('mill', 'Maple Mill', -204, 18, 46, 2);
  house({ x: -214, z: 0, rot: Q, w: 14, d: 22, stock: 5, wide: [0, 2], doors: [1], style: 'cabin', stuff: ['machine', 'crate', 'shelf'], loot: 3, tier: 2, glass: .5, pitch: 3.4, sign: 'MILL' });
  [[-182, 28, -1.2, 2], [-216, 34, 1.8, 1], [-190, 52, PI, 1], [-222, 62, 1.4, 2], [-178, -18, -.5, 1]].forEach(([x, z, r, floors]) => house({ x, z, rot: r, w: 10.5, d: 10, floors, style: 'cabin', stuff: HOME }));
  row(5, i => prop('logs', -196 + (i % 3) * 7, -8 - Math.floor(i / 3) * 6, { rot: .1 * i })); prop('fire', -202, 42); prop('truck', -196, 12, { rot: 1.4 }); chest(-201, 45, heightAt(-201, 45), 1); chest(-188, -16, heightAt(-188, -16), 1);
}
// Mossy Hollow: Tempel im Sumpf, Hütten auf kleinen Inseln
{
  poi('hollow', 'Mossy Hollow', -166, 172, 46, 3);
  const x = -164, z = 168, e = terrace(x, z, 44, 44, 0, 3, 12); let y = e - 1;
  [[31, 2.4], [19.5, 4.8], [9, 7.2]].forEach(([w, h], i) => { const lo = i ? e + [0, 2.4, 4.8][i] : e - 1, top = e + h, b = box(x, z, w, w, lo, top); b.lip = .7; VIEW.props.push({ kind: 'temple', x, z, y: lo, w, d: w, h: top - lo, rot: 0, tone: i });
    for (const r of i === 1 ? [Q, -Q] : [0, PI]) { const len = 4.2, foot = i ? e + [0, 2.4, 4.8][i] : e - .2, q = spin({ x, z, rot: r }, 0, -(w / 2 + len / 2)), p = ramp(...q, 3.4, len, foot, top, r); VIEW.props.push({ ...p, kind: 'steps', h: p.h - p.y, tone: 0 });
      node(...spin({ x, z, rot: r }, 0, -(w / 2 + len + .8)), i ? foot : null); node(...spin({ x, z, rot: r }, 0, -(w / 2 - .8)), top); } });
  for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { node(x + a * 12, z + c * 12, e + 2.4); node(x + a * 7.6, z + c * 7.6, e + 4.8); prop('pillarbox', x + a * 13.9, z + c * 13.9, { y: e + 2.4 }); prop('pillarbox', x + a * 20, z + c * 20, { y: e }); }
  chest(x, z, e + 7.2, 3); chest(x - 12, z + 5, e + 2.4, 2, Q); chest(x + 12, z + 5, e + 2.4, 2, -Q); chest(x - 7.2, z - 7.2, e + 4.8, 2); node(x + 1, z + 1, e + 7.2);
  [[-196, 150, .6], [-156, 143, 2.2], [-136, 196, -2], [-108, 176, -1.4], [-100, 206, -2.4], [-134, 144, -.8]].forEach(([hx, hz, r]) => house({ x: hx, z: hz, rot: r, y: terrace(hx, hz, 12, 12, r, 3.1, 7), w: 9.5, d: 9.5, style: 'hut', stuff: ['crate', 'barrel', 'table'], tone: 3, pitch: 3 }));
}
// Kleine Orte unterwegs: Tankstellen, Höfe, Lager, Wachtürme
const stop = (x, z, r, sign) => { const s = site(x, z, r); s.house(0, -6, 0, { w: 11, d: 9.5, roof: 'flat', style: 'shop', stuff: SHOP, sign, tone: 1, shift: 0 }); s.prop('pump', -3, 6); s.prop('pump', 3, 6); s.prop('car', 7, 5, { rot: .2 }); s.chest(-7, 1, 1); };
stop(-128, -20, 0, 'GAS'); stop(142, 22, PI, 'GAS'); stop(-8, -98, -Q, 'GAS');
for (const [x, z, r, style, floors] of [[78, -132, .5, 'cabin', 1], [-70, -60, .4, 'cabin', 1], [165, -36, 2, 'farm', 2], [-240, -30, 1.4, 'cabin', 1], [-172, 96, .4, 'cabin', 2], [92, -190, -.6, 'chalet', 1], [-200, -142, 2.2, 'chalet', 2], [84, 176, 1, 'western', 1], [-60, 200, .9, 'farm', 1], [-232, -86, 1.7, 'farm', 1], [60, -92, .2, 'farm', 1]]) house({ x, z, rot: r, w: 11, d: 10, floors, style, stuff: HOME, roof: style === 'western' ? 'flat' : 'gable', loot: 2 });
for (const [x, z, r] of [[100, -28, .4], [-128, 44, 1], [176, 52, .2], [-88, 178, .7], [-206, -118, .4], [86, 116, .3]]) { // Wachturm: Rampe aufs erste Deck, zweite aufs Dach
  const e = terrace(x, z, 12, 16, r), o = { x, z, rot: r }; feet.push([x, z, 12, 16, r, e, 6]); const y1 = e + 3.4, y2 = e + 6.8; for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(...spin(o, a * 2.7, c * 2.7), .4, .4, e - .5, y2, r);
  box(x, z, 6, 6, y1 - .25, y1, r, true); box(...spin(o, 1.1, 0), 3.8, 6, y2 - .25, y2, r, true); box(...spin(o, -1.7, 2.4), 2.6, 1.2, y2 - .25, y2, r, true);
  ramp(...spin(o, 1.6, 3 + 2.7), 2.4, 5.4, e, y1, r + PI); ramp(...spin(o, -1.9, -.4), 1.8, 4.8, y1, y2, r); VIEW.props.push({ kind: 'watch', x, z, y: e, rot: r, w: 6, d: 6, h: 6.8, tone: 0 });
  node(...spin(o, 1.6, 9.4), null); node(...spin(o, 1.6, 2.2), y1); node(...spin(o, .6, -2), y1); node(...spin(o, -1.5, -2.9 + .3), y1); node(...spin(o, -1.9, 2.5), y2); node(...spin(o, .6, 2), y2); node(...spin(o, 1.4, 0), y2); chest(...spin(o, 1.6, -1.6), y2, 2, r); chest(...spin(o, 1.9, -.2), y1, 1, r);
}
for (const [x, z] of [[-42, -84], [-172, 116], [104, -52], [-236, 32], [66, 190], [184, 184], [36, -140], [-96, -176], [150, 60]]) { prop('fire', x, z); prop('logs', x + 4, z + 3, { rot: .8, size: [3.4, .8, .7] }); prop('crate', x - 4, z + 2); prop('barrel', x - 3, z - 3.4); chest(x + 2.4, z - 3, heightAt(x + 2.4, z - 3), 1, rng() * TAU); }
{ prop('light', -252, -118); chest(-246, -114, heightAt(-246, -114), 2); prop('mast', 118, -140); chest(121, -143, heightAt(121, -143), 2); prop('blimp', 130, -20, { rot: .5, y: heightAt(130, -20) - .4 }); chest(124, -14, heightAt(124, -14), 3); chest(137, -26, heightAt(137, -26), 2);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; prop('pillarbox', 134 + Math.cos(a) * 11, 56 + Math.sin(a) * 11, { rot: -a, size: [1.6, .9, 3.6 + rng()] }); } chest(134, 56, heightAt(134, 56), 3); }

// Brücken: ebene Rampenköpfe an beiden Ufern, darunter fließt der Fluss
for (const [x, z, rot, w, len] of [[-98.5, 0, Q, 7, 26], [-117, 156, Q - .25, 5, 26], [-85, -100, Q, 5, 24]]) {
  const y = Math.max(5, heightAt(...spin({ x, z, rot }, 0, len / 2 + 5)), heightAt(...spin({ x, z, rot }, 0, -len / 2 - 5)));
  for (const k of [-1, 1]) terrace(...spin({ x, z, rot }, 0, k * (len / 2 + 2)), w - 2, 3, rot, y - .05, 8);
  const b = box(x, z, w, len + 3, y - .5, y, rot, true); VIEW.bridges.push({ ...b, kind: 'bridge' });
  for (const k of [-1, 1]) box(...spin({ x, z, rot }, k * (w / 2 - .15), 0), .3, len + 3, y - .4, y + .9, rot);
  for (const k of [-.45, 0, .45]) node(...spin({ x, z, rot }, 0, k * len), y);
}

// --- Verrücktes ---
// Gore Fair: Jahrmarkt mit Zelt, Riesenrad und Achterbahn
{
  const x = -58, z = 100; poi('fair', 'Gore Fair', x, z, 36, 3); taken.push([x, z, 34]);
  const e = terrace(x, z, 40, 40, 0, undefined, 14), T0 = { x: x + 7, z: z + 5, rot: .5 }, R = 11, n = 14;
  // Zelt: Wand aus Stücken, drei Eingänge, Dach zum Draufstehen
  for (let i = 0; i < n; i++) if (![0, 5, 10].includes(i)) { const a = (i + .5) / n * TAU + T0.rot; box(T0.x + Math.sin(a) * R, T0.z + Math.cos(a) * R, 2 * R * Math.tan(PI / n) + .1, .3, e - .5, e + 4.2, a); }
  VIEW.props.push({ kind: 'tent', x: T0.x, z: T0.z, y: e, rot: T0.rot, w: R, d: R, h: 11, tone: 0, n }); cylinder(T0.x, T0.z, .35, e - .5, e + 11);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, q = 5 + i % 2 * 2.6; node(T0.x + Math.sin(a) * q, T0.z + Math.cos(a) * q, e); }
  for (const i of [0, 5, 10]) { const a = (i + .5) / n * TAU + T0.rot; for (const q of [R - 2, R, R + 2.2]) node(T0.x + Math.sin(a) * q, T0.z + Math.cos(a) * q, e); }
  chest(T0.x + 3, T0.z - 2, e, 3, 1); chest(T0.x - 5, T0.z + 5, e, 2, 4); prop('barrel', T0.x + 6, T0.z + 4, { y: e }); prop('crate', T0.x - 6, T0.z - 4, { y: e, rot: .7 });
  VIEW.props.push({ kind: 'wheel', x: x - 19, z: z - 8, y: e, rot: 1.1, w: 11, d: 3, h: 24, tone: 0 }); for (const s of [-1, 1]) box(...spin({ x: x - 19, z: z - 8, rot: 1.1 }, 0, s * 2.4), 5, .6, e - .5, e + 5, 1.1);
  chest(...spin({ x: x - 19, z: z - 8, rot: 1.1 }, 0, 0), e, 2);
  // Achterbahn: Schiene in der Luft, Stützen am Boden
  const rail = Array.from({ length: 64 }, (_, i) => { const a = i / 64 * TAU; return [tidy(x + 1 + Math.cos(a) * (27 + 3.5 * Math.sin(3 * a))), tidy(e + 9 + 4 * Math.sin(2 * a + 1) + 1.4 * Math.sin(5 * a)), tidy(z + Math.sin(a) * (25 + 4 * Math.cos(2 * a)))]; });
  VIEW.props.push({ kind: 'coaster', x: 0, z: 0, y: 0, rot: 0, w: 0, d: 0, h: 0, tone: 0, rail }); rail.forEach(([a, h, c], i) => { if (i % 4 === 0) cylinder(a, c, .22, heightAt(a, c) - .5, h); });
  prop('stand', x - 8, z + 14, { rot: 2.6 }); prop('stand', x - 14, z + 6, { rot: 1.9 }); prop('duck', x - 4, z - 16, { rot: 2.4, size: [2, 2, 3.4] }); pad(x + 4, z - 12, 2, 18, 'trampoline'); chest(x - 11, z + 11, e, 1, 2); node(x - 6, z, e); node(x - 12, z - 2, e);
}
// Ufo-Absturz: Krater mit Beute unter der Scheibe
{
  const x = 88, z = 92; poi('ufo', 'Crash Site', x + 11, z + 5, 26, 3); taken.push([x, z, 17]); const e = terrace(x, z, 12, 12, 0, heightAt(x, z) - 1.6, 9);
  prop('ufo', x, z, { y: e, rot: .7 }); for (const [a, r, t] of [[.4, 9.6, 3], [2.6, 9.4, 3], [4.4, 10.5, 2]]) chest(x + Math.cos(a) * r, z + Math.sin(a) * r, e, t, -a); pad(x + 14, z - 9, 1.6, 17); for (const [a, r] of [[1.4, 13], [3.5, 12], [5.6, 13]]) prop('scrap', x + Math.cos(a) * r, z + Math.sin(a) * r, { rot: a });
}
// Fleischland: Gerippe eines Riesen, Schinken und Zähne
{
  const o = { x: -150, z: 72, rot: .75 }; poi('bones', 'Big Bones', o.x, o.z, 34, 2); taken.push([o.x, o.z, 21]); terrace(o.x, o.z, 14, 34, o.rot, undefined, 10);
  for (let i = 0; i < 6; i++) { const lz = -14 + i * 5, w = 5.2 + 1.6 * Math.sin((i + .7) / 6 * PI), [rx, rz] = spin(o, 0, lz), y = heightAt(rx, rz); VIEW.props.push({ kind: 'rib', x: tidy(rx), z: tidy(rz), y: tidy(y), rot: o.rot, w, d: 1, h: 6.5 + w * .5, tone: 0 }); for (const s of [-1, 1]) cylinder(...spin(o, s * w, lz), .5, y - .5, y + 5); }
  prop('skull', ...spin(o, 0, 19), { rot: o.rot, size: [4, 4, 6.5] }); chest(...spin(o, 0, -4), heightAt(...spin(o, 0, -4)), 3, o.rot); chest(...spin(o, 2, 7), heightAt(...spin(o, 2, 7)), 2, 1);
  for (const [x, z, r] of [[-228, 26, 1], [-206, 104, 2.4], [-196, -62, .4], [-168, 44, 3]]) { prop('ham', x, z, { rot: r }); taken.push([x, z, 5]); } for (const [x, z] of [[-212, 48], [-238, -8], [-176, 74], [-160, 104], [-214, -62]]) { prop('tooth', x, z, { rot: rng() * TAU }); taken.push([x, z, 3]); }
}
// Riesenente auf dem Eis, Axt im Gipfel, Schädel am Vulkan
prop('duck', LAKE.x + 3, LAKE.z - 3, { rot: .9 }); prop('skull', 206, -132, { rot: -.6 }); prop('axe', -84, -196, { rot: .6 }); prop('donut', 128, 168, { rot: 2 }); prop('ham', 70, -96, { rot: 1.2 }); prop('tooth', 44, 236, { rot: .4 });
for (const [x, z] of [[206, -132], [-84, -196], [128, 168], [70, -96]]) { taken.push([x, z, 7]); chest(x + 5.2, z + 5.2, heightAt(x + 5.2, z + 5.2), 2, rng() * TAU); }
// Sprungpilze: viele im Pilzwald, einzelne überall
{ let n = 0; for (let i = 0; i < 900 && n < 24; i++) { const wild = n >= 11, x = wild ? (rng() - .5) * 500 : -212 + rng() * 120, z = wild ? (rng() - .5) * 500 : 128 + rng() * 100; if (coast(x, z) < 12 || heightAt(x, z) < WATER + .3 || roadGap(x, z) < 3 || !wild && biomeAt(x, z) !== 'swamp' || !homes.every(h => apart({ x, z, w: 3, d: 3, rot: 0 }, h, 3.5)) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < t[2] + 2) || [...VIEW.props, ...MAP.chests].some(p => Math.hypot(p.x - x, p.z - z) < 4 + (p.w ?? 0)) || MAP.pads.some(p => Math.hypot(p.x - x, p.z - z) < 14)) continue; pad(x, z, 1.2 + rng() * .8, 15 + rng() * 5); n++; } }

// Letzte Kreise: zufällige offene Plätze, weit voneinander
for (let i = 0; i < 20000 && MAP.finals.length < 12; i++) {
  const x = Math.round((rng() - .5) * 380), z = Math.round((rng() - .5) * 380); if (coast(x, z) < 36 || bayGap(x, z) < 26 || roadGap(x, z) < 10.5 || riverGap(x, z) < 26 || heightAt(x, z) > 14 || Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r + 14) continue;
  if (MAP.finals.some(([a, b]) => Math.hypot(a - x, b - z) < 48) || !homes.every(h => apart({ x, z, w: 24, d: 24, rot: 0 }, h, 7)) || [[-12, 0], [12, 0], [0, -12], [0, 12]].some(([a, b]) => Math.abs(heightAt(x + a, z + b) - heightAt(x, z)) > 2.2) || taken.some(t => Math.hypot(t[0] - x, t[1] - z) < Math.min(t[2], 26) + 10) || [...MAP.boxes, ...MAP.cylinders].some(p => Math.hypot(p.x - x, p.z - z) < 11 + (p.r ?? Math.hypot(p.w, p.d) / 2)) || MAP.chests.some(c => Math.hypot(c.x - x, c.z - z) < 14)) continue;
  feet.push([x, z, 20, 20, 0, terrace(x, z, 20, 20), 5]); MAP.finals.push([x, z]);
}

// Spätere Plätze dürfen kein Haus anheben oder unterhöhlen
for (const f of feet) terrace(...f);
for (const b of homes) terrace(b.x, b.z, b.w + 1.5, b.d + 1.5, b.rot, b.y, 5);

// --- Schnelle Kollision ---
const GRID = 8, M = SIZE / GRID, cells = Array.from({ length: M * M }, () => []), none = [];
const solids = [];
function enter(b, type) {
  const c = Math.cos(b.rot ?? 0), s = Math.sin(b.rot ?? 0), hw = type === 1 ? b.r : b.w / 2, hd = type === 1 ? b.r : b.d / 2, ex = type === 1 ? b.r : hw * Math.abs(c) + hd * Math.abs(s), ez = type === 1 ? b.r : hw * Math.abs(s) + hd * Math.abs(c), pad = .75;
  const o = { type, x: b.x, z: b.z, c, s, hw, hd, y: b.y, h: b.h, slab: !!b.slab, lip: b.h - (b.lip ?? .3) }, cap = v => Math.max(0, Math.min(M - 1, Math.floor((v + HALF) / GRID)));
  solids.push(o);
  for (let j = cap(b.z - ez - pad); j <= cap(b.z + ez + pad); j++) for (let i = cap(b.x - ex - pad); i <= cap(b.x + ex + pad); i++) cells[j * M + i].push(o);
  return o;
}
for (const b of MAP.boxes) enter(b, 0);
for (const b of MAP.cylinders) enter(b, 1);
for (const b of MAP.ramps) enter(b, 2);
const cell = (x, z) => (x > -HALF && z > -HALF && x < HALF && z < HALF ? cells[Math.floor((z + HALF) / GRID) * M + Math.floor((x + HALF) / GRID)] : none);

// Boden unter einem Punkt auf Höhe y: Gelände, Decken, Dächer, Rampen. Bis 30 cm hohe Stufen zählen mit.
export function groundAt(x, z, y) {
  let h = heightAt(x, z); const list = cell(x, z);
  for (let i = 0; i < list.length; i++) {
    const b = list[i]; if (b.type !== 2 && b.h > y + .3 || b.y > y + .3 || b.h <= h) continue;
    const dx = x - b.x, dz = z - b.z;
    if (b.type === 1) { if (dx * dx + dz * dz < (b.hw + .15) ** 2) h = b.h; continue; }
    const u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c;
    if (b.type === 0) { if (Math.abs(u) < b.hw + .15 && Math.abs(v) < b.hd + .15) h = b.h; continue; }
    if (Math.abs(u) < b.hw && Math.abs(v) <= b.hd) { const top = b.y + (v / b.hd + 1) / 2 * (b.h - b.y); if (top <= y + .3 && top > h) h = top; }
  }
  return h;
}
// Tiefste Decke über den Füßen, damit niemand durch den Boden darüber springt
export function ceiling(x, z, y) {
  let h = Infinity; const list = cell(x, z);
  for (let i = 0; i < list.length; i++) { const b = list[i]; if (!b.slab || b.y < y + 1 || b.y >= h) continue; const dx = x - b.x, dz = z - b.z; if (Math.abs(dx * b.c - dz * b.s) < b.hw && Math.abs(dx * b.s + dz * b.c) < b.hd) h = b.y; }
  return h;
}
// Schiebt einen Kämpfer aus Körpern und zurück auf die Insel
export function pushOut(x, z, y, radius) {
  for (let n = 0; n < 5; n++) {
    let hit = false; const list = cell(x, z);
    for (let i = 0; i < list.length; i++) {
      const b = list[i]; if (b.slab || y >= b.lip || y + BODY <= b.y) continue;
      const dx = x - b.x, dz = z - b.z;
      if (b.type === 1) { const min = b.hw + radius, q = dx * dx + dz * dz; if (q >= min * min) continue; const d = Math.sqrt(q); if (d < 1e-6) x = b.x + min; else { x = b.x + dx / d * min; z = b.z + dz / d * min; } hit = true; continue; }
      let u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c;
      if (Math.abs(u) >= b.hw + radius || Math.abs(v) >= b.hd + radius) continue;
      const cu = Math.max(-b.hw, Math.min(b.hw, u)), cv = Math.max(-b.hd, Math.min(b.hd, v));
      if (b.type === 2 && y >= b.y + (cv / b.hd + 1) / 2 * (b.h - b.y) - .35) continue; // auf der Rampe
      const du = u - cu, dv = v - cv, q = du * du + dv * dv;
      if (q > 1e-12) { if (q >= radius * radius) continue; const d = Math.sqrt(q); u = cu + du / d * radius; v = cv + dv / d * radius; }
      else { // mittendrin: zur nächsten Seite hinaus
        const a = b.hw - Math.abs(u), e = b.hd - Math.abs(v);
        if (a < e) u = (u < 0 ? -1 : 1) * (b.hw + radius); else v = (v < 0 ? -1 : 1) * (b.hd + radius);
      }
      x = b.x + u * b.c + v * b.s; z = b.z - u * b.s + v * b.c; hit = true;
    }
    const p = keep(x, z, radius); x = p.x; z = p.z;
    if (!hit) break;
  }
  return { x, z };
}
// Steckt der Punkt in einem Körper? Das Gelände zählt hier nicht mit.
export function solid(x, y, z) {
  const list = cell(x, z);
  for (let i = 0; i < list.length; i++) {
    const b = list[i]; if (y <= b.y || y >= b.h) continue;
    const dx = x - b.x, dz = z - b.z;
    if (b.type === 1) { if (dx * dx + dz * dz < b.hw * b.hw) return true; continue; }
    const u = dx * b.c - dz * b.s, v = dx * b.s + dz * b.c;
    if (Math.abs(u) < b.hw && Math.abs(v) < b.hd && (b.type === 0 || y < b.y + (v / b.hd + 1) / 2 * (b.h - b.y))) return true;
  }
  return false;
}
export const blocked = (x, y, z) => !inside(x, z) || y < heightAt(x, z) || solid(x, y, z);

// --- Pflanzen und Felsen ---
{
  const yards = homes.map(b => ({ x: b.x, z: b.z, r: Math.hypot(b.w, b.d) / 2 + 2.2 })), near = (x, z, r) => { const list = cell(x, z); return list.some(b => Math.hypot(b.x - x, b.z - z) < r + (b.type === 1 ? b.hw : Math.hypot(b.hw, b.hd))); };
  const open = (x, z, r) => coast(x, z) > 5 && Math.hypot(x - LAKE.x, z - LAKE.z) > LAKE.r + 2 + r && roadGap(x, z) > r + 1 && !yards.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r) && !MAP.finals.some(([a, b]) => Math.hypot(a - x, b - z) < 13) && !MAP.chests.some(c => Math.hypot(c.x - x, c.z - z) < 1.6 + r) && !taken.some(t => Math.hypot(t[0] - x, t[1] - z) < Math.min(t[2], 12) + r) && !wish.some(n => Math.hypot(n[0] - x, n[1] - z) < 1.3 + r) && !near(x, z, r + .8)
    && !VIEW.streets.some(s => { const dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot ?? 0), q = Math.sin(s.rot ?? 0); return Math.abs(dx * c - dz * q) < s.w / 2 + r && Math.abs(dx * q + dz * c) < s.d / 2 + r; });
  const KIND = { meadow: ['oak', .3], meat: ['drumstick', .7], snow: ['pine', .62], ash: ['dead', .22], desert: ['cactus', .26], swamp: ['mushroom', .62], beach: ['palm', .32], city: ['oak', 0] };
  for (let i = 0; i < 9000; i++) {
    const x = (rng() - .5) * SIZE * .97, z = (rng() - .5) * SIZE * .97; if (!inside(x, z)) continue;
    const biome = biomeAt(x, z), [kind, chance] = KIND[biome], wood = noise(x / 26 + 31, z / 26), y = heightAt(x, z), roll = rng();
    if (roll < chance * Math.max(.12, Math.min(1, .5 + wood * 1.5))) {
      if (!open(x, z, 1.1) || y < WATER && kind !== 'mushroom' || y > 33 || VIEW.plants.length > 1500) continue;
      const size = .8 + rng() * .55, r = { cactus: .42, mushroom: .6, palm: .3, dead: .34 }[kind] ?? .42, b = cylinder(x, z, r, y - 1, y + { cactus: 3.2 }[kind] * size || y + 6.5 * size); VIEW.plants.push({ kind, x: b.x, z: b.z, y, size, rot: rng() * TAU }); enter(b, 1);
    } else if (roll > .965 && y > WATER) {
      const r = .8 + rng() * 1.6; if (!open(x, z, r)) continue;
      const h = r * (.75 + rng() * .5), b = cylinder(x, z, tidy(r), y - 1, y + h); VIEW.plants.push({ kind: 'rock', x: b.x, z: b.z, y, size: r, h, rot: rng() * TAU, biome }); enter(b, 1);
    } else if (roll > .78 && y > WATER + .1 && biome !== 'city' && VIEW.plants.length < 2600 && open(x, z, .3)) VIEW.plants.push({ kind: 'tuft', x: tidy(x), z: tidy(z), y, size: .7 + rng() * .7, rot: rng() * TAU, biome });
  }
}

// --- Wegenetz ---
// Nur wirklich ebene, freie Plätze bleiben als letzte Kreise
MAP.finals = MAP.finals.filter(([x, z]) => { const y = heightAt(x, z); for (let i = -9; i <= 9; i += 1.5) for (let j = -9; j <= 9; j += 1.5) if (Math.hypot(i, j) <= 9.2) { const h = heightAt(x + i, z + j), p = pushOut(x + i, z + j, h, .5); if (Math.abs(h - y) > .42 || Math.abs(p.x - x - i) + Math.abs(p.z - z - j) > 1e-4) { return false; } } return true; });
{
  const { nodes, links } = MAP.nav, R = .42;
  // Kommt ein Kämpfer auf geradem Weg von a nach b?
  function walk(a, b, fine) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / .34); let y = a[2];
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, list = cell(x, z);
      if (list.length) { const p = pushOut(x, z, y, R); if (Math.abs(p.x - x) + Math.abs(p.z - z) > 1e-4) return false; } else if (coast(x, z) < R) return false;
      const g = list.length ? groundAt(x, z, y) : heightAt(x, z); if (Math.abs(g - y) > .55) return false; y = g;
    }
    if (Math.abs(y - b[2]) >= .3) return false;
    if (!fine) return true;
    // Zweiter Blick in kleinen Schritten und etwas daneben, sonst springt der Weg über die Ecke eines Treppenlochs
    const m = Math.ceil(d / .16), sx = (b[1] - a[1]) / (d || 1) * .34, sz = (a[0] - b[0]) / (d || 1) * .34; y = a[2];
    for (let i = 1; i <= m; i++) {
      const t = i / m, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (!cell(x, z).length) { y = heightAt(x, z); continue; }
      const p = pushOut(x, z, y, R), g = groundAt(x, z, y); if (Math.abs(p.x - x) + Math.abs(p.z - z) > .01 || Math.abs(g - y) > .4 || Math.abs(groundAt(x + sx, z + sz, y) - g) > .5 || Math.abs(groundAt(x - sx, z - sz, y) - g) > .5) return false; y = g;
    }
    return true;
  }
  const near = new Map(), key = (x, z) => Math.floor((x + HALF) / 14) * 64 + Math.floor((z + HALF) / 14);
  const put = (x, z, y, home = null) => { const g = y ?? groundAt(x, z, heightAt(x, z) + .2), p = pushOut(x, z, g, R + .02); if (Math.hypot(p.x - x, p.z - z) > .8) return; const n = [tidy(p.x), tidy(p.z), 0]; n[2] = groundAt(n[0], n[1], g + .1); if (solid(n[0], n[2] + .4, n[1]) || solid(n[0], n[2] + 1.7, n[1])) return; /* etwa unter einem Steg */ const i = nodes.push(n) - 1, k = key(n[0], n[1]); if (!near.has(k)) near.set(k, []); near.get(k).push({ i, home }); };
  for (const [x, z, y, home] of wish) put(x, z, y, home);
  for (const c of MAP.chests) { const y = groundAt(c.x, c.z, c.y + .3); if (Math.abs(y - c.y) < .6) c.y = tidy(y); put(c.x, c.z, c.y); } // spätere Plätze haben den Boden noch bewegt
  for (const p of MAP.pois) put(p.x, p.z, null); for (const [x, z] of MAP.finals) put(x, z, null);
  for (let x = -HALF + 6; x < HALF; x += 11) for (let z = -HALF + 6; z < HALF; z += 11) {
    if (coast(x, z) < 2) continue;
    for (const [a, b] of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) { const y = heightAt(x + a, z + b), p = pushOut(x + a, z + b, y, .9); if (Math.abs(p.x - x - a) + Math.abs(p.z - z - b) < 1e-4 && groundAt(x + a, z + b, y + .2) - y < .05) { put(x + a, z + b, y); break; } }
  }
  for (const [k, list] of near) for (const a of list) for (const q of [0, 1, 63, 64, 65]) for (const b of near.get(k + q) ?? []) {
    if (q === 0 && b.i <= a.i) continue;
    const m = nodes[a.i], n = nodes[b.i], d = Math.hypot(m[0] - n[0], m[1] - n[1]), inside = a.home !== null || b.home !== null, wide = a.home === null && b.home === null ? 16.5 : 13;
    if (d < wide && Math.abs(m[2] - n[2]) < d * .95 + .5 && walk(m, n) && walk(n, m, inside)) links.push([a.i, b.i]);
  }
  // Nur das größte zusammenhängende Netz behalten
  const next = nodes.map(() => []); for (const [a, b] of links) { next[a].push(b); next[b].push(a); }
  const part = new Int32Array(nodes.length).fill(-1); let best = -1, most = 0;
  nodes.forEach((_, i) => { if (part[i] >= 0) return; const list = [i]; part[i] = i; for (const a of list) for (const b of next[a]) if (part[b] < 0) { part[b] = i; list.push(b); } if (list.length > most) { most = list.length; best = i; } });
  const id = new Map(); MAP.nav.nodes = nodes.filter((_, i) => part[i] === best && id.set(i, id.size)); MAP.nav.links = links.filter(([a]) => part[a] === best).map(([a, b]) => [id.get(a), id.get(b)]);
  // Truhen, zu denen kein Weg führt oder die in etwas stecken, gibt es nicht
  MAP.chests = MAP.chests.filter(c => { const p = pushOut(c.x, c.z, c.y, R); return Math.abs(p.x - c.x) + Math.abs(p.z - c.z) < 1e-4 && !solid(c.x, c.y + 1.7, c.z); }).filter(c => MAP.nav.nodes.some(n => Math.hypot(n[0] - c.x, n[1] - c.z) < 1 && Math.abs(n[2] - c.y) < .4));
}
