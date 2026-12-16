import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, gap, NO_INPUT, PUNCHES, RING, RULES, riseMarker, skipBreak } from '../js/game.js';
import { createBot, LEVELS } from '../js/bot.js';

const DT = 1 / 60;
const inFight = (opt) => { const m = createMatch(opt); while (m.phase === 'intro') step(m, [NO_INPUT, NO_INPUT], DT); return m; };
const run = (m, secs, fn = () => [{}, {}]) => {
  const ev = [];
  for (let k = 0; k < Math.round(secs / DT); k++) { const [a, b] = fn(k); ev.push(...step(m, [{ ...NO_INPUT, ...a }, { ...NO_INPUT, ...b }], DT)); }
  return ev;
};
const once = (p, extra = {}) => k => [k === 0 ? { punch: p } : {}, extra];

test('Schlag trifft einmal und kostet Ausdauer', () => {
  const m = inFight(), ev = run(m, 0.6, once('cross'));
  assert.equal(ev.filter(e => e.type === 'hit').length, 1);
  assert.ok(Math.abs(m.fighters[1].hp - (100 - PUNCHES.cross.dmg)) < 1e-9);
});
test('Block fängt den größten Teil ab', () => {
  const m = inFight(); const ev = run(m, 0.6, once('cross', { block: true }));
  assert.equal(ev.find(e => e.type === 'hit').blocked, true);
  assert.ok(m.fighters[1].hp > 98);
});
test('Deckung bricht ohne Ausdauer', () => {
  const m = inFight(); m.fighters[1].st = 5;
  assert.equal(run(m, 0.6, once('uppercut', { block: true })).find(e => e.type === 'hit').broken, true);
  });
test('Seitlich ausweichen öffnet Konter, Konter trifft härter', () => {
  const m = inFight();
  const ev = run(m, 0.35, k => [k === 0 ? { punch: 'cross' } : {}, k === 6 ? { dodge: 'left' } : {}]);
  assert.equal(ev.find(e => e.type === 'miss').counterReady, true);
  const hit = run(m, 0.8, k => [{}, k === 10 ? { punch: 'cross' } : {}]).find(e => e.type === 'hit');
  assert.equal(hit.counter, true); assert.ok(hit.dmg > PUNCHES.cross.dmg * 1.5);
});
test('Haken erwischt seitliches Ausweichen, aber nicht Zurückweichen', () => {
  for (const [dir, type] of [['left', 'hit'], ['back', 'miss']]) {
    const m = inFight();
    assert.ok(run(m, 0.6, k => [k === 0 ? { punch: 'hook' } : {}, k === 10 ? { dodge: dir } : {}]).some(e => e.type === type), dir);
  }
});
test('Körpertreffer senken die Ausdauer', () => {
  const m = inFight(); run(m, 0.3, k => [k === 0 ? { punch: 'cross', body: true } : {}, {}]);
  assert.ok(m.fighters[1].st < 95 && m.fighters[1].stMax < 100);
});
test('Gleichzeitige Schläge treffen beide', () => {
  const m = inFight(); const ev = run(m, 0.5, k => k === 0 ? [{ punch: 'cross' }, { punch: 'cross' }] : [{}, {}]);
  assert.equal(ev.filter(e => e.type === 'hit').length, 2);
});
test('Müde Boxer schlagen langsamer und schwächer', () => {
  const m = inFight(); m.fighters[0].st = 0; run(m, DT, once('cross'));
  const a = m.fighters[0].act; assert.ok(a.windup > PUNCHES.cross.windup * 1.5 && a.power < PUNCHES.cross.dmg * 0.6);
});
test('Ohne Aufstehen K. o. nach 10', () => {
  const m = inFight(); m.fighters[1].hp = 1; const ev = run(m, 12, once('jab'));
  assert.equal(ev.filter(e => e.type === 'count').length, 10);
  assert.deepEqual(m.result, { winner: 0, how: 'ko', round: 1 });
});
test('Aufstehen mit gutem Timing', () => {
  const m = inFight(); m.fighters[1].hp = 1; run(m, 0.3, once('jab')); assert.equal(m.phase, 'down');
  run(m, 9, () => [{}, { tap: m.down && Math.abs(riseMarker(m.down) - m.down.zone) < 0.03 }]);
  assert.equal(m.phase, 'fight'); assert.equal(m.fighters[1].hp, 60);
});
test('Drei Niederschläge in einer Runde: technischer K. o.', () => {
  const m = inFight(); m.fighters[1].hp = 1; m.fighters[1].downsRound = 2; run(m, 0.3, once('jab'));
  assert.equal(m.result.how, 'tko');
});
test('Ohne Treffer endet der Kampf unentschieden nach Punkten', () => {
  const m = inFight(); run(m, RULES.rounds * RULES.roundTime + 60);
  assert.deepEqual(m.result, { winner: -1, how: 'points', round: 3 }); assert.deepEqual(m.cards, [[10, 10], [10, 10], [10, 10]]);
});
test('Bot gegen Bot: jeder Kampf endet, Werte bleiben gültig', () => {
  for (const level of Object.keys(LEVELS)) for (let s = 1; s <= 30; s++) {
    const m = createMatch({ seed: s, tempo: [LEVELS[level].tempo, LEVELS[level].tempo] }), b = [createBot(level, s), createBot(level, s + 500)];
    let k = 0;
    while (m.phase !== 'end') {
      step(m, [b[0](m, 0, DT), b[1](m, 1, DT)], DT); skipBreak(m);
      for (const f of m.fighters) assert.ok(f.hp >= 0 && f.hp <= 100 && f.st >= 0 && f.st <= f.stMax + 1e-9);
      assert.ok(++k < 60 * 600, 'Kampf endet nicht');
    }
  }
});

// Laufen und Reichweite
test('W und S ändern den Abstand, niemand verlässt den Ring oder läuft durch den Gegner', () => {
  const m = inFight(), start = gap(m);
  run(m, 0.5, () => [{ move: [0, -1] }, {}]); assert.ok(gap(m) > start + 0.3);
  run(m, 4, () => [{ move: [0, 1] }, {}]); assert.ok(gap(m) >= RING.min - 1e-3 && gap(m) < RING.min + 0.05);
  for (const move of [[1, -1], [-1, 1], [-1, -1], [0.3, 1]]) run(m, 6, k => {
    for (const f of m.fighters) assert.ok(Math.abs(f.x) <= RING.half + 1e-9 && Math.abs(f.z) <= RING.half + 1e-9);
    assert.ok(gap(m) > RING.min - 0.02);
    return [{ move }, { move: k % 90 < 45 ? [0, 1] : [1, 0] }];
  });
});
test('A und D umkreisen den Gegner bei gleichem Abstand, rechts ist rechts', () => {
  const m = inFight(), d = gap(m);
  run(m, 0.5, () => [{ move: [1, 0] }, {}]);
  assert.ok(m.fighters[0].x > 0.4); assert.ok(Math.abs(gap(m) - d) < 0.02);
  assert.ok(Math.hypot(m.fighters[1].x, m.fighters[1].z + RING.start / 2) < 1e-9);
});
test('Außer Reichweite geht jeder Schlag daneben, ohne Konterchance', () => {
  const m = inFight(); m.fighters[0].z = 2;
  const miss = run(m, 0.6, once('cross')).find(e => e.type === 'miss');
  assert.equal(miss.short, true); assert.equal(m.fighters[1].hp, 100); assert.equal(m.fighters[1].counter, 0);
});
test('Der Bot kommt heran, wenn man wegläuft', () => {
  const m = inFight(), bot = createBot('mittel', 5);
  m.fighters[0].z = 2.3; m.fighters[1].z = -2.3;
  for (let k = 0; k < 240; k++) step(m, [NO_INPUT, bot(m, 1, DT)], DT);
  assert.ok(gap(m) < PUNCHES.jab.range);
});
