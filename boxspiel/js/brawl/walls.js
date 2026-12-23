// Mauern auf Zeit: die Instant Wall und der Bunker des Betonmischers. Sie stehen im Zustand des Kampfes (m.walls)
// und legen sich über den Ort aus place.js, so gelten sie für Laufen, Schüsse, Sicht und Deckung zugleich.
export const WALL = { hw: 2, hd: .25, h: 2.5, time: 8, hp: 190, most: 2 }, FORT = { s: 2.1, d: .2, h: 2.5, time: 10, hp: 380, low: .95, high: 1.85, door: .7 };
const BODY = 1.78, RADIUS = .42, DEEP = 1.2, STEP = .3; // DEEP: so tief reicht eine Mauer in den Hang

// Teile in eigenen Koordinaten: [seitlich, vorne, halbe Breite, halbe Tiefe, unten, oben]. rot ist die Blickrichtung des Erbauers.
const S = FORT.s, D = FORT.d, SIDE = (S + D - FORT.door) / 2, BACK = FORT.door + SIDE;
const PARTS = {
  slab: () => [[0, 0, WALL.hw, WALL.hd, -DEEP, WALL.h]],
  fort: () => [ // Schießscharten vorn und an den Seiten, der Ausgang ist hinten
    [0, S, S + D, D, -DEEP, FORT.low], [0, S, S + D, D, FORT.high, FORT.h],
    [S, 0, D, S - D, -DEEP, FORT.low], [S, 0, D, S - D, FORT.high, FORT.h],
    [-S, 0, D, S - D, -DEEP, FORT.low], [-S, 0, D, S - D, FORT.high, FORT.h],
    [-BACK, -S, SIDE, D, -DEEP, FORT.h], [BACK, -S, SIDE, D, -DEEP, FORT.h],
  ],
};
const made = new WeakMap();
// Quader einer Mauer in Weltkoordinaten. skip: Teile, die einer Truhe oder Tür im Weg wären und fehlen.
export function boxesOf(w) {
  let list = made.get(w); if (list) return list;
  const c = Math.cos(w.rot), s = Math.sin(w.rot);
  list = PARTS[w.kind]().map(([u, v, hw, hd, y0, y1], i) => ({ i, x: w.x + u * c + v * s, z: w.z - u * s + v * c, hw, hd, y0: w.y + y0, y1: w.y + y1 + (w.lift ?? 0), c, s })).filter(b => !w.skip?.includes(b.i));
  made.set(w, list); return list;
}
const local = (b, x, z) => [(x - b.x) * b.c - (z - b.z) * b.s, (x - b.x) * b.s + (z - b.z) * b.c];
const within = (b, x, y, z, pad = 0) => { if (y <= b.y0 || y >= b.y1 + pad) return false; const [u, v] = local(b, x, z); return Math.abs(u) < b.hw + pad && Math.abs(v) < b.hd + pad; };
const any = (walls, test) => { for (const w of walls) for (const b of boxesOf(w)) if (test(b)) return w; return null; };
export const wallAt = (walls, x, y, z, pad = 0) => walls?.length ? any(walls, b => within(b, x, y, z, pad)) : null;

// Schneidet die Strecke einen Quader? Gibt den Anteil bis zum Eintritt zurück oder -1.
function enters(b, ax, ay, az, bx, by, bz, pad = 0) {
  const [u0, v0] = local(b, ax, az), [u1, v1] = local(b, bx, bz); let t0 = 0, t1 = 1;
  for (const [p, q, lo, hi] of [[u0, u1, -b.hw - pad, b.hw + pad], [v0, v1, -b.hd - pad, b.hd + pad], [ay, by, b.y0, b.y1]]) {
    const d = q - p; if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return -1; continue; }
    const a = (lo - p) / d, c = (hi - p) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c)); if (t0 >= t1) return -1;
  }
  return t0;
}
// Steht zwischen a und b in Höhe up über den Füßen eine Mauer?
export const cut = (walls, a, b, up = 1.2, pad = 0) => walls?.length ? any(walls, k => enters(k, a.x, (a.y ?? 0) + up, a.z, b.x, (b.y ?? 0) + up, b.z, pad) >= 0) : null;

// Schiebt einen Kämpfer zur nächsten Seite aus einem Quader
function shove(walls, f, radius = RADIUS) {
  let moved = false;
  for (const w of walls) for (const b of boxesOf(w)) {
    if (f.y >= b.y1 - STEP || f.y + BODY <= b.y0) continue;
    const [u, v] = local(b, f.x, f.z), ou = b.hw + radius - Math.abs(u), ov = b.hd + radius - Math.abs(v); if (ou <= 0 || ov <= 0) continue;
    let nu = u, nv = v;
    if (Math.abs(u) > b.hw && Math.abs(v) > b.hd) { // an der Ecke rund herum
      const eu = Math.abs(u) - b.hw, ev = Math.abs(v) - b.hd, d = Math.hypot(eu, ev) || 1e-6; if (d >= radius) continue;
      nu = Math.sign(u) * (b.hw + eu / d * radius); nv = Math.sign(v) * (b.hd + ev / d * radius);
    } else if (ou < ov) nu = (u < 0 ? -1 : 1) * (b.hw + radius); else nv = (v < 0 ? -1 : 1) * (b.hd + radius);
    f.x = b.x + nu * b.c + nv * b.s; f.z = b.z - nu * b.s + nv * b.c; moved = true;
  }
  return moved;
}

// Der Ort mit Mauern darauf. Ohne Mauern gilt der Ort selbst, dann ändert sich nichts.
const worn = new WeakMap();
export function withWalls(place, walls) {
  let o = worn.get(walls); if (o && o.plain === place) return o;
  o = Object.assign(Object.create(place), {
    plain: place,
    solid: (x, y, z) => place.solid(x, y, z) || !!wallAt(walls, x, y, z),
    hidden: (a, b) => place.hidden(a, b) || !!cut(walls, a, b, 1.4),
    shelter: (a, b) => place.shelter(a, b) || !!cut(walls, a, b, 1.2),
    walled: (a, b) => !!place.walled?.(a, b) || !!cut(walls, a, b, .6),
    open: (x, y, z) => place.open(x, y, z) && !wallAt(walls, x, y, z, .25),
    push(f, intro) { place.push(f, intro); for (let i = 0; i < 4 && shove(walls, f); i++) place.push(f, intro); },
    ground(x, z, y) { let h = place.ground(x, z, y); for (const w of walls) for (const b of boxesOf(w)) { if (b.y1 > y + STEP || b.y1 <= h) continue; const [u, v] = local(b, x, z); if (Math.abs(u) < b.hw + .1 && Math.abs(v) < b.hd + .1) h = b.y1; } return h; },
    clamp(x, z, margin, y) { const p = { ...place.clamp(x, z, margin, y) }, q = { ...p, y: y ?? (place.arena ? 0 : place.base(p.x, p.z)) }; if (shove(walls, q, .5)) { p.x = q.x; p.z = q.z; } return p; },
  });
  worn.set(walls, o); return o;
}

// Weg um eine Mauer: der nächste Punkt, den ein Bot auf dem Weg zum Ziel ansteuern soll, oder null
export function around(walls, f, goal) {
  if (!walls?.length) return null;
  const w = cut(walls, { x: f.x, z: f.z, y: f.y }, { x: goal.x, z: goal.z, y: f.y }, .7, .3); if (!w || Math.hypot(w.x - f.x, w.z - f.z) > 9) return null;
  const c = Math.cos(w.rot), s = Math.sin(w.rot), at = (u, v) => ({ x: w.x + u * c + v * s, z: w.z - u * s + v * c }), len = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const free = p => !cut([w], { ...f }, { ...p, y: f.y }, .7, .25), best = (list, to) => list.filter(p => len(p, f) > .35).sort((a, b) => (free(a) ? 0 : 50) + len(a, f) + len(a, to) - (free(b) ? 0 : 50) - len(b, f) - len(b, to))[0] ?? null;
  if (w.kind === 'slab') { // erst neben das Ende, dann um die Ecke auf die Seite des Ziels
    const [u] = local({ x: w.x, z: w.z, c, s }, f.x, f.z), [, v] = local({ x: w.x, z: w.z, c, s }, goal.x, goal.z);
    return Math.abs(u) > WALL.hw + .4 ? at(Math.sign(u) * (WALL.hw + .8), Math.sign(v) * 1.3) : best([at(WALL.hw + .9, 0), at(-WALL.hw - .9, 0)], goal);
  }
  const inner = p => { const [u, v] = local({ x: w.x, z: w.z, c, s }, p.x, p.z); return Math.abs(u) < S && Math.abs(v) < S; }, door = at(0, -S - 1.1), step = at(0, -S + .9), e = S + 1.1;
  if (inner(f)) return Math.abs(local({ x: w.x, z: w.z, c, s }, f.x, f.z)[0]) < .3 ? door : step;
  const to = inner(goal) ? door : goal; if (to === door && free(door) && len(door, f) > .8) return door; if (to === door && len(door, f) <= .8) return step;
  return best([at(e, e), at(-e, e), at(e, -e), at(-e, -e)], to);
}
