// Der Ort, an dem gekämpft wird: Boden, Hindernisse und Rand. Standard ist die Arena.
// Battle Royale setzt mit use() seinen eigenen Ort. Regeln und Ansicht fragen nur hier nach,
// so bleibt die Arena genau wie sie war.
import { withWalls } from './walls.js';

const MOVE_RADIUS = .42;
export const R = 17, GATE = 15.2;

// Runde Hindernisse. Niedrige kann man betreten.
export const BLOCKS = [{ x: 0, z: 0, r: 3.1, h: .7 }];
for (let i = 0; i < 4; i++) {
  const a = (i + .5) * Math.PI / 2, b = a + .42;
  BLOCKS.push({ x: Math.sin(a) * 10.5, z: Math.cos(a) * 10.5, r: .95, h: 6 });
  BLOCKS.push({ x: Math.sin(b) * 7, z: Math.cos(b) * 7, r: 1.25, h: 1 });
}

// Liegt eine hohe Säule zwischen a und b?
const between = (a, b, pad) => BLOCKS.some(c => {
  if (c.h < 2) return false;
  const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz || 1, k = ((c.x - a.x) * dx + (c.z - a.z) * dz) / l;
  return k > 0 && k < 1 && Math.hypot(a.x + dx * k - c.x, a.z + dz * k - c.z) < c.r + pad;
});

export const ARENA = {
  arena: true,
  posts: BLOCKS,
  ground(x, z, y) {
    let h = 0;
    for (const b of BLOCKS) if (y >= b.h - .3 && Math.hypot(x - b.x, z - b.z) < b.r + .15) h = Math.max(h, b.h);
    return h;
  },
  // Kämpfer aus Säulen schieben und im Ring halten. Beim Einlaufen stehen sie noch vor den Toren.
  push(f, intro) {
    for (const b of BLOCKS) {
      if (f.y >= b.h - .3) continue;
      const dx = f.x - b.x, dz = f.z - b.z, d = Math.hypot(dx, dz) || 1e-6, min = b.r + MOVE_RADIUS;
      if (d < min) { f.x = b.x + dx / d * min; f.z = b.z + dz / d * min; }
    }
    const d = Math.hypot(f.x, f.z), max = R - MOVE_RADIUS;
    if (d > max && !intro) { f.x *= max / d; f.z *= max / d; }
  },
  // Hält ein Strahl hier an?
  solid: (x, y, z) => Math.hypot(x, z) > R || BLOCKS.some(b => y < b.h && Math.hypot(x - b.x, z - b.z) < b.r),
  inside: (x, z, margin = 0) => Math.hypot(x, z) < R - margin,
  // Einen Punkt bis margin vor den Rand zurückholen
  clamp(x, z, margin = 1) { const k = Math.min(1, (R - margin) / (Math.hypot(x, z) || 1)); return { x: x * k, z: z * k }; },
  shelter: (at, f) => between(at, f, .1),
  hidden: (f, o) => between(f, o, 0),
  // Freie Sicht für die Kamera
  open: (x, y, z) => Math.hypot(x, z) < R - .2 && y > .25 && !BLOCKS.some(b => y < b.h + .2 && Math.hypot(x - b.x, z - b.z) < b.r + .25),
  stains: (x, z) => Math.hypot(x, z) < R + .6,
};

export let here = ARENA;
// Kein Ort angegeben heißt Arena. walls: Mauern auf Zeit, die in diesem Kampf gerade stehen.
export function use(place, walls) { here = walls?.length ? withWalls(place ?? ARENA, walls) : place ?? ARENA; }
// Auf dem Client: derselbe Ort, die Mauern aus dem neuesten Stand
export const refresh = walls => use(here.plain ?? here, walls);
