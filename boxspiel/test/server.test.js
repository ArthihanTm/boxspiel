import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { arenaServer } from '../server.js';

async function arena(t, options) {
  const server = arenaServer(options);
  const sockets = [];
  t.after(async () => {
    for (const ws of sockets) ws.terminate();
    await new Promise(resolve => server.close(resolve));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const host = '127.0.0.1:' + server.address().port;
  const connect = async () => {
    const ws = new WebSocket('ws://' + host + '/ring');
    sockets.push(ws);
    const queue = [];
    ws.on('message', data => queue.push(JSON.parse(data)));
    await once(ws, 'open');
    return {
      send: data => ws.send(JSON.stringify(data)),
      close: () => ws.terminate(),
      async next(type, condition = () => true) {
        const until = Date.now() + 5500;
        while (Date.now() < until) {
          const i = queue.findIndex(msg => msg.type === type && condition(msg));
          if (i !== -1) return queue.splice(i, 1)[0];
          await new Promise(resolve => setTimeout(resolve, 10));
        }
        assert.fail('Keine Meldung ' + type + ', erhalten: ' + [...new Set(queue.map(m => m.type))]);
      },
    };
  };
  return { connect, url: 'http://' + host };
}

test('Der Spielserver liefert den Client, keine internen Dateien', async t => {
  const { url } = await arena(t);
  for (const path of ['/', '/js/game.js', '/vendor/fredoka.woff2']) {
    assert.equal((await fetch(url + path)).status, 200);
  }
  for (const path of ['/server.js', '/node_modules/ws/index.js', '/.git/config', '/server/lobby.js']) {
    assert.equal((await fetch(url + path)).status, 404);
  }
});

test('Privater Raum, zwei Perspektiven, Eingaben, identische Treffer und Rückkehr', async t => {
  const { connect } = await arena(t);
  const a = await connect(), b = await connect();
  a.send({ type: 'create', skin: 2, chaos: true });
  const seat = await a.next('seat');
  assert.match(seat.code, /^[A-Z2-9]{5}$/);
  b.send({ type: 'join', code: '1234' });
  assert.equal((await b.next('error')).reason, 'missing');
  b.send({ type: 'join', code: seat.code, skin: 1, chaos: false });
  const guest = await b.next('seat');
  assert.equal(guest.seat, 1);
  assert.notEqual(guest.token, seat.token);
  assert.equal(guest.chaos, true);
  const start = (await a.next('start')).state;
  assert.deepEqual((await b.next('start')).state, start);
  assert.deepEqual(start.fighters.map(f => f.skin), [2, 1]);
  assert.equal(start.chaos.bag, undefined);
  const c = await connect();
  c.send({ type: 'join', code: seat.code });
  assert.equal((await c.next('error')).reason, 'missing');
  c.send({ type: 'resume', token: 'falsch' });
  assert.equal((await c.next('error')).reason, 'expired');
  await a.next('state', msg => msg.match.phase === 'fight');
  b.send({ type: 'input', punch: 'constructor', hp: 1000 });
  a.send({ type: 'input', punch: 'cross', power: 1000 });
  const hit = msg => msg.events.some(e => e.type === 'hit');
  const first = await a.next('state', hit);
  assert.equal(first.match.fighters[1].hp, 95.5);
  assert.deepEqual(first, await b.next('state', hit));
  b.close();
  await a.next('hold');
  c.send({ type: 'resume', token: guest.token });
  assert.equal((await c.next('seat')).seat, 1);
  assert.equal((await c.next('start')).state.fighters[1].hp, 95.5);
  await a.next('back');
  c.send({ type: 'leave' });
  assert.equal((await a.next('state', m => m.match.result)).match.result.winner, 0);
});

test('Gegnersuche trennt die Spielregeln und wertet Verbindungsabbruch nach Ablauf der Frist', async t => {
  const { connect } = await arena(t, { grace: 120 });
  const a = await connect(), b = await connect(), c = await connect();
  a.send({ type: 'search', skin: 0, chaos: true });
  assert.equal((await a.next('seat')).code, null);
  b.send({ type: 'search', skin: 1, chaos: false });
  assert.equal((await b.next('seat')).seat, 0);
  c.send({ type: 'search', skin: 3, chaos: true });
  assert.equal((await c.next('seat')).seat, 1);
  assert.deepEqual((await a.next('start')).state.fighters.map(f => f.skin), [0, 3]);
  a.close();
  await c.next('hold');
  const result = (await c.next('state', msg => msg.match.phase === 'end')).match.result;
  assert.deepEqual(result, { how: 'left', winner: 1, round: 1 });
});
