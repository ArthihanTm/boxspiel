// Eine Belohnung oder ein Angebot fürs Menü: Name, Art, Bild und die Ansicht zum Antippen.
// what: { coins | gems | weapon | perk | fighter | skin }, true steht für etwas Zufälliges.
import { BOXERS } from '../roster.js';
import { WEAPONS, RARITY, indexOf } from './weapons.js';
import { PERKS, perkIndex, perkText } from './perks.js';
import { FIGHTERS, bars } from './fighters.js';
import { SKINS, fighterOf, skinIndex } from './economy.js';

export const icon = id => `<svg aria-hidden="true"><use href="assets/icons.svg#${id}"/></svg>`;
export const number = n => n.toLocaleString('en-US');
export const plural = (n, one) => `${number(n)} ${one}${n === 1 ? '' : 's'}`;
export const until = iso => { const m = Math.max(1, Math.ceil((new Date(iso) - Date.now()) / 60000)), h = Math.floor(m / 60); return h >= 48 ? `${Math.floor(h / 24)} days` : h ? `${h} h ${m % 60} min` : `${m} min`; };

export function goods({ view, state, inspect, tryOut }) {
  function describe(o) {
    if (o.coins && !o.weapon && !o.perk && !o.fighter && !o.skin) return { name: plural(o.coins, 'coin'), kind: 'Coins', icon: 'coin', color: '#ffc93d' };
    if (o.gems) return { name: plural(o.gems, 'gem'), kind: 'Gems', icon: 'gem', color: '#6fd3ff' };
    if (o.weapon === true) return { name: 'Random weapon', kind: 'Weapon', icon: 'gift', color: '#ff9ccb' };
    if (o.perk === true) return { name: 'Random perk', kind: 'Perk', icon: 'gift', color: '#b98bff' };
    if (o.weapon) {
      const i = indexOf(o.weapon), w = WEAPONS[i], tier = RARITY[w.rarity];
      return { name: w.name, kind: tier.name + ' weapon', image: view.weapon(i), color: tier.color, open: () => inspect(w.name, view.weapon(i), tier.name, tier.color, w.tag, [[(w.abi.passive ? 'Passive' : 'Ability') + ' · ' + w.abi.name, w.abi.text], ['Ultimate · ' + w.ult.name, w.ult.text]], () => tryOut(i)) };
    }
    if (o.perk) {
      const p = perkIndex(o.perk), perk = PERKS[p], tier = RARITY[perk.rarity], level = state.perks[o.perk] ?? 0;
      return { name: perk.name, kind: tier.name + ' perk', image: view.perk(p), color: tier.color, note: level ? `You have level ${level}` : '', open: () => inspect(perk.name, view.perk(p), tier.name + ' perk', tier.color, 'Goes on any weapon you own.', [1, 2, 3].map(n => ['Level ' + n, perkText(p, n) + '.'])) };
    }
    if (o.fighter) {
      const i = fighterOf(o.fighter), b = BOXERS[i], f = FIGHTERS[i];
      return { name: b.name, kind: 'Fighter', image: view.face(i), color: b.color, open: () => inspect(b.name, view.face(i), f.kind, b.color, f.trait, bars(i).map(([name, , v]) => { const d = Math.round((v - 1) * 100); return [name, d ? (d > 0 ? '+' : '') + d + '%' : 'Normal']; })) };
    }
    const n = skinIndex(o.skin), s = SKINS[n], i = indexOf(s.weapon), mine = state.owned.includes(s.weapon);
    return { name: s.name, kind: 'Skin for ' + WEAPONS[i].name, image: view.skin(n), color: '#ff9ccb', note: mine ? '' : 'You don’t own this weapon yet', open: () => inspect(s.name, view.skin(n), 'Weapon skin', '#ff9ccb', `Changes how your ${WEAPONS[i].name} looks. Nothing else.`, mine ? [] : [['Not usable yet', `You need the ${WEAPONS[i].name} first.`]]) };
  }
  // Bild zum Antippen, Münzen und Edelsteine sind nur ein Zeichen
  function picture(o) {
    const d = describe(o), b = document.createElement(d.open ? 'button' : 'div'); b.className = 'goodsPic'; b.style.setProperty('--r', d.color);
    if (d.image) { const img = new Image(); img.src = d.image; img.alt = ''; b.append(img); } else b.innerHTML = icon(d.icon);
    if (d.open) { b.type = 'button'; b.onclick = d.open; b.setAttribute('aria-label', `${d.name}, ${d.kind}, details`); }
    return b;
  }
  // Satz nach dem Abholen oder Kaufen
  function got(r) {
    const d = describe(r);
    if (r.double) return r.weapon || r.fighter ? `You already have ${d.name}, so you get ${plural(r.coins, 'coin')}.` : `${d.name} is already at its highest level, so you get ${plural(r.coins, 'coin')}.`;
    return r.perk ? `You got ${d.name}, level ${r.level}!` : `You got ${r.skin ? 'the skin ' : ''}${d.name}!`;
  }
  return { describe, picture, got };
}
