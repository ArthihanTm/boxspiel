// Jeder bezahlte Dreh hat genau ein bereits gespeichertes Ergebnis.
// Die Walzen zeigen es nur an, auch wenn man schließt oder überspringt.
import { $, showDialog } from '../menu.js';
import { WEAPONS, RARITY, SORTED } from './weapons.js';
import { COST, draw, owns } from './collection.js';
import { slotSound } from './sounds.js';
import { slotEffects } from './slot-effects.js';

export function slotMachine({ view, state, spin, done }) {
  const dialog = $('slots'), fx = slotEffects($('slotFX'));
  const reels = [0, 1, 2].map(() => {
    const frame = document.createElement('div'), strip = document.createElement('div');
    frame.append(strip); $('reels').append(frame);
    return { frame, strip, last: draw() };
  });
  dialog.querySelectorAll('.bulbs').forEach((row, k) => {
    for (let i = 0; i < 13; i++) {
      const light = document.createElement('i');
      light.style.setProperty('--delay', ((k ? i : 12 - i) % 6) * -.13 + 's');
      row.append(light);
    }
  });
  let active = null, won = null, pending = null;
  const cell = i => {
    const c = document.createElement('div'), img = new Image();
    img.src = view.weapon(i); img.alt = '';
    c.style.setProperty('--r', RARITY[WEAPONS[i].rarity].color);
    c.append(img); return c;
  };

  function paint() {
    const s = state(), missing = s.money < COST;
    $('slotMoney').textContent = s.money;
    $('spin').disabled = !!active || missing;
    $('skipSpin').hidden = !active || active.calm;
    $('slotNote').textContent = missing && !active ? `Earn ${COST - s.money} more ${COST - s.money === 1 ? 'coin' : 'coins'} in battle to spin.` : '';
    if (active) return;
    $('odds').replaceChildren(...Object.entries(RARITY).map(([id, r]) => {
      const all = SORTED.filter(i => WEAPONS[i].rarity === id), li = document.createElement('li');
      li.style.setProperty('--r', r.color);
      for (const t of [r.name, r.odds + '%', `${all.filter(i => owns(s, i)).length} of ${all.length}`]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      return li;
    }));
  }

  function result(r) {
    won = r?.weapon ?? null;
    const w = r && WEAPONS[r.weapon], tier = w && RARITY[w.rarity];
    dialog.style.setProperty('--r', tier?.color ?? '#ffd45e');
    dialog.dataset.phase = active ? 'spin' : w ? 'reward' : 'ready';
    dialog.classList.toggle('fresh', !!r?.fresh);
    $('slotName').textContent = w ? w.name : active ? 'Rolling…' : 'Spin for a weapon';
    $('slotTier').textContent = w ? tier.name + (r.fresh ? ' · New unlock!' : ' · Already owned') : active ? '' : 'One weapon per spin. Duplicates possible.';
    $('machine').classList.toggle('mythic', w?.rarity === 'mythic');
    $('useWeapon').hidden = !r;
    if (w) $('slotPop').firstElementChild.src = view.weapon(r.weapon);
    paint();
  }

  function land(reel, i, turn) {
    if (active !== turn) return;
    reel.strip.replaceChildren(cell(turn.result.weapon));
    reel.last = turn.result.weapon;
    turn.animations[i].cancel();
    reel.frame.classList.add('landed');
    if (!turn.calm && !turn.skip && dialog.open) {
      slotSound('stop', i);
      fx.bounce(reel.frame, RARITY[WEAPONS[reel.last].rarity].color);
    }
  }

  function settle(turn) {
    clearInterval(turn.timer);
    if (turn !== active) return;
    active = null;
    result(turn.result);
    if (!dialog.open) { pending = turn.result; return; }
    const tier = WEAPONS[won].rarity;
    if (!turn.calm && !turn.skip) fx.celebrate($('machine'), RARITY[tier].color, turn.result.fresh);
    slotSound(turn.result.fresh ? tier : 'double');
    if (!$('slotOdds').open) $('useWeapon').focus({ preventScroll: true });
  }

  function startTurn() {
    if (active) return;
    const r = spin(); if (!r) return;
    const calm = document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const turn = active = { result: r, calm, animations: [], skip: false };
    fx.clear(); dialog.classList.toggle('quiet', calm); result(null);
    slotSound('pull');
    for (const [i, reel] of reels.entries()) {
      reel.frame.classList.remove('landed');
      const count = 15 + i * 7;
      // Die Streifen sind genau eine Fensterhöhe hoch. Prozentwerte bleiben
      // auch nach dem Drehen eines Telefons präzise auf der Gewinnlinie.
      const symbols = calm ? [r.weapon] : [reel.last, ...Array.from({ length: count - 1 }, () => draw()), r.weapon, draw()];
      reel.strip.replaceChildren(...symbols.map(cell));
      const y = n => `translate3d(0,${-100 * n}%,0)`;
      const motion = [
        { transform: y(0), easing: 'cubic-bezier(.45,0,.66,.76)' },
        { transform: y(count * .13), offset: .17, easing: 'linear' },
        { transform: y(count * .8), offset: .61, easing: 'cubic-bezier(.18,.6,.28,1)' },
        { transform: y(count + .075), offset: .94, easing: 'ease-out' },
        { transform: y(count) },
      ];
      const anim = reel.strip.animate(calm ? [{ opacity: .3 }, { opacity: 1 }] : motion,
        { duration: calm ? 170 : 1480 + i * 680, fill: 'forwards' });
      turn.animations.push(anim);
    }
    if (!calm) {
      fx.start($('machine'));
      let count = 0;
      turn.timer = setInterval(() => { if (dialog.open && !document.hidden) slotSound('tick', count++); }, 106);
    }
    Promise.all(turn.animations.map((a, i) => a.finished.then(() => land(reels[i], i, turn), () => {}))).then(() => settle(turn));
  }

  function finish() {
    if (!active) return;
    active.skip = true; dialog.classList.add('quiet'); fx.clear();
    for (const a of active.animations) if (a.playState === 'running') a.finish();
  }
  $('spin').onclick = startTurn;
  $('skipSpin').onclick = finish;
  $('slotInfo').onclick = () => showDialog('slotOdds');
  $('useWeapon').onclick = () => { if (!active && won !== null) done(won); };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    finish(); fx.clear();
    if ($('slotOdds').open) $('slotOdds').close();
  });
  return {
    open() {
      if (active) return;
      for (const r of reels) { r.frame.classList.remove('landed'); r.strip.replaceChildren(cell(r.last)); }
      dialog.classList.toggle('quiet', !!pending || document.body.classList.contains('calm'));
      result(pending); pending = null;
    },
  };
}
