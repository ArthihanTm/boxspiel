// Siege und Kills je Waffe in simulierten Bot-Kämpfen mit zufälligen Paarungen.
// node tools/arena.js [Kämpfe]         -> nur messen
// node tools/arena.js [Kämpfe] --tune  -> power in weapons.js nach Siegen angleichen (mindestens 5000 Kämpfe, sonst überwiegt der Zufall), ONLY=id,id beschränkt das auf einzelne Waffen
// node tools/arena.js [Kämpfe] --fighters -> Siege und Kills je Figur, jede mit zufälligen Waffen
// node tools/arena.js [Kämpfe] --perks [Stufe] -> was ein Perk dem bringt, der ihn als Einziger trägt
import { readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { createBrawl, step } from '../js/brawl/sim.js';
import { createBot } from '../js/brawl/bots.js';
import { makeRng } from '../js/rng.js';
import { WEAPONS, RARITY } from '../js/brawl/weapons.js';
import { BOXERS } from '../js/roster.js';
import { PERKS } from '../js/brawl/perks.js';

// Seltenere Waffen dürfen etwas stärker sein: angestrebter Anteil an Siegen zu viert, 25% sind ausgeglichen
const AIM = { common: .22, uncommon: .23, rare: .245, epic: .26, legendary: .275, mythic: .29 }, logit = p => Math.log(p / (1 - p));
const DT = 1 / 60, N = Number(process.argv[2]) || 200, tune = process.argv.includes('--tune');
function measure(offset) {
  const stat = WEAPONS.map(() => ({ k: 0, d: 0, n: 0, win: 0 })), rng = makeRng(offset + 1); let env = 0, kills = 0, parts = 0, time = 0, bag = [];
  for (let s = 0; s < N; s++) {
    const weapons = []; // jede Waffe gleich oft, nie zweimal im selben Kampf
    while (weapons.length < 4) { if (!bag.length) bag = [...WEAPONS.keys()].sort(() => rng() - .5); const i = bag.findIndex(w => !weapons.includes(w)); if (i < 0) bag = []; else weapons.push(bag.splice(i, 1)[0]); }
    const m = createBrawl({ players: weapons.map((weapon, i) => ({ name: '', weapon, skin: i })), end: 'time', time: 180, seed: offset + s });
    const bots = weapons.map((_, i) => createBot(s % 2 ? 'schwer' : 'mittel', offset + s * 7 + i));
    while (m.phase !== 'end') {
      for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) if (e.type === 'kill') { kills++; if (['bolt', 'meteor', 'saws'].includes(e.weapon)) env++; }
      time += DT;
    }
    m.fighters.forEach((f, i) => { const t = stat[weapons[i]]; t.k += f.kills; t.d += f.deaths; t.n++; if (m.result.winners.includes(i)) t.win += 1 / m.result.winners.length; parts += f.parts; });
  }
  return { mean: kills / N / 4, stat, line: `${(kills / time * 60).toFixed(1)} Tode/min, ${(env / kills * 100).toFixed(0)}% durch Umgebung, ${(parts / kills).toFixed(2)} Teile je Tod` };
}
// Alle Figuren gegeneinander. Jede Waffengruppe wird achtmal gespielt, reihum verteilt, damit nur die Figur zählt.
function fighters(offset, N) {
  const stat = BOXERS.map(() => ({ k: 0, d: 0, win: 0 })), rng = makeRng(offset); let n = 0;
  for (let s = 0; s < N; s++) {
    const guns = [...WEAPONS.keys()].sort(() => rng() - .5).slice(0, 4), all = [...BOXERS.keys()].sort(() => rng() - .5);
    for (let turn = 0; turn < all.length; turn++) {
      const m = createBrawl({ players: guns.map((weapon, i) => ({ name: '', weapon, skin: all[(i + turn) % all.length] })), end: 'time', time: 120, seed: offset + s }), bots = guns.map((_, i) => createBot(s % 2 ? 'schwer' : 'mittel', offset + s * 7 + i)); n++;
      while (m.phase !== 'end') step(m, bots.map((b, i) => b(m, i, DT)), DT);
      for (const f of m.fighters) { const t = stat[f.skin]; t.k += f.kills; t.d += f.deaths; if (m.result.winners.includes(f.id)) t.win += 1 / m.result.winners.length; }
    }
  }
  return { stat, n };
}
async function fighterTable() { // auf mehrere Kerne verteilt
  const cores = Math.max(1, Math.min(8, availableParallelism() - 2)), size = Math.ceil(N / cores);
  const all = await Promise.all(Array.from({ length: cores }, (_, i) => new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: { offset: 7e5 + i * size, size } }).once('message', done).once('error', fail))));
  const n = all.reduce((a, p) => a + p.n, 0), stat = BOXERS.map((_, i) => all.reduce((a, { stat: [...s] }) => ({ k: a.k + s[i].k, d: a.d + s[i].d, win: a.win + s[i].win }), { k: 0, d: 0, win: 0 }));
  const mean = stat.reduce((a, t) => a + t.k, 0) / stat.length, games = n * 4 / stat.length;
  stat.forEach((t, i) => console.log(BOXERS[i].name.padEnd(7), `Siege ${(t.win / games * 100).toFixed(1)}%  Kills ${(t.k / mean * 100).toFixed(0)}%  Kills je Tod ${(t.k / t.d).toFixed(2)}`));
}
// Derselbe Kampf mit und ohne Perk. 25% Siege sind ausgeglichen.
function perks(offset) {
  const level = Number(process.argv[process.argv.indexOf('--perks') + 1]) || 1, only = process.env.ONLY?.split(',');
  for (const [p, spec] of [[-1, { name: '(ohne)', rarity: '' }], ...PERKS.entries()]) {
    if (only && !only.includes(spec.id)) continue;
    const rng = makeRng(offset); let win = 0, k = 0, d = 0, all = 0;
    for (let s = 0; s < N; s++) {
      const guns = [...WEAPONS.keys()].sort(() => rng() - .5).slice(0, 4), skin = s % 4;
      const m = createBrawl({ players: guns.map((weapon, i) => ({ name: '', weapon, skin: (skin + i) % 4, perks: i || p < 0 ? [] : [[weapon, p, level]] })), end: 'time', time: 120, seed: offset + s }), bots = guns.map((_, i) => createBot(s % 2 ? 'schwer' : 'mittel', offset + s * 7 + i));
      while (m.phase !== 'end') step(m, bots.map((b, i) => b(m, i, DT)), DT);
      if (m.result.winners.includes(0)) win += 1 / m.result.winners.length;
      k += m.fighters[0].kills; d += m.fighters[0].deaths; all += m.fighters.reduce((n, f) => n + f.kills, 0) / 4;
    }
    console.log(spec.rarity.padEnd(10), spec.name.padEnd(18), `Siege ${(win / N * 100).toFixed(1)}%  Kills ${(k / all * 100).toFixed(0)}%  Kills je Tod ${(k / d).toFixed(2)}`);
  }
}
if (!isMainThread) { parentPort.postMessage(fighters(workerData.offset, workerData.size)); process.exit(); }
if (process.argv.includes('--perks')) { perks(9e5); process.exit(); }
if (process.argv.includes('--fighters')) { await fighterTable(); process.exit(); }
if (tune) for (let r = 0; r < 7; r++) {
  const { stat } = measure(r * N + 1e5);
  WEAPONS.forEach((w, i) => { if (process.env.ONLY && !process.env.ONLY.split(',').includes(w.id)) return; w.power *= Math.exp(.06 * (logit(AIM[w.rarity]) - logit(Math.min(.9, Math.max(.02, stat[i].win / stat[i].n))))); });
  const off = stat.map((t, i) => t.win / t.n - AIM[WEAPONS[i].rarity]); console.log(`Runde ${r + 1}: ${Math.min(...off).toFixed(2)} bis ${Math.max(...off).toFixed(2)}`);
  if (r === 6) {
    const file = new URL('../js/brawl/weapons.js', import.meta.url); let s = readFileSync(file, 'utf8');
    for (const w of WEAPONS) { w.power = Math.round(w.power * 100) / 100; s = s.replace(new RegExp(`(id: '${w.id}', rarity: '\\w+', power: )[\\d.]+`), `$1${w.power}`); }
    writeFileSync(file, s);
  }
}
const { mean, stat, line } = measure(1);
console.log(line);
stat.map((t, i) => [i, t.k / t.n, t.d / t.n, t.win / t.n]).sort((a, b) => b[3] - a[3]).forEach(([i, k, d, win]) => console.log(RARITY[WEAPONS[i].rarity].name.padEnd(13), WEAPONS[i].name.padEnd(20), `Siege ${(win * 100).toFixed(1)}%  Kills ${k.toFixed(1)} (${Math.round(k / mean * 100)}%)  Tode ${d.toFixed(1)}  power ${WEAPONS[i].power}`));
