// Ein Gehäuse, zwei Automaten: Waffen und Perks. Jeder bezahlte Dreh hat genau ein bereits gespeichertes Ergebnis.
// Die Walzen zeigen es nur an, auch wenn man schließt oder überspringt.
import { $, showDialog } from '../menu.js';
import { WEAPONS, RARITY, SORTED } from './weapons.js';
import { COST, draw, owns, perkLevel } from './collection.js';
import { PERKS, PERK_COST, REFUND, LEVELS, drawPerk, perkText } from './perks.js';
import { slotSound } from './sounds.js';
import { slotEffects } from './slot-effects.js';

export function slotMachine({ view, state, spin, done }) {
  const KINDS = {
    weapon: { cost: COST, name: 'Weapon', draw, list: SORTED, item: i => WEAPONS[i], image: i => view.weapon(i), has: owns, idle: 'Spin for a weapon', once: 'One weapon per spin. Duplicates possible.', use: 'Equip',
      news: r => r.fresh ? 'New unlock!' : 'Already owned', rules: 'Each spin gives you one weapon. Every weapon in the same tier has an equal chance to drop. You can get duplicates.' },
    perk: { cost: PERK_COST, name: 'Perk', draw: drawPerk, list: [...PERKS.keys()], item: i => PERKS[i], image: view.perk, has: perkLevel, idle: 'Spin for a perk', once: 'One perk per spin. Duplicates make it stronger.', use: 'Use perk',
      news: r => r.refund ? `Max level · +${r.refund} coins` : r.fresh ? 'New perk!' : `Now level ${r.level}`, rules: `Each spin gives you one perk. Every perk in the same tier has an equal chance to drop. Duplicates raise its level up to ${LEVELS}. After that you get ${REFUND} coins back.` },
  };
  let kind = KINDS.weapon;
  const dialog = $('slots'), fx = slotEffects($('slotFX'));
  const reels = [0, 1, 2].map(() => {
    const frame = document.createElement('div'), strip = document.createElement('div');
    frame.append(strip); $('reels').append(frame);
    return { frame, strip, last: kind.draw() };
  });
  dialog.querySelectorAll('.bulbs').forEach((row, k) => {
    for (let i = 0; i < 13; i++) {
      const light = document.createElement('i');
      light.style.setProperty('--delay', ((k ? i : 12 - i) % 6) * -.13 + 's');
      row.append(light);
    }
  });
  let active = null, won = null, pending = null, asking = false; // asking: der Server zieht gerade
  const tabs = [...dialog.querySelectorAll('[data-kind]')], good = r => r.fresh || r.level > 1 && !r.refund;
  const cell = i => {
    const c = document.createElement('div'), img = new Image();
    img.src = kind.image(i); img.alt = '';
    c.style.setProperty('--r', RARITY[kind.item(i).rarity].color);
    c.append(img); return c;
  };

  function paint() {
    const s = state(), missing = s.money < kind.cost;
    $('slotMoney').textContent = s.money;
    $('spin').disabled = !!active || asking || missing;
    $('skipSpin').hidden = !active || active.calm;
    const short = kind.cost - s.money;
    $('slotNote').textContent = active ? '' : won !== null && kind === KINDS.perk ? perkText(won, perkLevel(s, won) || 1) : missing ? `Earn ${short} more ${short === 1 ? 'coin' : 'coins'} in battle to spin.` : '';
    for (const b of tabs) { b.disabled = !!active || asking; b.setAttribute('aria-pressed', KINDS[b.dataset.kind] === kind); }
    if (active) return;
    $('odds').replaceChildren(...Object.entries(RARITY).map(([id, r]) => {
      const all = kind.list.filter(i => kind.item(i).rarity === id), li = document.createElement('li');
      li.style.setProperty('--r', r.color);
      for (const t of [r.name, r.odds + '%', `${all.filter(i => kind.has(s, i)).length} of ${all.length}`]) li.append(Object.assign(document.createElement('span'), { textContent: t }));
      return li;
    }));
  }

  function result(r) {
    won = r?.index ?? null;
    const w = r && kind.item(r.index), tier = w && RARITY[w.rarity];
    dialog.style.setProperty('--r', tier?.color ?? '#ffd45e');
    dialog.dataset.phase = active ? 'spin' : w ? 'reward' : 'ready';
    dialog.classList.toggle('fresh', !!r && good(r));
    $('slotName').textContent = w ? w.name : active ? 'Rolling…' : kind.idle;
    $('slotTier').textContent = w ? `${tier.name} · ${kind.news(r)}` : active ? '' : kind.once;
    $('machine').classList.toggle('mythic', w?.rarity === 'mythic');
    $('useWeapon').hidden = !r; $('useText').textContent = kind.use;
    if (w) $('slotPop').firstElementChild.src = kind.image(r.index);
    paint();
  }

  function land(reel, i, turn) {
    if (active !== turn) return;
    reel.strip.replaceChildren(cell(turn.result.index));
    reel.last = turn.result.index;
    turn.animations[i].cancel();
    reel.frame.classList.add('landed');
    if (!turn.calm && !turn.skip && dialog.open) {
      slotSound('stop', i);
      fx.bounce(reel.frame, RARITY[kind.item(reel.last).rarity].color);
    }
  }

  function settle(turn) {
    clearInterval(turn.timer);
    if (turn !== active) return;
    active = null;
    result(turn.result);
    if (!dialog.open) { pending = turn.result; return; }
    const tier = kind.item(won).rarity;
    if (!turn.calm && !turn.skip) fx.celebrate($('machine'), RARITY[tier].color, good(turn.result));
    slotSound(good(turn.result) ? tier : 'double');
    if (!$('slotOdds').open) $('useWeapon').focus({ preventScroll: true });
  }

  async function startTurn() {
    if (active || asking) return;
    asking = true; paint();
    const r = await spin(kind === KINDS.perk ? 'perk' : 'weapon').catch(() => null); asking = false;
    if (!r || !dialog.open) { result(null); if (r) pending = r; else if (dialog.open) $('slotNote').textContent ||= 'The slot machine can’t reach the server. You paid nothing.'; return; }
    const calm = document.body.classList.contains('calm') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const turn = active = { result: r, calm, animations: [], skip: false };
    fx.clear(); dialog.classList.toggle('quiet', calm); result(null);
    slotSound('pull');
    for (const [i, reel] of reels.entries()) {
      reel.frame.classList.remove('landed');
      const count = 15 + i * 7;
      // Die Streifen sind genau eine Fensterhöhe hoch. Prozentwerte bleiben
      // auch nach dem Drehen eines Telefons präzise auf der Gewinnlinie.
      const symbols = calm ? [r.index] : [reel.last, ...Array.from({ length: count - 1 }, () => kind.draw()), r.index, kind.draw()];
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
  // Anderer Automat: Walzen, Preis und Texte wechseln
  function turnTo(name) {
    if (active || asking) return;
    kind = KINDS[name]; pending = null; dialog.dataset.kind = name;
    $('slotsWord').textContent = kind.name; $('price').textContent = kind.cost; $('spin').setAttribute('aria-label', `Spin for ${kind.cost} coins`); $('oddsText').textContent = kind.rules;
    for (const r of reels) { r.last = kind.draw(); r.frame.classList.remove('landed'); r.strip.replaceChildren(cell(r.last)); }
    result(null);
  }
  for (const b of tabs) b.onclick = () => turnTo(b.dataset.kind);
  $('spin').onclick = startTurn;
  $('skipSpin').onclick = finish;
  $('slotInfo').onclick = () => showDialog('slotOdds');
  $('useWeapon').onclick = () => { if (!active && won !== null) done(dialog.dataset.kind, won); };
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    finish(); fx.clear();
    if ($('slotOdds').open) $('slotOdds').close();
  });
  return {
    refresh() { if (!active) paint(); },
    open(name) {
      if (active || asking) return;
      if (!dialog.dataset.kind || name && name !== dialog.dataset.kind) turnTo(name ?? 'weapon');
      for (const r of reels) { r.frame.classList.remove('landed'); r.strip.replaceChildren(cell(r.last)); }
      dialog.classList.toggle('quiet', !!pending || document.body.classList.contains('calm'));
      result(pending); pending = null;
    },
  };
}
