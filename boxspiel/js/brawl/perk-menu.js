// Perks im Menü: Knopf auf der Waffenkarte, Auswahl je Waffe und das Ausprobieren auf dem Übungsplatz.
import { $, showDialog } from '../menu.js';
import { WEAPONS, RARITY, indexOf } from './weapons.js';
import { PERKS, LEVELS, perkText } from './perks.js';
import { perkLevel, perkOn, wear } from './collection.js';
import { perkIcon } from './perk-icons.js';

const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
function tiles(root, pick) {
  return PERKS.map((p, i) => {
    const b = el('button', '', root), img = el('img', '', b); b.type = 'button'; img.alt = ''; img.src = perkIcon(p.id);
    b.title = p.name; b.style.setProperty('--r', RARITY[p.rarity].color); b.onclick = () => pick(i); return b;
  });
}

// slots() öffnet den Perk-Automaten, changed() speichert und zeichnet das Menü neu
export function perkMenu({ state, sound, slots, changed }) {
  let weapon = 0, seen = 0;
  const list = tiles($('perkGrid'), i => { sound('select'); seen = i; paint(); });
  const marks = list.map(b => el('kbd', '', b)), holder = p => { const id = Object.entries(state.worn).find(([, v]) => v === PERKS[p].id)?.[0]; return id ? indexOf(id) : -1; };
  function paint() {
    const p = PERKS[seen], level = perkLevel(state, seen), on = holder(seen), tier = RARITY[p.rarity];
    $('perkTitle').textContent = 'Perk for ' + WEAPONS[weapon].name;
    $('perkHelp').textContent = list.some((_, i) => perkLevel(state, i)) ? 'Each weapon holds one perk. You can move them around for free.' : `You don’t have any perks yet. Win them at the Perk Slots.`;
    list.forEach((b, i) => {
      const n = perkLevel(state, i), w = holder(i); b.classList.toggle('locked', !n); b.classList.toggle('worn', w === weapon); b.setAttribute('aria-pressed', i === seen); marks[i].textContent = n ? 'I'.repeat(n) : ''; marks[i].hidden = !n;
      b.setAttribute('aria-label', `${PERKS[i].name}, ${RARITY[PERKS[i].rarity].name}${n ? `, level ${n}` : ', not found yet'}${w >= 0 ? `, on ${WEAPONS[w].name}` : ''}`);
    });
    $('perkInfo').style.setProperty('--r', tier.color); $('perkInfo').firstElementChild.src = perkIcon(p.id);
    $('perkName').textContent = p.name; $('perkTier').textContent = `${tier.name}${level ? ` · Level ${level}` : ''}`; $('perkText').textContent = perkText(seen, level || 1) + '.';
    $('perkWhere').textContent = !level ? 'Not found yet.' : on >= 0 && on !== weapon ? `Currently on ${WEAPONS[on].name}.` : level < LEVELS ? 'Win it again to make it stronger.' : 'Maxed out.';
    $('perkPut').disabled = !level; $('perkPut').textContent = !level ? 'Unlock in Perk Slots' : on === weapon ? 'Take it off' : `Put on ${WEAPONS[weapon].name}`;
  }
  function open(w, p = -1) {
    weapon = w; const now = perkOn(state, w), first = PERKS.findIndex((_, i) => perkLevel(state, i) && holder(i) < 0);
    seen = p >= 0 ? p : now >= 0 ? now : Math.max(0, first); paint(); showDialog('perkBox');
  }
  $('perkPut').onclick = () => { const off = holder(seen) === weapon; if (wear(state, weapon, off ? -1 : seen)) { changed(); paint(); if (!off) $('perkBox').close(); } };
  $('perkSlots').onclick = () => { $('perkBox').close(); slots(); };
  return {
    open,
    // Karte der angesehenen Waffe und kleine Abzeichen an den drei gewählten
    show(w, owned, places, kit) {
      const b = $('perkSlot'), p = perkOn(state, w); b.hidden = !owned; b.classList.toggle('empty', p < 0);
      b.firstElementChild.hidden = p < 0; if (p >= 0) b.firstElementChild.src = perkIcon(PERKS[p].id);
      b.lastElementChild.textContent = p < 0 ? '+ Perk' : ''; b.title = p < 0 ? 'Add a perk' : `${PERKS[p].name}: ${perkText(p, perkLevel(state, p))}`; b.setAttribute('aria-label', p < 0 ? `Add a perk to ${WEAPONS[w].name}` : `Perk: ${b.title}`);
      b.style.setProperty('--r', p < 0 ? 'transparent' : RARITY[PERKS[p].rarity].color); b.onclick = () => open(w);
      places.forEach((tile, n) => {
        const q = perkOn(state, kit[n]); let img = tile.querySelector('.badge'); if (!img) { img = el('img', 'badge', tile); img.alt = ''; }
        img.hidden = q < 0; if (q >= 0) img.src = perkIcon(PERKS[q].id);
      });
    },
  };
}

// Alle Perks im Pausenmenü des Übungsplatzes. Nochmal antippen nimmt den Perk weg.
export function perkTrials(use) {
  const box = $('perkTrials'), [, grid, text] = box.children; let now = -1;
  const paint = () => { list.forEach((b, i) => b.setAttribute('aria-pressed', i === now)); text.textContent = now < 0 ? 'Works with every weapon here.' : `${PERKS[now].name}: ${perkText(now)}.`; };
  const list = tiles(grid, i => { now = now === i ? -1 : i; use(now); paint(); });
  list.forEach((b, i) => b.setAttribute('aria-label', PERKS[i].name));
  return { show(on) { box.hidden = !on; if (on) paint(); }, reset() { now = -1; } };
}
