// Alle Geräusche werden im Browser erzeugt, es gibt keine Tondateien.
let ctx, master, crowd, noise, on = true;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = on ? 0.7 : 0; master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = noise; src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 0.6;
  crowd = ctx.createGain(); crowd.gain.value = 0.035; src.connect(f).connect(crowd).connect(master); src.start();
}
export function pauseAudio() { ctx?.suspend(); }
export function setSound(v) { on = v; if (ctx) master.gain.setTargetAtTime(v ? 0.7 : 0, ctx.currentTime, 0.03); }

function burst(freq, dur, vol, type = 'lowpass', q = 0.8) {
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(freq * 0.35, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur);
}
function tone(from, to, dur, vol, type = 'sine', delay = 0) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur);
}
const cheer = vol => { const t = ctx.currentTime; crowd.gain.cancelScheduledValues(t); crowd.gain.setTargetAtTime(vol, t, 0.08); crowd.gain.setTargetAtTime(0.035, t + 0.5, 0.9); };
const bell = times => { for (let i = 0; i < times; i++) for (const [f, v] of [[820, 0.22], [1640, 0.1], [2330, 0.06]]) tone(f, f * 0.995, 1.3, v, 'sine', i * 0.28); };

export function soundFor(e) {
  if (!ctx || ctx.state !== 'running') return;
  const p = Math.min(1.3, (e.dmg ?? 0) / 8);
  switch (e.type) {
    case 'punch': burst(1500, 0.13, 0.1, 'bandpass', 1.2); break;
    case 'dodgeStart': burst(700, 0.2, 0.1, 'bandpass', 1); break;
    case 'hit':
      if (e.blocked) { burst(900, 0.09, 0.28); tone(190, 90, 0.09, 0.22); if (e.broken) tone(420, 110, 0.4, 0.25, 'triangle'); }
      else { burst(2400, 0.07 + p * 0.06, 0.35 + p * 0.3); tone(150 - p * 30, 45, 0.14 + p * 0.12, 0.5 + p * 0.3); if (p > 0.5) cheer(0.09 + p * 0.07); }
      break;
    case 'down': tone(95, 32, 0.5, 0.9); burst(500, 0.35, 0.5); cheer(0.26); break;
    case 'count': tone(520, 500, 0.12, 0.12, 'square'); break;
    case 'rise': if (e.ok) tone(520, 900, 0.14, 0.22, 'triangle'); else tone(220, 130, 0.2, 0.2, 'triangle'); break;
    case 'bell': bell(e.start ? 1 : 3); break;
    case 'end': bell(3); cheer(0.3); break;
  }
}
