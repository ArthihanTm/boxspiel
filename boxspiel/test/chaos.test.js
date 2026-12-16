import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, step, NO_INPUT, forfeit, PUNCHES } from '../js/game.js';
import { EVENTS, FLIGHT, throws, WARNING, invert } from '../js/chaos.js';

const dt = 1 / 60;
const play = (m, n, a = NO_INPUT, b = NO_INPUT) => {
  const events = [];
  for (let i = 0; i < n; i++) events.push(...step(m, [a, b], dt));
  return events;
};
function match(kind) {
  const m = createMatch({ chaos: true, seed: 73 });
  m.phase = 'fight';
  m.chaos.kind = kind;
  return m;
}

test('Chaos ist optional, reproduzierbar und kündigt jede Variante vor dem Start an', () => {
  const events = () => play(match(null), 5400);
  const ev = events();
  assert.deepEqual(ev, events());
  const warnings = ev.filter(e => e.type === 'warning').map(e => e.kind);
  assert.deepEqual(warnings, ev.filter(e => e.type === 'chaos').map(e => e.kind));
  assert.deepEqual(new Set(warnings.slice(0, 4)), new Set(Object.keys(EVENTS)));
  assert.equal(createMatch().chaos, null);
  const m = match(null);
  m.chaos.wait = 0;
  assert.equal(play(m, 1)[0].type, 'warning');
  assert.equal(m.chaos.t, -WARNING);
  assert.equal(play(m, 110).length, 0);
});

test('Tomaten sind fair, lassen sich blocken und treffen nie doppelt', () => {
  const m = match('tomato');
  const ev = play(m, 378, {}, { block: true }).filter(e => e.type === 'tomato');
  assert.equal(ev.length, throws.length * 2);
  for (const e of ev) assert.equal(e.saved, e.who === 1);
  assert.deepEqual(m.fighters.map(f => f.tomatoes), [3, 0]);
  assert.deepEqual(m.fighters.map(f => f.hp), [100, 100]);
  assert.equal(m.fighters[1].st, 100);
  assert.ok(m.fighters[0].st < 100 && m.fighters[0].splat > 0);
  play(m, 120);
  assert.equal(m.fighters[0].splat, 0);
});

test('Auch Ausweichen schützt. Der Effekt lässt das Aufstehen unberührt.', () => {
  const m = match('tomato');
  m.chaos.t = FLIGHT - 0.2;
  play(m, 1, { dodge: 'left' });
  play(m, 14);
  assert.deepEqual(m.fighters.map(f => f.tomatoes), [0, 1]);
  m.fighters[0].hp = 1;
  play(m, 35, {}, { punch: 'jab' });
  assert.equal(m.phase, 'down');
  assert.equal(m.chaos.kind, null);
  assert.equal(m.fighters[1].splat, 0);
});

test('Spiegel vertauscht die Schlag- und Ausweichseiten genau einmal', () => {
  const m = match('mirror');
  play(m, 1, { punch: 'jab' }, { dodge: 'left' });
  assert.equal(m.fighters[0].act.name, 'cross');
  assert.equal(m.fighters[1].act.dir, 'right');
  assert.equal(invert({ punch: 'hook', body: true }).punch, 'uppercut');
  assert.equal(invert({ dodge: 'back' }).dodge, 'back');
  play(m, 430);
  play(m, 1, { punch: 'jab' });
  assert.equal(m.fighters[0].act.name, 'jab');
});

test('Riesenfäuste und Zuckerrausch ändern nur die vorgesehenen Schlagwerte', () => {
  const m = match('giant'), n = match('rush');
  for (const x of [m, n]) play(x, 1, { punch: 'cross' });
  const [f] = m.fighters, [g] = n.fighters;
  assert.equal(f.act.power, 1.4 * PUNCHES.cross.dmg);
  assert.equal(g.act.power, PUNCHES.cross.dmg);
  assert.ok(g.act.windup < f.act.windup);
  assert.equal(100 - g.st, PUNCHES.cross.cost / 2);
});

test('Im Training gibt es weder K. o. noch Zeitlimit. Aufgabe beendet einen Kampf nur einmal.', () => {
  const m = createMatch({ practice: true, chaos: true });
  play(m, 6500, { punch: 'uppercut' });
  assert.equal(m.fighters[1].hp, 100);
  assert.ok(m.fighters[0].landed > 40);
  assert.equal(m.phase, 'fight');
  assert.equal(m.chaos, null);
  const n = match('giant');
  assert.equal(forfeit(n, 1)[0].winner, 0);
  assert.equal(forfeit(n, 0).length, 0);
  assert.equal(n.result.winner, 0);
});
