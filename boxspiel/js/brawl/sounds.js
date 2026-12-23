// Geräusche der Arena, alle im Browser erzeugt.
import { audio, burst, tone, cheer, bell } from '../sound.js';
import { WEAPONS } from './weapons.js';

// near: 0 (weit weg) bis 1 (direkt am Ohr)
export function brawlSound(e, near = 1, own = false) {
  if (!audio()) return;
  const n = .12 + near * .88, b = (f, d, v, t, q) => burst(f, d, Math.max(.002, v * n), t, q), o = (f, g, d, v, t, w) => tone(f, g, d, Math.max(.002, v * n), t, w);
  const id = WEAPONS[e.weapon]?.id;
  switch (e.type) {
    case 'entrance': if (!e.who) { bell(1); cheer(.4); } break;
    case 'count': tone(440, 430, .16, .2, 'square'); break;
    case 'start': tone(880, 870, .5, .22, 'square'); tone(1320, 1300, .5, .14, 'square'); cheer(.36); break;
    case 'attack':
      if (id === 'laser') { o(1700, 260, .2, .2, 'sawtooth'); o(850, 120, .22, .12, 'square'); }
      else if (id === 'duck') { o(520, 820, .09, .2, 'square'); o(780, 420, .12, .17, 'triangle', .08); }
      else if (id === 'bone') { b(1900, .1, .5); o(190, 45, .16, .45); }
      else if (id === 'pistol') { b(2400, .07, .42); o(260, 60, .1, .3); }
      else if (id === 'nailer') b(3200, .035, .22, 'bandpass', 2);
      else if (id === 'tesla') { b(4200, .14, .3, 'highpass'); o(90, 60, .18, .2, 'sawtooth'); }
      else if (id === 'guitar') for (const k of [1, 1.5, 2]) o(110 * k * (1 + Math.floor(Math.random() * 4) * .125), 108 * k, .3, .13, 'sawtooth');
      else if (id === 'bees') for (let i = 0; i < 3; i++) o(230 + i * 22, 260 + i * 30, .3, .07, 'sawtooth', i * .05);
      else if (id === 'gnome') { o(140, 60, .14, .35); o(700, 1200, .1, .1, 'square', .04); }
      else if (id === 'goose') { o(330, 520, .09, .2, 'sawtooth'); o(500, 300, .12, .16, 'sawtooth', .08); }
      else if (id === 'stapler') for (let i = 0; i < 3; i++) { b(3000, .03, .3, 'bandpass', 2); o(420, 180, .04, .16, 'square', i * .04); }
      else if (id === 'bowling') { b(260, .5, .3); o(90, 70, .5, .25); }
      else if (id === 'voodoo') { o(900, 300, .16, .14, 'triangle'); o(450, 140, .25, .12, 'sine', .04); }
      else if (id === 'plunger') { o(140, 420, .09, .25); b(700, .05, .2, 'bandpass', 3); }
      else if (id === 'baguette') { b(1500, .06, .25, 'bandpass', 2); o(260, 160, .07, .2, 'triangle'); }
      else if (id === 'jack') { o(300, 900, .12, .2, 'triangle'); o(900, 340, .16, .16, 'triangle', .12); }
      else if (id === 'snow') { b(500, .16, .4); o(180, 70, .14, .3); }
      else if (id === 'icecream') { o(1047, 1047, .09, .14, 'sine'); o(1319, 1319, .12, .12, 'sine', .08); b(600, .08, .2); }
      else if (id === 'blowgun') { b(2600, .12, .3, 'bandpass', 1.4); o(900, 1400, .06, .06, 'sine'); }
      else if (id === 'zombie') { b(700, .18, .25, 'bandpass', 1.2); o(110, 70, .25, .2, 'sawtooth'); }
      else if (id === 'mirror') { b(3400, .14, .18, 'bandpass', 3); o(1500, 2200, .14, .08, 'sine'); }
      else if (id === 'giraffe') { b(1500, .22, .75); o(240, 38, .3, .55); b(420, .5, .22, 'bandpass', .8); o(700, 1300, .08, .07, 'triangle', .02); }
      else if (id === 'pogo') { o(190, 520, .1, .16, 'triangle'); b(1200, .08, .14, 'bandpass', 1.5); }
      else if (id === 'cement') { b(420, .2, .45); o(160, 60, .2, .3); b(1100, .1, .2, 'bandpass', 2); }
      else if (id === 'washer') { o(420, 760, .08, .16, 'triangle'); b(1500, .07, .24, 'bandpass', 1.6); }
      else if (id === 'bungee') { b(2600, .1, .3, 'bandpass', 2.5); o(260, 900, .13, .14, 'triangle'); }
      else if (id === 'paint') { b(1100, .16, .3, 'bandpass', 1.4); o(320, 190, .1, .1, 'triangle'); }
      else if (id === 'plane') { b(2400, .35, .28, 'bandpass', .8); o(500, 900, .2, .07, 'sine'); }
      else if (id === 'remote') { o(1900, 1500, .05, .14, 'square'); b(5200, .07, .16, 'highpass'); }
      else if (id === 'cuckoo') { b(900, .13, .26, 'bandpass', 1.3); o(220, 110, .1, .2, 'triangle'); }
      else if (id === 'pan') { b(900, .12, .2, 'bandpass', 1.1); }
      else if (id !== 'saw' && id !== 'mower' && id !== 'flame') b(id === 'hammer' || id === 'moon' ? 420 : id === 'axe' ? 750 : 1600, .19, .22, 'bandpass', 1.1);
      break;
    case 'ability': if (id === 'goose') for (const t of [0, .24]) { o(300, 560, .12, .4, 'sawtooth', t); o(540, 280, .16, .35, 'sawtooth', .1 + t); } o(240, 720, .2, .2, 'triangle'); b(1300, .25, .2, 'bandpass'); if (id === 'bone') { b(1500, .25, .7); o(150, 35, .3, .6); } break;
    case 'ult': [196, 262, 392, 523].forEach((f, i) => o(f, f * 1.02, .4, .2, 'sawtooth', i * .07)); b(600, .6, .35); cheer(.3); break;
    case 'whizz': b(3600, .09, .3, 'bandpass', 5); o(2400, 900, .1, .07, 'sine'); break;
    case 'regrow': o(260, 920, .28, .2, 'sine'); for (let i = 0; i < 3; i++) o(520 + i * 180, 760 + i * 200, .08, .12, 'triangle', .1 + i * .07); break;
    case 'glide': b(900, .32, own ? .3 : .2, 'bandpass', .7); if (own) o(320, 520, .16, .06, 'sine'); break;
    case 'puff': o(130, 420, .22, .3, 'triangle'); b(480, .22, .25, 'bandpass', 1.4); break;
    case 'sting': for (let i = 0; i < 3; i++) o(1500 + i * 260, 700, .05, .1, 'square', i * .025); break;
    case 'steal': if (own) { o(700, 1250, .08, .14, 'triangle'); o(980, 1600, .07, .1, 'triangle', .06); } break;
    case 'dodge': b(800, .2, .12, 'bandpass', 1); break;
    case 'jump': if (own) o(210, 380, .11, .08, 'triangle'); break;
    case 'land': b(300, .1, .16); break;
    case 'bounce': o(150, 620, .28, .12, 'triangle'); break;
    case 'hit': { // nass und knochig
      const p = Math.min(1.3, e.dmg / 45);
      if (e.dmg < 13) { b(1000 + Math.random() * 900, .05, .16, 'bandpass', 2); break; }
      b(2100, .08 + p * .06, .28 + p * .28); o(150 - p * 40, 45, .13 + p * .1, .4 + p * .3); b(520, .16, .25 * p + .1, 'bandpass', 3);
      if (id === 'pan') for (const k of [1, 2.7]) o(620 * k, 600 * k, .5, .12 / k, 'triangle');
      if (own) o(980, 900, .05, .07, 'square');
      break;
    }
    case 'block': o(1900, 1500, .18, .2, 'square'); b(3600, .08, .3, 'highpass'); break;
    case 'stab': o(1300, 500, .08, .14, 'triangle'); b(1600, .06, .16, 'bandpass', 3); break;
    case 'blink': o(900, 120, .25, .2, 'triangle'); b(2600, .2, .14, 'highpass'); break;
    case 'snack': b(1700, .1, .4, 'bandpass', 2); for (const t of [.12, .25]) o(420, 140, .06, .22, 'square', t); break;
    case 'venom': if (own) o(300 + e.n * 70, 180, .09, .1, 'sine'); break;
    case 'stomp': o(150, 900, .22, .34, 'triangle'); o(90, 40, .16, .5); b(700, .12, .4); break;
    case 'boing': o(170, 640, .2, .13, 'triangle'); break;
    case 'clink': o(1400 + e.n * 140, 1380 + e.n * 140, .12, .13, 'triangle'); o(2300 + e.n * 160, 2300 + e.n * 160, .1, .06, 'sine', .03); if (e.n === 6) o(880, 1760, .25, .12, 'triangle', .06); break;
    case 'cash': b(2600, .08, .2, 'highpass'); for (const [t, f] of [[0, 1319], [.09, 1760]]) o(f, f, .3, .16, 'triangle', t); break;
    case 'coins': b(3000, .3, .4, 'bandpass', 1.2); for (let i = 0; i < 9; i++) o(1500 + Math.random() * 1500, 1400, .1, .12, 'triangle', i * .035); break;
    case 'paid': [784, 988, 1319].forEach((f, i) => o(f, f, .22, .14, 'triangle', i * .07)); break;
    case 'tick': o(e.high ? 1900 : 1450, 1200, .035, e.loud ? .3 : .13, 'square'); b(3400, .025, e.loud ? .3 : .14, 'bandpass', 3); break;
    case 'beat': o(1320, 1320, .16, .2, 'triangle'); o(1980, 1980, .12, .1, 'sine', .02); break;
    case 'ring': for (let i = 0; i < 12; i++) o(i % 2 ? 1760 : 2093, 1760, .06, .32, 'square', i * .055); for (const t of [0, .4]) { o(784, 780, .16, .22, 'triangle', t); o(622, 618, .22, .22, 'triangle', t + .17); } break;
    case 'rung': o(1568, 1500, .4, .2, 'triangle'); break;
    case 'rewind': for (let i = 0; i < 7; i++) o(500 + i * 130, 620 + i * 130, .05, .13, 'square', i * .045); b(1800, .35, .2, 'bandpass', 2); break;
    case 'crack': b(4200, .05, .5, 'highpass'); o(1500, 300, .06, .2, 'square'); break;
    case 'snapback': o(140, 900, .22, .24, 'triangle'); b(900, .2, .24, 'bandpass', 2); break;
    case 'slam': b(500, .14, .5); o(180, 60, .14, .35); break;
    case 'flip': b(5200, .28, .4, 'highpass'); for (const t of [0, .06, .12]) o(1200 - t * 4000, 300, .05, .15, 'square', t); break;
    case 'masks': b(1300, .5, .4, 'bandpass', .8); o(300, 700, .4, .14, 'triangle'); break;
    case 'fade': if (own) o(900, 300, .35, .1, 'sine'); break;
    case 'reveal': if (own) o(300, 700, .15, .1, 'sine'); break;
    case 'sockup': if (own) o(560, 840, .08, .12, 'triangle'); break;
    case 'wall': b(300, .45, .7); o(90, 45, .4, .45); break;
    case 'rubble': b(500, .5, .6, 'bandpass', .7); for (let i = 0; i < 5; i++) o(170 - i * 18, 60, .09, .2, 'triangle', i * .06); break;
    case 'relaunch': b(2200, .3, .26, 'bandpass', .9); break;
    case 'dropped': o(900, 200, .5, .14, 'triangle'); break;
    case 'shake': if (own) o(300 + e.n * 60, 200, .07, .14, 'triangle'); break;
    case 'loose': o(400, 1000, .16, .18, 'triangle'); break;
    case 'fizzle': if (own) o(210, 150, .12, .12, 'square'); break;
    case 'evade': b(1800, .12, .16, 'bandpass', 1); break;
    case 'rise': o(70, 130, .6, .4, 'sawtooth'); b(300, .5, .3); break;
    case 'reap': b(1100, .4, .5, 'bandpass', .7); o(500, 90, .4, .25, 'sawtooth'); break;
    case 'bite': b(500, .25, .6, 'bandpass', 1.5); o(220, 60, .2, .4); break;
    case 'perk':
      if (['candy', 'parts', 'meat'].includes(e.id)) { o(520, 780, .1, .16, 'triangle'); o(780, 1180, .14, .14, 'triangle', .08); }
      else if (e.id === 'nine' || e.id === 'final') [392, 523, 784].forEach((f, i) => o(f, f * 1.04, .3, .2, 'sawtooth', i * .08));
      else if (e.id === 'headless') { b(700, .3, .5, 'bandpass', 2); o(700, 180, .5, .22, 'sawtooth'); cheer(.3); }
      else if (e.id === 'potato') for (const t of [0, .12]) o(1250, 1250, .06, .16, 'square', t);
      else if (e.id === 'chicken') for (let i = 0; i < 4; i++) o(620 + i * 60, 420, .07, .16, 'square', i * .09);
      else if (e.id === 'rope') { o(600, 140, .25, .2, 'triangle'); b(400, .15, .3); }
      else if (e.id === 'sauce') b(2200, .25, .25, 'bandpass', .8);
      else if (e.id === 'crowd') cheer(.5);
      break;
    case 'mend': b(3000, .12, .26, 'bandpass', 2); o(400, 900, .4, .14, 'triangle'); break;
    case 'curse': if (own) o({ blind: 160, root: 300, fear: 700, dizzy: 420, float: 260 }[e.kind] ?? 500, e.kind === 'float' ? 900 : 120, .3, .16, 'triangle'); if (e.kind === 'frozen') { b(4200, .25, .3, 'highpass'); o(1800, 2600, .2, .12, 'sine'); } if (e.kind === 'launch') o(200, 1400, .6, .25, 'triangle'); break;
    case 'arc': b(4600, .1, .3, 'highpass'); break;
    case 'sever': o(700, 90, .16, .24, 'sawtooth'); b(700, .3, .5, 'bandpass', 2.5); for (let i = 0; i < 4; i++) o(260 - i * 35, 70, .09, .15, 'sine', .08 + i * .05); cheer(.2); break;
    case 'kill': b(900, .4, .7, 'bandpass', .8); o(120, 28, .5, .8); for (let i = 0; i < 7; i++) o(160 + Math.random() * 240, 50, .1, .16, 'sine', .05 + i * .045); cheer(.28); if (own) [523, 659, 880].forEach((f, i) => tone(f, f, .16, .12, 'triangle', i * .06)); break;
    case 'boom': if (e.kind === 'paper' || e.kind === 'plane') { b(1900, .16, .35, 'bandpass', 1); if (e.kind === 'plane') { b(700, .3, .7); o(120, 40, .3, .5); } break; } if (e.kind === 'box') { [392, 523, 659].forEach((f, i) => o(f, f * 1.5, .12, .2, 'square', i * .05)); b(700, .2, .4); break; } if (e.kind === 'baguette') { b(900, .1, .35, 'bandpass', 2); o(160, 60, .12, .3); break; } b(e.kind === 'wave' ? 500 : 900, e.r > 4 ? .9 : .5, .8); o(100, 24, e.r > 4 ? .9 : .5, .85); if (e.kind === 'bolt') b(4200, .2, .6, 'highpass'); if (e.kind === 'duck') { o(440, 900, .12, .3, 'square'); o(800, 300, .2, .3, 'triangle', .1); } break;
    case 'supply': [330, 415, 494, 659].forEach((f, i) => tone(f, f, .22, .16, 'square', i * .13)); burst(300, 1.6, .16); break;
    case 'thud': b(260, .5, .9); o(110, 28, .5, .8); break;
    case 'crate': [392, 523, 659, 784].forEach((f, i) => o(f, f * 1.2, .14, .2, 'square', i * .06)); b(900, .25, .5); break;
    case 'chest': o(260, 520, .16, .2, 'triangle'); b(700, .12, .3); break;
    case 'loot': if (own) o(520, 880, .1, .14, 'triangle'); break;
    case 'sip': for (const t of [0, .28, .56]) o(300, 190, .11, .2, 'sine', t); break;
    case 'healed': o(440, 880, .25, .18, 'triangle'); o(660, 1320, .25, .1, 'triangle', .08); break;
    case 'squeak': o(680, 1050, .06, .1, 'square'); break;
    case 'spawn': o(160, 640, .24, .15, 'triangle'); break;
    case 'taunt': for (let i = 0; i < 3; i++) o([522, 175, 255, 327, 610, 740, 430, 215][e.skin] * (1 + i * .33), 180, .15, .15, 'triangle', i * .13); cheer(.15); break;
    case 'warning': for (let i = 0; i < 4; i++) tone(i % 2 ? 480 : 620, i % 2 ? 470 : 610, .26, .14, 'square', i * .3); break;
    case 'event': tone(70, 180, .8, .4, 'sawtooth'); burst(500, .9, .4); cheer(.25); break;
    case 'swap': if (own) tone(300, 900, .14, .16, 'triangle'); break;
    case 'crown': tone(660, 1320, .3, .16, 'triangle'); break;
    case 'hurry': case 'overtime': bell(2); break;
    case 'end': bell(3); cheer(.4); break;
  }
}

// Waffenautomat. Je seltener der Fund, desto länger die Fanfare.
export function slotSound(kind, step = 0) {
  if (!audio()) return;
  if (kind === 'tick') {
    const note = [392, 494, 587, 659][step % 4] * (1 + step * .021);
    tone(note * 1.5, note, .054, .067, 'triangle');
  } else if (kind === 'pull') {
    burst(500, .2, .25); tone(145, 460, .28, .12, 'triangle');
    [330, 494, 660].forEach((f, i) => tone(f, f * 1.035, .14, .1, 'sine', .062 * i));
  } else if (kind === 'stop') {
    const bell = [524, 659, 784][step];
    burst(1200, .06, .24); tone(285, 93, .12, .27, 'triangle');
    tone(bell, bell, .27, .17, 'sine'); tone(bell * 2, bell * 2, .16, .07, 'sine');
  }
  else if (kind === 'double') [330, 262].forEach((f, i) => tone(f, f * .98, .2, .14, 'triangle', i * .13));
  else {
    const n = 3 + ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].indexOf(kind);
    [523, 659, 784, 1047, 1319, 1568, 2093, 2637].slice(0, n).forEach((f, i) => tone(f, f * 1.01, .3, .16, 'triangle', i * .08));
    if (n > 5) cheer(.35);
  }
}

// Motor, Flamme und Strahl laufen, solange jemand in der Nähe sie benutzt.
const loops = {};
export function engines(levels) {
  const a = audio();
  if (!a) return;
  const { ctx, master, noise } = a, t = ctx.currentTime;
  if (!loops.ready) {
    loops.ready = true;
    const gain = k => { const g = loops[k] = ctx.createGain(); g.gain.value = 0; g.connect(master); return g; };
    const motor = ctx.createBiquadFilter(); motor.type = 'lowpass'; motor.frequency.value = 1250; motor.connect(gain('saw'));
    loops.osc = [82, 83.5, 164].map(f => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(motor); o.start(); return [o, f]; });
    for (const [k, f, q] of [['flame', 720, .4], ['wind', 420, 1.4]]) { const s = ctx.createBufferSource(), l = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; l.type = 'bandpass'; l.frequency.value = f; l.Q.value = q; s.connect(l).connect(gain(k)); s.start(); }
    for (const f of [440, 443, 882]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; o.connect(loops.beam ?? gain('beam')); o.start(); }
  }
  for (const [k, max] of [['saw', .17], ['flame', .45], ['beam', .05], ['wind', .3]]) loops[k].gain.setTargetAtTime((levels[k] ?? 0) * max, t, .05);
  for (const [o, f] of loops.osc) o.frequency.setTargetAtTime(f * (1 + (levels.rev ?? 0) * .9), t, .06);
}
