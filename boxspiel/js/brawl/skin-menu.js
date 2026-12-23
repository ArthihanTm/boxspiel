// Skins an der Waffenkarte und die Wahl der Startwaffe für Battle Royale.
import { $, showDialog, tileKeys } from '../menu.js';
import { WEAPONS, RARITY, SORTED } from './weapons.js';
import { SKINS, skinIndex, skinsFor, coatOf } from './economy.js';
import { owns } from './collection.js';
import { canStart } from '../royale/arms.js';

export function skinMenu({ view, state, sound, changed, shop }) {
  let weapon = 0;
  function paint() {
    const [s] = skinsFor(weapon), n = skinIndex(s.id), has = state.skins.includes(s.id), on = coatOf(state.coats, weapon) === n;
    $('skinTitle').textContent = s.name; $('skinFor').textContent = `Skin for ${WEAPONS[weapon].name}. It only changes the look.`;
    $('skinBefore').src = view.weapon(weapon); $('skinAfter').src = view.skin(n);
    $('skinBox').querySelectorAll('figure').forEach((f, i) => f.classList.toggle('on', on === !!i));
    $('skinPut').hidden = !has; $('skinPut').textContent = on ? 'Take it off' : 'Use this skin'; $('skinPut').disabled = has && !owns(state, weapon); $('skinShop').hidden = has;
    $('skinText').textContent = has ? owns(state, weapon) ? '' : `You need the ${WEAPONS[weapon].name} first.` : `Three skins are in the weekly shop at a time. This one costs ${s.price} gems when it’s there.`;
  }
  $('skinPut').onclick = () => { const n = skinIndex(skinsFor(weapon)[0].id), on = coatOf(state.coats, weapon) === n; state.coats = state.coats.filter(c => SKINS[c].weapon !== WEAPONS[weapon].id); if (!on) state.coats.push(n); sound('select'); changed(); paint(); };
  $('skinShop').onclick = () => { $('skinBox').close(); shop(); };
  const grid = $('startGrid'), stop = tileKeys(grid), tiles = SORTED.filter(canStart).map(i => {
    const b = document.createElement('button'), img = new Image(), w = WEAPONS[i]; b.type = 'button'; img.alt = ''; img.src = view.weapon(i); b.append(img); b.title = w.name; b.style.setProperty('--r', RARITY[w.rarity].color); b.setAttribute('aria-label', w.name);
    b.onclick = () => { state.start = i; sound('select'); changed(); start(); }; grid.append(b); return { i, b, img };
  });
  // Nur eigene Waffen bis Rare stehen zur Wahl
  function start() {
    for (const { i, b, img } of tiles) { b.hidden = !owns(state, i); b.setAttribute('aria-pressed', i === state.start); const src = view.weapon(i, state.coats); if (img.getAttribute('src') !== src) img.src = src; }
    stop(tiles.find(t => t.i === state.start)?.b); $('startName').textContent = WEAPONS[state.start].name;
  }
  return {
    start,
    show(w, local) { const b = $('skinSlot'), list = local ? [] : skinsFor(w); b.hidden = !list.length; if (b.hidden) return; const on = coatOf(state.coats, w) >= 0; b.classList.toggle('on', on); b.setAttribute('aria-label', `Skin for ${WEAPONS[w].name}${on ? ', on' : ''}`); b.onclick = () => { weapon = w; paint(); showDialog('skinBox'); }; },
  };
}
