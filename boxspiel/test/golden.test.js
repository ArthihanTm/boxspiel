// Goldene Matches: Arena-Kämpfe mit festem Startwert müssen Bild für Bild gleich bleiben.
// Schlägt das fehl, hat sich das Verhalten der Arena geändert. Nur wenn das gewollt ist, neu aufnehmen:
//   GOLDEN=record node --test test/golden.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { createBrawl, step } from '../js/brawl/sim.js';
import { createBot } from '../js/brawl/bots.js';
import { indexOf } from '../js/brawl/weapons.js';

const FILE = new URL('./golden.json', import.meta.url), DT = 1 / 60, SECONDS = 45;
// Feste Listen statt WEAPONS: neue Waffen und Kämpfer dürfen hier nichts verschieben
const ARSENAL = ['saw', 'axe', 'machete', 'hammer', 'hook', 'flame', 'laser', 'pizza', 'duck', 'bone', 'wood', 'pistol', 'shield', 'pan', 'nailer', 'bees', 'guitar', 'tesla', 'gnome', 'lance',
  'plunger', 'stapler', 'goose', 'mower', 'bowling', 'shark', 'trident', 'voodoo', 'scythe', 'moon', 'baguette', 'cactus', 'blowgun', 'jack', 'snow', 'roo', 'magnet', 'icecream', 'zombie', 'mirror'];
const EVENTS = ['storm', 'frost', 'saws', 'meteor', 'moon', 'frenzy', 'dark']; // ohne Waffenroulette, das zieht aus allen Waffen
const LEVELS = ['leicht', 'mittel', 'schwer'];
const four = k => [0, 10, 20, 30].map((o, i) => ({ name: '', weapon: indexOf(ARSENAL[(k + o) % 40]), skin: (k + i) % 4 }));

const CASES = {
  ...Object.fromEntries(Array.from({ length: 10 }, (_, k) => [`ffa ${k}`, { players: four(k), end: 'time', ults: 2 }])),
  ...Object.fromEntries(['team', 'crown', 'lives'].flatMap((mode, n) => [0, 1, 2].map(k => [`${mode} ${k}`, { players: four(3 * k + n), mode }]))),
  'ladder': { players: four(0), mode: 'ladder', goal: 40 },
  ...Object.fromEntries([0, 1, 2, 3].map(k => [`perks ${k}`, { players: four(2 * k + 1).map((p, i) => ({ ...p, perks: [[p.weapon, (k * 4 + i * 5) % 26, 1 + (k + i) % 3]] })), end: 'time', ults: 2 }])),
  'leben und respawn': { players: four(5), end: 'time', health: .5, respawn: 1 },
};

const n = v => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v;
function play(o, k) {
  const seed = 4200 + k, m = createBrawl({ time: 180, seed, ...o }), hash = createHash('sha256');
  m.wait = 6; m.bag = [...EVENTS];
  if (m.ladder) m.ladder = ARSENAL.map(indexOf);
  const bots = m.fighters.map((_, i) => createBot(LEVELS[(k + i) % 3], seed + i + 1));
  const seen = {};
  for (let t = 0; t < SECONDS * 60; t++) {
    for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) { seen[e.type] = (seen[e.type] ?? 0) + 1; hash.update([e.type, e.who, e.by, e.dmg, e.weapon, e.how, e.kind].join()); }
    // Nur benannte Felder: ein neues Feld im Zustand ist noch keine Verhaltensänderung
    for (const f of m.fighters) hash.update([f.x, f.y, f.z, f.yaw, f.hp, f.st, f.ult, f.cd, f.weapon, f.alive, f.lost, f.kills, f.deaths, f.score, f.act?.kind, f.ch?.kind].map(n).join());
    for (const s of [...m.shots, ...m.zones]) hash.update([s.kind, s.by, s.x, s.y, s.z].map(n).join());
  }
  return { hash: hash.digest('hex').slice(0, 24), kills: m.fighters.map(f => f.kills), hits: seen.hit ?? 0, abilities: seen.ability ?? 0, ults: seen.ult ?? 0 };
}

if (process.env.GOLDEN === 'record') writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(CASES).map(([name, o], k) => [name, play(o, k)])), null, 1) + '\n');
const GOLD = JSON.parse(readFileSync(FILE));

Object.entries(CASES).forEach(([name, o], k) => test(`Goldenes Match: ${name}`, () => assert.deepEqual(play(o, k), GOLD[name])));
test('Die goldenen Matches decken alle 40 alten Waffen und Kämpfe mit Ultimates ab', () => {
  assert.equal(new Set(ARSENAL).size, 40); assert.ok(ARSENAL.every(id => indexOf(id) >= 0));
  assert.ok(Object.values(GOLD).reduce((a, g) => a + g.ults, 0) > 40); assert.deepEqual(Object.keys(GOLD), Object.keys(CASES));
});
