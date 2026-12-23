// Härtetest für Battle Royale: 25 Bots, alle Waffen, zufällige Perks, volle Runden bis zum Sieger.
// node tools/stress.js [Runden] -> Abstürze, kaputte Zahlen, Festsitzende, größte Nachricht und Rechenzeit je Schritt
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { use } from '../js/brawl/place.js';
import { PERKS } from '../js/brawl/perks.js';
import { snapshot, step } from '../js/brawl/sim.js';
import { WEAPONS } from '../js/brawl/weapons.js';
import { SKINS } from '../js/brawl/economy.js';
import { makeRng } from '../js/rng.js';
import { BOXERS } from '../js/roster.js';
import { createRoyaleBot } from '../js/royale/bots.js';
import { createPast } from '../js/royale/lag.js';
import { ROYALE_PLACE } from '../js/royale/place.js';
import { createRoyale } from '../js/royale/rules.js';
import { forPlayer } from '../js/royale/wire.js';

const DT = 1 / 60, LIMIT = 900;
// Sucht in allem, was der Kampf festhält, nach NaN und unendlich
export function broken(o, path = '', seen = new Set()) {
  if (typeof o === 'number') return Number.isFinite(o) ? null : path;
  if (!o || typeof o !== 'object' || seen.has(o)) return null;
  seen.add(o);
  for (const k in o) { if (k === 'rng' || k === 'place' || k === 'rules' || k === 'past') continue; const p = broken(o[k], path + '.' + k, seen); if (p && !NEVER.has(k)) return p; }
  return null;
}
const NEVER = new Set(['wait', 'safe', 'lives', 'goal']); // dürfen „nie“ heißen

export function round(seed, limit = LIMIT) {
  const rng = makeRng(seed * 7919 + 11), any = n => Math.floor(rng() * n), all = [...WEAPONS.keys()];
  const players = Array.from({ length: 25 }, (_, i) => ({ name: 'Gladiator ' + i, skin: (i + seed) % BOXERS.length, bot: true, perks: all.map(w => [w, any(PERKS.length), 1 + any(3)]), coats: SKINS.map((_, n) => n) }));
  const m = createRoyale({ players, seed }), bots = players.map((_, i) => createRoyaleBot(['leicht', 'mittel', 'schwer'][i % 3], seed * 100 + i)), out = { faults: [], stuck: [], most: 0, step: 0, worst: 0, steps: 0, weapons: new Set(), perks: new Set(), t: 0 };
  m.past = createPast(); const walls = players.map(() => 0);
  while (m.phase !== 'end' && out.t < limit) {
    // Alle sieben Sekunden eine andere Waffe, so kommt jede mit vielen Perks dran
    m.fighters.forEach((f, i) => { if (f.alive && !f.chute && (m.tick + i * 17) % 420 === 0) { f.bag[f.slot] = f.weapon = any(all.length); f.ult = 100; } });
    const from = performance.now(); let events;
    try { events = step(m, bots.map((b, i) => b(m, i, DT)), DT); m.past.record(m); } catch (e) { out.faults.push(`Runde ${seed}, ${out.t.toFixed(1)} s: ${e.stack.split('\n').slice(0, 3).join(' ')}`); return out; }
    const took = performance.now() - from; out.step += took; out.worst = Math.max(out.worst, took); out.steps++; out.t += DT;
    for (const e of events) if (e.type === 'perk') out.perks.add(e.perk ?? e.id);
    if (m.tick % 30) continue;
    const bad = broken(m); if (bad) { out.faults.push(`Runde ${seed}, ${out.t.toFixed(1)} s: keine Zahl in ${bad}`); return out; }
    use(m.place, m.walls);
    m.fighters.forEach((f, i) => {
      if (f.alive) out.weapons.add(f.weapon);
      // In einer Wand: Rumpfmitte zwei Sekunden lang in etwas Festem
      const inWall = f.alive && !f.chute && !f.carry && !f.fly && ROYALE_PLACE.solid(f.x, f.y + .9, f.z); walls[i] = inWall ? walls[i] + 1 : 0;
      if (walls[i] === 4) out.stuck.push(`Runde ${seed}, ${out.t.toFixed(0)} s, ${WEAPONS[f.weapon].id}: in der Wand bei ${[f.x, f.y, f.z].map(n => n.toFixed(1))}`);
    });
    if (m.tick % 90 === 0) { const s = snapshot(m); for (const f of m.fighters) { const state = forPlayer(s, f), n = Buffer.byteLength(JSON.stringify({ type: 'state', state, events: [] })); if (n > out.most) { out.most = n; out.parts = Object.entries(state).map(([k, v]) => [k, JSON.stringify(v)?.length ?? 0]).filter(p => p[1] > 300).map(p => p.join(' ')).join(', ') + ' ' + JSON.stringify([...state.shots, ...state.zones].reduce((a, o) => ({ ...a, [o.kind]: (a[o.kind] ?? 0) + 1 }), {})); } } }
  }
  if (m.phase !== 'end') out.faults.push(`Runde ${seed}: kein Sieger nach ${limit} s`);
  return out;
}

if (!isMainThread && workerData?.stress) parentPort.postMessage(Array.from({ length: workerData.n }, (_, k) => round(workerData.from + k)));
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = Number(process.argv[2]) || 40, cores = Math.min(n, Math.max(1, availableParallelism() - 2));
  const list = (await Promise.all(Array.from({ length: cores }, (_, k) => new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: { stress: true, from: 1 + Math.floor(n * k / cores), n: Math.floor(n * (k + 1) / cores) - Math.floor(n * k / cores) } }).once('message', done).once('error', fail))))).flat();
  const sum = f => list.reduce((a, r) => a + f(r), 0), joined = k => new Set(list.flatMap(r => [...r[k]]));
  console.log(`${n} Runden, im Schnitt ${(sum(r => r.t) / n / 60).toFixed(1)} Minuten, ${joined('weapons').size} von ${WEAPONS.length} Waffen`);
  console.log(`Größte Nachricht ${Math.max(...list.map(r => r.most))} Bytes, ${(sum(r => r.step) / sum(r => r.steps)).toFixed(2)} ms je Schritt`);
  console.log('  ' + list.toSorted((a, b) => b.most - a.most)[0].parts);
  const faults = list.flatMap(r => r.faults), stuck = list.flatMap(r => r.stuck);
  console.log(`Fehler: ${faults.length}`); faults.slice(0, 20).forEach(f => console.log('  ' + f)); console.log(`In einer Wand: ${stuck.length}`); stuck.slice(0, 20).forEach(f => console.log('  ' + f));
  process.exitCode = faults.length || stuck.length || list.some(r => r.most >= 14000) ? 1 : 0;
}
