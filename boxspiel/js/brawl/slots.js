// Der Waffenautomat: drei Walzen, die auf der gezogenen Waffe stehen bleiben.
import { $ } from '../menu.js';
import { WEAPONS, RARITY, SORTED } from './weapons.js';
import { COST, draw, owns } from './collection.js';
import { slotSound } from './sounds.js';

const CELLS = 26;

// state() liefert den Stand, spin() zieht und speichert, done(weapon) wählt die Waffe aus
export function slotMachine({ view, state, spin, done }) {
  const reels = [0, 1, 2].map(() => { const r = document.createElement('div'), s = document.createElement('div'); r.append(s); $('reels').append(r); return { strip: s, last: draw() }; });
  let busy = false, won = null, run = 0;

  const cell = i => {
    const c = document.createElement('div'), img = new Image();
    img.src = view.weapon(i); img.alt = ''; c.style.setProperty('--r', RARITY[WEAPONS[i].rarity].color); c.append(img); return c;
  };
  function paint() {
    const s = state();
    $('slotMoney').textContent = s.money;
    $('spin').disabled = busy || s.money < COST;
    $('slotNote').textContent = s.money < COST && !busy ? `You need ${COST - s.money} more coins. Earn them with kills and good placements.` : '';
    if (busy) return; // die Zahlen unten würden den Fund verraten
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
    $('slotResult').style.setProperty('--r', tier?.color ?? 'transparent');
    $('machine').classList.toggle('mythic', w?.rarity === 'mythic');
    $('slotName').textContent = w ? w.name : 'What’s inside?';
    $('slotTier').textContent = w ? `${tier.name}, ${r.fresh ? 'new in your collection!' : 'you already have it'}` : `One spin costs ${COST} coins.`;
    $('useWeapon').hidden = !r;
    $('machine').classList.toggle('won', !!r?.fresh);
  }
  async function turn() {
    if (busy) return;
    const r = spin(); if (!r) return;
    const id = ++run, calm = document.body.classList.contains('calm');
    busy = true; result(null); paint(); $('slotTier').textContent = 'The reels are spinning …';
    slotSound('pull');
    const spins = reels.map((reel, k) => {
      const list = [reel.last, ...Array.from({ length: CELLS - 2 }, () => draw()), r.weapon];
      reel.strip.replaceChildren(...list.map(cell)); reel.last = r.weapon;
      // Eine Zelle ist genau so hoch wie das Fenster
      const a = reel.strip.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-100 * (CELLS - 1) / CELLS}%)` }], { duration: calm ? 300 : 1300 + k * 750, easing: 'cubic-bezier(.15,.55,.25,1)', fill: 'forwards' });
      return a.finished.then(() => { reel.strip.replaceChildren(cell(r.weapon)); a.cancel(); if (id === run) slotSound('stop'); }).catch(() => {});
    });
    const tick = calm ? 0 : setInterval(() => slotSound('tick'), 95);
    await Promise.all(spins); clearInterval(tick);
    busy = false; result(r); paint();
    if ($('slots').open) { slotSound(r.fresh ? WEAPONS[r.weapon].rarity : 'double'); if (!$('spin').disabled) $('spin').focus(); else $('useWeapon').focus(); }
  }
  $('spin').onclick = turn;
  $('useWeapon').onclick = () => { if (won !== null) done(won); };
  return {
    open() { if (!busy) { for (const r of reels) r.strip.replaceChildren(cell(r.last)); result(null); } paint(); },
  };
}
