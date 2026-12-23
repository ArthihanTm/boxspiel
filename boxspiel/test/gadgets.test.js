// Die sieben Waffen aus gadget-skills.js und works-skills.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBrawl, enemies, full, hurt, size, snapshot, step } from '../js/brawl/sim.js';
import { WEAPONS, indexOf, GUNGAME } from '../js/brawl/weapons.js';
import { BUNGEE, PAINT, REMOTE, WASHER, fogged, noticed, socksOf, veiled, whip } from '../js/brawl/gadget-skills.js';
import { CLOCK, JUMBO, PLANE, offBeat, onBeat, planeOf, seatOf } from '../js/brawl/works-skills.js';
import { FORT, WALL, around, boxesOf, cut, wallAt } from '../js/brawl/walls.js';
import { here, use } from '../js/brawl/place.js';
import { createBot } from '../js/brawl/bots.js';
import { createRoyale } from '../js/royale/rules.js';
import { ROYALE_PLACE } from '../js/royale/place.js';
import { inside } from '../js/royale/land.js';
import { inChests } from '../js/royale/arms.js';
import { forPlayer, unpack } from '../js/royale/wire.js';

const DT = 1 / 60, Q = Math.PI / 2, none = () => {}, still = { move: [0, 0], yaw: Q }, IDS = ['cement', 'washer', 'bungee', 'paint', 'plane', 'remote', 'cuckoo'];
function duel(id, dist = 1.8, foe = 'wood', o = {}) {
  const m = createBrawl({ players: [id, foe, 'wood', 'wood'].map((w, i) => ({ name: 'P' + i, weapon: indexOf(w), skin: 0 })), end: 'time', time: 300, seed: 5, events: false, ...o });
  while (m.phase !== 'fight') step(m, [], DT);
  m.fighters.forEach((f, i) => Object.assign(f, { x: [0, dist, -3, 3][i], z: i < 2 ? 5 : -14, y: 0, yaw: Q, safe: 0 })); return m;
}
const run = (m, secs, input = () => []) => { const out = []; for (let k = 0; k < Math.round(secs / DT); k++) out.push(...step(m, input(k), DT)); return out; };
const hits = (ev, by = 0) => ev.filter(e => e.type === 'hit' && e.by === by), tap = (o, extra = {}) => k => [k === 0 ? { ...still, ...o, ...extra } : { ...still, ...extra }];
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function island(n = 4) { const m = createRoyale({ players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, skin: 0, bot: false })), seed: 3 }); m.phase = 'fight'; for (const f of m.fighters) { f.chute = false; f.air = false; } return m; }
const stand = (m, i, id, [x, z, y], yaw = 0) => { const f = m.fighters[i]; Object.assign(f, { x, z, y, yaw, vx: 0, vy: 0, vz: 0, chute: false, air: false, safe: 0, cd: 0, weapon: indexOf(id) }); f.bag[f.slot] = f.weapon; return f; };

test('Alle sieben: am Ende der Liste, im Gun Game, in Truhen, Mond bleibt zuletzt', () => {
  assert.deepEqual(WEAPONS.slice(43).map(w => w.id), IDS); assert.equal(WEAPONS.length, 50); assert.equal(GUNGAME.length, 50); assert.equal(new Set(GUNGAME).size, 50); assert.equal(GUNGAME.at(-1), indexOf('moon'));
  assert.equal(new Set(WEAPONS.flatMap(w => [w.abi.name, w.ult.name])).size, 100, 'kein Name doppelt'); for (const id of IDS) assert.ok(inChests(indexOf(id)), id);
});

// --- Gummiseil ---
test('Gummiseil: nah am wenigsten, im letzten Fünftel am meisten Schaden, nie durch Wände', () => {
  assert.equal(whip(1, 1), 1); assert.equal(whip(.8, 1), 1); assert.ok(whip(.79, 1) < .76 && whip(0, 1) === BUNGEE.weak);
  const dmg = d => hits(run(duel('bungee', d), .4, tap({ attack: true })))[0]?.dmg ?? 0; assert.ok(dmg(4.4) > dmg(2.5) && dmg(2.5) > dmg(1)); assert.equal(dmg(5.2), 0);
});
test('Snap Back: wer sich mehr als sieben Meter entfernt, fliegt zurück', () => {
  const m = duel('bungee', 6), g = m.fighters[1], ev = run(m, .3, tap({ ability: true })); assert.ok(g.snap && ev.some(e => e.type === 'curse' && e.kind === 'snap'));
  const x = g.x; run(m, .5, () => [still, { move: [0, 1], yaw: Q }]); assert.ok(g.snap && !g.snap.fly, 'innen frei');
  Object.assign(g, { x: x + 7.3 }); const back = run(m, 1.2, () => [still]); assert.ok(back.some(e => e.type === 'snapback')); assert.ok(Math.abs(g.x - x) < 2.5, String(g.x - x));
  run(m, 5); assert.equal(g.snap, undefined);
});
test('Snap Back: ohne Ziel ist die Fähigkeit gleich wieder da', () => {
  const m = duel('bungee', 14), ev = run(m, .1, tap({ ability: true })); assert.ok(ev.some(e => e.type === 'fizzle')); assert.ok(m.fighters[0].cd < 1);
});
test('Tug of War: Paare kommen nicht weiter als vier Meter auseinander, der Dritte hängt am Boden', () => {
  const m = duel('bungee', 5), [f, a, b, c] = m.fighters; Object.assign(b, { x: 5, z: 9 }); Object.assign(c, { x: -6, z: 5 }); f.ult = 100;
  run(m, .1, tap({ ult: true })); assert.equal(a.tow.to, b.id); assert.equal(b.tow.to, a.id); assert.equal(c.tow.to, undefined); const at = { x: c.x, z: c.z };
  run(m, 1); let far = 0, off = 0; for (let k = 0; k < 200; k++) { step(m, [still, { move: [0, 1], yaw: Math.PI }, { move: [0, 1], yaw: 0 }, { move: [0, 1], yaw: Math.PI }], DT); far = Math.max(far, gap(a, b)); off = Math.max(off, gap(c, at)); }
  assert.ok(far < BUNGEE.pair + .25, String(far)); assert.ok(off < BUNGEE.pair + .25, String(off)); run(m, 4); assert.ok(!a.tow && !b.tow && !c.tow);
});
test('Seile ziehen niemanden durch eine Wand oder von der Insel', () => {
  const P = ROYALE_PLACE; let tried = 0; use(P);
  for (const [i, j] of P.map.nav.links.length ? P.map.nav.nodes.flatMap((n, i) => i % 9 ? [] : [[i, (i + 7) % P.map.nav.nodes.length]]) : []) {
    const a = P.map.nav.nodes[i], b = P.map.nav.nodes[j]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 12 || Math.abs(a[2] - b[2]) > .3 || !P.walled({ x: a[0], z: a[1], y: a[2] }, { x: b[0], z: b[1], y: b[2] })) continue;
    const m = island(), f = stand(m, 1, 'wood', a); stand(m, 0, 'bungee', [a[0], a[1] + 60, a[2]]); f.tow = { t: 6, by: 0, weapon: indexOf('bungee'), x: b[0], y: b[2], z: b[1] }; tried++;
    for (let k = 0; k < 150; k++) { step(m, [], DT); assert.ok(!P.solid(f.x, f.y + .9, f.z) && inside(f.x, f.z)); }
  }
  use(); assert.ok(tried > 2, String(tried));
});

// --- Farbroller ---
test('Farbroller: Treffer markieren sechs Sekunden, nur für den Besitzer', () => {
  const m = duel('paint'), f = m.fighters[0]; run(m, .4, tap({ attack: true })); assert.ok(f.seen?.[1] > 5); const i = island(); i.fighters[0].seen = f.seen; const s = snapshot(i); use(); assert.ok(unpack(JSON.parse(JSON.stringify(forPlayer(s, s.fighters[0])))).fighters[0].seen); assert.equal(unpack(JSON.parse(JSON.stringify(forPlayer(s, s.fighters[1])))).fighters[0].seen, undefined);
  run(m, 6.1); assert.equal(f.seen, undefined);
});
test('Camouflage: nach einer halben Sekunde Stillstand weg, Bewegung, Angriff und Treffer beenden sie', () => {
  const hidden = () => { const m = duel('paint', 6); run(m, .1, tap({ ability: true })); assert.ok(!m.fighters[0].camo.on); run(m, 1); assert.ok(m.fighters[0].camo?.on); return m; };
  let m = hidden(); assert.ok(veiled(m, m.fighters[1], m.fighters[0])); assert.ok(!noticed(m, m.fighters[1]).includes(m.fighters[0])); m.fighters[1].x = 2; assert.ok(!veiled(m, m.fighters[1], m.fighters[0]), 'aus der Nähe schimmert er');
  run(m, 8.1); assert.equal(m.fighters[0].camo, undefined);
  m = hidden(); run(m, .3, () => [{ ...still, move: [0, 1] }]); assert.equal(m.fighters[0].camo, undefined);
  m = hidden(); run(m, .1, () => [{ ...still, attack: true }]); assert.equal(m.fighters[0].camo, undefined);
  m = hidden(); hurt(m, m.fighters[0], 5, 1, { weapon: 0 }, none); assert.equal(m.fighters[0].camo, undefined);
});
test('Identity Crisis: alle in zwanzig Metern tragen acht Sekunden dasselbe Aussehen', () => {
  const m = duel('paint', 6), f = m.fighters[0]; f.skin = 2; f.ult = 100; m.fighters[3].z = -14.9; run(m, .1, tap({ ult: true }));
  for (const e of m.fighters) assert.equal(e.mask?.skin, gap(e, f) < PAINT.area ? 2 : undefined); run(m, 8.1); assert.ok(m.fighters.every(e => !e.mask));
});

// --- Fernbedienung ---
test('Fernbedienung: jeder Treffer zieht sechs Prozent Ultimate ab', () => {
  const m = duel('remote', 6), g = m.fighters[1]; g.ult = 50; const n = hits(run(m, .2, tap({ attack: true }))).length; assert.equal(n, 1); assert.ok(g.ult < 50 - REMOTE.drain + 4 && g.ult > 40);
});
test('Switch Channel: tauscht die Plätze, aber nicht durch Mauern, nicht am Fallschirm und nicht ohne Platz', () => {
  let m = duel('remote', 9), [f, g] = m.fighters; run(m, .05, tap({ ability: true })); assert.ok(Math.abs(f.x - 9) < .3 && Math.abs(g.x) < .3); assert.ok(f.cd > 5);
  m = duel('remote', 9); [f, g] = m.fighters; m.walls = [{ id: 1, kind: 'slab', by: 1, x: 4, y: 0, z: 5, rot: Q, hp: 99, t: 0, time: 9 }]; const ev = run(m, .05, tap({ ability: true })); assert.ok(f.x < 1 && ev.some(e => e.type === 'fizzle'));
  m = duel('remote', 9); [f, g] = m.fighters; g.chute = true; run(m, .02, tap({ ability: true })); assert.ok(f.x < 1);
});
test('Mute: sechs Sekunden keine Fähigkeit und kein Ultimate, angreifen geht', () => {
  const m = duel('remote', 6), [f, g] = m.fighters; f.ult = 100; run(m, .1, tap({ ult: true })); assert.ok(g.mute > 5); g.ult = 100; g.cd = 0;
  const all = () => [still, { ...still, yaw: -Q, ability: true, ult: true, attack: true }], ev = run(m, 1, all); assert.ok(!ev.some(e => (e.type === 'ability' || e.type === 'ult') && e.who === 1)); assert.ok(ev.some(e => e.type === 'attack' && e.who === 1));
  run(m, 5.2); assert.ok(run(m, .5, all).some(e => e.type === 'ability' && e.who === 1));
});

// --- Waschmaschine ---
test('Socken: sechs Stück, sie bleiben liegen, nur der Besitzer hebt sie auf', () => {
  const m = duel('washer', 9), [f, g] = m.fighters; g.z = 0; let thrown = 0; for (let k = 0; k < 60 * 3; k++) thrown += step(m, [{ ...still, attack: true }], DT).filter(e => e.type === 'attack').length;
  assert.equal(thrown, 6); assert.equal(socksOf(f), 0); const lying = m.zones.filter(z => z.kind === 'sock'); assert.ok(lying.length >= 5, String(lying.length));
  Object.assign(g, { x: lying[0].x, z: lying[0].z, y: lying[0].y }); step(m, [], DT); assert.ok(m.zones.includes(lying[0]), 'ein Gegner lässt sie liegen');
  Object.assign(f, { x: lying[0].x, z: lying[0].z }); step(m, [], DT); assert.ok(socksOf(f) >= 1);
});
test('Socken: ohne eine kommt alle drei Sekunden eine zurück, Tod und Waffenwechsel räumen auf', () => {
  const m = duel('washer', 9), f = m.fighters[0]; f.socks = 0; f.sockT = WASHER.back; run(m, 2.9); assert.equal(f.socks, 0); run(m, .2); assert.equal(f.socks, 1); run(m, 4); assert.equal(f.socks, 1, 'nur wer gar keine hat');
  const lay = () => { m.zones.push({ id: 900, kind: 'sock', by: 0, x: 8, z: -8, y: 0, r: .4, t: 1, time: 30 }); f.socks = 2; step(m, [], DT); }; lay(); assert.equal(m.zones.length, 1);
  f.weapon = indexOf('axe'); step(m, [], DT); assert.equal(m.zones.length, 0); f.weapon = indexOf('washer'); step(m, [], DT); assert.equal(f.socks, 2, 'Wechseln lädt nicht nach');
  lay(); hurt(m, f, 9999, 1, { weapon: 0 }, none); step(m, [], DT); assert.equal(m.zones.length, 0);
});
test('Hot Wash: halbe Größe und halber Schaden, getrennt vom Perk Chicken Out', () => {
  const m = duel('washer', 6, 'axe'), [f, g] = m.fighters; run(m, .8, tap({ ability: true })); assert.ok(g.small > 0 && size(g) === .5 && !g.tiny);
  const hp = f.hp; hurt(m, f, 40, 1, { weapon: g.weapon }, none); const half = hp - f.hp; g.small = undefined; const now = f.hp; hurt(m, f, 40, 1, { weapon: g.weapon }, none); assert.ok(Math.abs((now - f.hp) - 2 * half) < 1); assert.equal(size(g), 1);
});
test('Foam Party: niemand sieht hinein oder hinaus, auch Bots nicht', () => {
  const m = duel('washer', 6), [f, g] = m.fighters; f.ult = 100; run(m, .1, tap({ ult: true })); Object.assign(g, { x: 12, z: 5 });
  assert.ok(fogged(m, f, g) && fogged(m, g, f)); assert.ok(!noticed(m, g).includes(f)); g.x = 1.5; assert.ok(!fogged(m, f, g), 'ganz nah sieht man sich'); run(m, 8.1); assert.equal(m.zones.length, 0);
});

// --- Betonmischer ---
test('Beton: Getroffene können zwei Sekunden weder springen noch rollen, aber gehen', () => {
  const m = duel('cement', 6), g = m.fighters[1]; assert.equal(hits(run(m, 1.2, tap({ attack: true }))).length, 1); assert.ok(g.stuck > 1); const x = g.x;
  const ev = run(m, .5, () => [still, { move: [0, 1], yaw: Q, jump: true, dodge: 1 }]); assert.ok(!ev.some(e => (e.type === 'jump' || e.type === 'dodge') && e.who === 1)); assert.ok(g.x > x + 1 && g.y === 0);
});
test('Instant Wall: hält Laufen, Schüsse und Sicht auf, hat Leben und fällt nach acht Sekunden', () => {
  const m = duel('cement', 9, 'laser'), [f, g] = m.fighters; run(m, .1, tap({ ability: true })); assert.equal(m.walls.length, 1); const w = m.walls[0]; assert.equal(w.max, WALL.hp);
  use(m.place, m.walls); assert.ok(here.hidden(f, g) && here.shelter(f, g)); use();
  const ev = run(m, 1, () => [still, { move: [0, 0], yaw: -Q, attack: true }]); assert.equal(hits(ev, 1).length, 0); assert.ok(w.hp < WALL.hp, 'der Laser nagt daran');
  g.weapon = 0; run(m, 2, () => [still, { move: [0, 1], yaw: -Q }]); assert.ok(g.x > w.x + .3, 'kommt nicht durch'); run(m, 5.2); assert.equal(m.walls, undefined);
});
test('Mauern: höchstens zwei je Spieler, und niemand steckt fest', () => {
  const m = duel('cement', 3.2), [f, g] = m.fighters;
  for (let k = 0; k < 4; k++) { f.cd = 0; f.yaw = k * Q; run(m, .5, i => [{ move: [0, 0], yaw: k * Q, ability: i === 0 }]); assert.ok(m.walls.filter(w => w.by === 0).length <= WALL.most); for (const e of m.fighters) assert.ok(!wallAt(m.walls, e.x, e.y + .9, e.z)); }
  assert.ok(m.walls.length === 2);
});
test('Bunker: Schießscharten vorn, man kommt hinten hinaus und zehn Sekunden später ist er weg', () => {
  const m = duel('cement', 9), [f, g] = m.fighters; f.ult = 100; run(m, .4, tap({ ult: true })); const w = m.walls[0]; assert.equal(w.kind, 'fort');
  const eye = p => ({ x: p.x, y: p.y, z: p.z }); assert.ok(!cut(m.walls, eye(f), eye(g), 1.4), 'durch die Scharte'); assert.ok(cut(m.walls, eye(f), eye(g), .5) && cut(m.walls, eye(f), eye(g), 2.2));
  run(m, 1, () => [{ move: [0, 1], yaw: Q }]); assert.ok(gap(f, w) < FORT.s, 'vorne zu'); f.x = w.x; f.z = w.z; run(m, 1.2, () => [{ move: [0, -1], yaw: Q }]); assert.ok(gap(f, w) > FORT.s + .5, 'hinten offen'); run(m, 9); assert.equal(m.walls, undefined);
});
test('Mauern auf der Insel: verstellen keine Truhe und keinen letzten Ausgang', () => {
  const P = ROYALE_PLACE, { nodes, links } = P.map.nav, next = nodes.map(() => []); for (const [a, b] of links) { next[a].push(b); next[b].push(a); }
  const free = nodes.map(n => P.ground(n[0], n[1], 999) - n[2] < .1), rooms = nodes.map((_, i) => i).filter(i => !free[i]); let built = 0, forts = 0;
  for (let k = 0; k < 160; k++) {
    const c = P.map.chests[k % P.map.chests.length], start = k % 2 ? rooms[(k * 37) % rooms.length] : rooms.map(i => [Math.hypot(nodes[i][0] - c.x, nodes[i][1] - c.z) + 9 * Math.abs(nodes[i][2] - c.y), i]).sort((a, b) => a[0] - b[0])[0][1];
    const m = island(), f = stand(m, 0, 'cement', nodes[start], k * 1.3), ult = k % 3 === 0; f.ult = ult ? 100 : 0; m.fighters.slice(1).forEach((e, i) => stand(m, i + 1, 'wood', [nodes[start][0] + 80, nodes[start][1], 0]));
    step(m, [{ move: [0, 0], yaw: k * 1.3, ability: !ult, ult }], DT); if (!m.walls) continue; built++; forts += ult;
    for (const w of m.walls) for (const o of P.map.chests) if (Math.hypot(o.x - w.x, o.z - w.z) < 7 && Math.abs(o.y - w.y) < 3) assert.ok(!wallAt([w], o.x, o.y + .5, o.z, .5), 'Truhe zugestellt');
    // Von jedem Punkt in der Nähe muss noch ein Weg ins Freie führen, wenn es vorher einen gab
    const p = i => ({ x: nodes[i][0], y: nodes[i][2], z: nodes[i][1] }), out = (from, walls) => { const seen = new Set([from]), q = [from]; for (const i of q) { if (free[i]) return true; if (q.length > 400) return true; for (const n of next[i]) if (!seen.has(n) && !(walls && cut(walls, p(i), p(n), .8))) { seen.add(n); q.push(n); } } return false; };
    for (const i of rooms) if (Math.hypot(nodes[i][0] - f.x, nodes[i][1] - f.z) < 9 && Math.abs(nodes[i][2] - f.y) < 3 && out(i)) assert.ok(out(i, m.walls), 'eingesperrt');
  }
  use(); assert.ok(built > 60 && forts > 20, built + ' ' + forts);
});
test('Bots laufen um eine Mauer herum', () => {
  const m = duel('axe', 7), [f, g] = m.fighters; m.walls = [{ id: 1, kind: 'slab', by: 1, x: 3.5, y: 0, z: 5, rot: Q, hp: 1e9, t: 0, time: 99 }]; for (const e of m.fighters.slice(2)) e.alive = false;
  assert.ok(around(m.walls, f, g)); let near = 99; for (let k = 0; k < 60 * 4; k++) { const { x, z } = f, w = around(m.walls, f, g) ?? g; step(m, [{ move: [0, 1], yaw: Math.atan2(w.x - x, w.z - z) }], DT); near = Math.min(near, gap(f, g)); } assert.ok(near < 1.5, String(near));
});

// --- Kuckucksuhr ---
test('Kuckucksuhr: auf den Schlag doppelt, daneben weniger, mit Spielraum fürs Netz', () => {
  assert.ok(offBeat(CLOCK.beat * 5) < 1e-9); assert.ok(onBeat(CLOCK.beat - .1) && !onBeat(CLOCK.beat / 2));
  const at = (phase, delay) => { const m = duel('cuckoo'); if (delay) m.delay = [delay]; while (Math.abs((m.t % CLOCK.beat) - phase) > .009) step(m, [], DT); return hits(run(m, .3, tap({ attack: true })))[0].dmg; };
  assert.ok(Math.abs(at(.05) / at(.4) - CLOCK.on / CLOCK.off) < .1); assert.ok(at(.25, .2) > at(.25) * 2, 'gezählt wird, was der Spieler gesehen hat');
});
test('Rewind: Ort und Leben von vor drei Sekunden, verlorene Glieder bleiben weg', () => {
  const m = duel('cuckoo', 9), f = m.fighters[0]; run(m, 3.2); const x = f.x, hp = f.hp; f.x = -5; run(m, 1); hurt(m, f, 60, 1, { weapon: 0 }, none); f.lost = 4; const far = gap(f, { x, z: 5 }); assert.ok(far > 3);
  run(m, .05, tap({ ability: true })); assert.ok(gap(f, { x, z: 5 }) < 1 && f.hp > hp - 2); assert.equal(f.lost, 4);
});
test('Rewind: nie in eine Mauer oder aus der Zone, und nach dem Tod gibt es nichts zurückzudrehen', () => {
  let m = duel('cuckoo', 9), f = m.fighters[0]; run(m, 3.2); f.x = -6; run(m, 1); m.walls = [{ id: 1, kind: 'slab', by: 1, x: 0, y: 0, z: 5, rot: Q, hp: 999, t: 0, time: 9 }]; run(m, .05, tap({ ability: true })); assert.ok(!wallAt(m.walls, f.x, 1, f.z, .3));
  m = duel('cuckoo', 9); f = m.fighters[0]; run(m, 3.2); f.x = -6; run(m, .5); m.storm = { x: -6, z: 5, r: 3 }; step(m, [{ ...still, ability: true }], DT); assert.ok(gap(f, m.storm) < 3, 'bleibt in der Zone');
  m = duel('cuckoo', 9); f = m.fighters[0]; run(m, 1); hurt(m, f, 9999, 1, { weapon: 0 }, none); while (!f.alive) step(m, [], DT); const at = { x: f.x, z: f.z }; run(m, .2); run(m, .05, tap({ ability: true })); assert.ok(gap(f, at) < 1);
});
test('Alarm: sammelt zehn Sekunden und teilt höchstens hundert je Gegner noch einmal aus', () => {
  const m = duel('cuckoo', 9), [f, g] = m.fighters; g.hp = g.max = 900; f.ult = 100; run(m, .1, tap({ ult: true })); assert.ok(f.alarm); hurt(m, g, 30, 0, { weapon: f.weapon }, none); const hp = g.hp; let ev = run(m, 10); assert.ok(ev.some(e => e.type === 'ring')); assert.ok(Math.abs(hits(ev)[0].dmg - (900 - hp)) < 1); assert.ok(!f.alarm);
  f.ult = 100; f.alarm = { t: 10, sum: {} }; for (let k = 0; k < 5; k++) hurt(m, g, 90, 0, { weapon: f.weapon }, none); ev = run(m, 10.1); assert.ok(hits(ev)[0].dmg <= CLOCK.cap + .01 && hits(ev)[0].dmg > 90);
});

// --- Papierflieger ---
const pitch = p => ({ move: [0, 0], yaw: Q, pitch: p });
test('Papierflieger: man lenkt ihn, der Körper steht und ist verwundbar, nach fünf Sekunden ist Schluss', () => {
  const m = duel('plane', 9), [f, g] = m.fighters; g.x = 14; run(m, .3, tap({ attack: true })); assert.ok(f.fly); const s = planeOf(m, f), x = f.x; assert.ok(Math.abs(seatOf(m, f).x - s.x) < .01);
  run(m, .3, () => [{ move: [0, 1], yaw: 0, pitch: .3 }]); assert.ok(Math.abs(s.yaw) < .4 && Math.abs(f.x - x) < .3, 'nur das Flugzeug dreht'); const hp = f.hp; hurt(m, f, 10, 1, { weapon: 0 }, none); assert.ok(f.hp < hp && f.fly);
  let n = 0; while (f.fly && n++ < 600) { const a = Math.atan2(-s.x, -s.z); step(m, [{ move: [0, 0], yaw: a + 1.3, pitch: 0 }], DT); } assert.ok(n < 60 * PLANE.time);
});
test('Papierflieger: trifft, wohin man ihn steuert, und Springen holt einen zurück', () => {
  const m = duel('plane', 10), f = m.fighters[0], ev = run(m, 2, k => [{ ...pitch(-.05), attack: k === 0 }]); assert.ok(hits(ev).length === 1 && ev.some(e => e.type === 'boom')); assert.ok(!f.fly);
  const n = duel('plane', 10), h = n.fighters[0]; run(n, .4, k => [{ ...pitch(.8), attack: k === 0 }]); assert.ok(h.fly); run(n, .1, () => [{ ...pitch(.8), jump: true }]); assert.ok(!h.fly);
});
test('Hover: höchstens sechs Sekunden in der Luft stehen, Angriff schickt ihn weiter', () => {
  const m = duel('plane', 14), f = m.fighters[0]; run(m, .4, k => [{ ...pitch(.5), attack: k === 0 }]); run(m, .1, k => [{ ...pitch(.5), ability: k === 0 }]); const s = planeOf(m, f), at = { x: s.x, y: s.y }; run(m, 2, () => [pitch(.5)]); assert.ok(Math.abs(s.x - at.x) < .1 && f.cd > 0);
  run(m, .3, k => [{ ...pitch(0), attack: k === 0 }]); assert.ok(s.x > at.x + 1); const n = duel('plane', 14); run(n, .4, k => [{ ...pitch(.5), attack: k === 0 }]); run(n, .1, k => [{ ...pitch(.5), ability: k === 0 }]); const p = planeOf(n, n.fighters[0]); run(n, 5.7, () => [pitch(0)]); assert.ok(p.stop); run(n, .4, () => [pitch(0)]); assert.ok(!p.stop);
});
test('Jumbo Jet: nimmt höchstens drei mit, lässt sie fallen, und Strampeln befreit', () => {
  const m = duel('plane', 4), [f, a, b, c] = m.fighters; Object.assign(b, { x: 5, z: 5.5 }); Object.assign(c, { x: 13, z: 12 }); f.ult = 100; run(m, .7, k => [{ ...pitch(-.05), ult: k === 0 }]); assert.ok(a.carry && b.carry, 'eingesammelt'); assert.ok(m.fighters.filter(e => e.carry).length <= JUMBO.seats);
  let s = planeOf(m, f); run(m, 1.5, () => [{ move: [0, 0], yaw: s.yaw + .4, pitch: .7 }]); assert.ok(a.y > 1.5); const hp = a.hp;
  for (let k = 0; k < 60 && b.carry; k++) step(m, [{ move: [0, 0], yaw: s.yaw + .4, pitch: .2 }, , { ...still, jump: k % 4 < 2 }], DT); assert.ok(!b.carry && a.carry, 'losgestrampelt');
  run(m, .1, k => [{ move: [0, 0], yaw: s.yaw, pitch: .2, attack: k === 1 }]); assert.ok(!a.carry); run(m, 2); assert.ok(a.y < .1 && a.hp < hp);
});
test('Jumbo Jet: niemand landet außerhalb der Insel', () => {
  const P = ROYALE_PLACE, out = P.map.nav.nodes.filter(n => P.ground(n[0], n[1], 999) - n[2] < .1).sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1])).slice(0, 60).filter((_, i) => i % 12 === 0);
  for (const n of out) { const m = island(), yaw = Math.atan2(n[0], n[1]), f = stand(m, 0, 'plane', n, yaw), g = stand(m, 1, 'wood', [n[0], n[1], n[2]], yaw); f.ult = 100; m.storm = { ...m.storm, r: 9999 }; step(m, [{ move: [0, 0], yaw, pitch: .5, ult: true }], DT); for (let k = 0; k < 60 * 8; k++) { if (f.fly && !g.carry && k === 3) { const s = planeOf(m, f); g.carry = { id: s.id, by: 0, n: 1, shakes: 0, down: true }; } step(m, [{ move: [0, 0], yaw, pitch: .15 }], DT); if (!g.carry) assert.ok(P.inside(g.x, g.z) || g.y > -1, 'im Meer'); } assert.ok(!g.carry); assert.ok(P.inside(g.x, g.z)); }
  use();
});
test('Papierflieger übers Netz: der Blickpunkt wandert mit, und Mauern kommen an', () => {
  const m = island(), P = ROYALE_PLACE, n = P.map.nav.nodes.find(n => P.ground(n[0], n[1], 999) - n[2] < .1), f = stand(m, 0, 'plane', n), g = stand(m, 1, 'wood', [n[0], n[1] + 1, n[2]]); step(m, [{ move: [0, 0], yaw: 0, pitch: .9, attack: true }], DT); run(m, .3, () => [{ move: [0, 0], yaw: 0, pitch: .9 }]); const s = planeOf(m, f); assert.ok(s);
  s.x += 260; s.y += 12; m.walls = [{ id: 7, kind: 'slab', by: 1, x: s.x, y: 0, z: s.z + 5, rot: 0, hp: 99, max: 190, t: 0, time: 8 }]; const snap = snapshot(m), got = unpack(JSON.parse(JSON.stringify(forPlayer(snap, seatOf(snap, snap.fighters[0]))))); assert.equal(got.walls.length, 1); assert.ok(got.shots.some(o => o.id === s.id)); assert.ok(got.fighters[0].fly);
  assert.equal(unpack(JSON.parse(JSON.stringify(forPlayer(snap, snap.fighters[1])))).walls?.length ?? 0, 0, 'weit weg wird nichts verschickt'); use();
});

// --- Alle zusammen ---
test('Kein normaler Treffer der sieben tötet jemanden mit vollem Leben', () => {
  for (const id of IDS) { const m = duel(id, 4), g = m.fighters[1]; g.hp = g.max = 200; let worst = 0; for (const o of ['attack', 'ability']) worst = Math.max(worst, ...hits(run(m, 2, tap({ [o]: true }))).map(e => e.dmg), 0); assert.ok(worst < 120, id + ' ' + worst); }
});
test('Bots benutzen alle sieben, ohne Absturz und ohne kaputte Zahlen', () => {
  const seen = new Set();
  for (const id of IDS) for (let s = 1; s <= 3; s++) {
    const m = createBrawl({ players: [id, 'axe', id, 'laser'].map((w, i) => ({ name: 'B' + i, weapon: indexOf(w), bot: true })), end: 'time', time: 60, seed: s }), bots = m.fighters.map((_, i) => createBot('schwer', s * 10 + i));
    while (m.phase !== 'end') { for (const e of step(m, bots.map((b, i) => b(m, i, DT)), DT)) if (['ability', 'ult'].includes(e.type) && WEAPONS[e.weapon]?.id === id) seen.add(id + e.type); for (const f of m.fighters) assert.ok([f.x, f.y, f.z, f.hp, f.ult].every(Number.isFinite), id); }
  }
  assert.deepEqual([...seen].sort(), IDS.flatMap(id => [id + 'ability', id + 'ult']).sort());
});
test('Im dichtesten Gedränge mit allen neuen Zuständen bleibt die Nachricht unter 14 KB', () => {
  const m = createRoyale({ seed: 3, players: Array.from({ length: 25 }, (_, i) => ({ name: 'Gladiator ' + i, skin: i % 4, bot: true })) });
  m.fighters.forEach((f, i) => Object.assign(f, { chute: false, x: i + .123, z: i % 5 + .456, y: 5.678, vx: 7.123, vz: 3.456, kills: 3, lost: 5, weapon: indexOf(IDS[i % 7]), ...(i % 2 ? { snap: { x: 1.234, y: 5.123, z: 3.456, t: 4.123, by: 1, weapon: 45 } } : { tow: { t: 5.123, by: 1, weapon: 45, to: (i + 1) % 25 } }), mask: { t: 7.123, skin: 2 }, alarm: { t: 8.123, sum: Object.fromEntries(Array.from({ length: 25 }, (_, k) => [k, 55.555])) }, seen: Object.fromEntries(Array.from({ length: 24 }, (_, k) => [k, 5.4321])), mute: 5.4321, ...(i % 2 ? { stuck: 1.2345 } : { small: 3.4567 }) }));
  for (let i = 0; i < 90; i++) m.zones.push({ id: 900 + i, kind: 'sock', by: i % 25, x: i / 3.7, z: i / 7.9, y: 5.123, r: .4, t: 1.234, time: 30 });
  for (let i = 0; i < 25; i++) m.shots.push({ id: 5000 + i, kind: 'plane', by: i % 25, weapon: 47, x: i / 3.7, y: 5.31, z: i / 7.9, vx: 11.111, vy: 1.234, vz: -8.765, yaw: 1.2345, pitch: .2345, t: 1.234, left: 3.456, plane: true, hit: { 3: 4.5678 } });
  m.walls = Array.from({ length: 50 }, (_, i) => ({ id: 7000 + i, kind: i % 2 ? 'slab' : 'fort', by: i % 25, weapon: 43, x: i / 1.7, y: 5.123, z: i / 3.3, rot: 1.23456, hp: 123.456, max: 190, t: 3.456, time: 8, lift: .12 }));
  const size = JSON.stringify(forPlayer(snapshot(m), m.fighters[0])).length; assert.ok(size < 14000, String(size));
});
test('Mehrere Kämpfe nebeneinander: Mauern des einen gelten nicht im anderen', () => {
  const a = duel('cement', 9), b = duel('cement', 9); run(a, .1, tap({ ability: true })); assert.ok(a.walls); const g = b.fighters[1]; for (let k = 0; k < 150; k++) { step(a, [], DT); step(b, [still, { move: [0, 1], yaw: -Q }], DT); } assert.ok(g.x < 2, String(g.x));
});
test('Wer den Knopf beim Abwurf hält, wirft keinen zweiten Flieger hinterher', () => {
  const m = duel('plane', 9); m.fighters[1].x = 9; let seen = new Set(); for (let i = 0; i < 40; i++) { step(m, [{ move: [0, 0], yaw: Q, pitch: .5, attack: i < 15 }, still], DT); for (const s of m.shots) seen.add(s.id); } assert.equal(seen.size, 1); assert.equal(m.fighters[0].act?.t > .4 || !m.fighters[0].act, true);
});
