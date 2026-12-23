// Die Sammlung bleibt beim Blättern an Ort und Stelle. Eine Vorschau ändert
// weder den Besitz noch die drei Plätze für die nächste Runde.
import { $, showDialog, tileKeys } from '../menu.js';
import { BOXERS } from '../roster.js';
import { FIGHTERS, bars, unlocked } from './fighters.js';
import { WEAPONS, RARITY, SORTED } from './weapons.js';
import { owns, ownedList, COST } from './collection.js';
import { exclusive } from './economy.js';

function node(parent, tag, text) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  parent.append(el);
  return el;
}
function image(el, src) {
  if (el.getAttribute('src') !== src) el.src = src;
}
function pop(el) {
  if (document.body.classList.contains('calm')) return;
  for (const motion of el.getAnimations()) motion.cancel();
  el.animate([{ transform: 'scale(.8) rotate(-9deg)' }, { transform: 'scale(1.05)', offset: .65 }, { transform: 'none' }],
    { duration: 225, easing: 'cubic-bezier(.23,1,.32,1)' });
}
export function inspect(name, src, kind, color, tag, entries, test) {
  $('detailsName').textContent = name;
  $('detailsKind').textContent = kind;
  $('detailsTag').textContent = tag;
  $('details').style.setProperty('--r', color);
  image($('detailsImage'), src);
  const list = $('detailsList'); list.replaceChildren();
  for (const [title, text] of entries) {
    const row = node(list, 'div');
    node(row, 'dt', title); node(row, 'dd', text);
  }
  $('detailsTry').hidden = !test; $('detailsTry').onclick = test ?? null;
  showDialog('details');
}

// Nur beim Größenwechsel neu einteilen. Ganze Reihen bleiben auch bei
// Bildschirmdrehung erreichbar, mit identischen Tasten für alle Filter.
function shelf(grid) {
  const marker = $('scrollMarker'), tip = $('weaponTip');
  let scroll = 0;
  function update() {
    scroll = 0;
    const room = grid.clientHeight, full = grid.scrollHeight;
    marker.hidden = full <= room + 1 || grid.clientWidth < grid.offsetWidth;
    if (marker.hidden) return;
    const fraction = room / full, height = Math.max(14, fraction * room);
    marker.style.height = height + 'px';
    marker.style.transform = `translateY(${(room - height) * grid.scrollTop / (full - room)}px)`;
  }
  function refresh() { if (!scroll) scroll = requestAnimationFrame(update); }
  grid.onscroll = () => { tip.hidden = true; refresh(); };
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    if (!width || !height) return;
    const gap = parseFloat(getComputedStyle(grid).rowGap);
    const cols = Math.max(3, Math.round((width + gap) / Math.max(51, Math.min(70, (width + gap) / 6))));
    // Im Hochformat zählt der Überblick: lieber eine Reihe mehr als größere Kacheln
    const target = Math.min((width + gap) / cols, innerHeight > innerWidth && height < 300 ? 51 : 60);
    const rows = Math.max(1, Math.min(Math.floor((height + gap) / (37.5 + gap)), Math.round((height + gap) / target)));
    grid.style.setProperty('--cols', cols);
    grid.style.setProperty('--rows', rows);
    tip.hidden = true; refresh();
  }).observe(grid);
  function label(b) {
    if (!b.matches('button')) return;
    const x = b.offsetLeft + b.offsetWidth / 2;
    tip.textContent = b.dataset.name;
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    tip.style.left = Math.max(half, Math.min(grid.clientWidth - half, x)) + 'px';
    tip.style.top = b.offsetTop - grid.scrollTop - 4 + 'px';
  }
  grid.onpointerover = e => { if (e.pointerType === 'mouse') label(e.target); };
  grid.onfocusin = e => { if (e.target.matches(':focus-visible')) label(e.target); };
  grid.onfocusout = grid.onpointerout = grid.onpointerdown = () => { tip.hidden = true; };
  return refresh;
}

function collectionGrid(view, stash, select) {
  const grid = $('weapons'), types = $('weaponTypes'), search = $('weaponSearch'), toggle = $('toggleSearch');
  const refresh = shelf(grid), tabStop = tileKeys(grid, search);
  $('totalWeapons').textContent = WEAPONS.length;
  const buttons = SORTED.map(i => {
    const w = WEAPONS[i], b = node(grid, 'button');
    b.dataset.name = w.name;
    b.style.setProperty('--r', RARITY[w.rarity].color);
    b.innerHTML = `<img alt=""><svg aria-hidden="true"><use href="assets/icons.svg#lock"/></svg><kbd hidden></kbd>`;
    b.firstChild.src = view.weapon(i);
    b.onclick = () => select(i);
    return { i, b, w, number: b.lastChild, melee: w.atk.kind === 'melee' };
  });
  let filter = 'all', visible = [], owned = -1, previousScroll = 0;
  const normalize = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  function filterGrid(reset) {
    const q = normalize(search.value);
    visible = [];
    for (const { b, w, melee } of buttons) {
      const match = !search.hidden ? normalize(w.name).includes(q)
        : filter === 'all' || (filter === 'owned' ? !b.classList.contains('locked') : melee === (filter === 'melee'));
      b.hidden = !match;
      if (match) visible.push(b);
    }
    $('noWeapons').hidden = visible.length > 0;
    $('weaponTip').hidden = true;
    tabStop(visible.find(b => b.classList.contains('seen')));
    if (reset) grid.scrollTop = 0;
    refresh();
  }
  for (const b of types.children) b.onclick = () => {
    filter = b.dataset.filter;
    for (const type of types.children) type.setAttribute('aria-pressed', type === b);
    filterGrid(true);
  };
  function searchMode(on) {
    if (on) previousScroll = grid.scrollTop;
    types.hidden = on; search.hidden = !on;
    toggle.setAttribute('aria-label', on ? 'Close search' : 'Search weapons');
    toggle.setAttribute('aria-expanded', on);
    toggle.querySelector('use').setAttribute('href', 'assets/icons.svg#' + (on ? 'close' : 'search'));
    search.value = '';
    filterGrid(on);
    if (!on) grid.scrollTop = previousScroll;
    (on ? search : toggle).focus({ preventScroll: true });
  }
  toggle.onclick = () => searchMode(search.hidden);
  search.oninput = () => filterGrid(true);
  window.addEventListener('keydown', e => {
    if (e.key !== '/' || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target === search) return;
    if ($('menu').hidden || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    if (search.hidden) searchMode(true); else search.select();
  });
  search.onkeydown = e => {
    if (e.isComposing) return;
    if (e.key === 'Escape') { e.preventDefault(); searchMode(false); }
    if (e.key === 'ArrowDown') { e.preventDefault(); visible[0]?.focus(); }
    if (e.key === 'Enter' && visible.length) { e.preventDefault(); visible[0].focus(); visible[0].click(); }
  };
  grid.onkeydown = e => {
    if (!search.hidden && e.key === 'Escape') { e.preventDefault(); searchMode(false); }
  };
  return (seen, kit) => {
    const count = ownedList(stash).length;
    for (const item of buttons) {
      const { i, b, w, number } = item;
      const n = kit.indexOf(i);
      if (n !== item.slot || count !== owned) {
        const got = owns(stash, i);
        item.slot = n;
        number.hidden = n < 0; number.textContent = n < 0 ? '' : n + 1;
        b.setAttribute('aria-pressed', n >= 0);
        b.classList.toggle('locked', !got);
        b.setAttribute('aria-label', `${w.name}, ${RARITY[w.rarity].name}${got ? n < 0 ? '' : ', slot ' + (n + 1) : ', locked preview'}`);
      }
      b.classList.toggle('seen', seen === i);
    }
    if (count !== owned) {
      owned = count;
      $('weaponCount').textContent = count;
      types.querySelector('[data-filter=owned]').setAttribute('aria-label', `Owned, ${count} of ${WEAPONS.length}`);
      filterGrid(false);
    }
  };
}

const road = i => `Trophy road: ${FIGHTERS[i].road.toLocaleString('en')} trophies`;
export function lobby({ view, pick, look, kit, stash, perks, skins, select, choose, slot, practice, slots }) {
  const places = kit.map((_, n) => {
    const b = node($('kit'), 'button');
    b.innerHTML = `<img alt=""><kbd>${n + 1}</kbd>`;
    b.onclick = () => slot(n);
    return b;
  });
  const grid = collectionGrid(view, stash, select);
  const faces = BOXERS.map(({ name, color }, i) => {
    const b = node($('choices'), 'button');
    b.title = name; b.setAttribute('aria-label', name);
    b.style.setProperty('--accent', color);
    const img = node(b, 'img'); img.src = view.face(i); img.alt = '';
    b.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><use href="assets/icons.svg#lock"/></svg>');
    b.onclick = () => choose(i);
    return b;
  });
  const gauges = bars(0).map(([name]) => {
    const d = node($('statBars'), 'div');
    node(d, 'span', name);
    const track = node(d, 'div'); track.className = 'gaugeBar';
    return { d, fill: node(track, 'i') };
  });
  let skin = -1, selected = -1;
  let known = '';
  function fighter() {
    if (skin === look.skin && known === String(stash.fighters)) return;
    known = String(stash.fighters);
    faces.forEach((b, i) => { const open = unlocked(i, stash.fighters); b.classList.toggle('locked', !open); b.lastElementChild.style.display = open ? 'none' : ''; b.setAttribute('aria-label', open ? BOXERS[i].name : `${BOXERS[i].name}, locked, ${road(i)}`); });
    skin = look.skin; // auch gesperrte Figuren lassen sich ansehen
    const open = unlocked(skin, stash.fighters); $('fighterLock').hidden = open; if (!open) $('fighterLock').lastElementChild.textContent = road(skin);
    const spec = BOXERS[skin], me = FIGHTERS[skin], stats = [];
    $('fighterName').textContent = spec.name;
    $('fighterBio').setAttribute('aria-label', `${spec.name}, fighter stats`);
    faces.forEach((b, i) => b.setAttribute('aria-pressed', i === skin));
    $('statKind').textContent = me.kind; $('statTrait').textContent = me.trait;
    bars(skin).forEach(([name, k, v], n) => {
      const { d, fill } = gauges[n], diff = Math.round((v - 1) * 100);
      const label = diff ? (diff > 0 ? '+' : '') + diff + '%' : 'Normal';
      fill.style.transform = `scaleX(${k})`;
      d.className = diff > 0 ? 'up' : diff < 0 ? 'down' : '';
      d.title = name + ' · ' + label;
      d.setAttribute('aria-label', name + ' ' + label);
      stats.push([name, label]);
    });
    $('fighterBio').onclick = () => inspect(spec.name, view.face(skin), me.kind, spec.color, me.trait, unlocked(skin, stash.fighters) ? stats : [...stats, ['How to get', `${FIGHTERS[skin].road.toLocaleString('en')} trophies on the trophy road, or in the shop`]]);
  }
  $('prev').onclick = () => choose((look.skin + BOXERS.length - 1) % BOXERS.length);
  $('next').onclick = () => choose((look.skin + 1) % BOXERS.length);
  $('findWeapon').onclick = slots;

  function show(seen, place) {
    fighter();
    grid(seen, kit);
    const w = WEAPONS[seen], tier = RARITY[w.rarity], has = owns(stash, seen), slot = kit.indexOf(seen);
    const icon = $('inspectWeapon');
    image(icon.firstElementChild, view.weapon(seen, stash.coats));
    if (selected !== -1 && selected !== seen) pop(icon.firstElementChild);
    selected = seen;
    icon.setAttribute('aria-label', w.name + ', weapon details');
    icon.onclick = () => inspect(w.name, view.weapon(seen, stash.coats), tier.name, tier.color, w.tag, [
      [(w.abi.passive ? 'Passive' : 'Ability') + ' · ' + w.abi.name, w.abi.text],
      ['Ultimate · ' + w.ult.name, w.ult.text],
      ...(!has && exclusive(seen) ? [['How to get', 'Only on the trophy road. You can still find it in Battle Royale chests.']] : []),
    ], practice);
    $('cardTier').textContent = tier.name; $('card').style.setProperty('--r', tier.color);
    $('cardLock').hidden = has; $('findWeapon').hidden = has || exclusive(seen); skins.show(seen);
    $('equipped').hidden = slot < 0;
    $('equippedText').textContent = slot === 0 ? 'Starter' : `Slot ${slot + 1}`;
    $('nextSlot').textContent = `Next pick → ${place + 1}`;
    places.forEach((b, n) => {
      const w = WEAPONS[kit[n]];
      image(b.firstChild, view.weapon(kit[n], stash.coats));
      if (b.title !== w.name) { if (b.title) pop(b.firstChild); b.title = w.name; }
      b.classList.toggle('next', n === place);
      b.setAttribute('aria-pressed', n === place);
      b.setAttribute('aria-label', `Slot ${n + 1}, ${w.name}${n === place ? ', replaced by your next pick' : ''}`);
    });
    $('money').textContent = stash.money;
    $('openSlots').setAttribute('aria-label', `Open slot machine, ${stash.money} coins`);
    $('openSlots').classList.toggle('ready', stash.money >= COST);
    perks.show(seen, has, places, kit);
    $('cardName').textContent = w.name; $('cardName').toggleAttribute('data-long', w.name.length > 15);
    $('cardTag').textContent = w.tag;
    $('cardAbi').textContent = w.abi.name; $('cardAbiText').textContent = w.abi.text; $('cardPassive').hidden = !w.abi.passive;
    $('cardUlt').textContent = w.ult.name; $('cardUltText').textContent = w.ult.text;
  }
  return { show, fighter };
}
