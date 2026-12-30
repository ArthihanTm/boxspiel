// Baukasten für Prime Cut: Körper, Häuser, Truhen, Kollision und Wegenetz. Ohne Three.js, läuft auch auf dem Server.
// data.js stellt damit die Orte auf und ruft am Ende finish() auf. Alle Höhen sind absolut.
import { makeRng } from '../rng.js';
import { SIZE, HALF, WATER, bounds, inside, coast, keep, heightAt, terrace, shores, roadGap, curve } from './prime-land.js';

export const PI = Math.PI, Q = PI / 2, TAU = PI * 2;
const WALL = .3, BODY = 1.78;
export const rng = makeRng(2027), pick = list => list[Math.floor(rng() * list.length)];

export const MAP = { id: 'prime-cut', name: 'Prime Cut', size: SIZE, bounds, boxes: [], cylinders: [], ramps: [], pois: [], chests: [], pads: [], nav: { nodes: [], links: [] }, finals: [], drop: null };
// Was die Ansicht zusätzlich wissen muss: Häuser mit ihren Öffnungen, einzelne Dinge, große Rohre
export const VIEW = { buildings: [], props: [], plants: [], tubes: [], streets: [], bridges: [] };

export const spin = (o, lx, lz) => { const c = Math.cos(o.rot ?? 0), s = Math.sin(o.rot ?? 0); return [o.x + lx * c + lz * s, o.z - lx * s + lz * c]; };
const tidy = v => Math.round(v * 1000) / 1000 + 0; // + 0 macht aus -0 eine 0
// slab: Decke oder Boden. Man steht darauf und stößt sich den Kopf, wird aber nie seitlich weggeschoben.
// lip: am Ende einer Rampe schon etwas unter der Kante durchlassen
export function box(x, z, w, d, y, h, rot = 0, slab = false) { const b = { x: tidy(x), z: tidy(z), w: tidy(w), d: tidy(d), h: tidy(h), rot: tidy(rot), y: tidy(y) }; if (slab) b.slab = true; MAP.boxes.push(b); return b; }
export function cylinder(x, z, r, y, h) { const b = { x: tidy(x), z: tidy(z), r: tidy(r), h: tidy(h), y: tidy(y) }; MAP.cylinders.push(b); return b; }
export function ramp(x, z, w, d, y, h, rot = 0) { const b = { x: tidy(x), z: tidy(z), w: tidy(w), d: tidy(d), h: tidy(h), rot: tidy(rot), y: tidy(y) }; MAP.ramps.push(b); return b; }
const wish = []; // Wegpunkte, die es auf jeden Fall geben soll: [x, z, y, Haus]
export const node = (x, z, y, home) => wish.push([x, z, y, home]);
export const chest = (x, z, tier, y = null, rot = rng() * TAU) => { MAP.chests.push({ x: tidy(x), z: tidy(z), y: y === null ? null : tidy(y), tier, rot: tidy(rot) }); }; // ohne Höhe: auf dem fertigen Boden
export const poi = (id, name, x, z, r, tier) => MAP.pois.push({ id, name, x, z, r, tier });

// --- Einzelne Dinge ---
// [Breite, Tiefe, Höhe] oder [Radius, Höhe]
const THINGS = {
  crate: [1.4, 1.4, 1.25], container: [2.6, 6.4, 2.7], car: [2, 4.4, 1.4], truck: [2.5, 7, 2.9], fence: [4, .25, 1.1], hedge: [4, .9, 1.25], bench: [2.2, .7, .75], dumpster: [2.4, 1.4, 1.4], sandbags: [3, .8, 1],
  sofa: [2.4, 1, .85], bed: [1.7, 2.3, .7], table: [1.9, 1.2, .85], shelf: [2.4, .6, 2.1], counter: [3, .8, 1.05], desk: [1.8, .9, .85], fridge: [.9, .8, 2], machine: [2.2, 1.6, 1.9], hay: [2, 1.2, 1.1],
  logs: [5, 2, 1.7], stand: [3.2, 2, 2.6], bus: [2.6, 9, 3], tractor: [2.2, 3.6, 2.1], trough: [2.6, .9, .8], tomb: [1.1, .4, 1.3], pump: [1, .7, 1.7], boat: [2.4, 6, 1.1], pillarbox: [1.2, 1.2, 4.2], blimp: [6, 15, 4.6], crane: [2.4, 2.4, 22], goal: [5, .3, 2.2],
  barrel: [.5, 1.2], lamp: [.16, 5], tire: [.75, 1], silo: [2.8, 11], tank: [4, 6], chimney: [2, 21], cooling: [7.5, 15], tower: [.55, 9], fountain: [4.2, .9], stool: [.4, .8], statue: [1.3, 5], umbrella: [.14, 2.6], fire: [.8, .4], pole: [.14, 6.4], light: [3.2, 21], mast: [1.1, 30],
  donut: [2.4, 4.6], burger: [2.4, 3.2], pizza: [2.4, 3.4], duck: [3.4, 6.2], ham: [1.7, 5.4], tooth: [1.5, 3.6], skull: [2.6, 4.4], axe: [1.6, 9, 7.5], ufo: [7.5, 2.6], scrap: [2.2, 1.6, 1.1],
};
export function prop(kind, x, z, o = {}) {
  const size = o.size ?? THINGS[kind], y = o.y ?? heightAt(x, z), round = size.length === 2, [w, d, h] = round ? [size[0], size[0], size[1]] : size, rot = o.rot ?? 0;
  const p = { kind, x: tidy(x), z: tidy(z), y: tidy(y), rot: tidy(rot), w, d, h, tone: o.tone ?? Math.floor(rng() * 5), round }; if (o.c !== undefined) p.c = o.c; if (o.mat) p.mat = o.mat; if (o.y === undefined) p.loose = true; // loose: rutscht mit dem Boden mit
  VIEW.props.push(p); p.body = round ? cylinder(x, z, w, y - .8, y + h) : box(x, z, w, d, y - .8, y + h, rot);
  return p;
}
// Rohbau-Formen. block: Quader, drum: Säule, mound: runder Haufen, deck: Boden zum Draufstehen, slope: Rampe
export const block = (x, z, w, d, h, c, o = {}) => prop('block', x, z, { size: [w, d, h], c, ...o });
export const drum = (x, z, r, h, c, o = {}) => prop('drum', x, z, { size: [r, h], c, ...o });
export const mound = (x, z, r, h, c, o = {}) => prop('mound', x, z, { size: [r, h], c, ...o });
export function deck(x, z, w, d, top, rot = 0, c = 0xb67f4c, { rails = [], thick = .3, mat = 'wood' } = {}) {
  box(x, z, w, d, top - thick, top, rot, true); VIEW.props.push({ kind: 'deck', x: tidy(x), z: tidy(z), y: tidy(top - thick), rot: tidy(rot), w, d, h: thick, c, mat, tone: 0 });
  // Geländer: 0 vorn (+z), 1 rechts (+x), 2 hinten, 3 links
  for (const s of rails) { const front = s % 2 === 0, k = s < 2 ? 1 : -1, [a, b] = spin({ x, z, rot }, front ? 0 : k * (w / 2 - .12), front ? k * (d / 2 - .12) : 0); box(a, b, front ? w : .24, front ? .24 : d, top - .05, top + 1.3, rot); VIEW.props.push({ kind: 'rail', x: tidy(a), z: tidy(b), y: tidy(top), rot: tidy(rot + (front ? 0 : Q)), w: front ? w : d, d: .24, h: 1.3, c, mat, tone: 0 }); }
}
// Rampe von (x0, z0, y0) nach (x1, z1, y1), oben und unten mit Wegpunkten
export function slope(x0, z0, y0, x1, z1, y1, w, c = 0xb67f4c, mat = 'wood') {
  if (y1 < y0) [x0, z0, y0, x1, z1, y1] = [x1, z1, y1, x0, z0, y0];
  const d = Math.hypot(x1 - x0, z1 - z0), rot = Math.atan2(x1 - x0, z1 - z0), p = ramp((x0 + x1) / 2, (z0 + z1) / 2, w, d, y0, Math.max(y1, y0 + .02), rot);
  VIEW.props.push({ kind: 'slope', x: p.x, z: p.z, y: p.y, rot: p.rot, w, d: tidy(d), h: tidy(p.h - p.y), c, mat, tone: 0 }); const at = (t, y) => node(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, y);
  const n = Math.max(2, Math.round(d / 5)); for (let i = 0; i <= n; i++) { const t = mix01(i / n, .35 / d); at(t, y0 + (y1 - y0) * t); } return p;
}
const mix01 = (t, e) => e + (1 - 2 * e) * t;
// Großes Rohr entlang einer Kurve: Haken, Horn, Rippe, Ader. Kollision aus kurzen Säulen, genau so dick wie im Bild.
export function tube(c, pts, r, { solid = true, line = 2.6, mat = 'stone', glow = 0, step = 1.6 } = {}) {
  const path = curve(pts, step), n = path.length - 1, rad = path.map((_, i) => (typeof r === 'function' ? r(i / n) : r)); VIEW.tubes.push({ c, line, mat, glow, path: path.map(p => p.map(tidy)), r: rad.map(tidy) });
  if (!solid) return;
  let run = null; const flush = () => { if (run) cylinder(run.x, run.z, run.r, run.y, run.h); run = null; };
  path.forEach(([x, y, z], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n, i + 1)], flat = Math.hypot(b[0] - a[0], b[2] - a[2]), steep = Math.abs(b[1] - a[1]) / (flat + Math.abs(b[1] - a[1]) || 1), q = rad[i], half = q * (1 - steep) + step * steep;
    if (y + half < heightAt(x, z) - .5) return flush();
    if (run && Math.hypot(run.x - x, run.z - z) < .3 * q) { run.y = Math.min(run.y, y - half); run.h = Math.max(run.h, y + half); return; }
    flush(); run = { x, z, r: q * .96, y: y - half, h: y + half };
  }); flush();
}
// Sprungpilz, Trampolin oder Geysir: wer darauf tritt, fliegt
export const pad = (x, z, r = 1.5, power = 16, kind = 'shroom') => { const y = heightAt(x, z), h = .85; VIEW.props.push({ kind, x: tidy(x), z: tidy(z), y: tidy(y), rot: tidy(rng() * TAU), w: r, d: r, h, round: true, tone: Math.floor(rng() * 5) }); cylinder(x, z, r, y - .5, y + h); MAP.pads.push({ x: tidy(x), z: tidy(z), y: tidy(y + h), r, power }); taken.push([x, z, r + 1.5]); };

export const taken = []; // Kreise, in die keine Streudeckung kommt: [x, z, r]
export const feet = []; // Plätze, die am Ende noch einmal geebnet werden
// Ebener Platz, der es auch bleibt
export const plaza = (x, z, w, d, rot = 0, y = heightAt(x, z), soft = 9) => { terrace(x, z, w, d, rot, y, soft); feet.push([x, z, w, d, rot, y, 5]); return y; };

// --- Häuser ---
// Vorn ist lokal +z. Seiten: 0 vorn, 1 rechts, 2 hinten, 3 links.
// bare: Seiten ohne Dachgeländer, etwa für eine Planke zum Nachbarn
// doors: Seiten mit Tür, wide: Seiten mit Tor, floors: Stockwerke, roof: 'gable' oder 'flat', climb: Treppe aufs Dach
export const homes = [];
// Ein Haus steht nie höher, als der Hang rundherum abfallen darf. Sonst rutscht ihm der Boden weg.
export function calm(b, y) { const dry = Math.min(y, 3.6); for (let r = 6; r <= 20; r += 2) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, s = Math.sin(a), c = Math.cos(a), k = 1 / Math.max(Math.abs(s) / (b.w / 2), Math.abs(c) / (b.d / 2)), [u, v] = spin(b, s * (k + r), c * (k + r)); y = Math.min(y, heightAt(u, v) + .75 * (r - 4)); } return Math.max(y, dry); } // am Ufer trotzdem über dem Wasser
export function house(o) {
  const b = { rot: 0, floors: 1, roof: 'gable', climb: false, doors: [0, 2], wide: [], stock: 3.4, style: 'suburb', tier: 1, loot: 1, stuff: ['table', 'sofa', 'shelf', 'bed'], tone: Math.floor(rng() * 6), glass: 1, top: 0, bare: [], ...o };
  const { x, z, rot, w, d, stock: H } = b, id = homes.length, run = H * 1.5, first = -d / 2 + WALL + 1.45, lane = w / 2 - WALL - .95;
  // Nachbarn, deren Vorplätze sich berühren, stehen auf derselben Höhe
  const next = homes.find(o => Math.hypot(o.x - x, o.z - z) < (Math.max(o.w, o.d) + Math.max(w, d)) / 2 + 13);
  const y = b.y ?? terrace(x, z, w + 1.5, d + 1.5, rot, next?.y ?? calm(b, heightAt(x, z))), base = y + .12; b.y = y; b.base = base; b.walls = []; homes.push(b); VIEW.buildings.push(b);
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
    for (let i = 0; i < count; i++) place(1.5, 1.3, .55, (cx, cz, turn) => { const [px, pz] = at(cx * (1 - .25 / w), cz * (1 - .25 / d)); chest(px, pz, Math.min(3, b.tier + (rng() < .14 ? 1 : 0)), y0, rot + turn); spots.push([cx * .99, cz * .99]); });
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
    [[0, d / 2 - .15, w, .3], [w / 2 - .15, 0, .3, d - .6], [0, -d / 2 + .15, w, .3], [-w / 2 + .15, 0, .3, d - .6]].forEach((r, s) => { if (!b.bare.includes(s)) rail(...r); });
    if (b.climb) {
      const k = b.floors - 1, q = side(k), end = q * -first - q * run, spot = [q * -(w / 2 - 2.2), 0]; node(...at(q * lane, end - q * .75), roof, id * 8 + 7); node(...at(q * (lane - 2.2), end - q * .4), roof, id * 8 + 7); node(...at(...spot), roof, id * 8 + 7); node(...at(0, end / 2), roof, id * 8 + 7); node(...at(0, 0), roof, id * 8 + 7);
      chest(...at(...spot), Math.min(3, b.tier + 1), roof, rot);
    }
  } else box(x, z, w - 1.6, d - 1.6, roof - .1, y + b.top, rot); // Hochhaus: darüber geht es nur noch zum Anschauen weiter
  return b;
}

// Ein Ort mit eigenem Koordinatensystem
export const site = (x, z, rot = 0) => {
  const o = { x, z, rot }, at = (lx, lz) => spin(o, lx, lz);
  return { at, house: (lx, lz, turn, b) => { const [hx, hz] = at(lx, lz); return house({ x: hx, z: hz, rot: rot + turn, ...b }); }, prop: (kind, lx, lz, b = {}) => prop(kind, ...at(lx, lz), { ...b, rot: rot + (b.rot ?? 0) }), block: (lx, lz, w, d, h, c, b = {}) => block(...at(lx, lz), w, d, h, c, { ...b, rot: rot + (b.rot ?? 0) }), chest: (lx, lz, tier, y) => chest(...at(lx, lz), tier, y) };
};
// Abstand zweier gedrehter Rechtecke, geprüft auf allen vier Achsen
export function apart(a, b, gap) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > (Math.hypot(a.w, a.d) / 2 + Math.hypot(b.w, b.d) / 2 + gap) ** 2) return true;
  for (const rot of [a.rot, a.rot + Q, b.rot, b.rot + Q]) {
    const c = Math.cos(rot), s = Math.sin(rot), half = o => Math.abs(Math.cos(o.rot) * c + Math.sin(o.rot) * s) * o.w / 2 + Math.abs(Math.sin(o.rot) * c - Math.cos(o.rot) * s) * o.d / 2;
    if (Math.abs(dx * c - dz * s) > half(a) + half(b) + gap) return true;
  }
  return false;
}
export const corners = (b, m = 0) => [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]].map(([a, c]) => spin(b, a * (b.w / 2 + m), c * (b.d / 2 + m)));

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
// room: so weit darf ein Springer am Schirm noch über dem Meer sein
export function pushOut(x, z, y, radius, room = 0) {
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
    const p = keep(x, z, radius - room); x = p.x; z = p.z;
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

// --- Abschluss ---
// Spätere Plätze dürfen kein Haus anheben oder unterhöhlen. Danach rutschen lose Dinge auf den fertigen Boden.
export const rings = []; // Podeste mit Rampen: hier bleibt der Boden, auch wenn daneben ein letzter Kreis liegt
export function level() {
  for (const f of feet) terrace(...f); const stand = soft => { for (const b of homes) terrace(b.x, b.z, b.w + 1.5, b.d + 1.5, b.rot, b.y, soft); }; stand(7);
  for (const [x, z, y] of MAP.finals) terrace(x, z, 11, 11, 0, y, 6); for (const [x, z, s, rot, y] of rings) terrace(x, z, s + 1, s + 1, rot, y, 3); stand(3);
  shores((x, z) => rings.some(([a, b, s]) => Math.hypot(a - x, b - z) < s * .5 + 4.4) || MAP.finals.some(([a, b]) => Math.hypot(a - x, b - z) < 13) || homes.some(b => Math.abs(x - b.x) < 16 && Math.abs(z - b.z) < 16 && (([u, v]) => Math.abs(u) < b.w / 2 + 4.4 && Math.abs(v) < b.d / 2 + 4.4)(((dx, dz, c, s) => [dx * c - dz * s, dx * s + dz * c])(x - b.x, z - b.z, Math.cos(b.rot), Math.sin(b.rot)))));
  for (const p of VIEW.props) if (p.body) { if (p.loose) { const y = tidy(heightAt(p.x, p.z)), k = y - p.y; p.y = y; p.body.y = tidy(p.body.y + k); p.body.h = tidy(p.body.h + k); } delete p.body; delete p.loose; }
  for (const b of MAP.boxes) enter(b, 0); for (const b of MAP.cylinders) enter(b, 1); for (const b of MAP.ramps) enter(b, 2);
}
// Danach gestellte Deckung: gleich mit Kollision
export function late(kind, x, z, o) { const p = prop(kind, x, z, o), b = p.body; delete p.body; delete p.loose; enter(b, p.round ? 1 : 0); return p; }
export const wished = (x, z, r) => wish.some(n => Math.hypot(n[0] - x, n[1] - z) < r);
export const bodies = cell;

export function finish() {
  MAP.finals = MAP.finals.map(([x, z]) => [x, z]).filter(([x, z]) => { const y = heightAt(x, z); for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) if (Math.hypot(i, j) <= 9) { const h = heightAt(x + i, z + j), p = pushOut(x + i, z + j, h, .5); if (Math.abs(h - y) > .48 || Math.abs(p.x - x - i) + Math.abs(p.z - z - j) > 1e-4) { return false; } } return true; });
  {
    const { nodes, links } = MAP.nav, R = .42, GAP = 9;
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
    for (const c of MAP.chests) { c.y ??= heightAt(c.x, c.z); const y = groundAt(c.x, c.z, c.y + .3); if (Math.abs(y - c.y) < .6) c.y = tidy(y); put(c.x, c.z, c.y); } // spätere Plätze haben den Boden noch bewegt
    for (const p of MAP.pois) put(p.x, p.z, null); for (const [x, z] of MAP.finals) put(x, z, null);
    for (let x = -HALF + 6; x < HALF; x += GAP) for (let z = -HALF + 6; z < HALF; z += GAP) {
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
}
