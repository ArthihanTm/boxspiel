// Verbindung zum Arenaserver. Zwischen zwei Paketen wird nur die Bewegung fortgeschrieben.
import { storage } from '../menu.js';

const errors = {
  missing: 'This room no longer exists. Is the code right?',
  taken: 'This room is full.',
  full: 'All arenas are taken. Try again in a moment.',
  elsewhere: 'You joined this room in another tab.',
  expired: 'Your spot is no longer available.',
  offline: 'The game server can’t be reached. You can still play against bots.',
};

export function network(on) {
  let socket = null, token = null, active = false, retries = 0, timer = 0;
  const send = msg => { if (socket?.readyState === 1) socket.send(JSON.stringify(msg)); };
  const remember = t => { token = t; storage.set('arena', t, 'sessionStorage'); };

  function stop() {
    clearTimeout(timer);
    send({ type: 'leave' });
    const ws = socket; socket = null; active = false; retries = 0;
    remember(null);
    ws?.close();
  }
  function fail(reason) { stop(); on.fail(errors[reason] ?? errors.offline); }
  function connect(request) {
    const url = new URL('/api/arena', location.href);
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = socket = new WebSocket(url);
    const limit = setTimeout(() => { if (ws.readyState === 0) ws.close(); }, 5000);
    ws.onopen = () => { clearTimeout(limit); if (socket === ws) send(request); };
    ws.onmessage = e => {
      if (socket !== ws) return;
      const msg = JSON.parse(e.data);
      if (msg.type === 'error') { fail(msg.reason); return; }
      if (msg.type === 'seat') { active = true; retries = 0; remember(msg.token); on.seat(msg.seat); }
      else if (msg.type === 'room') on.room(msg);
      else if (msg.type === 'paid') on.paid(msg);
      else if (msg.type === 'start') on.start(msg.state, !!msg.late);
      else if (msg.type === 'state') on.state(msg.state, msg.events);
    };
    ws.onclose = () => {
      if (socket !== ws) return;
      socket = null;
      if (active && token && retries++ < 12) { on.lost(); timer = setTimeout(() => connect({ type: 'resume', token }), 1200); }
      else fail('offline');
    };
  }
  return {
    stop, send,
    enter(type, profile, code) { stop(); connect({ type, code, ...profile }); },
    restore() {
      token = storage.get('arena', null, 'sessionStorage');
      if (token) { active = true; retries = 9; connect({ type: 'resume', token }); }
      return !!token;
    },
  };
}

export function ahead(m, elapsed) {
  const dt = Math.min(.1, Math.max(0, elapsed));
  if (m.phase === 'end') return m;
  const go = o => ({ ...o, x: o.x + o.vx * dt, z: o.z + o.vz * dt, t: (o.t ?? 0) + dt });
  return { ...m, t: m.t + dt, ...(m.walls && { walls: m.walls.map(w => ({ ...w, t: w.t + dt })) }),
    fighters: m.fighters.map(f => f.alive ? { ...f, x: f.x + f.vx * dt, z: f.z + f.vz * dt, y: f.air ? Math.max(0, f.y + f.vy * dt) : f.y,
      act: f.act && { ...f.act, t: f.act.t + dt }, ch: f.ch && { ...f.ch, t: f.ch.t + dt } } : f),
    shots: m.shots.map(s => ({ ...go(s), y: s.y + s.vy * dt })), saws: m.saws.map(go),
    strikes: m.strikes.map(s => ({ ...s, t: s.t + dt })), zones: m.zones.map(s => ({ ...s, t: s.t + dt })) };
}
