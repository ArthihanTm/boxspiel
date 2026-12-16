// Aufruf: node tools/balance.js  -> Statistik aus simulierten Kämpfen
import { createMatch, step, skipBreak } from '../js/game.js';
import { createBot, LEVELS } from '../js/bot.js';
const DT = 1 / 60, N = 200;
for (const [a, b] of [['leicht', 'leicht'], ['mittel', 'mittel'], ['schwer', 'schwer'], ['mittel', 'leicht'], ['schwer', 'mittel'], ['schwer', 'leicht']]) {
  const r = { A: 0, B: 0, unentschieden: 0, ko: 0, tko: 0, points: 0 }; let time = 0, downs = 0, thrown = 0, landed = 0;
  for (let s = 1; s <= N; s++) {
    const m = createMatch({ seed: s, tempo: [LEVELS[a].tempo, LEVELS[b].tempo] }), x = createBot(a, s), y = createBot(b, s + 999);
    while (m.phase !== 'end') { step(m, [x(m, 0, DT), y(m, 1, DT)], DT); skipBreak(m); if (m.phase === 'fight') time += DT; }
    r[m.result.winner < 0 ? 'unentschieden' : 'AB'[m.result.winner]]++; r[m.result.how]++;
    for (const f of m.fighters) { downs += f.downs; thrown += f.thrown; landed += f.landed; }
  }
  console.log(`${a} gegen ${b}`.padEnd(20), JSON.stringify(r), `Kampfzeit ${(time / N).toFixed(0)}s, Niederschläge ${(downs / N).toFixed(1)}, Trefferquote ${(landed / thrown * 100).toFixed(0)}%`);
}
