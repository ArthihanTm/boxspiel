import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, step, snapshot, hurt, INTRO } from '../js/brawl/sim.js';
import { createBot } from '../js/brawl/bots.js';
import { recorder, player } from '../js/brawl/replay.js';

const DT = 1 / 60;
const fight = (mode, seed, online, level = 'mittel') => {
  const m = createBrawl({ players: [0, 1, 2, 3].map(i => ({ name: 'B' + i, skin: i, weapon: i * 3 })), mode, seed }), tape = recorder(), bots = [0, 1, 2, 3].map(i => createBot(level, seed + i));
  let news = [];
  while (m.phase !== 'end') {
    const e = step(m, bots.map((b, i) => b(m, i, DT)), DT); news.push(...e);
    if (!online) tape.add(m, e); else if (m.tick % 3 === 0 || m.phase === 'end') { tape.add(snapshot(m), news, false); news = []; }
  }
  return { m, tape };
};
test('Jeder Sieger mit Kills bekommt eine kurze Wiederholung mit seinem Kill', () => {
  for (const mode of ['ffa', 'ladder', 'team', 'crown', 'lives']) for (const online of [false, true]) {
    const { m, tape } = fight(mode, 7, online), clip = tape.best(m.result.winners);
    if (!m.result.winners.some(i => m.fighters[i].kills)) continue;
    assert.ok(m.result.winners.includes(clip.who)); assert.ok(clip.text && clip.frames.length > 10);
    const p = player(clip); let time = 0, done = false, kills = 0, spots = null;
    while (!done) {
      const r = p.step(DT); time += DT; done = r.done;
      kills += r.events.filter(e => e.type === 'kill' && e.by === clip.who).length;
      assert.equal(r.state.phase, 'fight'); assert.ok([r.at.x, r.at.z].every(Number.isFinite)); assert.ok(r.state.fighters.every(f => [f.x, f.y, f.z, f.yaw].every(Number.isFinite)));
      const f = r.state.fighters[clip.who]; if (spots && f.alive && spots.alive) assert.ok(Math.hypot(f.x - spots.x, f.z - spots.z) < 1.6, 'keine Sprünge'); spots = f;
    }
    assert.ok(kills >= 1 && kills >= clip.kills.length, `${mode} ${kills}`); assert.ok(time > 1 && time < 9.5, `${mode} ${time}`);
  }
});
test('Mehrfachkill und knappes Überleben schlagen einen gewöhnlichen Kill', () => {
  const start = () => { const m = createBrawl({ players: [0, 1, 2, 3].map(i => ({ name: 'B' + i })), events: false }), tape = recorder(); const run = s => { for (let i = 0; i < s * 60; i++) tape.add(m, step(m, [], DT)); }; run(INTRO + 1.5);
    const kill = who => { const e = []; hurt(m, m.fighters[who], 999, 0, { weapon: 0 }, (type, d) => e.push({ type, ...d })); tape.add(m, e); }; return { m, tape, run, kill }; };
  let g = start(); g.kill(1); g.run(1); g.kill(2); g.run(1); g.kill(3); g.run(8); g.kill(1);
  assert.match(g.tape.best([0]).text, /Triple kill/); assert.equal(g.tape.best([0]).kills.length, 3);
  g = start(); g.m.fighters[0].hp = 7; g.run(.2); g.kill(1); g.run(6); g.kill(2);
  assert.match(g.tape.best([0]).text, /Clutch with 7 HP/); assert.equal(g.tape.best([2]), null); assert.equal(g.tape.best([]), null);
});
