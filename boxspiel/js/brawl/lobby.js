// Das Hauptmenü. Waffen und Köpfe hängen an derselben Stange, das Pappschild gehört zu dem Stück in der Mitte.
// Eine Vorschau ändert weder den Besitz noch die drei Plätze für die nächste Runde.
import { $, showDialog, tileKeys } from '../menu.js';
import { BOXERS } from '../roster.js';
import { FIGHTERS, bars, unlocked } from './fighters.js';
import { WEAPONS, RARITY, SORTED } from './weapons.js';
import { owns, COST } from './collection.js';
import { exclusive } from './economy.js';
import { makeRail } from './rail.js';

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
  $('detailsGear').hidden = true;
  $('detailsTry').hidden = !test; $('detailsTry').onclick = test ?? null;
  showDialog('details');
}

// Ein Stück an der Stange: Der Haken läuft hinter Waffe oder Kopf, seine Spitze kommt vorn wieder heraus. rail.js lässt beide Glieder schwingen.
const steel = d => `<svg viewBox="0 0 100 100" aria-hidden="true">${`<path d="${d}"/>`.repeat(2)}</svg>`, HOOK = steel('M42 5C43 1.500 50.500 1.500 49.500 6S44.500 10 44.500 15.500C44.500 24.500 55.500 24.500 56 15.500'), TIP = steel('M50 22.250C52.900 22.250 55.750 20 56 15.500');
function piece(parent, name, src, pick) {
  const b = node(parent, 'button'); b.dataset.name = name; b.innerHTML = `<span>${HOOK}<i><img alt="" draggable="false"></i>${TIP}</span>`;
  b.querySelector('img').src = src; b.onclick = pick; return b;
}

function collection({ view, stash, select, browse, tag, moving, tab }) {
  const root = $('weapons'), types = $('weaponTypes'), search = $('weaponSearch'), toggle = $('toggleSearch'), filters = $('filters');
  const rail = makeRail(root, { tag, settle: b => browse(+b.dataset.i), moving }), tabStop = tileKeys(root, search, true);
  const items = SORTED.map(i => { const b = piece(root, WEAPONS[i].name, view.hang(i), () => { rail.to(b, true); select(i); }); b.dataset.i = i; return { i, b, w: WEAPONS[i], melee: WEAPONS[i].atk.kind === 'melee' }; });
  let filter = 'all', last = null;
  const plain = s => s.toLowerCase().replace(/[^a-z0-9]/g, ''), visible = () => items.filter(o => !o.b.hidden);
  function sift() {
    const q = plain(search.value);
    for (const { b, w, melee } of items) b.hidden = !plain(w.name).includes(q) || filter !== 'all' && (filter === 'owned' ? b.classList.contains('locked') : melee !== (filter === 'melee'));
    const list = visible(), now = rail.fill(last); $('noWeapons').hidden = !!list.length; tabStop(now); moving(!list.length);
    if (now && now !== last) browse(+now.dataset.i);
  }
  for (const b of types.children) b.onclick = () => { filter = b.dataset.filter; for (const o of types.children) o.setAttribute('aria-pressed', o === b); sift(); };
  // Die Suche nimmt den Platz der Leiste ein, statt immer da zu sein
  function seek(on) {
    if (on) tab('weapons'); filters.hidden = !on; $('foot').classList.toggle('seek', on); toggle.setAttribute('aria-expanded', on); toggle.setAttribute('aria-label', on ? 'Close search' : 'Search weapons');
    toggle.querySelector('use').setAttribute('href', 'assets/icons.svg#' + (on ? 'close' : 'search'));
    if (!on) { search.value = ''; types.firstElementChild.click(); } (on ? search : toggle).focus({ preventScroll: true });
  }
  toggle.onclick = () => seek(filters.hidden); search.oninput = sift;
  window.addEventListener('keydown', e => {
    if (e.key !== '/' || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.target === search || $('menu').hidden || document.querySelector('dialog[open]')) return;
    e.preventDefault(); if (filters.hidden) seek(true); else search.select();
  });
  const leave = e => { if (e.key === 'Escape' && !filters.hidden) { e.preventDefault(); seek(false); } };
  search.onkeydown = e => {
    if (e.isComposing) return; leave(e); const [first] = visible();
    if (e.key === 'ArrowDown') { e.preventDefault(); first?.b.focus(); }
    if (e.key === 'Enter' && first) { e.preventDefault(); first.b.focus(); first.b.click(); }
  };
  root.onkeydown = types.onkeydown = leave;
  let known = '';
  return {
    hangUp: rail.hangUp,
    close() { if (!filters.hidden) seek(false); },
    show(seen, kit) {
      const state = [stash.owned, kit, stash.coats].join('|');
      if (known !== state) {
        known = state;
        for (const { i, b, w } of items) {
          const got = owns(stash, i), n = kit.indexOf(i); b.classList.toggle('locked', !got); b.setAttribute('aria-pressed', n >= 0); image(b.querySelector('img'), view.hang(i, stash.coats));
          b.setAttribute('aria-label', `${w.name}, ${RARITY[w.rarity].name}${got ? n < 0 ? '' : ', slot ' + (n + 1) : ', locked preview'}`);
        }
      }
      const now = items.find(o => o.i === seen).b; if (last !== now) { if (!last) rail.fill(now); last = now; tabStop(now); }
      rail.to(now);
    },
  };
}

const road = i => `Trophy road: ${FIGHTERS[i].road.toLocaleString('en')} trophies`;
export function lobby({ view, look, kit, stash, perks, skins, poster, select, browse, choose, slot, practice, slots }) {
  const places = kit.map((_, n) => {
    const b = node($('kit'), 'button');
    b.innerHTML = '<img alt="">';
    b.onclick = () => slot(n);
    return b;
  });
  // Unterwegs hebt sich das Pappschild ab und fällt auf das nächste Stück
  const moving = card => on => card.classList.toggle('off', on);
  function tab(name) {
    const heads = name === 'fighters', before = $('choices').hidden; if (before !== heads) return; $('weapons').hidden = heads; $('choices').hidden = !heads; $('card').hidden = heads; $('bio').hidden = !heads;
    $('showFighters').setAttribute('aria-pressed', heads); $('showWeapons').setAttribute('aria-pressed', !heads); (heads ? skulls : arms).hangUp();
  }
  const arms = collection({ view, stash, select, browse, tag: $('card'), moving: moving($('card')), tab });
  $('showFighters').onclick = () => tab('fighters'); $('showWeapons').onclick = () => tab('weapons');
  const skulls = makeRail($('choices'), { tag: $('bio'), settle: b => choose(+b.dataset.i), moving: moving($('bio')) }), headStop = tileKeys($('choices'), null, true);
  const faces = BOXERS.map(({ name }, i) => { const b = piece($('choices'), name, view.head(i), () => { skulls.to(b, true); choose(i); }); b.dataset.i = i; return b; });

  let skin = -1, known = '', first = true;
  function fighter() {
    if (skin === look.skin && known === String(stash.fighters)) return;
    known = String(stash.fighters);
    faces.forEach((b, i) => { const open = unlocked(i, stash.fighters); b.classList.toggle('locked', !open); b.setAttribute('aria-label', open ? BOXERS[i].name : `${BOXERS[i].name}, locked, ${road(i)}`); b.setAttribute('aria-pressed', i === look.skin); });
    skin = look.skin; poster.show(skin); // auch gesperrte Figuren lassen sich ansehen
    if (first) { skulls.fill(faces[skin]); first = false; } skulls.to(faces[skin]); headStop(faces[skin]);
    const open = unlocked(skin, stash.fighters); $('fighterLock').hidden = open; if (!open) $('fighterLock').lastElementChild.textContent = road(skin);
    const spec = BOXERS[skin], me = FIGHTERS[skin];
    $('fighterName').textContent = spec.name; $('statKind').textContent = me.kind; $('statTrait').textContent = me.trait;
    $('fighterBio').setAttribute('aria-label', `${spec.name}, ${me.kind}, ${me.trait}. Fighter stats`);
    const stats = bars(skin).map(([name, , v]) => { const diff = Math.round((v - 1) * 100); return [name, diff ? (diff > 0 ? '+' : '') + diff + '%' : 'Normal']; });
    $('fighterBio').onclick = () => inspect(spec.name, view.face(skin), me.kind, spec.color, me.trait, open ? stats : [...stats, ['How to get', `${FIGHTERS[skin].road.toLocaleString('en')} trophies on the trophy road, or in the shop`]]);
  }
  $('findWeapon').onclick = slots;

  // Alles, was nicht zum Kämpfen gehört, liegt hinter einem Knopf
  const more = $('more'), button = $('moreButton');
  function list(on) { more.hidden = !on; button.setAttribute('aria-expanded', on); }
  button.onclick = () => { list(more.hidden); if (!more.hidden) more.firstElementChild.focus({ preventScroll: true }); };
  more.addEventListener('click', () => list(false));
  document.addEventListener('pointerdown', e => { if (!more.hidden && !e.target.closest('#more,#moreButton')) list(false); });
  document.addEventListener('keydown', e => {
    if (more.hidden) return; if (e.key === 'Escape') { list(false); button.focus(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; const all = [...more.children]; e.preventDefault();
    all[(all.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length].focus();
  });
  // Perk und Skin haben eigene Fenster. Sie lösen die Einzelheiten ab, statt sich darüber zu stapeln.
  $('detailsGear').addEventListener('click', () => $('details').close(), true);

  function show(seen, place) {
    fighter(); arms.show(seen, kit);
    const w = WEAPONS[seen], tier = RARITY[w.rarity], has = owns(stash, seen), at = kit.indexOf(seen);
    $('cardName').textContent = w.name; $('cardTag').textContent = w.tag; $('cardTier').textContent = tier.name; $('card').style.setProperty('--r', tier.color);
    $('cardLock').hidden = has; $('findWeapon').hidden = has || exclusive(seen); $('equip').hidden = !has || at >= 0; $('equip').onclick = () => select(seen);
    $('equip').setAttribute('aria-label', `Equip ${w.name}, replaces slot ${place + 1}`);
    const says = `${w.name}, ${tier.name}${has ? at < 0 ? '' : `, slot ${at + 1}` : ', locked'}`; if ($('cardSays').textContent !== says) $('cardSays').textContent = says;
    const icon = $('inspectWeapon'); icon.setAttribute('aria-label', w.name + ', weapon details');
    icon.onclick = () => {
      inspect(w.name, view.weapon(seen, stash.coats), tier.name, tier.color, w.tag, [
        [(w.abi.passive ? 'Passive' : 'Ability') + ' · ' + w.abi.name, w.abi.text],
        ['Ultimate · ' + w.ult.name, w.ult.text],
        ...(!has && exclusive(seen) ? [['How to get', 'Only on the trophy road. You can still find it in Battle Royale chests.']] : []),
      ], practice);
      $('detailsGear').hidden = $('perkSlot').hidden && $('skinSlot').hidden;
    };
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
    perks.show(seen, has, places, kit); skins.show(seen);
  }
  return { show, fighter, heads() { faces.forEach((b, i) => image(b.querySelector('img'), view.head(i))); }, weapons() { tab('weapons'); } };
}
