// Der Client sendet ausschließlich Eingaben. Treffer, Zufall, Punkte und Uhr
// liegen auf dem Server. Sitz und Rückkehrschlüssel gehören zu genau einem Duell.
import { randomBytes, randomInt } from 'node:crypto';
import { createMatch, step, skipBreak, hitPause, forfeit, PUNCHES, RULES } from '../js/game.js';
import { BOXERS, skinId } from '../js/roster.js';

const DT = 1 / 60;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode = () => Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('');
const send = (ws, msg) => {
  if (ws?.readyState === 1 && ws.bufferedAmount < 128 * 1024) ws.send(JSON.stringify(msg));
};

function moveFor(player, msg) {
  const ok = Array.isArray(msg.move) && msg.move.length === 2 && msg.move.every(Number.isFinite);
  player.input.move = ok ? msg.move.map(v => Math.max(-1, Math.min(1, v))) : null;
}
function inputFor(player, msg) {
  const input = player.input;
  moveFor(player, msg);
  input.block = msg.block === true;
  if (typeof msg.punch === 'string' && msg.punch !== 'special' && Object.hasOwn(PUNCHES, msg.punch)) {
    input.punch = msg.punch;
    input.body = msg.body === true;
  }
  if (['left', 'right', 'back'].includes(msg.dodge)) input.dodge = msg.dodge;
  if (msg.tap === true) input.tap = true;
  if (msg.taunt === true) input.taunt = true;
  if (msg.special === true) input.special = true;
}

function snapshot(room, events = []) {
  const m = room.match;
  const fighters = m.fighters.map(({ buffer, ...visible }) => visible);
  const chaos = m.chaos && { kind: m.chaos.kind, t: m.chaos.t, wave: m.chaos.wave };
  return { type: 'state', match: { ...m, fighters, chaos }, events };
}

const broadcast = (room, msg) => room.players.forEach(p => send(p.ws, msg));
const votes = room => room.players.map(p => p.vote);
function start(room) {
  const skins = room.players.map(p => p.skin);
  const profiles = room.match?.fighters ?? room.players.map(p => p.profile);
  room.match = createMatch({ skins, profiles, names: skins.map(i => BOXERS[i].name), seed: randomInt(2 ** 32), chaos: room.chaos });
  room.match.id = randomBytes(12).toString('hex');
  room.freeze = 0;
  room.players.forEach(p => { p.vote = false; p.input = {}; });
  broadcast(room, { type: 'start', state: snapshot(room).match });
}

function simulate(room) {
  const m = room.match;
  if (!m || m.phase === 'end' || room.players.some(p => !p.ws)) return;
  if (room.freeze > 0) { room.freeze -= DT; return; }
  const inputs = room.players.map(p => {
    const input = p.input;
    p.input = { block: input.block, move: input.move };
    return input;
  });
  if (m.phase === 'break' && m.timer < RULES.breakTime - 1.5 && room.players.every(p => p.vote)) skipBreak(m);
  const events = step(m, inputs, DT);
  if (events.some(e => e.type === 'intro' || e.type === 'roundEnd' || e.type === 'end')) {
    room.players.forEach(p => { p.vote = false; });
  }
  room.freeze = hitPause(events);
  if (m.tick % 3 === 0 || events.length) broadcast(room, snapshot(room, events));
}

export function createLobby(wss, { grace = 15000, waitingTime = 300000 } = {}) {
  const rooms = new Map(), tokens = new Map();

  function clearRoom(room, leaving) {
    rooms.delete(room.code);
    for (const p of room.players) {
      tokens.delete(p.token);
      if (p !== leaving && p.ws) {
        if (room.match && room.match.phase !== 'end') {
          const events = forfeit(room.match, leaving.index);
          send(p.ws, snapshot(room, events));
        }
        send(p.ws, { type: 'closed', reason: leaving ? 'left' : 'timeout' });
      }
      if (p.ws) { p.ws.player = null; p.ws.close(1000); }
      p.ws = null;
    }
  }

  function assign(ws, room, msg) {
    const profile = { item: msg.item };
    const p = { token: randomBytes(24).toString('hex'), index: room.players.length, skin: skinId(msg.skin), profile, ws, room, input: {}, vote: false };
    room.players.push(p);
    tokens.set(p.token, p);
    ws.player = p;
    send(ws, { type: 'seat', seat: p.index, token: p.token, code: room.open ? null : room.code, chaos: room.chaos });
    if (room.players.length === 2) start(room);
  }

  function onMessage(ws, msg) {
    if (!msg || typeof msg.type !== 'string') return;
    const p = ws.player;
    if (p) {
      const room = p.room, m = room.match;
      if (msg.type === 'leave') { clearRoom(room, p); return; }
      if (!m || room.players.some(other => !other.ws)) return;
      if (msg.type === 'input') {
        if (m.phase === 'fight' || m.phase === 'down') inputFor(p, msg);
        else moveFor(p, msg); // schon vor dem Gong gedrückte Tasten gelten weiter
      }
      if (msg.type === 'vote' && (m.phase === 'end' || m.phase === 'break')) {
        p.vote = true;
        broadcast(room, { type: 'votes', votes: votes(room) });
        if (m.phase === 'end' && room.players.every(player => player.vote)) start(room);
      }
      return;
    }
    const error = reason => send(ws, { type: 'error', reason });
    if (msg.type === 'resume') {
      const player = tokens.get(msg.token);
      if (!player || player.ws || Date.now() >= player.until) return error('expired');
      const room = player.room;
      ws.player = player;
      player.ws = ws;
      send(ws, { type: 'seat', seat: player.index, token: player.token, code: room.code, chaos: room.chaos });
      send(ws, { type: 'start', state: snapshot(room).match, resumed: true });
      send(ws, { type: 'votes', votes: votes(room) });
      const absent = room.players.find(q => !q.ws);
      if (absent) send(ws, { type: 'hold', ms: Math.max(0, absent.until - Date.now()) });
      else broadcast(room, { type: 'back' });
      return;
    }
    if (msg.type === 'join') {
      const room = rooms.get(msg.code);
      if (!room || room.open || room.match) return error('missing');
      return assign(ws, room, msg);
    }
    if (msg.type !== 'create' && msg.type !== 'search') return;
    const open = msg.type === 'search', chaos = msg.chaos === true;
    if (open) {
      const room = [...rooms.values()].find(r => r.open && !r.match && r.chaos === chaos);
      if (room) return assign(ws, room, msg);
    }
    if (rooms.size >= 256) return error('full');
    let code;
    do { code = makeCode(); } while (rooms.has(code));
    const room = { code, open, chaos, created: Date.now(), players: [], match: null, freeze: 0 };
    rooms.set(code, room);
    assign(ws, room, msg);
  }

  wss.on('connection', ws => {
    ws.alive = true;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => ws.terminate());
    let since = Date.now(), count = 0;
    ws.on('message', (data, binary) => {
      if (Date.now() - since > 1000) { since = Date.now(); count = 0; }
      if (binary || ++count > 100) { ws.close(1008); return; }
      let msg;
      try { msg = JSON.parse(data); } catch { ws.close(1003); return; }
      onMessage(ws, msg);
    });
    ws.on('close', () => {
      const p = ws.player;
      if (!p || p.ws !== ws) return;
      p.ws = null;
      const room = p.room;
      if (!room.match) return clearRoom(room, p);
      p.until = Date.now() + grace;
      room.players.forEach(q => { q.input = {}; });
      broadcast(room, { type: 'hold', ms: grace });
    });
  });

  const health = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) ws.terminate();
      else { ws.alive = false; ws.ping(); }
    }
  }, 4000);
  let last = performance.now(), acc = 0;
  const tick = setInterval(() => {
    const now = performance.now();
    acc += Math.min(0.2, (now - last) / 1000);
    last = now;
    while (acc >= DT) {
      acc -= DT;
      for (const room of rooms.values()) {
        if (!room.match) {
          if (Date.now() - room.created > waitingTime) clearRoom(room, null);
          continue;
        }
        const gone = room.players.find(p => !p.ws && p.until <= Date.now());
        if (gone) clearRoom(room, gone);
        else simulate(room);
      }
    }
  }, 8);
  return { stop() { clearInterval(health); clearInterval(tick); } };
}
