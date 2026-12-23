// Siegquote und mittlerer Platz je Waffe in simulierten Battle-Royale-Runden mit 25 Bots.
// node tools/royale.js [Runden]         -> jeder Bot landet mit einer festen Waffe und behält sie, jede kommt gleich oft dran
// node tools/royale.js [Runden] --loot  -> echte Runden mit Truhen: gezählt wird die Waffe, mit der jemand ausscheidet oder gewinnt
// node tools/royale.js [Runden] --tune  -> schlägt Werte für POWER in js/royale/arms.js vor, ONLY=id,id beschränkt das auf einzelne Waffen. Eintragen muss man sie selbst.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { placement, step } from '../js/brawl/sim.js';
import { RARITY, WEAPONS } from '../js/brawl/weapons.js';
import { makeRng } from '../js/rng.js';
import { BOXERS } from '../js/roster.js';
import { ARMS, inChests } from '../js/royale/arms.js';
import { createRoyaleBot } from '../js/royale/bots.js';
import { createRoyale } from '../js/royale/rules.js';

const DT = 1 / 60, SEATS = 25, LIMIT = 900, ids = [...WEAPONS.keys()].filter(inChests);
// Angestrebter Anteil am ausgeglichenen Wert: seltene Waffen dürfen etwas mehr
const AIM = { common: .85, uncommon: .92, rare: 1, epic: 1.08, legendary: 1.16, mythic: 1.24 };

function play({ from, n, loot, power }) {
  for (const [i, p] of Object.entries(power ?? {})) ARMS[i].power = p;
  const stat = WEAPONS.map(() => ({ n: 0, win: 0, place: 0, kills: 0 })); let time = 0;
  for (let s = from; s < from + n; s++) {
    const rng = makeRng(s * 13 + 5), m = createRoyale({ players: Array.from({ length: SEATS }, (_, i) => ({ name: 'B' + i, skin: (i + s) % BOXERS.length, bot: true })), seed: s }), bots = m.fighters.map((_, i) => createRoyaleBot(s % 2 ? 'schwer' : 'mittel', s * 31 + i));
    const order = ids.map(i => [rng(), i]).sort((a, b) => a[0] - b[0]).map(p => p[1]), given = m.fighters.map((_, i) => order[(i + s * SEATS) % order.length]), held = [...given];
    let t = 0; if (!loot) m.fighters.forEach((f, i) => { f.weapon = f.bag[0] = given[i]; });
    while (m.phase !== 'end' && t < LIMIT) {
      m.fighters.forEach((f, i) => { if (loot && f.alive) held[i] = f.weapon; });
      step(m, bots.map((b, i) => b(m, i, DT)), DT); t += DT; if (!loot) m.loot = m.loot.filter(l => l.kind !== 'gun');
      if (!loot) m.fighters.forEach((f, i) => { if (f.alive && !f.bag.includes(given[i])) { f.bag = [given[i], -1, -1]; f.slot = 0; f.weapon = given[i]; } }); // auch nach der Rückkehr
    }
    time += t; m.fighters.forEach((f, i) => { const o = stat[held[i]]; o.n++; o.kills += f.kills; o.place += placement(m, i).place; if (m.result?.winners.includes(i)) o.win++; });
  }
  return { stat, time };
}
async function measure(from, n, loot, power) {
  const cores = Math.min(n, Math.max(1, availableParallelism() - 1)), jobs = Array.from({ length: cores }, (_, k) => ({ from: from + Math.floor(n * k / cores), n: Math.floor(n * (k + 1) / cores) - Math.floor(n * k / cores), loot, power }));
  const parts = await Promise.all(jobs.map(workerData => new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData }).once('message', done).once('error', fail))));
  return { time: parts.reduce((a, p) => a + p.time, 0), stat: WEAPONS.map((_, i) => parts.reduce((a, p) => { for (const k in a) a[k] += p.stat[i][k]; return a; }, { n: 0, win: 0, place: 0, kills: 0 })) };
}
function table({ stat, time }, n) {
  console.log(`${n} Runden, im Schnitt ${Math.round(time / n)} s. Ausgeglichen sind 4.0% Siege und Platz 13.`);
  stat.map((o, i) => [i, o]).filter(([, o]) => o.n).sort((a, b) => a[1].place / a[1].n - b[1].place / b[1].n).forEach(([i, o]) => console.log(RARITY[WEAPONS[i].rarity].name.padEnd(10), WEAPONS[i].name.padEnd(20), `Siege ${(o.win / o.n * 100).toFixed(1).padStart(4)}%  Platz ${(o.place / o.n).toFixed(1).padStart(4)}  Kills ${(o.kills / o.n).toFixed(2)}  Runden ${o.n}  power ${ARMS[i].power}`));
}

if (!isMainThread) parentPort.postMessage(play(workerData));
else {
  const n = Number(process.argv[2]) || 60, loot = process.argv.includes('--loot'), only = process.env.ONLY?.split(','), power = {};
  if (process.argv.includes('--tune')) for (let r = 0; r < 6; r++) {
    const { stat } = await measure(1e5 + r * n, n, false, power);
    for (const i of ids) { if (only && !only.includes(WEAPONS[i].id) || !stat[i].n) continue; const want = 13 - (AIM[WEAPONS[i].rarity] - 1) * 8; ARMS[i].power = power[i] = Math.round(ARMS[i].power * Math.exp(.05 * (stat[i].place / stat[i].n - want)) * 100) / 100; }
    console.log(`Runde ${r + 1}:`, Object.entries(power).map(([i, p]) => `${WEAPONS[i].id} ${p}`).join(', '));
  }
  table(await measure(1, n, loot, power), n);
}
