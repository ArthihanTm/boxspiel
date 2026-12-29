// Misst, wie sich die Insel spielt: volle Runden mit 25 Bots, dazu die Deckung auf der Karte.
// node tools/royale-map.js [Runden] [--json Datei]
// Gezählt wird, was ein Spieler merkt: Zeit bis zur ersten Fundwaffe, Zeit bis zum ersten Kampf, Strecken ohne Deckung,
// Kämpfe je Ort und Gegenden, in denen nie etwas passiert. Gleiche Startwerte geben gleiche Runden.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { writeFileSync } from 'node:fs';
import { step } from '../js/brawl/sim.js';
import { BOXERS } from '../js/roster.js';
import { MAP, base, blocked, groundAt, inside, coast, solid } from '../js/royale/map.js';
import { WATER } from '../js/royale/land.js';
import { createRoyaleBot } from '../js/royale/bots.js';
import { ROYALE, createRoyale } from '../js/royale/rules.js';

const DT = 1 / 60, SEATS = 25, LIMIT = 900, PACE = 7.8; // Sprint in m/s
export const TILE = 20, ACROSS = Math.ceil(MAP.size / TILE); // Kacheln für tote Gegenden
const tileOf = (x, z) => { const i = Math.floor((x + MAP.size / 2) / TILE), j = Math.floor((z + MAP.size / 2) / TILE); return i < 0 || j < 0 || i >= ACROSS || j >= ACROSS ? -1 : j * ACROSS + i; };
// Ort an einer Stelle: der, in dessen Kreis man am tiefsten steht
const placeOf = (x, z) => { let best = -1, deep = 0; MAP.pois.forEach((p, i) => { const d = p.r + 6 - Math.hypot(p.x - x, p.z - z); if (d > deep) { deep = d; best = i; } }); return best; };

// --- Deckung ---
// Deckung heißt: in höchstens NEAR Metern steht etwas, das einen Schuss auf Brusthöhe aufhält, aus mindestens drei von 16 Richtungen.
const COVER = 6, RAYS = 16, STEP = .5, CHEST = 1.15;
const DIRS = Array.from({ length: RAYS }, (_, i) => [Math.cos(i / RAYS * Math.PI * 2), Math.sin(i / RAYS * Math.PI * 2)]);
const shields = (x, y, z) => inside(x, z) && y < base(x, z) || solid(x, y, z); // das Meer hält keinen Schuss auf
const known = new Map();
export function covered(x, z, y = base(x, z)) {
  const key = Math.round(x) * 4096 + Math.round(z) + Math.round(y) * 1e8; let v = known.get(key);
  if (v === undefined) {
    let n = 0; for (const [a, b] of DIRS) for (let d = STEP; d <= COVER; d += STEP) if (shields(x + a * d, y + CHEST, z + b * d)) { n++; break; }
    known.set(key, v = n >= 3);
  }
  return v;
}

function play({ from, n }) {
  const out = { rounds: [], gun: [], fight: [], again: [], lull: [], bare: [], tiles: { time: Array(ACROSS * ACROSS).fill(0), fights: Array(ACROSS * ACROSS).fill(0), kills: Array(ACROSS * ACROSS).fill(0), chests: Array(ACROSS * ACROSS).fill(0) }, pois: MAP.pois.map(() => ({ fights: 0, kills: 0, time: 0, lands: 0 })), wild: { fights: 0, kills: 0, time: 0, lands: 0 }, spots: [] };
  for (let s = from; s < from + n; s++) {
    const m = createRoyale({ players: Array.from({ length: SEATS }, (_, i) => ({ name: 'B' + i, skin: (i + s) % BOXERS.length, bot: true })), seed: s }), bots = m.fighters.map((_, i) => createRoyaleBot(['mittel', 'schwer', 'leicht'][(i + s) % 3], s * 31 + i));
    const life = m.fighters.map(() => null), duel = new Map(), run = m.fighters.map(() => 0), last = m.fighters.map(() => null), alive = [], round = { t: 0, fights: 0, late: 0, ko: {}, left360: 0, far: [], zone: 0 };
    let t = 0;
    const begin = i => { life[i] = { t, armed: false, fought: false, last: t, n: (life[i]?.n ?? 0) + 1 }; };
    while (m.phase !== 'end' && t < LIMIT) {
      const fired = step(m, bots.map((b, i) => b(m, i, DT)), DT); t += DT;
      for (const e of fired) {
        if (e.type === 'land' && e.chute) { begin(e.who); const f = m.fighters[e.who], k = placeOf(f.x, f.z); (k < 0 ? out.wild : out.pois[k]).lands++; run[e.who] = 0; last[e.who] = null; }
        if (e.type === 'loot' && e.kind === 'gun' && life[e.who] && !life[e.who].armed) { life[e.who].armed = true; (life[e.who].n === 1 ? out.gun : out.again).push(t - life[e.who].t); }
        if (e.type === 'chest') { const k = tileOf(e.x, e.z); if (k >= 0) out.tiles.chests[k]++; }
        if (e.type === 'hit' && e.by >= 0 && e.by !== e.who) {
          const a = m.fighters[e.by], f = m.fighters[e.who];
          for (const i of [e.by, e.who]) if (life[i]) { if (!life[i].fought) { life[i].fought = true; if (life[i].n === 1) out.fight.push(t - life[i].t); } else if (t - life[i].last > 8) out.lull.push(t - life[i].last); life[i].last = t; }
          // Ein Kampf: zwei treffen sich, bis zehn Sekunden lang nichts mehr passiert
          const key = Math.min(e.by, e.who) * 32 + Math.max(e.by, e.who);
          if (!(t - duel.get(key) < 10)) { const k = placeOf(f.x, f.z), q = tileOf(f.x, f.z); (k < 0 ? out.wild : out.pois[k]).fights++; if (q >= 0) out.tiles.fights[q]++; round.fights++; if (t > ROYALE.reload) round.late++; out.spots.push([Math.round(f.x), Math.round(f.z), Math.round(t), Math.round(Math.hypot(a.x - f.x, a.z - f.z))]); }
          duel.set(key, t);
        }
        if (e.type === 'kill') { const f = m.fighters[e.who], k = placeOf(f.x, f.z), q = tileOf(f.x, f.z); (k < 0 ? out.wild : out.pois[k]).kills++; if (q >= 0) out.tiles.kills[q]++; if (e.weapon === 'zone') round.zone++; life[e.who] && (life[e.who].dead = true); }
      }
      if (m.tick % 15 === 0) { // viermal pro Sekunde: wo steht wer, und wie weit schon ohne Deckung?
        m.fighters.forEach((f, i) => {
          if (!f.alive || f.chute) { run[i] = 0; last[i] = null; return; }
          const q = tileOf(f.x, f.z), k = placeOf(f.x, f.z); if (q >= 0) out.tiles.time[q] += .25; (k < 0 ? out.wild : out.pois[k]).time += .25;
          if (last[i]) { const d = Math.hypot(f.x - last[i][0], f.z - last[i][1]); if (d < 5) { if (covered(f.x, f.z, f.y)) { if (run[i] > 8) out.bare.push(run[i]); run[i] = 0; } else run[i] += d; } else run[i] = 0; }
          last[i] = [f.x, f.z];
        });
        if (m.tick % 1800 === 0) alive.push(m.fighters.filter(f => !f.out).length);
      }
    }
    round.t = t; round.alive = alive; round.final = m.storm.goal; round.leader = Math.max(...m.fighters.map(f => f.kills)); out.rounds.push(round);
  }
  return out;
}

const at = (list, p) => { const a = [...list].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN; };
const mean = list => list.reduce((a, b) => a + b, 0) / (list.length || 1);

// Wege zwischen benachbarten Orten: wie weit läuft man höchstens ohne Deckung?
async function lanes() {
  const { route } = await import('../js/royale/bots.js'), nodes = MAP.nav.nodes, close = p => { let best = 0, d = Infinity; nodes.forEach((n, i) => { const e = Math.hypot(n[0] - p.x, n[1] - p.z) + Math.abs(n[2] - base(n[0], n[1])); if (e < d) { d = e; best = i; } }); return best; }, list = [];
  MAP.pois.forEach((p, i) => {
    const near = MAP.pois.map((q, j) => [Math.hypot(p.x - q.x, p.z - q.z), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 3);
    for (const [, j] of near) {
      if (list.some(l => l.a === j && l.b === i)) continue; const path = route(close(p), close(MAP.pois[j])); if (!path) { list.push({ a: i, b: j, long: Infinity, bare: Infinity }); continue; }
      let long = 0, bare = 0, now = 0, open = 0, worst = null;
      for (let k = 1; k < path.length; k++) { const a = path[k - 1], b = path[k], d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(d)); long += d; for (let q = 1; q <= n; q++) { const x = a.x + (b.x - a.x) * q / n, z = a.z + (b.z - a.z) * q / n, y = a.y + (b.y - a.y) * q / n; if (covered(x, z, y)) now = 0; else { now += d / n; open += d / n; if (now > bare) { bare = now; worst = [Math.round(x), Math.round(z)]; } } } }
      list.push({ a: i, b: j, long, bare, open: open / long, worst });
    }
  });
  return list;
}
// Die Fläche selbst: wie viel Land ist weiter als COVER von jeder Deckung weg, und wie groß ist die größte offene Stelle?
function fields() {
  const G = 4, n = Math.ceil(MAP.size / G), open = new Uint8Array(n * n); let land = 0, bare = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * G - MAP.size / 2, z = (j + .5) * G - MAP.size / 2; if (!inside(x, z) || coast(x, z) < 6 || base(x, z) < WATER - .5) continue; const y = base(x, z); if (blocked(x, y + .9, z) || groundAt(x, z, 999) > y + 1) continue; land++; if (!covered(x, z, y)) { bare++; open[j * n + i] = 1; } }
  let most = 0, where = null; const seen = new Uint8Array(n * n);
  for (let k = 0; k < open.length; k++) if (open[k] && !seen[k]) { const list = [k]; seen[k] = 1; let sx = 0, sz = 0; for (const c of list) { const i = c % n, j = c / n | 0; sx += i; sz += j; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (j + b) * n + i + a; if (i + a >= 0 && j + b >= 0 && i + a < n && j + b < n && open[q] && !seen[q]) { seen[q] = 1; list.push(q); } } } if (list.length > most) { most = list.length; where = [Math.round((sx / list.length + .5) * G - MAP.size / 2), Math.round((sz / list.length + .5) * G - MAP.size / 2)]; } }
  return { land: land * G * G, bare: bare / land, biggest: most * G * G, where };
}
function landTiles() { const out = []; for (let j = 0; j < ACROSS; j++) for (let i = 0; i < ACROSS; i++) { let n = 0; for (const a of [.25, .75]) for (const b of [.25, .75]) { const x = (i + a) * TILE - MAP.size / 2, z = (j + b) * TILE - MAP.size / 2; if (inside(x, z) && base(x, z) > WATER) n++; } if (n >= 3) out.push(j * ACROSS + i); } return out; }

if (!isMainThread && workerData?.island) parentPort.postMessage(play(workerData));
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const n = Number(process.argv[2]) || 24, cores = Math.min(n, availableParallelism()), start = Date.now();
  const parts = await Promise.all(Array.from({ length: cores }, (_, k) => new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: { island: true, from: 1 + Math.floor(n * k / cores), n: Math.floor(n * (k + 1) / cores) - Math.floor(n * k / cores) } }).once('message', done).once('error', fail))));
  const all = k => parts.flatMap(p => p[k]), sum = f => parts.reduce((a, p) => a + f(p), 0), rounds = all('rounds'), tiles = landTiles(), tile = k => Array.from({ length: ACROSS * ACROSS }, (_, i) => sum(p => p.tiles[k][i]) / n);
  const time = tile('time'), fights = tile('fights'), kills = tile('kills'), chests = tile('chests'), pois = [...MAP.pois.map((p, i) => ({ name: p.name, tier: p.tier, r: p.r, chests: MAP.chests.filter(c => Math.hypot(c.x - p.x, c.z - p.z) < p.r + 6).length, ...Object.fromEntries(['fights', 'kills', 'time', 'lands'].map(k => [k, sum(q => q.pois[i][k]) / n])) })), { name: '(unterwegs)', tier: 0, chests: MAP.chests.filter(c => placeOf(c.x, c.z) < 0).length, ...Object.fromEntries(['fights', 'kills', 'time', 'lands'].map(k => [k, sum(q => q.wild[k]) / n])) }];
  const total = pois.reduce((a, p) => a + p.fights, 0), f1 = v => v.toFixed(1), pct = v => (v * 100).toFixed(0) + ' %';
  // Tot ist eine Kachel, in der pro Runde niemand länger als drei Sekunden ist und in der in weniger als jeder zehnten Runde gekämpft wird
  const dead = tiles.filter(k => time[k] < 3 && fights[k] < .1), quiet = tiles.filter(k => fights[k] < .1), way = await lanes(), field = fields();
  const report = { island: MAP.name, n, seconds: mean(rounds.map(r => r.t)), gun: { median: at(all('gun'), .5), p90: at(all('gun'), .9), count: all('gun').length / n }, gunAgain: { median: at(all('again'), .5), p90: at(all('again'), .9) }, fight: { median: at(all('fight'), .5), p90: at(all('fight'), .9), count: all('fight').length / n }, lull: { median: at(all('lull'), .5), p90: at(all('lull'), .9) },
    bare: { p90: at(all('bare'), .9), p99: at(all('bare'), .99), most: Math.max(...all('bare')) }, lanes: way.map(l => ({ ...l, a: MAP.pois[l.a].name, b: MAP.pois[l.b].name })), field, fights: mean(rounds.map(r => r.fights)), late: mean(rounds.map(r => r.late)), zone: mean(rounds.map(r => r.zone)), pois, dead: dead.length / tiles.length, quiet: quiet.length / tiles.length, tiles: { size: TILE, across: ACROSS, land: tiles, time, fights, kills, chests }, spots: all('spots'), alive: Array.from({ length: 24 }, (_, i) => mean(rounds.map(r => r.alive[i] ?? 1))) };
  console.log(`${MAP.name}: ${n} Runden mit ${SEATS} Bots, im Schnitt ${f1(report.seconds / 60)} Minuten (gerechnet in ${Math.round((Date.now() - start) / 1000)} s)`);
  console.log(`Erste Fundwaffe nach der Landung:  Mitte ${f1(report.gun.median)} s, 90 % bis ${f1(report.gun.p90)} s. Nach der Rückkehr: Mitte ${f1(report.gunAgain.median)} s, 90 % bis ${f1(report.gunAgain.p90)} s`);
  console.log(`Erster Kampf nach der Landung:     Mitte ${f1(report.fight.median)} s, 90 % bis ${f1(report.fight.p90)} s. Pause zwischen Kämpfen: Mitte ${f1(report.lull.median)} s, 90 % bis ${f1(report.lull.p90)} s`);
  console.log(`Strecke ohne Deckung (Bots):       90 % unter ${f1(report.bare.p90)} m, 99 % unter ${f1(report.bare.p99)} m, längste ${f1(report.bare.most)} m (${f1(report.bare.most / PACE)} s Sprint)`);
  const worst = report.lanes.toSorted((a, b) => b.bare - a.bare); console.log(`Wege zwischen Nachbarorten:        längste offene Strecke ${worst.slice(0, 4).map(l => `${f1(l.bare)} m ${l.a}–${l.b}`).join(', ')}. Im Schnitt ${pct(mean(report.lanes.map(l => l.open)))} offen, Weg ${f1(mean(report.lanes.map(l => l.long)))} m`);
  console.log(`Fläche: ${(field.land / 1e4).toFixed(1)} ha, ${pct(field.bare)} ohne Deckung in ${COVER} m, größte offene Stelle ${Math.round(field.biggest)} m² bei ${field.where}`);
  console.log(`Kämpfe je Runde ${f1(report.fights)}, davon ${f1(report.late)} nach 6:00. Tode durch die Zone ${f1(report.zone)}`);
  console.log(`Tote Gegenden: ${pct(report.dead)} der Insel, fast nie ein Kampf auf ${pct(report.quiet)}`);
  console.log('Noch im Spiel alle 30 s: ' + report.alive.map(v => f1(v)).join(' '));
  console.table(pois.toSorted((a, b) => b.fights - a.fights).map(p => ({ Ort: p.name, Stufe: p.tier, Truhen: p.chests, Landungen: +f1(p.lands), Kämpfe: +f1(p.fights), Anteil: pct(p.fights / total), Kills: +f1(p.kills), 'Zeit s': Math.round(p.time) })));
  const file = process.argv[process.argv.indexOf('--json') + 1]; if (process.argv.includes('--json')) writeFileSync(file, JSON.stringify(report));
}
