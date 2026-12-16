// Aufruf: node tools/strategies.js  -> Siegquote einfacher Spielweisen gegen den Bot
import { createMatch, step, skipBreak, gap, NO_INPUT, riseMarker, makeRng } from '../js/game.js';
import { createBot, LEVELS } from '../js/bot.js';
const DT = 1 / 60, N = 100;
const spam = (...list) => () => { let i = 0; return (m, me) => me.act ? {} : { punch: list[i++ % list.length] }; };
const styles = {
  'nur Jab': spam('jab'), 'nur Cross': spam('cross'), 'nur Haken': spam('hook'), 'nur Uppercut': spam('uppercut'), 'Jab-Cross-Haken': spam('jab', 'cross', 'hook'),
  'nur Block': () => () => ({ block: true }),
  // reagiert nach 0,28 s: weicht starken Schlägen aus und kontert
  'ausweichen + kontern': () => { const rng = makeRng(3); let seen = null, ok = false; return (m, me, op) => {
    const a = op.act; if (a !== seen) { seen = a; ok = rng() < 0.75; }
    if (me.counter > 0 && !me.act) return { punch: 'cross' };
    if (ok && a?.type === 'punch' && !a.done && a.t > 0.28) { ok = false; return { dodge: a.name === 'hook' ? 'back' : 'left' }; }
    if (!me.act && me.st > 50 && rng() < 0.012) return { punch: 'jab' };
    return { block: !me.act && m.tick % 200 < 60 };
  }; },
};
for (const [name, make] of Object.entries(styles)) {
  const out = [];
  for (const level of Object.keys(LEVELS)) {
    let win = 0;
    for (let s = 1; s <= N; s++) {
      const m = createMatch({ seed: s, tempo: [1, LEVELS[level].tempo] }), bot = createBot(level, s), play = make();
      while (m.phase !== 'end') {
        const [me, op] = m.fighters, d = m.down;
        const mine = m.phase === 'fight' ? play(m, me, op) : d?.who === 0 && d.count > 0 && Math.abs(riseMarker(d) - d.zone) < 0.02 && m.tick % 3 === 0 ? { tap: true } : {};
        const move = [0, gap(m) > 1.8 ? 1 : 0]; // nachrücken, bis der Schlag reicht
        step(m, [{ ...NO_INPUT, move, ...mine }, bot(m, 1, DT)], DT); skipBreak(m);
      }
      if (m.result.winner === 0) win++;
    }
    out.push(`${level} ${String(win).padStart(3)}%`);
  }
  console.log(name.padEnd(22), out.join('   '));
}
