// Kills je Waffe in simulierten Bot-Kämpfen mit zufälligen Paarungen.
// node tools/arena.js [Kämpfe]         -> nur messen
// node tools/arena.js [Kämpfe] --tune  -> power in weapons.js schrittweise angleichen
import { readFileSync, writeFileSync } from 'node:fs';
import { createBrawl, step } from '../js/brawl/sim.js';
import { createBot } from '../js/brawl/bots.js';
import { makeRng } from '../js/game.js';
import { WEAPONS, RARITY } from '../js/brawl/weapons.js';

// Seltenere Waffen dürfen etwas stärker sein: angestrebte Kills im Vergleich zum Durchschnitt
const AIM = { common: .95, uncommon: .97, rare: 1, epic: 1.03, legendary: 1.07, mythic: 1.1 };
const DT = 1 / 60, N = Number(process.argv[2]) || 200, tune = process.argv.includes('--tune');
function measure(offset) {
  const stat = WEAPONS.map(() => ({ k: 0, d: 0, n: 0 })), rng = makeRng(offset + 1); let env = 0, kills = 0, parts = 0, time = 0, bag = [];
  for (let s = 0; s < N; s++) {
    const weapons = []; // jede Waffe gleich oft, nie zweimal im selben Kampf
    while (weapons.length < 4) { if (!bag.length) bag = [...WEAPONS.keys()].sort(() => rng() - .5); const i = bag.findIndex(w => !weapons.includes(w)); if (i < 0) bag = []; else weapons.push(bag.splice(i, 1)[0]); }
    const m = createBrawl({ players: weapons.map(weapon => ({ name: '', weapon })), end: 'time', time: 180, seed: offset + s });
    const bots = weapons.map((_, i) => createBot(s % 2 ? 'schwer' : 'mittel', offset + s * 7 + i));
    while (m.phase !== 'end') {
      for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) if (e.type === 'kill') { kills++; if (['bolt', 'meteor', 'saws'].includes(e.weapon)) env++; }
      time += DT;
    }
    m.fighters.forEach((f, i) => { const t = stat[weapons[i]]; t.k += f.kills; t.d += f.deaths; t.n++; parts += f.parts; });
  }
  return { mean: kills / N / 4, stat, line: `${(kills / time * 60).toFixed(1)} Tode/min, ${(env / kills * 100).toFixed(0)}% durch Umgebung, ${(parts / kills).toFixed(2)} Teile je Tod` };
}
if (tune) for (let r = 0; r < 7; r++) {
  const { mean, stat } = measure(r * 5000 + 1e5);
  WEAPONS.forEach((w, i) => { w.power = Math.min(1.8, Math.max(.5, w.power * (AIM[w.rarity] * mean / (stat[i].k / stat[i].n)) ** .45)); });
  const off = stat.map((t, i) => t.k / t.n / mean / AIM[WEAPONS[i].rarity]); console.log(`Runde ${r + 1}: ${Math.min(...off).toFixed(2)} bis ${Math.max(...off).toFixed(2)}`);
  if (r === 6) {
    const file = new URL('../js/brawl/weapons.js', import.meta.url); let s = readFileSync(file, 'utf8');
    for (const w of WEAPONS) { w.power = Math.round(w.power * 100) / 100; s = s.replace(new RegExp(`(id: '${w.id}', rarity: '\\w+', power: )[\\d.]+`), `$1${w.power}`); }
    writeFileSync(file, s);
  }
}
const { mean, stat, line } = measure(1);
console.log(line);
stat.map((t, i) => [i, t.k / t.n, t.d / t.n]).sort((a, b) => b[1] - a[1]).forEach(([i, k, d]) => console.log(RARITY[WEAPONS[i].rarity].name.padEnd(13), WEAPONS[i].name.padEnd(20), `Kills ${k.toFixed(1)} (${Math.round(k / mean * 100)}%)  Tode ${d.toFixed(1)}  power ${WEAPONS[i].power}`));
