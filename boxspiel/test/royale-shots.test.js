import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket, WebSocketServer } from 'ws';
import { createArena } from '../server/brawl.js';
import { createBrawl, step, snapshot, cleanInput, rollTo, rollWay, DODGE } from '../js/brawl/sim.js';
import { ROYALE_PLACE } from '../js/royale/place.js';
import { ARMS } from '../js/royale/arms.js';
import { EYE, FRONT, origin, shot } from '../js/brawl/skills.js';
import { indexOf } from '../js/brawl/weapons.js';
import { use } from '../js/brawl/place.js';
import { createRoyale } from '../js/royale/rules.js';
import { createRoyaleBot } from '../js/royale/bots.js';
import { MEMORY, createPast, delayOf } from '../js/royale/lag.js';
import { NEAR, concerns, forPlayer, passing, slim, unpack } from '../js/royale/wire.js';

const DT = 1 / 60, none = () => {}, close = (a, b, gap, text) => assert.ok(Math.abs(a - b) < gap, `${text ?? ''} ${a} statt ${b}`);
// Leere Ebene mit den Regeln der Insel, damit nur das Zielen zählt. tilt: Gefälle in x-Richtung
const plain = (tilt = 0) => ({ ...ROYALE_PLACE, push: none, solid: (x, y) => y < tilt * x - .01, ground: x => tilt * x, base: x => tilt * x, open: () => true, inside: () => true, clamp: (x, z) => ({ x, z }), hidden: () => false, walled: () => false, shelter: () => false, hit: () => ({ wall: false, block: null }) });
function duel(weapon = 'laser', place = plain()) {
  const m = createBrawl({ players: [{ name: 'A', weapon: indexOf(weapon) }, { name: 'B', weapon: indexOf('wood') }], events: false, perks: false, place, seed: 5, end: 'goal', goal: 50 });
  m.phase = 'fight'; use(place);
  m.fighters.forEach((f, i) => Object.assign(f, { x: i * 20, z: 0, y: place.ground(i * 20), yaw: Math.PI / 2, safe: 0, vx: 0, vy: 0, vz: 0, air: false }));
  return m;
}
// Blick aus dem Auge auf einen Punkt, wie die Kamera in view.js
const lookAt = (f, x, y, z) => { f.yaw = Math.atan2(x - f.x, z - f.z); const d = Math.hypot(x - f.x, z - f.z) - FRONT; f.pitch = Math.atan2(y - f.y - EYE, d); return { x: Math.sin(f.yaw) * Math.cos(f.pitch), y: Math.sin(f.pitch), z: Math.cos(f.yaw) * Math.cos(f.pitch) }; };

test('Rolle auf der Insel: acht Richtungen nach dem Laufen, im Stand nach hinten', () => {
  const ways = [[0, 1, 0], [1, 1, -1], [1, 0, -2], [1, -1, -3], [0, -1, 4], [-1, -1, 3], [-1, 0, 2], [-1, 1, 1]]; // rechts dreht mathematisch negativ
  for (const [side, ahead, eighth] of ways) for (const yaw of [0, 2.1]) {
    const m = duel(), f = m.fighters[0]; Object.assign(f, { x: 0, z: 0, yaw });
    step(m, [cleanInput({ m: [side, ahead], y: yaw, p: 0, b: 64 })], DT);
    assert.equal(f.act.kind, 'dodge'); assert.equal(f.st < 100 - DODGE.cost + 1, true);
    const at = { x: f.x, z: f.z }; for (let i = 0; i < 18; i++) step(m, [cleanInput({ m: [0, 0], y: yaw + i * .1, p: 0, b: 0 })], DT); // Kamera dreht mit
    const went = Math.atan2(f.x - at.x, f.z - at.z), want = yaw + eighth * Math.PI / 4;
    close(Math.cos(went - want), 1, .002, `Richtung ${side}/${ahead}`); assert.ok(Math.hypot(f.x - at.x, f.z - at.z) > 1.8);
  }
  const m = duel(), f = m.fighters[0]; step(m, [cleanInput({ m: [0, 0], y: 0, p: 0, b: 64 })], DT); close(Math.abs(f.act.to), Math.PI, 1e-6, 'rückwärts');
  close(rollTo(0, [.3, .95]), 0, 1e-6, 'kleine Abweichung rastet ein');
  assert.deepEqual(rollWay({ dir: 1 }, 2), { x: -1, z: 0 });
  close(rollWay({ to: 2 }, 2).z, 1, 1e-6);
});

test('In der Arena rollen Q und E weiter zur Seite', () => {
  const m = createBrawl({ players: [{ name: 'A' }, { name: 'B' }], events: false }); m.phase = 'fight';
  step(m, [cleanInput({ m: [0, 1], y: 0, p: 0, b: 64 })], DT);
  assert.equal(m.fighters[0].act.dir, -1); assert.equal(m.fighters[0].act.to, undefined);
});

test('Strahlen treffen genau unter dem Fadenkreuz, auf jede Entfernung, bergauf und bergab', () => {
  for (const tilt of [0, .3, -.3]) for (const d of [5, 14, 46, 72, 100, 150]) for (const h of [.35, 1, 1.75]) {
    const m = duel('laser', plain(tilt)), [a, b] = m.fighters; b.x = d; b.y = tilt * d;
    if (tilt < 0 || tilt > 0) m.place.solid = () => false;
    let end; const dir = lookAt(a, b.x, b.y + h, 0);
    shot(m, a, dir, 170, 10, (type, e) => { if (type === 'ray') end = { x: e.from[0] + e.x * e.d, y: e.from[1] + e.y * e.d }; });
    assert.ok(b.hp < b.max, `Treffer auf ${d} m, Höhe ${h}, Hang ${tilt}`);
    close(end.y + (b.x - end.x) * dir.y / Math.hypot(dir.x, dir.z), b.y + h, .03, `Ende des Strahls auf ${d} m`);
    // Knapp über den Kopf gezielt geht vorbei
    b.hp = b.max; shot(m, a, lookAt(a, b.x, b.y + 2.35, 0), 170, 10, none); assert.equal(b.hp, b.max, `drüber auf ${d} m`);
  }
});

test('Geschosse starten auf der Insel genau in Blickrichtung', () => {
  for (const w of ['duck', 'gnome', 'pan', 'magnet', 'snow', 'pizza', 'plunger']) {
    const m = duel(w), a = m.fighters[0], dir = lookAt(a, 30, 6, 12); m.fighters[1].x = 90;
    for (let i = 0; i < 40 && !m.shots.length; i++) step(m, [{ move: [0, 0], yaw: a.yaw, pitch: a.pitch, attack: true }], DT);
    const s = m.shots[0], v = Math.hypot(s.vx, s.vy, s.vz); assert.ok(s, w);
    close((s.vx * dir.x + s.vy * dir.y + s.vz * dir.z) / v, 1, .002, w);
    const o = origin(a), t = Math.hypot(s.x - o.x, s.z - o.z); close(s.y, o.y + t * Math.tan(a.pitch), .12, w + ' auf der Blicklinie');
  }
});

test('Verzögerung: der Server misst selbst und deckelt', () => {
  assert.equal(delayOf(undefined, 20), 0); assert.equal(delayOf(100, 0), .1); close(delayOf(100, 30), .13, 1e-9);
  assert.equal(delayOf(5000, 5000), MEMORY); assert.equal(delayOf(-50, 0), 0);
});

// Gegner läuft mit 7,8 m/s quer. Der Schütze zielt dorthin, wo er ihn vor lag Sekunden gesehen hat.
function chase(lag, aimLag = lag, change = none) {
  const m = duel('laser'), [a, b] = m.fighters, seen = []; m.past = createPast(); m.past.delay[0] = lag;
  for (let i = 0; i < 60; i++) { Object.assign(b, { x: 40, z: i * 7.8 * DT, y: 0 }); m.t += DT; change(b, i, m); m.past.record(m); seen.push(b.z); }
  const back = Math.round(aimLag / DT), dir = lookAt(a, 40, 1, seen[59 - back]); shot(m, a, dir, 72, 10, (type, e) => m.log?.push([type, e]));
  return { m, hit: b.hp < b.max, b };
}
test('Faire Treffer bei 0, 100 und 250 ms, nicht darüber', () => {
  for (const lag of [0, .1, .25]) assert.ok(chase(lag).hit, `${lag * 1000} ms`);
  assert.ok(!chase(0, .1).hit, 'ohne Ausgleich ginge der Schuss vorbei');
  assert.ok(!chase(.6, .6).hit, 'mehr als 250 ms wird nicht ausgeglichen');
});
test('Zurückspulen achtet auf Leben, Tod, Rolle und Deckung', () => {
  assert.ok(!chase(.2, .2, (b, i) => { b.alive = i < 55; }).hit, 'Tote trifft man nicht');
  // Vor 5 Takten neu gestartet, 12 zurück: das alte Leben zählt nicht mehr
  assert.ok(!chase(.2, .2, (b, i) => { if (i > 54) b.z += 40; }).hit, 'nach einem Sprung zählt nur die neue Stelle');
  assert.ok(!chase(.2, .2, b => { b.act = { kind: 'dodge', to: 0, t: .1, time: DODGE.time }; }).hit, 'jetzt in der Rolle');
  assert.ok(!chase(.2, .2, (b, i) => { b.act = i < 55 ? { kind: 'dodge', to: 0, t: .1, time: DODGE.time } : null; }).hit, 'im Bild des Schützen in der Rolle');
  assert.ok(!chase(.2, .2, (b, i, m) => { m.place.solid = (x, y) => y < -.01 || x > 20 && x < 20.6; }).hit, 'durch Wände trifft niemand');
  const m = duel(), past = createPast(); past.delay[0] = .2; m.fighters[0].bot = true; past.record(m); assert.equal(past.look(m, m.fighters[0]), null);
});
test('Der Schütze schießt von dort, wo er sich selbst gesehen hat', () => {
  const m = duel(), [a, b] = m.fighters; m.past = createPast(); m.past.delay[0] = .2; b.x = 40;
  for (let i = 0; i < 40; i++) { a.z = i * 7.8 * DT; m.t += DT; m.past.record(m); }
  const now = a.z, was = { ...a, z: now - .2 * 7.8 }; const dir = lookAt(was, 40, 1, 0); a.yaw = was.yaw; a.pitch = was.pitch;
  let from; shot(m, a, dir, 72, 10, (type, e) => { if (type === 'ray') from = e.from; });
  close(from[2], was.z + Math.cos(was.yaw) * FRONT, .02); assert.ok(b.hp < b.max);
});

const crowd = Array.from({ length: 25 }, (_, i) => ({ name: 'Gladiator ' + i, skin: i % 4, bot: true }));
test('Nachrichten bleiben eine ganze Runde lang unter 14 KB', () => {
  let max = 0, seen = 0;
  for (const seed of [1, 2]) {
    const m = createRoyale({ seed, players: crowd }), bots = m.fighters.map((_, i) => createRoyaleBot('mittel', seed * 50 + i)); let events = [];
    while (m.phase !== 'end' && m.t < 620) {
      events.push(...step(m, bots.map((b, i) => b(m, i, DT)), DT)); if (m.tick % 4) continue;
      if (m.tick % 32 === 0) { const s = snapshot(m), short = slim(events); for (const f of m.fighters) if (!f.out) { max = Math.max(max, JSON.stringify({ type: 'state', state: forPlayer(s, f), events: short.filter(e => concerns(e, m, f)) }).length); seen++; } }
      events = [];
    }
  }
  assert.ok(seen > 5000); assert.ok(max < 14000, `größte Nachricht ${max}`);
});
test('Auch im dichtesten Gedränge bleibt die Nachricht klein', () => {
  const m = createRoyale({ seed: 3, players: crowd }); m.fighters.forEach((f, i) => Object.assign(f, { chute: false, x: i, z: i % 5, y: 5, vx: 7.123, vz: 3.456, kills: 3, lost: 5, act: { kind: 'atk', t: .1234, wind: .2, time: .6, done: false, n: 1 } }));
  for (let i = 0; i < 300; i++) m.loot.push({ id: 1000 + i, kind: 'gun', weapon: 33, x: i % 40 - .55, z: i % 30 + .27, y: 5.123 });
  for (let i = 0; i < 120; i++) m.shots.push({ id: 5000 + i, kind: 'snow', by: i % 25, weapon: 34, x: i / 3.7, y: 5.31, z: i / 7.9, vx: 21.111, vy: 1.234, vz: -8.765, t: .1234, life: 1.375, r: .24, dmg: 20, gore: 1, hit: {} });
  const size = JSON.stringify(forPlayer(snapshot(m), m.fighters[0])).length; assert.ok(size < 14000, String(size));
});
test('Packen und auspacken: der Client bekommt alles zurück, was er braucht', () => {
  const m = createRoyale({ seed: 4, players: crowd }), bots = m.fighters.map((_, i) => createRoyaleBot('mittel', i));
  for (let i = 0; i < 60 * 60; i++) step(m, bots.map((b, k) => b(m, k, DT)), DT);
  const s = snapshot(m), me = s.fighters[0], got = unpack(JSON.parse(JSON.stringify(forPlayer(s, me))));
  assert.deepEqual(got.fighters[0], { ...got.fighters[0], ...me });
  assert.deepEqual(new Set(got.opened), new Set(s.opened)); assert.ok(got.loot.every(l => { const o = s.loot.find(o => o.id === l.id); return o.kind === l.kind && o.weapon === l.weapon && (o.n ?? 1) === (l.n ?? 1); }));
  for (const f of got.fighters.slice(1)) {
    const o = s.fighters[f.id], d = Math.hypot(o.x - me.x, o.z - me.z);
    assert.equal(f.team, o.team); assert.equal(f.alive, o.alive); assert.equal(f.weapon, o.weapon); close(f.x, o.x, .06); close(f.z, o.z, .06); if (o.alive) close(f.hp, o.hp, o.max / 4 + .01);
    if (d > NEAR) assert.ok(f.far); if (!o.out) assert.equal(f.bag.join(), '-1,-1,-1', 'fremde Taschen bleiben geheim');
  }
  assert.equal(unpack(got), got);
});
test('Scharfschüsse sieht und hört man auf beiden Seiten, auch weit weg', () => {
  const m = { fighters: [{ id: 0, x: 0, y: 0, z: 0 }, { id: 1, x: 150, y: 0, z: 0 }, { id: 2, x: 80, y: 0, z: 200 }, { id: 3, x: 160, y: 0, z: 0 }] }, [a, b, c, d] = m.fighters;
  const ray = { type: 'ray', who: 0, x: 1, y: 0, z: 0, d: 150, from: [0, 1.6, 0] }, hit = { type: 'hit', who: 1, by: 0, dmg: 40 }, step = { type: 'dodge', who: 0 };
  for (const f of [a, b, d]) assert.ok(concerns(ray, m, f) && concerns(hit, m, f)); assert.ok(!concerns(ray, m, c)); assert.ok(!concerns(step, m, b));
  assert.ok(concerns({ ...ray, x: 0, z: 1, d: 230 }, m, { id: 9, x: 10, y: 0, z: 220 }), 'fliegt nah vorbei');
  close(passing(ray, { x: 70, y: 0, z: 2 }), 2, 1e-9); close(passing(ray, { x: 154, y: 0, z: 3 }), 5, 1e-9);
});

test('Server: Ping bestimmt die Verzögerung, eine falsche Uhr im Paket nicht', async t => {
  const wss = new WebSocketServer({ port: 0, host: '127.0.0.1' }), arena = createArena(wss, { royaleWait: 200 }); await once(wss, 'listening');
  const ws = new WebSocket('ws://127.0.0.1:' + wss.address().port, { autoPong: false }); t.after(async () => { ws.terminate(); arena.stop(); await new Promise(r => wss.close(r)); });
  ws.on('ping', data => setTimeout(() => ws.readyState === 1 && ws.pong(data), 120)); await once(ws, 'open');
  ws.send(JSON.stringify({ type: 'royale', name: 'Anna' }));
  for (const until = Date.now() + 8000; Date.now() < until; await new Promise(r => setTimeout(r, 50))) { ws.send(JSON.stringify({ type: 'input', m: [0, 0], y: 0, p: 0, b: 0, t: -99999 })); const peer = [...wss.clients][0]; if (peer?.rtt) break; }
  const peer = [...wss.clients][0], room = peer.player.room; assert.ok(peer.rtt >= 110 && peer.rtt < 400, String(peer.rtt));
  await new Promise(r => setTimeout(r, 100)); assert.ok(room.match.past.delay[0] > .1 && room.match.past.delay[0] <= MEMORY); assert.equal(room.match.past.delay[1], 0);
  assert.equal(snapshot(room.match).past, undefined);
});
