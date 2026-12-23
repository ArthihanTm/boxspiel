import { DUMMY_HP, dummyBot, practicePlayers, swap } from '../js/brawl/practice.js';
import { pathAssist } from '../js/brawl/input.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { placement, createBrawl, step, snapshot, cleanInput, reskin, sever, hurt, INTRO, R, MOVE, PART, BLOCKS } from '../js/brawl/sim.js';
import { WEAPONS, MODES, MODE_POWER, RARITY, indexOf, worth } from '../js/brawl/weapons.js';
import { FIGHTERS, BASE } from '../js/brawl/fighters.js';
import { EVENTS, WARN } from '../js/brawl/events.js';
import { createBot, LEVELS } from '../js/brawl/bots.js';

const DT = 1 / 60, none = () => {};
const players = (n = 4, weapon) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, skin: 0, weapon: weapon ?? i }));
const run = (m, secs, fn = () => []) => { const ev = []; for (let k = 0; k < Math.round(secs / DT); k++) ev.push(...step(m, fn(k), DT)); return ev; };
const still = { vx: 0, vz: 0, z: 0, safe: 0 }, look = { move: [0, 0], yaw: Math.PI / 2 };
// Zwei stehen sich frei gegenüber, Kämpfer 0 schaut nach +x
function duel(weapon, dist = 1.8) {
  const m = createBrawl({ players: players(2, weapon), events: false });
  run(m, INTRO + .05);
  Object.assign(m.fighters[0], still, { x: -8 }); Object.assign(m.fighters[1], still, { x: -8 + dist });
  return m;
}

test('Einlauf durch die Tore, erst danach gibt es Schaden', () => {
  const m = createBrawl({ players: players() });
  assert.ok(Math.hypot(m.fighters[0].x, m.fighters[0].z) > R);
  const ev = run(m, INTRO - .1, () => [0, 1, 2, 3].map(() => ({ ...look, attack: true })));
  assert.equal(ev.filter(e => e.type === 'entrance').length, 4);
  assert.equal(ev.filter(e => e.type === 'attack').length, 0);
  run(m, .2);
  assert.equal(m.phase, 'fight');
  for (const f of m.fighters) assert.ok(Math.hypot(f.x, f.z) < R);
});
test('Jede Waffe wirkt mit Angriff, Fähigkeit und Ultimate', () => {
  for (const [w, def] of WEAPONS.entries()) {
    // Nahkämpfer laufen nach, alle anderen bleiben stehen, sonst laufen sie am weggestoßenen Gegner vorbei
    let m = duel(w), ev = run(m, 9, () => [{ ...look, move: [0, def.atk.kind === 'melee' ? 1 : 0], attack: true }]);
    assert.ok(ev.some(e => e.type === 'kill' && e.by === 0), def.name + ' Angriff');
    if (['cement', 'washer', 'bungee', 'paint', 'plane', 'remote', 'cuckoo'].includes(def.id)) continue; // steuern den Kampf, statt zu schaden, siehe gadgets.test.js
    m = duel(w, ['flame', 'bees', 'gnome'].includes(def.id) ? 3 : 1.8); ev = run(m, 3, k => [{ ...look, ability: k === 0 }]);
    if (!['shield', 'baguette', 'roo', 'pogo', 'piggy'].includes(def.id) && !def.abi.passive && !def.abi.hold) assert.ok(ev.some(e => e.type === 'hit' && e.by === 0), def.name + ' Fähigkeit');
    assert.equal(ev.filter(e => e.type === 'ability').length, def.abi.passive || def.abi.hold ? 0 : 1);
    if (!def.abi.passive && !def.abi.hold) assert.ok(m.fighters[0].cd > 0 && m.fighters[0].cd < def.abi.cd);
    m = duel(w, ['flame', 'bees', 'gnome'].includes(def.id) ? 3 : 1.8); m.fighters[0].ult = 100;
    ev = run(m, 5, k => [{ ...look, ult: k === 0, attack: ['hammer', 'wood'].includes(def.id) }]);
    const dmg = ev.reduce((n, e) => n + (e.type === 'hit' && e.by === 0 ? e.dmg : 0), 0);
    if (['giraffe', 'pogo', 'piggy'].includes(def.id)) continue; // helfen, statt selbst zu treffen, siehe circus.test.js
    assert.ok(dmg >= ({ voodoo: 79, blowgun: 40 }[def.id] ?? 90) || ev.some(e => e.type === 'kill' && e.by === 0), def.name + ' Ultimate');
  }
});
test('Der Schild dämpft vorne, der Schildwall blockt und wirft zurück', () => {
  const shield = indexOf('shield'), pizza = indexOf('pizza'), foe = { move: [0, 0], yaw: -Math.PI / 2 };
  const loss = yaw => { const m = duel(shield); hurt(m, Object.assign(m.fighters[0], { yaw }), 20, 1, { weapon: indexOf('axe') }, none); return BASE - m.fighters[0].hp; };
  assert.ok(loss(Math.PI / 2) < loss(-Math.PI / 2) * .8);
  const m = duel(shield, 5); m.fighters[1].weapon = pizza;
  const ev = run(m, 1.4, k => [{ ...look, ability: k === 0 }, { ...foe, attack: k === 6 }]);
  assert.ok(ev.some(e => e.type === 'block' && e.who === 0));
  assert.equal(m.fighters[0].hp, BASE);
  assert.ok(ev.some(e => e.type === 'hit' && e.who === 1 && e.by === 0));
});
test('Gun Game: alle starten mit der Axt, jeder Kill bringt die nächste, die beste muss töten', () => {
  const tiers = Object.keys(RARITY);
  for (const goal of [10, 20, 30, 40, 50]) {
    const m = createBrawl({ players: players(), mode: 'ladder', goal, events: false }), a = m.fighters[0];
    assert.equal(new Set(m.ladder).size, goal); assert.ok(m.fighters.every(f => WEAPONS[f.weapon].id === 'wood'));
    m.ladder.forEach((w, i) => i && assert.ok(tiers.indexOf(WEAPONS[w].rarity) >= tiers.indexOf(WEAPONS[m.ladder[i - 1]].rarity)));
    run(m, INTRO + .1);
    const kill = weapon => { const f = m.fighters[1]; Object.assign(f, { alive: true, hp: 100, safe: 0 }); hurt(m, f, 999, 0, { weapon }, none); run(m, DT); };
    for (let i = 0; i < goal - 1; i++) { assert.equal(a.weapon, m.ladder[i]); kill(a.weapon); }
    assert.equal(a.weapon, m.ladder[goal - 1]); kill(m.ladder[goal - 2]);
    assert.equal(m.phase, 'fight', 'Ein Rest der vorigen Waffe gewinnt nicht');
    kill(a.weapon); assert.deepEqual(m.result, { how: 'goal', winners: [0] });
    assert.deepEqual(placement(m, 0), { place: 1, of: 4 }); assert.equal(placement(m, 3).place, 2);
  }
});
test('Flüche wirken und laufen ab', () => {
  const cast = (id, dist, secs) => { const m = duel(indexOf(id), dist); m.fighters[1].weapon = 0; run(m, secs, k => [{ ...look, ability: k === 0 }]); return m.fighters; };
  assert.ok(cast('plunger', 3, .4)[1].blind > 0); assert.ok(cast('stapler', 3, .4)[1].root > 0);
  assert.equal(cast('plunger', 3, 4)[1].blind, undefined);
  let [a, b] = cast('goose', 3, 1.2); assert.ok(b.x - a.x > 4, 'läuft weg');
  [a, b] = cast('moon', 3, 1); assert.ok(b.fear === undefined && b.y > .4, 'schwebt');
  const m = duel(indexOf('voodoo'), 2); m.fighters[1].weapon = 0; run(m, .1, k => [{ ...look, ability: k === 0 }]);
  const x = m.fighters[1].x; run(m, 1, () => [look, { move: [0, 1], yaw: -Math.PI / 2 }]); assert.ok(m.fighters[1].x > x + 2, 'falsche Richtung');
});
test('Voodoo trifft Markierte aus jeder Entfernung und teilt Schmerz', () => {
  const m = duel(indexOf('voodoo'), 8), [a, b] = m.fighters; b.weapon = 0; run(m, .5, () => [{ ...look, attack: true }]); assert.equal(a.mark.id, 1);
  const hp = b.hp; b.x = 16; a.x = -16; run(m, .9, () => [{ move: [0, 0], yaw: -Math.PI / 2, attack: true }]); assert.ok(b.hp < hp);
  b.hp = 100; b.safe = 0; a.pain = 1; hurt(m, a, 30, 1, { weapon: 0 }, none); assert.ok(b.hp < 80);
});
test('Geteilter Schmerz sticht achtmal für 10, tötet niemanden mit vollem Leben und endet nur mit dem Tod', () => {
  const ritual = fn => {
    const m = duel(indexOf('voodoo'), 8), [a, b] = m.fighters; b.weapon = indexOf('pistol'); a.ult = 100;
    const hits = run(m, 4, k => { fn?.(k, m, a); return [{ ...look, ult: k === 0 }]; }).filter(e => e.type === 'hit' && e.who === 1); return [b, hits];
  };
  const [b, hits] = ritual(); assert.equal(hits.length, 8); assert.ok(hits.every(h => Math.abs(h.dmg - 10) < .1)); assert.ok(b.alive); assert.ok(Math.abs(b.hp - (BASE - 80)) < 1, 'Leben ' + b.hp);
  assert.equal(ritual((k, m, a) => { if (k === 50) hurt(m, a, 0, 1, { weapon: 0, stun: .5 }, none); })[1].filter(h => h.dmg > 0).length, 8, 'Betäubung bricht nicht ab');
  assert.ok(ritual((k, m, a) => { if (k === 50) { a.pain = undefined; hurt(m, a, 999, 1, { weapon: 0 }, none); } })[1].length < 5, 'Tod bricht ab');
});
test('Türen, Seelenschritt, falscher Ausgang und Deckung vor dem Mond', () => {
  let m = duel(indexOf('trident'), 10), [a, b] = m.fighters; run(m, 1.2, k => [{ ...look, move: [0, 1], ability: k === 0 }]); assert.ok(a.x > 2, 'durch die Tür ' + a.x);
  m = duel(indexOf('trident'), 6); m.fighters[0].ult = 100; run(m, .1, k => [{ ...look, ult: k === 0 }]); assert.ok(m.fighters[1].y > 9); run(m, 1.6); assert.ok(m.fighters[1].deaths === 1 || m.fighters[1].hp < BASE - 100, 'Aufprall');
  m = duel(indexOf('scythe'), 4); [a, b] = m.fighters; b.yaw = -Math.PI / 2; run(m, .05, k => [{ ...look, ability: k === 0 }, { move: [0, 0], yaw: -Math.PI / 2 }]); assert.ok(a.x > b.x, 'steht dahinter');
  const pillar = BLOCKS.find(p => p.h > 2 && p.x > 0 && p.z > 0), fall = hide => {
    const m = duel(indexOf('moon'), 3), [a, b] = m.fighters; Object.assign(a, { x: 0, z: 5 }); m.strikes.push({ id: 999, kind: 'moon', x: 2, z: 2, r: 13, t: 0, time: .1, dmg: 200, cover: true, by: 0, weapon: indexOf('moon') });
    Object.assign(b, hide ? { x: pillar.x * 1.17, z: pillar.z * 1.17 } : { x: 4, z: -4 }, { safe: 0 }); run(m, .2); return b.deaths;
  };
  assert.equal(fall(false), 1); assert.equal(fall(true), 0);
});
test('Übungspuppe: hält still, steckt viel ein und heilt, jede Waffe trifft', () => {
  const make = w => { const m = createBrawl({ players: practicePlayers('A', 0, w), practice: true, seed: 5 }); return m; };
  const go = (m, secs, input = () => ({})) => { for (let k = 0; k < secs * 60; k++) step(m, [{ move: [0, 0], yaw: Math.PI, ...input(k) }, dummyBot(m, 1)], 1 / 60); };
  WEAPONS.forEach((w, i) => {
    for (const key of ['attack', 'ability', 'ult']) { const m = make(i), [a, d] = m.fighters; a.z = d.z + Math.min(w.near, 2); let low = d.hp, died = 0; go(m, 3, k => { low = Math.min(low, d.hp); died += d.deaths; return { [key]: key === 'attack' || k < 2 }; });
      if (key === 'attack') assert.ok(low < 980 || died, w.id); assert.ok(a.deaths === 0 || key !== 'attack', w.id); }
  });
  const m = make(indexOf('hammer')), [a, d] = m.fighters; a.z = d.z + 1.8; go(m, 3, () => ({ attack: true })); assert.ok(d.hp < 950 && d.alive);
  swap(m, indexOf('moon')); assert.equal(WEAPONS[a.weapon].id, 'moon'); go(m, 8); assert.equal(d.hp, DUMMY_HP); assert.ok(Math.hypot(d.x, d.z - 8.6) < .7); assert.equal(a.hp, BASE);
  go(m, 1500); assert.equal(m.phase, 'fight');
});
test('Eigene Regeln: Leben, Wiederkehr, Ultimates und Zufallswaffen', () => {
  const m = createBrawl({ players: players(), events: false, goal: 7, health: 1.5, respawn: 1, ults: 0, random: true, seed: 3 }), seen = new Set(); run(m, INTRO + .1); const [a, b] = m.fighters;
  assert.equal(m.goal, 7); assert.equal(a.hp, 300); run(m, 3); assert.equal(a.ult, 0);
  for (let i = 0; i < 6; i++) { b.safe = 0; hurt(m, b, 999, 0, { weapon: 0 }, none); assert.ok(!b.alive); assert.ok(a.hp <= 300); run(m, 1.1); assert.ok(b.alive && b.hp === 300); seen.add(b.weapon); }
  assert.ok(seen.size > 2); b.safe = 0; hurt(m, b, 999, 0, { weapon: 0 }, none); run(m, .1); assert.equal(m.phase, 'end');
  assert.equal(worth({ mode: 'ffa', end: 'goal', goal: 1 }), .1); assert.equal(worth({ mode: 'ffa', end: 'time', time: 60, goal: 10 }), .5); assert.equal(worth({ mode: 'ffa', end: 'goal', goal: 40 }), 1);
});
test('Figuren unterscheiden sich in Leben, Tempo, Sprung und Schaden', () => {
  const fight = (a, b, weapon = 0, o = {}) => { const m = createBrawl({ players: [a, b].map(skin => ({ name: '', skin, weapon })), events: false, ...o }); run(m, INTRO + .05); m.fighters.forEach((f, i) => Object.assign(f, still, { x: i ? 12 : -15 })); return m; };
  const hp = health => [...FIGHTERS.keys()].map(s => fight(s, 0, 0, { health }).fighters[0].hp); assert.deepEqual(hp(1), FIGHTERS.map(f => Math.round(BASE * f.hp))); assert.deepEqual(hp(1.5), hp(1).map(h => Math.round(h * 1.5)));
  for (const s of [...FIGHTERS.keys()]) { // Einmarsch gleich schnell, danach nach Figur
    const m = fight(s, 0), f = m.fighters[0]; run(m, 1, () => [{ move: [0, 1], yaw: Math.PI / 2 }]); assert.ok(Math.abs((f.x + 15) / (fight0 ??= f.x + 15) - FIGHTERS[s].speed) < .02);
    let top = 0; run(m, 1, k => { top = Math.max(top, f.y); return [{ ...look, jump: k === 0 }]; }); assert.ok(Math.abs(top / (jump0 ??= top) - FIGHTERS[s].jump) < .05, 'Sprung ' + top / jump0);
  }
  const hit = (a, b, dmg, left) => { const m = fight(a, b), e = m.fighters[1]; if (left) e.hp = left; const was = e.hp; hurt(m, e, dmg, 0, { gore: 0 }, none); return was - e.hp; };
  assert.ok(hit(2, 0, 20) > 20 && hit(2, 0, 10, 30) / 10 > hit(2, 0, 20) / 20); assert.equal(hit(0, 0, 20), 20);
});
let fight0, jump0;
test('Keine Figur stirbt an einem Treffer, den das Grundleben aushält', () => {
  for (const health of [.5, 1, 1.5]) for (const by of [...FIGHTERS.keys()]) for (const to of [...FIGHTERS.keys()]) {
    const make = () => { const m = createBrawl({ players: [by, to].map(skin => ({ name: '', skin, weapon: 0 })), events: false, health }); run(m, INTRO + .05); m.fighters[1].safe = 0; return m; };
    let m = make(); hurt(m, m.fighters[1], (BASE - 1) * health, 0, { gore: 0 }, none); assert.ok(m.fighters[1].alive, `${by} gegen ${to}`);
    m = make(); hurt(m, m.fighters[1], 1.3 * BASE * health, 0, { gore: 0 }, none); assert.ok(!m.fighters[1].alive);
  }
});
test('Wer einen Platz übernimmt, bekommt die Werte der eigenen Figur', () => {
  const m = duel(0), f = m.fighters[0]; f.hp = BASE / 2; reskin(f, 1); assert.equal(f.max, Math.round(BASE * FIGHTERS[1].hp)); assert.equal(f.hp, f.max / 2);
});
test('Papierkram näht alles wieder an', () => {
  const m = duel(indexOf('stapler'), 5), f = m.fighters[0]; Object.assign(f, { lost: 63, hp: 12, ult: 100 }); run(m, .1, () => [{ ...look, ult: true }]); assert.equal(f.lost, 0); assert.ok(f.hp > 99);
});
test('Sprint, Sprung und Hindernisse', () => {
  const far = sprint => { const m = duel(0, 3); m.fighters[1].x = 12; m.fighters[0].x = -15; run(m, 1, () => [{ move: [0, 1], yaw: Math.PI / 2, sprint }]); return m.fighters[0].x + 15; };
  assert.ok(far(true) > far(false) * 1.4);
  const m = duel(0, 3); let top = 0;
  run(m, 1, k => { top = Math.max(top, m.fighters[0].y); return [{ ...look, jump: k === 0 }]; });
  assert.ok(top > 1.1 && m.fighters[0].y === 0);
  const f = m.fighters[0], run1 = jump => { Object.assign(f, still, { x: -4.5 }); m.fighters[1].x = 12; run(m, .75, k => [{ move: [0, 1], yaw: Math.PI / 2, jump: jump && k === 0 }]); return f.y; };
  assert.equal(run1(false), 0); // ohne Sprung kein Aufstieg
  assert.equal(run1(true), BLOCKS[0].h);
});
test('Ausweichen schützt', () => {
  const ev = run(duel(1), .5, k => [{ ...look, attack: k === 0 }, { move: [0, 0], yaw: -Math.PI / 2, dodge: k === 8 ? 1 : 0 }]);
  assert.equal(ev.filter(e => e.type === 'hit').length, 0);
});
test('Teile wachsen nicht nach. Ohne Arme kämpft man weiter, erst ein neues Leben bringt einen neuen Körper', () => {
  const m = duel(1, 18), f = m.fighters[1];
  f.lost = PART.legL | PART.legR;
  run(m, 1, () => [null, { move: [0, 1], yaw: -Math.PI / 2, sprint: true }]);
  assert.ok(10 - f.x < MOVE.walk * .4);
  f.lost |= PART.armL | PART.armR; run(m, 12);
  assert.equal(f.lost, 15);
  assert.equal(run(m, 1, () => [null, { ...look, attack: true }]).filter(e => e.type === 'attack').length, 2);
  f.safe = 0; hurt(m, f, 999, 0, { weapon: 0 }, none);
  assert.equal(f.alive, false); run(m, 3); assert.equal(f.alive, true); assert.equal(f.lost, 0);
  for (let i = 0; i < 9; i++) sever(m, f, none);
  assert.equal(f.lost, 63);
});
test('Alle Modi enden über das Ziel, die Zeit beendet jeden Kampf', () => {
  for (const mode of ['ffa', 'team', 'ladder', 'lives']) {
    const m = createBrawl({ players: players(), mode, events: false }); run(m, INTRO + .1);
    for (let i = 0; i < 400 && m.phase === 'fight'; i++) {
      const f = m.fighters[mode === 'lives' ? 1 + i % 3 : 1 + 2 * (i % 2)];
      f.wait = f.safe = 0; hurt(m, f, 999, 0, { weapon: m.fighters[0].weapon }, none); step(m, [], DT);
    }
    assert.equal(m.phase, 'end', mode);
    assert.deepEqual(m.result.winners, mode === 'team' ? [0, 2] : [0]);
  }
  const c = createBrawl({ players: players(), mode: 'crown', events: false }); run(c, INTRO + .1);
  Object.assign(c.fighters[2], { x: 0, y: .7, z: 0 }); run(c, 35);
  assert.deepEqual(c.result.winners, [2]);
  const t = createBrawl({ players: players(), end: 'time', time: 5, events: false }); run(t, 70);
  assert.deepEqual(t.result, { how: 'time', winners: [] });
});
test('Wer den König tötet, bekommt die Krone, und im Beutel zählt keine Sekunde', () => {
  const m = createBrawl({ players: players(), mode: 'crown', events: false }); run(m, INTRO + .1);
  m.crown.by = 2; run(m, .5); assert.ok(m.fighters[2].score > .3);
  m.fighters[2].safe = 0; hurt(m, m.fighters[2], 999, 1, { weapon: 0 }, none); assert.equal(m.crown.by, 1, 'auch aus der Ferne');
  const king = m.fighters[1], before = king.score; king.ch = { kind: 'pouch', t: 0, time: 9, next: 0, hit: {} }; run(m, .5); assert.equal(king.score, before);
  king.ch = null; king.safe = 0; hurt(m, king, 999, -1, {}, none); assert.equal(m.crown.by, -1, 'ohne Täter bleibt sie liegen');
});
test('Stärke je Modus: nur bekannte Waffen, nichts Extremes, Free for all bleibt unberührt', () => {
  assert.equal(MODE_POWER.ffa, undefined); assert.equal(MODE_POWER.ladder, undefined);
  for (const [mode, t] of Object.entries(MODE_POWER)) for (const [id, k] of Object.entries(t)) { const w = WEAPONS.find(w => w.id === id); assert.ok(w && k >= .4 && k <= 2.5, `${mode} ${id}`); assert.ok(w.atk.dmg * w.power * k < 190, `${mode}: ${w.name} tötet mit einem Schlag`); }
});
test('Im Team gibt es keinen Eigenbeschuss', () => {
  const m = createBrawl({ players: players(), mode: 'team', events: false }); run(m, INTRO + 2);
  assert.equal(hurt(m, m.fighters[2], 50, 0, { weapon: 0 }, none), false);
  assert.equal(hurt(m, m.fighters[1], 50, 0, { weapon: 0 }, none), true);
});
test('Jedes Ereignis wird angekündigt, läuft ab und räumt auf', () => {
  for (const kind of Object.keys(EVENTS)) {
    const m = createBrawl({ players: players(), seed: 9 }); run(m, INTRO + .1);
    const weapons = m.fighters.map(f => f.weapon);
    m.bag = [kind]; m.wait = 0;
    const ev = run(m, WARN + EVENTS[kind].time + .2);
    assert.deepEqual(ev.filter(e => ['warning', 'event', 'calm'].includes(e.type)).map(e => e.type), ['warning', 'event', 'calm'], kind);
    assert.equal(m.event, null); assert.equal(m.saws.length, 0);
    assert.deepEqual(m.fighters.map(f => f.weapon), weapons);
  }
});
test('Auf Eis driftet man auch ohne Eingabe', () => {
  const m = duel(0, 8); m.events = true; m.event = { kind: 'frost', t: 0, next: 0, dir: 0 };
  run(m, 1.5);
  assert.ok(Math.hypot(m.fighters[0].x + 8, m.fighters[0].z) > .3);
});
test('Eingaben aus dem Netz werden geprüft, Schnappschüsse bleiben klein', () => {
  assert.equal(cleanInput({ s: 4 }).slot, 4); assert.ok(!('slot' in cleanInput({ s: 5 }))); // Plätze im Battle Royale
  assert.deepEqual(cleanInput({ m: [9, 'x'], y: NaN, p: 8, b: 5 }), { move: [1, 0], yaw: 0, pitch: 1.2, attack: true, sprint: false, jump: true, ability: false, ult: false, taunt: false, dodge: 0 });
  const m = createBrawl({ players: players() }); run(m, 12);
  const s = snapshot(m); assert.equal(s.rng, undefined); assert.ok(JSON.stringify(s).length < 6000);
});
test('Auf Zeit zählt nur die Uhr, aufs Ziel nur das Ziel', () => {
  const kill = (m, n) => { for (let i = 0; i < n; i++) { const f = m.fighters[1 + i % 3]; f.wait = f.safe = 0; f.alive = true; f.hp = 100; hurt(m, f, 999, 0, { weapon: 0 }, none); } };
  const timed = createBrawl({ players: players(), end: 'time', goal: 10, time: 300, events: false }); run(timed, INTRO + .1);
  assert.ok(timed.clock > 299); kill(timed, 25); run(timed, .1);
  assert.equal(timed.phase, 'fight'); timed.clock = .01; run(timed, .1);
  assert.deepEqual(timed.result, { how: 'time', winners: [0] });
  const race = createBrawl({ players: players(), end: 'goal', goal: 10, time: 5, events: false }); run(race, INTRO + 8);
  assert.equal(race.phase, 'fight'); kill(race, 10); run(race, .1);
  assert.deepEqual(race.result, { how: 'goal', winners: [0] });
  for (const mode of ['ladder', 'lives']) assert.equal(createBrawl({ players: players(), mode, end: 'time' }).end, 'goal');
});
test('Ohne Maus führt Geradeauslaufen an jedem Hindernis vorbei zum Gegner', () => {
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, m = createBrawl({ players: players(2, 0), events: false }); run(m, INTRO + .05);
    const [f, o] = m.fighters; Object.assign(f, still, { x: Math.sin(a) * 13.5, z: Math.cos(a) * 13.5 }); Object.assign(o, still, { x: -Math.sin(a + .2) * 13.5, z: -Math.cos(a + .2) * 13.5 });
    run(m, 9, () => { const yaw = Math.atan2(o.x - f.x, o.z - f.z), way = pathAssist(f, yaw, [0, 1], o); return [{ move: way.move, yaw, jump: way.jump }]; });
    assert.ok(Math.hypot(o.x - f.x, o.z - f.z) < 1.5, 'Richtung ' + i);
  }
});
test('Bots beenden Kämpfe in allen Modi mit gültigen Werten', () => {
  for (const mode of Object.keys(MODES)) for (const level of Object.keys(LEVELS)) for (let s = 1; s <= 3; s++) {
    const m = createBrawl({ players: [0, 1, 2, 3].map(i => ({ name: 'B', skin: i, weapon: (i * 7 + s * 3 + level.length) % WEAPONS.length })), mode, seed: s, time: 120, end: s === 2 ? 'goal' : 'time' });
    const bots = m.fighters.map((_, i) => createBot(level, s * 10 + i));
    let k = 0;
    while (m.phase !== 'end') {
      step(m, bots.map((b, i) => b(m, i, DT)), DT);
      for (const f of m.fighters) assert.ok([f.x, f.y, f.z, f.vx, f.hp].every(Number.isFinite) && (m.phase === 'intro' || Math.hypot(f.x, f.z) < R + .01));
      assert.ok(++k < 60 * (m.end === 'time' ? 200 : 900), mode + level);
    }
  }
});

test('Zwei Kills füllen das Ultimate nur gut zur Hälfte', () => {
  for (const w of WEAPONS.keys()) {
    const m = duel(w, 1.8), a = m.fighters[0]; a.ult = 0; a.skin = 1; /* lädt normal */ m.fighters[1].weapon = 0;
    for (let i = 0; i < 2; i++) { const f = m.fighters[1]; Object.assign(f, { alive: true, hp: 100, safe: 0 }); hurt(m, f, 101 / WEAPONS[w].power, 0, { weapon: w }, none); assert.ok(!f.alive); }
    assert.ok(a.ult > 50 && a.ult < 60, WEAPONS[w].id + ' ' + a.ult);
  }
});
