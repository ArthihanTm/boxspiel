// Die Battle-Royale-Insel als Ort für die Kampfregeln (Gegenstück zur Arena in js/brawl/place.js)
import * as map from './map.js';
import { ARMS, CROWD, LUNGE, STRIDE, TOUGH, falloff, sling } from './arms.js';

const RADIUS = .42, BODY = 1.78, { MAP } = map;

// Liegt zwischen a und b in Höhe y über den Füßen etwas Festes? Auch Hügel verdecken.
function cut(a, b, y) {
  const ay = a.y ?? map.base(a.x, a.z), by = b.y ?? map.base(b.x, b.z), n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .28);
  for (let i = 1; i < n; i++) { const t = i / n; if (map.blocked(a.x + (b.x - a.x) * t, ay + (by - ay) * t + y, a.z + (b.z - a.z) * t)) return true; }
  return false;
}
const inside = (x, z, margin = 0) => map.inside(x, z) && (margin <= 0 || map.coast(x, z) >= margin) && !map.solid(x, map.base(x, z) + .5, z);

export const ROYALE_PLACE = {
  arena: false,
  royale: true,
  map: MAP,
  arms: ARMS, falloff, sling, crowd: CROWD, lunge: LUNGE, stride: STRIDE, tough: TOUGH, // Waffenwerte für weite Wege
  posts: [],
  ground: map.groundAt,
  base: map.base, // nur das Gelände, ohne Häuser
  normal: map.normalAt,
  push(f) {
    const top = map.ceiling(f.x, f.z, f.y); if (f.y + BODY > top) { f.y = top - BODY; f.vy = Math.min(0, f.vy); } // Kopf an der Decke
    const p = map.pushOut(f.x, f.z, f.y, RADIUS); f.x = p.x; f.z = p.z;
  },
  solid: (x, y, z) => map.blocked(x, y, z),
  inside,
  // Auf die Insel und aus Hindernissen heraus. y: Fußhöhe, sonst gilt das Gelände.
  clamp(x, z, margin = 1, y) { const p = map.keep(x, z, margin), feet = y ?? map.base(p.x, p.z); return map.solid(p.x, feet + .5, p.z) ? map.pushOut(p.x, p.z, feet, .5) : p; },
  shelter: (at, f) => cut(at, f, 1.2),
  hidden: (f, o) => cut(f, o, 1.4),
  walled: (a, b) => cut(a, b, .6), // steht zwischen zwei Stellen am Boden etwas im Weg?
  open: (x, y, z) => map.inside(x, z) && !map.blocked(x, y - .2, z) && !map.solid(x, y + .1, z),
  stains: () => false,
  // Geschosse: block liegt hinter der getroffenen Fläche, so zeigt die Normale zum Geschoss.
  // Dünne Wände: auch die halbe Strecke seit dem letzten Schritt prüfen.
  hit(s) {
    if (!map.inside(s.x, s.z)) { const p = map.keep(s.x, s.z, .1), d = Math.hypot(p.x - s.x, p.z - s.z) || 1; return { wall: false, block: { x: s.x - (p.x - s.x) / d, z: s.z - (p.z - s.z) / d } }; }
    if (s.plow) return { wall: false, block: null };
    const bx = s.x - s.vx / 120, bz = s.z - s.vz / 120, back = map.solid(bx, s.y, bz);
    if (!back && !map.solid(s.x, s.y, s.z)) return { wall: false, block: null };
    const x = back ? bx : s.x, z = back ? bz : s.z, p = map.pushOut(x, z, s.y - .9, .3), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
    if (d > 1e-4) return { wall: false, block: { x: s.x - dx / d, z: s.z - dz / d } };
    const v = Math.hypot(s.vx, s.vz) || 1;
    return { wall: false, block: { x: s.x + s.vx / v, z: s.z + s.vz / v } };
  },
};
