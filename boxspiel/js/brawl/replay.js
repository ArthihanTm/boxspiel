// Schneidet den Kampf mit, bewertet jeden Kill und spielt am Ende den besten Moment des Siegers ab.
// Läuft nur im Browser und liest nur Zustände, offline wie online.
import { snapshot, ARMS, LEGS } from './sim.js';

const DT = 1 / 60;
const PRE = 2.4, POST = 1.1, MAX = 6.5, KEEP = MAX + POST + 2; // Sekunden
const SLOW = .3;
const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
const mix = (a, b, k) => a + (b - a) * k;
const QUIET = new Set(['entrance', 'count', 'start', 'end', 'hurry', 'overtime']);

// Was war besonders an diesem Kill? before ist der Zustand kurz davor.
function rate(e, before, state) {
  const a = before?.fighters[e.by], v = before?.fighters[e.who], list = [[1, 'Best kill']];
  const add = (points, text) => list.push([points, text]);
  if (e.multi === 2) add(4, 'Double kill');
  if (e.multi === 3) add(8, 'Triple kill');
  if (e.multi > 3) add(8 + (e.multi - 3) * 4, `${e.multi}× multikill`);
  if (e.streak >= 5) add(3, `${e.streak} kill streak`);
  if (e.ended >= 3) add(4, 'Shutdown');
  if (state.result?.winners.includes(e.by)) add(3, 'The winning kill');
  if (a && !a.alive) add(3.5, 'From beyond the grave');
  if (a?.alive) {
    if (a.hp <= 50) add(a.hp <= 20 ? 6.5 : 5, `Clutch with ${Math.max(1, Math.ceil(a.hp))} HP`);
    if ((a.lost & ARMS) === ARMS) add(6, 'No arms, no problem'); else if (a.lost & LEGS) add(3.5, (a.lost & LEGS) === LEGS ? 'No legs, no problem' : 'On one leg');
    if (a.air) add(2, 'Airborne');
    if (v && Math.hypot(a.x - v.x, a.z - v.z) > 11) add(3, 'Long shot');
  }
  if (typeof e.weapon !== 'number') add(-.5, '');
  const text = list.filter(p => p[1]).sort((p, q) => q[0] - p[0]).slice(0, 2).map(p => p[1]);
  return { score: list.reduce((s, p) => s + p[0], 0), text: (text[1] === 'Best kill' ? text.slice(0, 1) : text).join(' · ') };
}

export function recorder() {
  let frames, waiting, best, chains, events, over;
  const reset = () => { frames = []; waiting = []; best = []; chains = []; events = []; over = false; };
  const cut = c => { if (c.score >= (best[c.who]?.score ?? 0)) best[c.who] = { ...c, frames: frames.filter(f => f.t >= c.from - .05 && f.t <= c.to) }; };
  reset();
  return {
    reset,
    // m ist der laufende Kampf oder (copy = false) ein fertiger Schnappschuss vom Server
    add(m, news, copy = true) {
      if (over || m.phase === 'intro') return;
      events.push(...news); over = m.phase === 'end';
      const kills = news.filter(e => e.type === 'kill');
      if (copy && m.tick % 2 && !kills.length && !over) return;
      const state = copy ? snapshot(m) : m, t = m.tick * DT, before = frames.at(-1)?.state;
      frames.push({ t, state, events }); events = [];
      for (const e of kills) {
        if (!state.fighters[e.by]) continue;
        const { x, y, z } = state.fighters[e.who], kill = { t, who: e.who, x, y, z };
        const chain = chains[e.by] = e.multi > 1 && chains[e.by] ? [...chains[e.by], kill] : [kill];
        const from = Math.max(chain[0].t - PRE, t - MAX, frames[0].t);
        waiting.push({ who: e.by, from, to: t + POST, kills: chain.filter(k => k.t >= from), ...rate(e, before, state) });
      }
      while (waiting[0]?.to <= t) cut(waiting.shift());
      while (frames[0].t < t - KEEP) frames.shift();
    },
    // Bester Moment aus einer Gruppe von Kämpfern, oder null
    best(ids) {
      while (waiting.length) cut(waiting.shift());
      return ids.map(i => best[i]).filter(Boolean).sort((a, b) => b.score - a.score)[0] ?? null;
    },
  };
}

// Zustand zwischen zwei Bildern
function blend(a, b, k, gap) {
  const on = o => o && { ...o, t: o.t + gap * k }, age = o => ({ ...o, t: o.t + gap * k });
  const move = (p, q) => ({ ...p, x: mix(p.x, q.x, k), y: mix(p.y, q.y, k), z: mix(p.z, q.z, k) });
  const fly = (p, list) => { const q = list.find(o => o.id === p.id); return q ? { ...move(p, { y: p.y, ...q }), t: p.t + gap * k } : p; };
  return { ...a, phase: 'fight', result: null,
    fighters: a.fighters.map((f, i) => {
      const g = b.fighters[i];
      if (!f.alive || !g.alive || Math.hypot(f.x - g.x, f.z - g.z) > 3) return f;
      return { ...move(f, g), yaw: f.yaw + turn(g.yaw - f.yaw) * k, pitch: mix(f.pitch, g.pitch, k), act: on(f.act), ch: on(f.ch) };
    }),
    shots: a.shots.map(s => fly(s, b.shots)), saws: a.saws.map(s => fly(s, b.saws)), strikes: a.strikes.map(age), zones: a.zones.map(age) };
}
// Nach dem letzten Bild: alle bleiben stehen, angefangene Schläge laufen aus
function hold(last, before, h) {
  return { ...last, phase: 'fight', result: null, fighters: last.fighters.map((f, i) => {
    const act = f.act ?? before?.fighters[i].act, t = act && act.t + h;
    return { ...f, vx: 0, vz: 0, ch: null, act: act && t < (act.time ?? .5) ? { ...act, t } : null };
  }) };
}

export function player(clip) {
  const { frames, kills, who } = clip, last = kills.at(-1);
  let t = Math.max(clip.from, frames[0].t), i = 0, age = 0;
  return {
    get age() { return age; },
    // Ein Bild weiter. at ist die Stelle, auf die die Kamera neben dem Sieger achtet.
    step(dt) {
      const slow = t > last.t - .15 && t < last.t + .4, pace = slow ? SLOW : 1, events = [];
      age += dt; t += dt * pace;
      while (i + 1 < frames.length && frames[i + 1].t <= t) events.push(...frames[++i].events.filter(e => !QUIET.has(e.type)));
      const a = frames[i], b = frames[i + 1];
      const state = b ? blend(a.state, b.state, (t - a.t) / (b.t - a.t), b.t - a.t) : hold(a.state, frames[i - 1]?.state, t - a.t);
      const next = kills.find(k => t < k.t + .35) ?? last, live = state.fighters[next.who];
      return { state, events, who, slow, pace, at: t < next.t && live.alive ? live : next, done: t >= clip.to };
    },
  };
}
