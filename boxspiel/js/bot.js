// Computergegner. Liefert dieselben Eingaben wie ein Mensch, ohne Sonderrechte.
import { NO_INPUT, PUNCHES, RING, gap as distance, makeRng, riseMarker } from './game.js';
import { throws, FLIGHT } from './chaos.js';
import { missing } from './arsenal.js';

export const LEVELS = {
  leicht: { label: 'Leicht', tempo: 0.58, react: 0.3,  defend: 0.28, dodge: 0.3,  gap: [1.4, 2.6],  punish: 0.3, learn: 0.02, press: 0, feet: 0.65 },
  mittel: { label: 'Mittel', tempo: 0.74, react: 0.22, defend: 0.5,  dodge: 0.45, gap: [0.65, 1.5], punish: 0.6, learn: 0.1, press: 0.5, feet: 0.82 },
  schwer: { label: 'Schwer', tempo: 0.85, react: 0.17, defend: 0.68, dodge: 0.55, gap: [0.35, 1.0], punish: 0.9, learn: 0.18, press: 1, feet: 1 },
};

const COMBOS = [
  ['jab'], ['jab'], ['jab', 'jab'], ['jab', 'cross'], ['jab', 'cross'], ['cross'], ['cross*'], ['jab*', 'cross'],
  ['jab', 'cross', 'hook'], ['hook'], ['jab', 'hook*'], ['uppercut'], ['cross', 'uppercut'],
];
const RISE = [0.78, 0.62, 0.5, 0.4];

export function createBot(level, seed = 7) {
  const L = LEVELS[level], rng = makeRng(seed), between = ([a, b]) => a + rng() * (b - a);
  let lastThrow = -1;
  let queue = [], gap = 1, seen = null, plan = null, blockFor = 0, tired = false, side = 0, hits = 0, lastHp = 100, lastName = '', repeat = 0, answer = false;

  // Beinarbeit mit eigener Zufallsfolge: Abstand halten, umkreisen, zum Schlagen herangehen.
  const steps = makeRng(seed ^ 0x57e9);
  let stepTime = 0, circle = 0, want = RING.start;
  function feet(m, dt) {
    if ((stepTime -= dt) <= 0) {
      stepTime = 0.6 + steps() * 1.4;
      circle = [-0.7, 0, 0, 0.7][Math.floor(steps() * 4)];
      want = tired ? 2.5 : 1.75 + steps() * 0.4;
    }
    const goal = queue.length ? Math.min(want, reachOf(queue[0]) - 0.12) : want, off = distance(m) - goal;
    return [circle * L.feet, Math.abs(off) < 0.06 ? 0 : Math.max(-1, Math.min(1, off * 5)) * L.feet];
  }
  const reachOf = name => PUNCHES[name.replace('*', '')].range;

  return function bot(m, i, dt) {
    const out = think(m, i, dt);
    if (m.phase === 'fight') out.move = feet(m, dt);
    return out;
  };

  function think(m, i, dt) {
    const out = { ...NO_INPUT }, me = m.fighters[i], op = m.fighters[1 - i];

    if (m.phase === 'down' && m.down.who === i) {
      const now = Math.sign(riseMarker(m.down) - m.down.zone);
      if (side && now && now !== side && m.down.count >= 1) out.tap = rng() < RISE[Math.min(me.downs, 4) - 1];
      side = now || side;
      return out;
    }
    if (m.phase !== 'fight') { queue = []; plan = null; blockFor = 0; gap = 0.8; side = 0; lastHp = me.hp; return out; }

    const weak = op.st < 15; // Gegner ist platt: weniger decken, mehr angreifen

    // Pro Tomate nur eine Entscheidung. Ein laufender Schlag bleibt ein Risiko.
    const c = m.chaos;
    if (c?.kind !== 'tomato') lastThrow = -1;
    else if (c.wave !== lastThrow && c.t > throws[c.wave] + FLIGHT - 0.34) {
      lastThrow = c.wave;
      if (rng() < L.defend + 0.2) { blockFor = 0.45; queue = []; }
    }

    // Auf Schläge reagieren
    const a = op.act;
    if (a !== seen) {
      seen = a;
      if (a?.type === 'punch') { repeat = a.name === lastName ? repeat + 1 : 0; lastName = a.name; }
      // Immer derselbe Schlag? Dann rechnet der Bot damit.
      const read = Math.max(0, repeat - 1);
      if (a?.type === 'punch' && distance(m) < PUNCHES[a.name].range + 0.15 && rng() < Math.min(0.94, L.defend + read * L.learn) * (weak ? 1 - L.press * 0.8 : 1)) {
        const r = rng();
        plan = { at: L.react * (0.85 + rng() * 0.4) / (1 + read * L.learn * 5), act: a, move: r > L.dodge ? 'block' : a.name === 'hook' ? 'back' : rng() < 0.5 ? 'left' : 'right' };
      }
    }
    if (plan) {
      if (plan.act !== a || a.done) plan = null;
      else if (a.t >= plan.at) { if (plan.move === 'block') { blockFor = Math.max(0.2, a.windup - a.t + 0.06); answer = rng() < L.punish; } else { out.dodge = plan.move; queue = []; } plan = null; }
    }

    // Nach mehreren Treffern Deckung hoch
    if (me.hp < lastHp - 0.5) { hits++; if (hits >= 2 && rng() < L.defend * (weak ? 1 - L.press * 0.8 : 1)) { blockFor = 0.5 + rng() * 0.5; queue = []; hits = 0; } }
    lastHp = me.hp;
    blockFor = Math.max(0, blockFor - dt);
    out.block = blockFor > 0;
    if (out.block || out.dodge) return out;

    tired = tired ? me.st < me.stMax * 0.65 : me.st < 18;

    // Nach einem Block zurückschlagen
    if (answer && !me.act && !tired) { answer = false; if (a?.type === 'punch' && a.done) queue = [rng() < 0.6 ? 'cross' : 'hook']; }

    // Lücken bestrafen
    if (!queue.length && !me.act && (me.counter > 0.1 || op.act?.type === 'broken') && gap > 0.05) {
      if (rng() < L.punish) queue = op.act?.type === 'broken' ? ['hook', 'cross'] : [rng() < 0.5 ? 'cross' : 'uppercut'];
      gap = 0;
    }
    if (!queue.length && !me.act) {
      gap -= dt;
      if (gap <= 0 && !tired) { queue = [...COMBOS[Math.floor(rng() * COMBOS.length)]]; gap = between(L.gap) * (weak ? 1 - L.press * 0.75 : 1); }
    }
    if (!me.act && me.charge >= 100 && m.specials && gap < .6 && distance(m) < PUNCHES.special.range - 0.1 && rng() < dt * (1.35 + L.press)) {
      out.special = true;
      queue = []; gap = between(L.gap);
    } else if (queue.length && !me.act && distance(m) < reachOf(queue[0]) - 0.04) {
      const p = queue.shift(); out.body = p.endsWith('*'); out.punch = p.replace('*', '');
      if (!PUNCHES[out.punch]) out.punch = null;
      else if (missing(me,'arm',PUNCHES[out.punch].hand==='L'?-1:1)) out.punch = me.injury.side<0?'cross':'jab';
    }
    return out;
  }
}
