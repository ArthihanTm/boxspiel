// Übungsplatz: eine Puppe mit viel Leben, die stillhält, und alle Waffen ohne langes Warten.
import { WEAPONS, indexOf } from './weapons.js';

export const DUMMY_HP = 1000;
const HOME = { x: 0, z: 8.6 }, START = { x: 0, z: 12.6, yaw: Math.PI }, CALM = 4;

const standUp = d => Object.assign(d, HOME, { hp: DUMMY_HP, seenHp: DUMMY_HP, calm: 0, lost: 0, bleed: 0, burn: 0, vx: 0, vy: 0, vz: 0, y: 0, safe: 0 });
export function setupPractice(m) {
  const [f, d] = m.fighters;
  Object.assign(m, { practice: true, phase: 'fight', events: false });
  Object.assign(f, START, { ult: 100 }); Object.assign(d, { dummy: true, max: DUMMY_HP, yaw: 0 }); standUp(d);
}
// Nach dem Tod: Puppe zurück an ihren Platz, Spieler davor
export const reviveAt = f => f.dummy ? standUp(f) : Object.assign(f, START, { safe: 0 });

export function stepPractice(m, dt, emit) {
  const [f, d] = m.fighters;
  if (f.alive) { // Abklingzeiten laufen viermal so schnell, das Ultimate ist gleich wieder voll
    f.cd = Math.max(0, f.cd - 3 * dt); if (!f.ch) f.ult = Math.min(100, f.ult + 60 * dt);
    f.hp = Math.min(f.max, f.hp + 30 * dt); if (f.hp >= f.max && f.lost) f.lost = 0;
  }
  if (!d.alive) { d.wait = Math.min(d.wait, 1.4); return; }
  d.calm = d.hp < d.seenHp ? 0 : d.calm + dt; d.seenHp = d.hp;
  if (d.calm < CALM || d.air || d.snap || d.tow || d.carry) return;
  const away = Math.hypot(d.x - HOME.x, d.z - HOME.z) > .6;
  if (away || d.hp < DUMMY_HP || d.lost) { standUp(d); if (away) emit('spawn', { who: d.id, yaw: d.yaw }); else emit('mend', { who: d.id }); }
}
// Die Puppe schaut den Spieler nur an
export const dummyBot = (m, id) => { const d = m.fighters[id], f = m.fighters[0]; return { move: [0, 0], yaw: Math.atan2(f.x - d.x, f.z - d.z) }; };

// Waffe mitten im Üben tauschen, alles von der alten verschwindet
export function swap(m, weapon) {
  const f = m.fighters[0];
  Object.assign(f, { weapon, cd: 0, ult: 100, act: null, ch: null, giant: 0, rage: 0, pain: undefined, mark: undefined, orbit: undefined, mirrors: undefined,
    scope: undefined, neck: undefined, spring: undefined, pig: undefined, pigT: undefined, cash: undefined, tab: undefined,
    seen: undefined, camo: undefined, mask: undefined, socks: undefined, sockT: undefined, alarm: undefined, fly: undefined });
  Object.assign(m.fighters[1], { snap: undefined, tow: undefined, carry: undefined, mask: undefined });
  if (m.walls) m.walls = undefined;
  for (const k of ['shots', 'zones', 'strikes']) m[k] = m[k].filter(s => s.by !== f.id);
}
// Beim Üben gilt der ausprobierte Perk für jede Waffe, -1 nimmt ihn weg
export function tryPerk(m, p) {
  m.fits[0] = Object.fromEntries(p < 0 ? [] : WEAPONS.map((_, i) => [i, [p, 1]]));
  Object.assign(m.fighters[0], { saved: undefined, grown: undefined, fled: undefined, fuse: undefined, spice: undefined }); m.fighters[1].potato = undefined;
}
export const practicePlayers = (name, skin, weapon) => [{ name, skin, weapon }, { name: 'Dummy', skin: skin === 1 ? 2 : 1, weapon: indexOf('pistol'), bot: true }];
