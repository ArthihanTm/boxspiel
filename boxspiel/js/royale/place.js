// Battle-Royale-Map als Ort für die Kampfregeln (Gegenstück zur Arena in js/brawl/place.js)
import * as map from './map.js';
import { clampPolygon, nearestEdge } from './geo.js';

const RADIUS = .42, { MAP } = map;

// Liegt zwischen a und b auf Brusthöhe etwas Festes?
function cut(a, b, y) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .6);
  for (let i = 1; i < n; i++) { const t = i / n; if (map.blocked(a.x + (b.x - a.x) * t, (a.y ?? 0) + y, a.z + (b.z - a.z) * t)) return true; }
  return false;
}
const inside = (x, z, margin = 0) => map.inside(x, z) && (margin <= 0 || nearestEdge(MAP.bounds, x, z).d >= margin) && !map.blocked(x, .5, z);

export const ROYALE_PLACE = {
  arena: false,
  royale: true,
  map: MAP,
  posts: [],
  ground: map.groundAt,
  push(f) { const p = map.pushOut(f.x, f.z, f.y, RADIUS); f.x = p.x; f.z = p.z; },
  solid: (x, y, z) => map.blocked(x, y, z),
  inside,
  // Auf die Map und aus Hindernissen heraus
  clamp(x, z, margin = 1) { const p = clampPolygon(MAP.bounds, x, z, margin); return map.blocked(p.x, .5, p.z) ? map.pushOut(p.x, p.z, 0, .5) : p; },
  shelter: (at, f) => cut(at, f, 1.2),
  hidden: (f, o) => cut(f, o, 1.4),
  open: (x, y, z) => y > .25 && map.inside(x, z) && !map.blocked(x, y, z) && !map.blocked(x, y - .2, z),
  stains: () => false,
  // Geschosse: block liegt hinter der getroffenen Fläche, so zeigt die Normale zum Geschoss
  hit(s) {
    if (!map.inside(s.x, s.z)) { const e = nearestEdge(MAP.bounds, s.x, s.z); return { wall: false, block: { x: s.x - e.nx, z: s.z - e.nz } }; }
    if (s.plow || !map.blocked(s.x, s.y, s.z)) return { wall: false, block: null };
    const p = map.pushOut(s.x, s.z, s.y - .9, .3), dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) return { wall: false, block: { x: s.x - dx / d, z: s.z - dz / d } };
    const v = Math.hypot(s.vx, s.vz) || 1;
    return { wall: false, block: { x: s.x + s.vx / v, z: s.z + s.vz / v } };
  },
};
