// Woraus ist die Insel an einer Stelle? Danach richten sich Funken, Splitter und Spritzer.
// Reine Nachschlagearbeit ohne Three.js, damit die Tests sie prüfen können.
import * as LAND from './map.js';

const { VIEW, WATER, LAKE, BIOMES, biomes, heightAt, roadGap, solid, soil } = LAND; // soil: eigene Antwort der Insel, wenn es eine gibt

export const MATERIALS = ['wood', 'stone', 'metal', 'sand', 'snow', 'grass', 'water'];
const HOUSE = { suburb: 'stone', farm: 'wood', tower: 'stone', shop: 'stone', brick: 'stone', neon: 'metal', hotel: 'stone', hut: 'wood', western: 'wood', warehouse: 'metal', factory: 'metal', chalet: 'wood', barn: 'wood', cabin: 'wood' };
const SOIL = { meadow: 'grass', city: 'stone', snow: 'snow', ash: 'stone', desert: 'sand', swamp: 'grass', meat: 'sand', beach: 'sand' };
const METAL = new Set(['container', 'car', 'truck', 'bus', 'tractor', 'dumpster', 'fridge', 'machine', 'pump', 'goal', 'crane', 'barrel', 'lamp', 'silo', 'tank', 'mast', 'tower', 'ufo', 'scrap', 'wheel', 'coaster', 'axe', 'trampoline', 'tire']);
const STONE = new Set(['tomb', 'pillarbox', 'chimney', 'cooling', 'fountain', 'statue', 'light', 'mesa', 'temple', 'steps', 'tooth', 'skull', 'rib', 'rock']);
const SAND = new Set(['sandbags', 'dirtramp', 'hay']), GRASS = new Set(['hedge', 'cactus']);
const kindOf = k => (METAL.has(k) ? 'metal' : STONE.has(k) ? 'stone' : SAND.has(k) ? 'sand' : GRASS.has(k) ? 'grass' : 'wood');
// Liegt die Stelle im gedrehten Rechteck, mit etwas Rand?
const within = (o, w, d, x, z, e) => { const a = x - o.x, b = z - o.z, c = Math.cos(o.rot ?? 0), s = Math.sin(o.rot ?? 0); return Math.abs(a * c - b * s) < w / 2 + e && Math.abs(a * s + b * c) < d / 2 + e; };

export const wet = (x, z) => heightAt(x, z) < WATER - .05;
export function soilAt(x, z) { if (wet(x, z)) return 'water'; if (soil) return soil(x, z); if (roadGap(x, z) < 0) return 'stone'; if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r - 1) return 'snow'; const w = biomes(x, z); let k = 0; for (let i = 1; i < w.length; i++) if (w[i] > w[k]) k = i; return SOIL[BIOMES[k]]; }
// Material an einer Stelle, oder null in freier Luft
export function materialAt(x, y, z) {
  const ground = heightAt(x, z); if (y < WATER + .1 && wet(x, z)) return 'water';
  if (y < ground + .2) return soilAt(x, z); if (!solid(x, y, z)) return null;
  const thing = near => { for (const p of VIEW.props) { const round = p.round ?? (p.w === p.d && p.kind !== 'crate'); if (y > p.y - near && y < p.y + (p.h ?? 3) + near && (round ? Math.hypot(x - p.x, z - p.z) < p.w + near : within(p, p.w ?? 1, p.d ?? 1, x, z, near))) return p.mat ?? kindOf(p.kind); } };
  // Erst was wirklich hier steht, dann die Hauswand, sonst klänge sie nach dem Regal dahinter
  let hit = thing(.12); if (hit) return hit; for (const b of VIEW.buildings) if (within(b, b.w, b.d, x, z, .1) && !within(b, b.w, b.d, x, z, -.35)) return HOUSE[b.style] ?? 'stone';
  if (hit = thing(.3)) return hit;
  for (const t of VIEW.tubes ?? []) if (t.path.some(([a, b, c], i) => Math.abs(a - x) < t.r[i] + 1.2 && Math.hypot(a - x, b - y, c - z) < t.r[i] + 1.2)) return t.mat;
  for (const b of VIEW.buildings) if (within(b, b.w, b.d, x, z, .4)) return HOUSE[b.style] ?? 'stone';
  for (const p of VIEW.plants) if (p.kind !== 'tuft' && Math.hypot(x - p.x, z - p.z) < (p.kind === 'rock' ? p.size + .4 : .9)) return p.kind === 'rock' ? 'stone' : kindOf(p.kind);
  return 'wood';
}
