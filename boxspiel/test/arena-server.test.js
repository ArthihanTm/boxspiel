import { PERKS } from '../js/brawl/perks.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { arenaServer } from '../server.js';

async function arena(t, options) {
  const server = arenaServer(options), sockets = [];
  t.after(async () => { for (const ws of sockets) ws.terminate(); await new Promise(r => server.close(r)); });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return async () => {
    const ws = new WebSocket('ws://127.0.0.1:' + server.address().port + '/api/arena'), queue = [];
    sockets.push(ws);
    ws.on('message', d => queue.push(JSON.parse(d)));
    await once(ws, 'open');
    return {
      send: d => ws.send(JSON.stringify(d)), close: () => ws.terminate(),
      async next(type, ok = () => true) {
        for (const until = Date.now() + 12000; Date.now() < until;) {
          const i = queue.findIndex(m => m.type === type && ok(m));
          if (i >= 0) return queue.splice(0, i + 1).at(-1);
          await new Promise(r => setTimeout(r, 10));
        }
        assert.fail('Keine Meldung ' + type);
      },
    };
  };
}

test('Privater Raum: Bots füllen auf, Nachzügler ersetzen Bots, Rückkehr nach Abbruch', async t => {
  const connect = await arena(t), a = await connect(), b = await connect(), c = await connect();
  a.send({ type: 'create', name: '<b>Anna</b>', skin: 1, weapon: 3 });
  const seat = await a.next('seat'), room = await a.next('room');
  assert.equal(room.players[0].name, 'bAnnab'); assert.equal(room.players[0].host, true);
  b.send({ type: 'join', code: 'XXXXX' });
  assert.equal((await b.next('error')).reason, 'missing');
  b.send({ type: 'join', code: room.code, name: 'Ben', weapon: 99 });
  assert.equal((await b.next('seat')).seat, 1);
  b.send({ type: 'options', mode: 'crown' }); // nur der Gastgeber darf
  b.send({ type: 'begin' });
  a.send({ type: 'options', mode: 'team', end: 'time', goal: 35, time: 120, level: 'leicht' });
  a.send({ type: 'begin' });
  const { state } = await a.next('start');
  assert.deepEqual([state.mode, state.end, state.goal, state.clock], ['team', 'time', 35, 120]);
  assert.deepEqual(state.fighters.map(f => f.bot), [false, false, true, true]);
  assert.equal(state.fighters[1].weapon, 10);

  c.send({ type: 'join', code: room.code, name: 'Cem', weapon: 5 });
  assert.equal((await c.next('seat')).seat, 2);
  const late = await c.next('start');
  assert.deepEqual([late.late, late.state.fighters[2].bot, late.state.fighters[2].name], [true, false, 'Cem']);

  a.close();
  await b.next('state', m => m.state.fighters[0].bot);
  const d = await connect();
  d.send({ type: 'resume', token: seat.token });
  assert.equal((await d.next('seat')).seat, 0);
  await b.next('state', m => !m.state.fighters[0].bot);

  // Nach dem Einlauf bewegt die Eingabe den eigenen Kämpfer
  const before = await d.next('state', m => m.state.t > 3.6);
  d.send({ type: 'input', m: [0, 1], y: Math.PI, p: 0, b: 2 });
  const after = await d.next('state', m => m.state.t > before.state.t + .8);
  const f = after.state.fighters[0];
  assert.ok(before.state.fighters[0].z - f.z > 2.5, 'Sprint nach vorne');
});

test('Privater Raum: eigene Werte und Regeln, Unsinn wird verworfen', async t => {
  const connect = await arena(t), a = await connect(); a.send({ type: 'create', name: 'A' }); await a.next('room');
  const set = async o => { a.send({ type: 'options', ...o }); return (await a.next('room')).options; };
  let o = await set({ mode: 'ffa', end: 'goal', goal: 7, time: 420, size: 2, events: false, random: true, health: 1.5, respawn: 1, ults: 0 });
  assert.deepEqual([o.goal, o.time, o.size, o.events, o.random, o.health, o.respawn, o.ults], [7, 420, 2, false, true, 1.5, 1, 0]);
  o = await set({ goal: 1e9, time: 61, size: 9, events: 'x', health: -5, respawn: 0, ults: 99, practice: true });
  assert.deepEqual([o.goal, o.time, o.size, o.events, o.health, o.respawn, o.ults, o.practice], [10, 420, 2, false, 1.5, 1, 0, undefined]);
  assert.equal((await set({ mode: 'lives', goal: 12 })).goal, 12); assert.equal((await set({ mode: 'crown' })).goal, 30);
  await set({ mode: 'ffa', goal: 7 }); a.send({ type: 'begin' }); const { state } = await a.next('start');
  assert.deepEqual([state.goal, state.events, state.fighters.length, state.fighters[0].hp, state.fighters[0].max], [7, false, 2, 300, 300]);
});

test('Perks: online dabei, Unsinn verworfen, vom Gastgeber abschaltbar', async t => {
  const connect = await arena(t);
  for (const on of [true, false]) {
    const a = await connect(); a.send({ type: 'create', name: 'A', weapon: 0, perks: [[0, 3, 2], [0, 999, 1], 'x', [1, 2, 99]] }); await a.next('room');
    a.send({ type: 'options', perks: on }); assert.equal((await a.next('room')).options.perks, on); a.send({ type: 'begin' }); await a.next('start');
    const { state } = await a.next('state', m => m.state.t > .2); assert.equal(state.fits, undefined);
    assert.deepEqual([state.fighters[0].perk, state.fighters[0].lv], on ? [PERKS[3].id, 2] : [undefined, undefined]); assert.equal(state.fighters.slice(1).every(f => f.perk), on); a.send({ type: 'leave' });
  }
});

test('Öffentliche Suche startet mit Bots und legt Spieler zusammen', async t => {
  const connect = await arena(t, { wait: 300 }), a = await connect(), b = await connect();
  a.send({ type: 'search', name: 'A' });
  await a.next('start');
  b.send({ type: 'search', name: 'B' });
  assert.equal((await b.next('seat')).seat, 1);
  assert.equal((await b.next('start')).state.fighters[0].name, 'A');
});

test('Schnelles Spiel: zufälliger Modus steht vorher fest und wechselt', async t => {
  const connect = await arena(t, { wait: 200 }), seen = new Set();
  for (let i = 0; i < 12; i++) {
    const a = await connect(); a.send({ type: 'search', name: 'A' });
    const room = await a.next('room', m => !m.playing), { state } = await a.next('start');
    assert.equal(state.mode, room.options.mode); seen.add(state.mode); a.send({ type: 'leave' });
  }
  assert.ok(seen.size >= 3, [...seen].join());
});

test('Privater Raum ohne Bots: nur Anwesende kämpfen, Nachzügler warten, Gehen beendet', async t => {
  const connect = await arena(t, { after: 300 }), [a, b, c, d] = [await connect(), await connect(), await connect(), await connect()];
  a.send({ type: 'create', name: 'A' }); const { code } = await a.next('room');
  a.send({ type: 'options', fill: false }); await a.next('room', m => m.options.fill === false);
  a.send({ type: 'begin' }); // allein geht es nicht los
  b.send({ type: 'join', code, name: 'B' }); await b.next('seat');
  c.send({ type: 'join', code, name: 'C' }); assert.equal((await c.next('seat')).seat, 2);
  assert.equal((await c.next('room')).playing, false);
  b.send({ type: 'leave' }); await c.next('room', m => !m.players[1]);
  a.send({ type: 'begin' });
  assert.equal((await c.next('seat')).seat, 1, 'rückt auf');
  const { state } = await c.next('start');
  assert.deepEqual(state.fighters.map(f => [f.name, f.bot]), [['A', false], ['C', false]]);
  d.send({ type: 'join', code, name: 'D' }); assert.equal((await d.next('seat')).seat, 2);
  assert.equal((await d.next('room')).playing, true); d.send({ type: 'pick', weapon: 2 }); d.send({ type: 'input', m: [0, 1], b: 1 });
  await c.next('state', m => m.state.phase === 'fight');
  a.send({ type: 'leave' });
  const end = await c.next('state', m => m.state.phase === 'end');
  assert.deepEqual(end.state.result, { how: 'left', winners: [1] });
  await d.next('room', m => !m.playing); c.send({ type: 'begin' }); // C ist jetzt Gastgeber
  assert.deepEqual((await d.next('start')).state.fighters.map(f => f.name), ['C', 'D']);
});

test('Der Server liefert den Client, aber keine internen Dateien und kein Boxspiel', async t => {
  const server = arenaServer(); t.after(() => new Promise(r => server.close(r)));
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const get = async path => (await fetch('http://127.0.0.1:' + server.address().port + path)).status;
  for (const path of ['/', '/js/rng.js', '/js/brawl/sim.js', '/vendor/fredoka.woff2']) assert.equal(await get(path), 200, path);
  for (const path of ['/server.js', '/node_modules/ws/index.js', '/.git/config', '/server/brawl.js', '/boxen.html']) assert.equal(await get(path), 404, path);
});
