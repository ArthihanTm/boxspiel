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

test('Öffentliche Suche startet mit Bots und legt Spieler zusammen', async t => {
  const connect = await arena(t, { wait: 300 }), a = await connect(), b = await connect();
  a.send({ type: 'search', name: 'A' });
  await a.next('start');
  b.send({ type: 'search', name: 'B' });
  assert.equal((await b.next('seat')).seat, 1);
  assert.equal((await b.next('start')).state.fighters[0].name, 'A');
});
