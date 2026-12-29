// Perks im Menü: Knopf auf der Waffenkarte, Auswahl je Waffe und das Ausprobieren auf dem Übungsplatz.
import { $, showDialog, tileKeys } from '../menu.js';
import { WEAPONS, RARITY, indexOf } from './weapons.js';
import { PERKS, LEVELS, perkText } from './perks.js';
import { perkLevel, perkOn, wear } from './collection.js';

const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
function tiles(root, view, pick) {
  return PERKS.map((p, i) => {
    const b = el('button', '', root), img = el('img', '', b); b.type = 'button'; img.alt = ''; img.src = view.perk(i);
    b.title = p.name; b.style.setProperty('--r', RARITY[p.rarity].color); b.onclick = () => pick(i); return b;
  });
}

// slots() öffnet den Perk-Automaten, changed() speichert und zeichnet das Menü neu
export function perkMenu({ view, state, sound, slots, changed }) {
  let weapon = 0, seen = 0;
  const list = tiles($('perkGrid'), view, i => { sound('select'); seen = i; paint(); });
  const tabStop = tileKeys($('perkGrid'));
  const marks = list.map(b => {
    b.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="assets/icons.svg#lock"/></svg>');
    return el('kbd', '', b);
  });
  const holder = p => { const id = Object.entries(state.worn).find(([, v]) => v === PERKS[p].id)?.[0]; return id ? indexOf(id) : -1; };
  function paint() {
    tabStop(list[seen]);
    const p = PERKS[seen], level = perkLevel(state, seen), on = holder(seen), tier = RARITY[p.rarity];
    list.forEach((b, i) => {
      const n = perkLevel(state, i), w = holder(i); b.classList.toggle('locked', !n); b.classList.toggle('worn', w === weapon); b.setAttribute('aria-pressed', i === seen); marks[i].textContent = n ? 'I'.repeat(n) : ''; marks[i].hidden = !n;
      b.setAttribute('aria-label', `${PERKS[i].name}, ${RARITY[PERKS[i].rarity].name}${n ? `, level ${n}` : ', not found yet'}${w >= 0 ? `, on ${WEAPONS[w].name}` : ''}`);
    });
    $('perkInfo').style.setProperty('--r', tier.color); $('perkInfo').firstElementChild.src = view.perk(seen);
    $('perkName').textContent = p.name; $('perkTier').textContent = `${tier.name}${level ? ` · Level ${level}` : ''}`; $('perkText').textContent = perkText(seen, level || 1) + '.';
    $('perkWhere').textContent = !level ? 'Unlock in Perk Slots.' : on === weapon ? 'Equipped on this weapon.' : on >= 0 ? `Currently on ${WEAPONS[on].name}.` : level < LEVELS ? 'Duplicates upgrade this perk.' : 'Max level.';
    $('perkPut').hidden = !level;
    $('perkPut').textContent = on === weapon ? 'Remove perk' : on >= 0 ? 'Move here' : 'Equip perk';
    $('perkSlots').classList.toggle('yellow', !level);
  }
  function open(w, p = -1) {
    weapon = w; const now = perkOn(state, w), first = PERKS.findIndex((_, i) => perkLevel(state, i) && holder(i) < 0);
    $('perkCount').textContent = `Perks · ${list.filter((_, i) => perkLevel(state, i)).length} / ${list.length} found`;
    $('perkWeapon').src = view.weapon(w);
    $('perkTitle').textContent = WEAPONS[w].name;
    seen = p >= 0 ? p : now >= 0 ? now : Math.max(0, first); paint(); showDialog('perkBox');
  }
  $('perkPut').onclick = () => { const off = holder(seen) === weapon; if (wear(state, weapon, off ? -1 : seen)) { changed(); paint(); if (!off) $('perkBox').close(); } };
  $('perkSlots').onclick = () => { $('perkBox').close(); slots(); };
  return {
    open,
    // Karte der angesehenen Waffe und kleine Abzeichen an den drei gewählten
    show(w, owned, places, kit) {
      const b = $('perkSlot'), p = perkOn(state, w); b.hidden = !owned; b.classList.toggle('empty', p < 0);
      b.firstElementChild.hidden = p < 0; if (p >= 0) b.firstElementChild.src = view.perk(p, true);
      b.lastElementChild.textContent = p < 0 ? '+ Perk' : PERKS[p].name; b.title = p < 0 ? 'Add a perk' : `${PERKS[p].name}: ${perkText(p, perkLevel(state, p))}`; b.setAttribute('aria-label', p < 0 ? `Add a perk to ${WEAPONS[w].name}` : `Perk: ${b.title}`);
      b.style.setProperty('--r', p < 0 ? 'transparent' : RARITY[PERKS[p].rarity].color); b.onclick = () => open(w);
      places.forEach((tile, n) => {
        const q = perkOn(state, kit[n]); let img = tile.querySelector('.badge'); if (!img) { img = el('img', 'badge', tile); img.alt = ''; }
        img.hidden = q < 0; if (q >= 0) img.src = view.perk(q, true);
      });
    },
  };
}

// Alle Perks im Pausenmenü des Übungsplatzes. Nochmal antippen nimmt den Perk weg.
export function perkTrials(view, use) {
  const box = $('perkTrials'), [, grid, text] = box.children; let now = -1;
  const tabStop = tileKeys(grid);
  function paint(level = 1) {
    tabStop(list[now]);
    list.forEach((b, i) => b.setAttribute('aria-pressed', i === now));
    $('trialPerk').textContent = now < 0 ? '' : PERKS[now].name;
    text.textContent = now < 0 ? 'Pick a perk to test on any weapon.' : perkText(now, level) + '.';
  }
  const list = tiles(grid, view, i => { now = now === i ? -1 : i; use(now); paint(); });
  list.forEach((b, i) => b.setAttribute('aria-label', PERKS[i].name));
  return { show([index = -1, level] = []) { box.hidden = false; now = index; paint(level); } };
}
