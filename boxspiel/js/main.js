// Verbindet Regeln, Bot, Grafik, Ton, Steuerung und Anzeigen.
import { createMatch, step, skipBreak, riseMarker, totals, RULES, NO_INPUT } from './game.js';
import { createBot, LEVELS } from './bot.js';
import { createView } from './view.js';
import { startAudio, pauseAudio, setSound, soundFor } from './sound.js';

const $ = id => document.getElementById(id), DT = 1 / 60;
const view = createView($('c'));
const store = {
  get(k, d) { try { return localStorage.getItem('box-' + k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('box-' + k, v); } catch { /* Einstellung gilt dann nur bis zum Neuladen */ } },
};

let match = createMatch(), bot = null, mode = 'menu', hitstop = 0, acc = 0, last = 0, sayTimer = 0, endTimer = 0;
const held = new Set();
let queued = {}, aimLow = false;

/* ---------- Steuerung ---------- */
const KEYS = { KeyQ: 'hook', KeyE: 'uppercut', KeyJ: 'jab', KeyK: 'cross', KeyU: 'hook', KeyI: 'uppercut' };
const DODGES = { KeyA: 'left', KeyD: 'right', KeyS: 'back', ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'back' };
const aimsBody = () => aimLow || held.has('KeyF');
const punch = name => { queued.punch = name; queued.body = aimsBody(); };

addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pause(); else if (mode === 'pause') resume(); return; }
  if (mode !== 'play') return;
  if (e.code === 'Space' || e.code in DODGES) e.preventDefault();
  if (e.repeat) return;
  held.add(e.code);
  if (KEYS[e.code]) punch(KEYS[e.code]);
  if (DODGES[e.code]) queued.dodge = DODGES[e.code];
  if (e.code === 'Space') queued.tap = true;
});
addEventListener('keyup', e => held.delete(e.code));
$('c').addEventListener('mousedown', e => {
  if (mode !== 'play') return;
  if (e.button === 0) { punch('jab'); queued.tap = match.phase === 'down'; }
  if (e.button === 2) punch('cross');
});
addEventListener('contextmenu', e => { if (mode === 'play') e.preventDefault(); });
addEventListener('mousemove', e => { aimLow = e.clientY > innerHeight * 0.58; $('aim').dataset.seen = ''; $('aim').style.transform = `translate(${e.clientX}px, ${e.clientY}px)`; });
addEventListener('blur', () => { held.clear(); if (mode === 'play') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pause(); });

function readInput() {
  const input = { ...NO_INPUT, ...queued, block: held.has('Space') }; queued = {};
  return input;
}

/* ---------- Ablauf ---------- */
function show(next) {
  mode = next; document.body.dataset.mode = next;
  for (const p of ['menu', 'pause', 'end']) $(p).hidden = p !== next;
  if (next === 'play') document.activeElement?.blur(); else $(next).querySelector('.primary').focus({ preventScroll: true });
}
function start() {
  const level = document.querySelector('input[name=level]:checked').value, seed = Date.now() % 1e9;
  store.set('level', level); startAudio();
  match = createMatch({ tempo: [1, LEVELS[level].tempo], seed }); bot = createBot(level, seed + 1);
  $('foeName').textContent = `Gegner · ${LEVELS[level].label}`;
  queued = {}; held.clear(); hitstop = 0; acc = 0; endTimer = 0; show('play'); say('Runde 1', 1.6);
}
function pause() { pauseAudio(); show('pause'); }
function resume() { startAudio(); held.clear(); queued = {}; show('play'); }
function toMenu() { match = createMatch(); endTimer = 0; say('', 0); show('menu'); }

const restart = el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; };
function say(text, secs = 1, kind = '') { const el = $('say'); el.textContent = text; el.className = kind; restart(el); sayTimer = secs; }

function handle(e) {
  view.onEvent(e); soundFor(e);
  const mine = e.by === 0;
  switch (e.type) {
    case 'hit':
      if (!e.blocked) hitstop = Math.max(hitstop, Math.min(0.09, 0.015 + e.dmg * 0.008));
      if (!mine && !e.blocked) { $('flash').classList.add('go'); restart($('flash')); }
      if (e.broken) say(mine ? 'Deckung offen!' : 'Deckung gebrochen!', 0.9, mine ? 'good' : 'bad');
      else if (e.counter && !e.blocked) say(mine ? 'Konter!' : 'Gekontert!', 0.7, mine ? 'good' : 'bad');
      break;
    case 'miss': if (!mine && e.counterReady) say('Jetzt kontern!', 0.7, 'good'); break;
    case 'down': say(e.who === 0 ? 'Du bist unten!' : 'Niederschlag!', 1.2, e.who === 0 ? 'bad' : 'good'); break;
    case 'count': say(String(e.n), 0.9, 'count'); break;
    case 'up': say(e.who === 0 ? 'Weiter gehts!' : 'Gegner steht wieder!', 1.1, 'good'); break;
    case 'bell': say(e.start ? 'Box!' : 'Rundenende', e.start ? 0.7 : 1.4, e.start ? 'low' : ''); break;
    case 'intro': say(`Runde ${e.round}`, 1.6); break;
    case 'end': endTimer = e.how === 'points' ? 1.2 : 2.4; say({ ko: 'K. o.!', tko: 'Technischer K. o.!', points: 'Kampfende' }[e.how], 2.2); break;
  }
}

const cardTable = m => `<table><thead><tr><th scope="col">Runde</th><th scope="col">Du</th><th scope="col">Gegner</th></tr></thead><tbody>${m.cards.map((c, i) => `<tr><td>${i + 1}</td><td>${c[0]}</td><td>${c[1]}</td></tr>`).join('')}<tr class="sum"><td>Gesamt</td><td>${totals(m)[0]}</td><td>${totals(m)[1]}</td></tr></tbody></table>`;

function showEnd() {
  const { winner, how, round } = match.result, f = match.fighters[0];
  $('endTitle').textContent = winner < 0 ? 'Unentschieden' : winner === 0 ? 'Gewonnen!' : 'Verloren';
  $('endText').textContent = how === 'points' ? 'Entscheidung nach Punkten' : `${how === 'ko' ? 'K. o.' : 'Technischer K. o.'} in Runde ${round}`;
  $('endCards').innerHTML = how === 'points' ? cardTable(match) : '';
  $('endStats').textContent = `Deine Treffer: ${f.landed} von ${f.thrown} Schlägen`;
  show('end');
}

// Kurz warten, damit „Rundenende“ zu lesen ist und niemand die Pause aus Versehen überspringt
const breakReady = () => match.phase === 'break' && match.timer < RULES.breakTime - 1.5;

/* ---------- Anzeigen ---------- */
const lag = [100, 100];
function hud(dt) {
  match.fighters.forEach((f, i) => {
    lag[i] = f.hp > lag[i] ? f.hp : lag[i] + (f.hp - lag[i]) * (1 - Math.exp(-3 * dt));
    $('hp' + i).style.width = f.hp + '%'; $('lag' + i).style.width = lag[i] + '%';
    $('st' + i).style.width = f.st + '%'; $('max' + i).style.width = 100 - f.stMax + '%';
    $('st' + i).parentElement.classList.toggle('low', f.st < 25);
    $('downs' + i).textContent = '★'.repeat(f.downsRound);
  });
  const secs = Math.ceil(match.clock);
  $('clock').textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  $('round').textContent = `Runde ${match.round}/${RULES.rounds}`;

  const d = match.phase === 'down' && match.down.who === 0 ? match.down : null;
  $('rise').hidden = !d;
  if (d) {
    $('zone').style.left = (d.zone - d.width / 2) * 100 + '%'; $('zone').style.width = d.width * 100 + '%'; $('mark').style.left = riseMarker(d) * 100 + '%';
    $('dots').textContent = '●'.repeat(d.got) + '○'.repeat(d.need - d.got);
  }
  const onBreak = breakReady();
  if (onBreak && $('break').hidden) $('breakCards').innerHTML = cardTable(match);
  $('break').hidden = !onBreak || mode !== 'play';
  if (onBreak) $('breakTime').textContent = Math.ceil(match.timer);
  $('aim').dataset.low = aimsBody(); $('aimText').textContent = aimsBody() ? 'Körper' : 'Kopf';
  document.body.classList.toggle('counter', match.fighters[0].counter > 0);
  if (sayTimer > 0 && (sayTimer -= dt) <= 0) $('say').textContent = '';
}

function update(dt) {
  if (match.phase === 'end') { if (endTimer > 0 && (endTimer -= dt) <= 0) showEnd(); return; }
  if (hitstop > 0) { hitstop -= dt; return; }
  for (acc += dt; acc >= DT; acc -= DT) {
    if (queued.tap && breakReady()) skipBreak(match);
    for (const e of step(match, [readInput(), bot(match, 1, DT)], DT)) handle(e);
    if (hitstop > 0 || match.phase === 'end') { acc = 0; return; }
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = now;
  if (mode === 'pause') return;
  if (mode === 'play') { view.watchSpeed(dt); update(dt); }
  view.render(match, hitstop > 0 && mode === 'play' ? dt * 0.1 : dt); hud(dt);
}

/* ---------- Menü ---------- */
$('start').onclick = start; $('again').onclick = start; $('resume').onclick = resume; $('skip').onclick = () => skipBreak(match);
for (const b of document.querySelectorAll('.toMenu')) b.onclick = toMenu;
function toggle(id, def, apply) {
  let v = store.get(id, def) === '1';
  const set = () => { $(id).setAttribute('aria-pressed', v); $(id).querySelector('b').textContent = v ? 'an' : 'aus'; apply(v); };
  $(id).onclick = () => { v = !v; store.set(id, v ? '1' : '0'); set(); }; set();
}
toggle('sound', '1', setSound);
toggle('shake', matchMedia('(prefers-reduced-motion: reduce)').matches ? '0' : '1', v => { view.setShake(v); document.body.classList.toggle('calm', !v); });
const saved = [...document.querySelectorAll('input[name=level]')].find(i => i.value === store.get('level', 'leicht')); if (saved) saved.checked = true;

$('loading').hidden = true; show('menu');
requestAnimationFrame(t => { last = t; frame(t); });

// Zugriff für Tests in der Entwicklerkonsole
window.box = { get match() { return match; }, get mode() { return mode; }, view };
