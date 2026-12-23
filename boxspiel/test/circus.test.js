import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, cleanInput, hurt, snapshot, step, wound } from '../js/brawl/sim.js';
import { WEAPONS, indexOf } from '../js/brawl/weapons.js';
import { CAP, CASTLE, NECK, PIG, POGO, lift, rising, stompDamage, taken } from '../js/brawl/circus-skills.js';
import { createBot } from '../js/brawl/bots.js';
import { createRoyale } from '../js/royale/rules.js';
import { ROYALE_PLACE } from '../js/royale/place.js';
import { ARMS } from '../js/royale/arms.js';
import { forPlayer, unpack } from '../js/royale/wire.js';

const DT = 1 / 60, none = () => {}, still = { move: [0, 0], yaw: Math.PI / 2 };
function duel(id, dist = 1.8, foe = 'wood', o = {}) {
  const m = createBrawl({ players: [id, foe, 'wood', 'wood'].map((w, i) => ({ name: 'P' + i, weapon: indexOf(w), skin: 0 })), end: 'time', time: 300, seed: 5, events: false, ...o });
  while (m.phase !== 'fight') step(m, [], DT);
  m.fighters.forEach((f, i) => Object.assign(f, { x: [0, dist, -3, 3][i], z: i < 2 ? 5 : -14, y: 0, yaw: Math.PI / 2, safe: 0 })); return m;
}
const run = (m, secs, input = () => []) => { const out = []; for (let k = 0; k < Math.round(secs / DT); k++) out.push(...step(m, input(k), DT)); return out; };
const hits = (ev, by = 0) => ev.filter(e => e.type === 'hit' && e.by === by);

// --- Giraffengewehr ---
test('Giraffe: der Schaden wächst mit der Entfernung und bleibt ab peak gleich', () => {
  const br = rising(ARMS[indexOf('giraffe')].atk), ring = rising(WEAPONS[indexOf('giraffe')].atk);
  assert.equal(br(0), 70); assert.equal(br(60), 120); assert.equal(br(150), 120); assert.ok(br(30) > 90 && br(30) < 100); assert.ok(ring(2) < ring(12));
  const loss = dist => { const m = duel('giraffe', dist); run(m, .3, () => [{ ...still, scope: true }]); return hits(run(m, .3, () => [{ ...still, scope: true, attack: true }]))[0]?.dmg ?? 0; };
  assert.ok(loss(12) > loss(2) + 5);
});
test('Giraffe: kein Schuss tötet jemanden mit 200 Leben, egal was ihn verstärkt', () => {
  const m = duel('giraffe', 10), [f, g] = m.fighters; f.rage = f.giant = 5; g.max = g.hp = 200;
  hurt(m, g, 5000, 0, { weapon: f.weapon, far: true, cap: CAP }, none); assert.ok(g.alive && g.hp >= 1 && g.hp < 5);
  const n = duel('giraffe', 10, 'wood', { health: .5 }), h = n.fighters[1]; h.max = h.hp = 100; hurt(n, h, 5000, 0, { weapon: 40, far: true, cap: CAP }, none); assert.ok(h.alive);
});
test('Zielfernrohr: gehalten statt getippt, langsam, ohne Sprint, und ohne es streut der Schuss', () => {
  assert.deepEqual(cleanInput({ m: [0, 0], y: 0, p: 0, b: 512 }).scope, true); assert.equal('scope' in cleanInput({ m: [0, 0], y: 0, p: 0, b: 1 }), false);
  const m = duel('giraffe', 12), f = m.fighters[0]; let ev = run(m, .5, () => [{ ...still, move: [0, 1], sprint: true, scope: true, ability: true }]);
  assert.ok(f.scope && !f.sprint && Math.hypot(f.vx, f.vz) < 3 && f.cd === 0 && !ev.some(e => e.type === 'ability'));
  run(m, .1, () => [still]); assert.equal(f.scope, undefined);
  const rate = scope => { let n = 0; for (let s = 1; s <= 30; s++) { const k = duel('giraffe', 14, 'wood', { seed: s }); run(k, .05, () => [{ ...still, scope }]); n += hits(run(k, .25, () => [{ ...still, scope, attack: true }])).length; } return n / 30; };
  assert.equal(rate(true), 1); assert.ok(rate(false) < .6, 'ungezielt daneben');
});
test('Zielfernrohr: Rolle, Betäubung und Waffenwechsel beenden es, bis man neu drückt', () => {
  const on = [{ ...still, scope: true }];
  for (const stop of [m => { m.fighters[0].stun = .2; }, m => { step(m, [{ ...on[0], dodge: 1 }], DT); }, m => { m.fighters[0].weapon = indexOf('axe'); run(m, .05, () => on); m.fighters[0].weapon = indexOf('giraffe'); }]) {
    const m = duel('giraffe', 9), f = m.fighters[0]; run(m, .1, () => on); assert.ok(f.scope); stop(m); run(m, 1, () => on); assert.equal(f.scope, undefined);
    run(m, .05, () => [still]); run(m, .05, () => on); assert.ok(f.scope);
  }
});
test('Langer Hals: Blick und Schüsse von oben, der Körper bleibt unten und verwundbar', () => {
  const m = duel('giraffe', 8), [f, g] = m.fighters; f.ult = 100; run(m, 1, k => [{ ...still, ult: k === 0 }]);
  assert.ok(Math.abs(lift(f) - NECK.arena) < .01); assert.equal(f.y, 0);
  assert.equal(hits(run(m, .3, () => [{ ...still, scope: true, attack: true }])).length, 1, 'von oben getroffen');
  const hp = f.hp; hurt(m, f, 10, 1, { weapon: g.weapon }, none); assert.ok(f.hp < hp);
  run(m, 6, () => [still]); assert.equal(f.neck, undefined); assert.equal(lift(f), 0);
});
test('Langer Hals: auf der Insel 15 Meter, unter einem Dach nur bis zur Decke', () => {
  const m = createRoyale({ players: Array.from({ length: 4 }, (_, i) => ({ name: 'P' + i, skin: 0, bot: false })), seed: 3 }), P = ROYALE_PLACE, f = m.fighters[0]; m.phase = 'fight';
  const at = ([x, z, y]) => { Object.assign(f, { x, z, y, chute: false, air: false, weapon: indexOf('giraffe'), neck: { t: 6, h: 0 }, alive: true, out: false }); f.bag[f.slot] = f.weapon; run(m, 1); return lift(f); };
  const open = P.map.nav.nodes.find(n => P.ground(n[0], n[1], 999) - n[2] < .1 && !Array.from({ length: 40 }, (_, i) => P.solid(n[0], n[2] + 1.6 + i * .4, n[1])).some(Boolean)), roofed = P.map.nav.nodes.find(n => P.ground(n[0], n[1], 999) - n[2] > 2.5 && P.ground(n[0], n[1], 999) - n[2] < 6);
  assert.ok(Math.abs(at(open) - NECK.royale) < .05); assert.ok(at(roofed) < 5);
});

// --- Pogostab ---
test('Pogo: auf Köpfe springen tut nach Fallhöhe weh, mit Obergrenze, und federt zurück', () => {
  assert.ok(stompDamage(1) < stompDamage(4)); assert.equal(stompDamage(99), POGO.cap);
  const drop = h => { const m = duel('pogo', .3), [f, g] = m.fighters, ev = []; Object.assign(f, { y: h, air: true, vy: 0 }); for (let i = 0; i < 90 && !hits(ev).length; i++) ev.push(...step(m, [still], DT)); assert.ok(ev.some(e => e.type === 'stomp' && e.by === 0)); assert.ok(f.vy > 4 && f.air); return hits(ev)[0].dmg; };
  assert.ok(drop(6) > drop(3) + 15);
  const m = duel('pogo'); assert.ok(hits(run(m, .5, () => [{ ...still, attack: true }])).length >= 1, 'am Boden sticht er trotzdem');
});
test('Pogo: Big Bounce gibt drei Sprünge, jeder höher, und fängt jeden Sturz ab', () => {
  const m = duel('pogo', 9), f = m.fighters[0], tops = []; run(m, .4, k => [{ ...still, ability: k === 0 }]);
  for (let j = 0; j < 4; j++) { let top = 0; step(m, [{ ...still, jump: true }], DT); while (f.air) { step(m, [still], DT); top = Math.max(top, f.y); } tops.push(top); }
  assert.ok(tops[0] < tops[1] && tops[1] < tops[2] && tops[3] < tops[0], tops.join());
  run(m, 9); run(m, .3, k => [{ ...still, ability: k === 0 }]); assert.ok(f.spring); const hp = f.hp; Object.assign(f, { y: 9, air: true, vy: 0, drop: 1 }); run(m, 2); assert.equal(f.hp, hp);
});
test('Hüpfburg: nur Gegner hüpfen, sie können lenken und angreifen, danach ist Schluss', () => {
  const m = duel('pogo', 3), [f, g] = m.fighters; f.ult = 100; let up = 0, low = 0, far = 0;
  const ev = run(m, CASTLE.time - .5, k => { if (g.y > .5) up++; else low++; far = Math.max(far, g.z); return [{ ...still, ult: k === 0 }, { move: [0, 1], yaw: k % 80 < 40 ? 0 : Math.PI, attack: true }]; });
  assert.ok(up > low, 'meist in der Luft'); assert.ok(far > 7, 'lenkt noch'); assert.ok(ev.some(e => e.type === 'attack' && e.who === 1)); assert.equal(f.y, 0); assert.ok(ev.some(e => e.type === 'boing' && e.who === 1) && !ev.some(e => e.type === 'boing' && e.who === 0));
  run(m, 3); run(m, 1, () => { assert.equal(g.y, 0); return []; });
});

// --- Sparschwein ---
test('Sparschwein: jeder Treffer in Folge gibt 10 % dazu, daneben oder fünf Sekunden Pause leeren es', () => {
  const m = duel('piggy'), [f, g] = m.fighters; const swing = () => { Object.assign(g, { x: f.x + 1.8, z: f.z, hp: 200, vx: 0, vz: 0, stun: 0 }); return hits(run(m, .5, k => [{ ...still, attack: k === 0 }]))[0]?.dmg; };
  const list = Array.from({ length: 9 }, swing); assert.ok(Math.abs(list[1] / list[0] - 1.1) < .02); assert.ok(Math.abs(list[8] / list[0] - 1.6) < .03); assert.equal(f.pig, PIG.most);
  g.x = 12; run(m, .5, k => [{ ...still, attack: k === 0 }]); assert.equal(f.pig, undefined); swing(); assert.equal(f.pig, 1); g.x = 12; run(m, PIG.hold + .1); assert.equal(f.pig, undefined);
});
test('Cash Out: der nächste Treffer bekommt den eingesteckten Schaden dazu, höchstens 90, danebenschlagen kostet nichts', () => {
  const cash = (dmg, wait = 0) => { const m = duel('piggy'), [f, g] = m.fighters; if (dmg) wound(m, f, dmg, 1, g.weapon, none); run(m, wait); f.hp = 200; run(m, .25, k => [{ ...still, ability: k === 0 }]); Object.assign(g, { x: f.x + 1.8, z: f.z }); return hits(run(m, .4, k => [{ ...still, attack: k === 0 }]))[0].dmg; };
  const base = cash(0); assert.ok(Math.abs(cash(50) - base - 50) < 1.5); assert.ok(Math.abs(cash(150) - base - PIG.cash) < 1.5); assert.ok(Math.abs(cash(50, 5.2) - base) < 1.5);
  const m = duel('piggy', 9), f = m.fighters[0]; wound(m, f, 40, 1, 0, none); run(m, 1, k => [{ ...still, ability: k === 0, attack: k > 20 }]); assert.ok(f.cash); run(m, 2.5); assert.equal(f.cash, undefined);
});
test('Pay Later: Schaden kommt später in Raten, der Verursacher bekommt den Kill, ein eigener Kill tilgt den Rest', () => {
  const debt = () => { const m = duel('piggy', 9), f = m.fighters[0]; f.ult = 100; run(m, .1, k => [{ ...still, ult: k === 0 }]); return m; };
  let m = debt(), [f, g] = m.fighters, hp = f.hp; hurt(m, f, 60, 1, { weapon: g.weapon }, none); assert.equal(f.hp, hp); run(m, PIG.tab); const mid = f.hp; run(m, 3); assert.ok(f.hp < mid && f.hp > hp - 60 * 2); run(m, 3.3); const end = f.hp; assert.equal(f.tab, undefined); run(m, 1); assert.equal(f.hp, end); assert.ok(end < hp - 30);
  m = debt(); [f, g] = m.fighters; f.hp = 30; hurt(m, f, 90, 1, { weapon: g.weapon }, none); let ev = run(m, 13); const kill = ev.find(e => e.type === 'kill' && e.who === 0); assert.equal(kill?.by, 1); assert.equal(kill.weapon, g.weapon);
  m = debt(); [f, g] = m.fighters; hurt(m, f, 60, 1, { weapon: g.weapon }, none); hp = f.hp; hurt(m, g, 9999, 0, { weapon: f.weapon }, none); assert.ok(!g.alive); run(m, 12.5); assert.equal(f.hp, hp);
});
test('Pay Later: Zone und Versorgungskiste geben keinen Kredit', () => {
  for (const weapon of ['zone', 'supply']) { const m = duel('piggy', 9), f = m.fighters[0]; f.tab = { t: 5, owed: [] }; const hp = f.hp; if (weapon === 'zone') wound(m, f, 20, -1, weapon, none); else hurt(m, f, 20, -1, { weapon }, none); assert.ok(f.hp < hp, weapon); assert.equal(f.tab.owed.length, 0); }
});

// --- Netz und Bots ---
test('Übers Netz sieht jeder Hals, Zielfernrohr und Füllstand, aber nicht Schulden und Merkzettel', () => {
  const m = createRoyale({ players: Array.from({ length: 6 }, (_, i) => ({ name: 'P' + i, skin: 0 })), seed: 3 }), [a, b, c] = m.fighters; m.phase = 'fight'; m.ledger = { 1: { life: 0, list: [[1, 2]] } };
  Object.assign(a, { x: 0, z: 0, chute: false }); Object.assign(b, { x: 10, z: 0, chute: false, scope: true, pig: 3, pigT: 2, neck: { t: 3.33333, h: 9.87654 }, tab: { t: 2, owed: [] }, cash: { n: 5, t: 1 } }); Object.assign(c, { x: 120, z: 0, chute: false, scope: true, neck: { t: 3.33333, h: 9.87654 } });
  const s = snapshot(m); assert.equal('ledger' in s, false); const [, n, far] = unpack(JSON.parse(JSON.stringify(forPlayer(s, s.fighters[0])))).fighters;
  assert.ok(n.scope && n.pig === 3 && n.neck.h === 9.9 && n.tab === undefined && n.cash === undefined); assert.ok(far.far && far.scope && far.neck.h === 9.9);
  assert.ok(unpack(JSON.parse(JSON.stringify(forPlayer(s, s.fighters[1])))).fighters[1].tab, 'die eigenen Schulden kennt man');
});
test('Bots benutzen die neuen Waffen: zielen, auf Köpfe springen, auszahlen lassen', () => {
  const seen = {};
  for (const id of ['giraffe', 'pogo', 'piggy']) for (let s = 1; s <= 6; s++) {
    const m = createBrawl({ players: [0, 1, 2, 3].map(i => ({ name: 'B', skin: i, bot: true, weapon: indexOf(i ? 'axe' : id) })), end: 'time', time: 60, seed: s, events: false }), bots = m.fighters.map((_, i) => createBot('schwer', s * 9 + i));
    while (m.phase !== 'end' && m.t < 70) { for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) if (e.who === 0 || e.by === 0) seen[id + e.type] = (seen[id + e.type] ?? 0) + 1; if (m.fighters[0].scope) seen.scope = 1; assert.ok(m.fighters.every(f => [f.x, f.y, f.z, f.hp].every(Number.isFinite))); }
  }
  for (const k of ['scope', 'giraffeult', 'giraffekill', 'pogostomp', 'pogoability', 'pogoult', 'piggyclink', 'piggycash', 'piggyult', 'piggykill']) assert.ok(seen[k] > 0, k);
});
