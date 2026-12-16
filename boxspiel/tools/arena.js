// Aufruf: node tools/arena.js  -> Kills je Waffe in simulierten Bot-Kämpfen
import { createBrawl, step } from '../js/brawl/sim.js';
import { createBot } from '../js/brawl/bots.js';
import { WEAPONS } from '../js/brawl/weapons.js';

const DT = 1 / 60, N = 90, stat = WEAPONS.map(() => ({ k: 0, d: 0, n: 0 }));
let env = 0, kills = 0, parts = 0, time = 0;
for (let s = 0; s < N; s++) {
  const weapons = [0, 1, 2, 3].map(i => (s + i * (1 + s % 3)) % 10);
  const m = createBrawl({ players: weapons.map(weapon => ({ name: '', weapon })), goal: 40, time: 180, seed: s });
  const bots = weapons.map((_, i) => createBot('mittel', s * 7 + i));
  while (m.phase !== 'end') {
    for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) if (e.type === 'kill') { kills++; if (typeof e.weapon === 'string' && e.weapon !== 'flame' && e.weapon !== 'bleed' && e.weapon !== 'duck') env++; }
    time += DT;
  }
  m.fighters.forEach((f, i) => { const t = stat[weapons[i]]; t.k += f.kills; t.d += f.deaths; t.n++; parts += f.parts; });
}
console.log(`${(kills / time * 60).toFixed(1)} Tode/min, ${(env / kills * 100).toFixed(0)}% durch Umgebung, ${(parts / kills).toFixed(2)} Teile je Tod`);
stat.forEach((t, i) => console.log(WEAPONS[i].name.padEnd(16), `Kills ${(t.k / t.n).toFixed(1)}  Tode ${(t.d / t.n).toFixed(1)}`));
