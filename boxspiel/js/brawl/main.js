import { unlink } from './turn.js';
import { BOXERS, skinId } from '../roster.js';
import { $, storage, showDialog, closeAll, tileKeys } from '../menu.js';
import { startAudio, pauseAudio, quietCrowd, setSound, uiSound } from '../sound.js';
import { createBrawl, step, cleanInput, enemies, placement } from './sim.js';
import { WEAPONS, RARITY, MODES, TIMES, MINUTES, RULES, worth, SORTED } from './weapons.js';
import { collection, owns, loadout, roll, rollPerk, fitsOf, reward, COST, KIT } from './collection.js';
import { questLog, zoned } from './quests.js';
import { account, newId } from './account.js';
import { accountMenu } from './account-menu.js';
import { questMenu } from './quest-menu.js';
import { slotMachine } from './slots.js';
import { active } from './events.js';
import { refresh } from './place.js';
import { noticed, veiled } from './gadget-skills.js';
import { CLOCK, planeOf, seatOf } from './works-skills.js';
import { createBot, botNames, LEVELS } from './bots.js';
import { createView } from './view.js';
import { restingAngle } from './grip.js';
import { controls } from './input.js';
import { device } from './device.js';
import { makeHud, resultTable } from './hud.js';
import { recorder, player } from './replay.js';
import { brawlSound, engines } from './sounds.js';
import { network, ahead } from './net.js';
import { FIGHTERS, BASE, unlocked } from './fighters.js';
import { inspect, lobby } from './lobby.js';
import { makePoster } from './poster.js';
import { goods } from './goods.js';
import { rewardMenu } from './reward-menu.js';
import { shopMenu } from './shop-menu.js';
import { skinMenu } from './skin-menu.js';
import { LATE, SKINS, fighterOf, skinIndex, trophiesFor } from './economy.js';
import { packed, pocket, pouch } from './pocket.js';
import { canStart } from '../royale/arms.js';
import { dummyBot, practicePlayers, swap, tryPerk } from './practice.js';
import { armBots, PERKS } from './perks.js';
import { perkMenu, perkTrials } from './perk-menu.js';

await Promise.all([document.fonts.load('32px Titan'), document.fonts.load('650 24px Fredoka')]).catch(() => {});
const DT = 1 / 60;
const HEAR = 55; // Battle Royale: so weit hört man andere kämpfen, alles dahinter bleibt still
let mode = 'menu', match = null, me = 0, bots = [], online = false, room = null, acc = 0, last = 0, time = 0, freeze = 0, endT = 0, settled = false, paid = false, prize = null;
const tape = recorder(); let replay = null, filmed = false;
let killer = null, snap = null, snapAt = 0, shown = [], sentAt = 0, sentBits = 0, sentMove = '', snapView = false, slotOut = null;
const playing = () => mode === 'play' && !document.querySelector('dialog[open]');

// Mit Konto führt der Server den Stand. Hier liegt nur eine Kopie für die Anzeige.
const acct = account({ apply: adopt, changed: connected }), local = () => acct.mode === 'local';
const stash = collection(acct.cache ? { ...acct.cache } : storage.get('arena-wallet')); const extras = s => ({ trophies: s?.trophies ?? 0, gems: s?.gems ?? 0, fighters: (s?.fighters ?? []).map(fighterOf), skins: s?.skins ?? [], coats: (s?.coats ?? []).map(skinIndex), road: s?.road ?? [], gift: s?.gift ?? { count: 0, ready: false } });
const cleanStart = id => { const i = WEAPONS.findIndex(w => w.id === id); return canStart(i) && owns(stash, i) ? i : WEAPONS.findIndex(w => w.id === 'wood'); }; // Startwaffe in Battle Royale
Object.assign(stash, acct.cache ? extras(acct.cache) : pouch(storage.get('arena-wallet'))); stash.start = cleanStart(acct.cache ? acct.cache.start : storage.get('start'));
const save = () => local() && storage.set('arena-wallet', { money: stash.money, owned: stash.owned, perks: stash.perks, worn: stash.worn, paid: stash.paid, ...packed(stash) });
const purse = pocket(stash); // Shop und Belohnungen ohne Konto
const quests = questLog(acct.cache ? acct.cache.quests : storage.get('quests'), () => local() ? new Date() : zoned()), questBox = questMenu(quests);
const saveQuests = () => local() && storage.set('quests', quests.save);
const kit = loadout(stash, acct.cache?.loadout ?? storage.get('loadout'), storage.get('weapon', -1)); let place = 0; // place: hierhin kommt die nächste Waffe
const mine = () => match?.practice ? SORTED : kit; // beim Üben gehören einem alle
const view = createView($('c'), kit);

const phone = device({ playing, busy: () => mode === 'play' || mode === 'pause' || !!room, pause });
// Battle Royale wird erst geladen, wenn man es wählt
let R = null, coming = null; // coming: wird gerade geladen. Sonst entsteht die Anzeige doppelt, wenn man schnell weiterklickt.
const loadRoyale = () => coming ??= import('../royale/client.js').then(m => R = m.royaleClient({ view, hud, choose: i => input.choose(i), grab: () => input.grab() })).catch(e => { coming = null; throw e; });
const spectate = () => { if (!match?.royale || !match.fighters[me]?.out) return false; const id = R.next(match, me); if (online && id != null) net.send({ type: 'watch', id }); return true; };
const input = controls({ royale: () => !!match?.royale && match.phase === 'fight', spectate, gliding: () => !!match?.royale && !!match.fighters[me]?.chute, scoping: () => { const f = match?.fighters[me]; return !!f && !!WEAPONS[f.weapon].abi.hold; }, touched: () => phone.buzz(7), playing, pause, practice: () => !!match?.practice, leaf: dir => hud.leaf(dir), pick: n => { const i = hud.slot(n); if (i !== undefined) pickWeapon(i); }, browsing, browse, lockOn });
const hud = makeHud(view, pickWeapon, mine);

// --- Auswahl und Einstellungen ---
const pick = { skin: skinId(storage.get('skin', 0)), weapon: kit[0] }; if (!unlocked(pick.skin, stash.fighters)) pick.skin = 0;
const look = { skin: pick.skin }; // die Bühne zeigt auch gesperrte Figuren, gespielt wird mit pick.skin
let seen = pick.weapon; // die Karte zeigt auch Waffen, die noch fehlen
const setup = { mode: 'ffa', end: 'time', goal: 15, time: 300, level: 'mittel', players: 4, events: true, ...storage.get('arena-setup', {}) };
if (!Object.hasOwn(MODES, setup.mode)) setup.mode = 'ffa';
$('name').value = storage.get('name', ''); const myName = () => $('name').value.trim().slice(0, 14) || 'You';
$('name').onchange = () => storage.set('name', $('name').value.trim());

// Stand vom Server übernehmen. Die Listen bleiben dieselben Objekte, weil das Menü sie kennt.
function adopt(s) {
  Object.assign(stash, { money: s.money, owned: s.owned, perks: s.perks, worn: s.worn }, extras(s)); stash.start = cleanStart(s.start);
  if (!unlocked(pick.skin, stash.fighters)) pick.skin = 0;
  kit.splice(0, KIT, ...loadout(stash, s.loadout)); if (mode === 'menu') pick.weapon = kit[0];
  if (!match) { quests.set(s.quests); questBox.show(); if (!owns(stash, seen)) seen = kit[0]; show(); slots.refresh(); }
}
function connected(me) {
  accounts.show(); show(); if (me.moved) { accounts.moved(me.moved); me.moved = null; }
  if (!match && !local()) { quests.set(acct.saving ? storage.get('account')?.quests : quests.save); questBox.show(); }
}
const gear = () => { if (acct.saving) acct.call('gear', { loadout: kit.map(i => WEAPONS[i].id), worn: stash.worn, coats: stash.coats.map(n => SKINS[n].id), start: WEAPONS[stash.start].id }).catch(() => {}); };
// Shop und Belohnungen: mit Konto beim Server, sonst hier im Browser. Erst wenn klar ist, was von beidem gilt.
async function trade(name, body) {
  if (!acct.ready) await acct.open();
  if (!local()) return acct.call(name, body);
  const out = purse.call(name, body); save(); show(); slots.refresh(); return out;
}
function preview(i) { seen = i; coast = 0; view.swing(i); show(); }
// Eine neue Waffe ersetzt die am markierten Platz, dann rückt die Marke weiter. Drei Klicks, drei Waffen.
function take(i) {
  const old = kit.indexOf(i);
  if (old >= 0) place = old; else { kit[place] = i; place = (place + 1) % KIT; if (local()) storage.set('loadout', kit.map(i => WEAPONS[i].id)); else gear(); }
  pick.weapon = kit[0]; preview(i); if (room) net.send({ type: 'pick', weapon: kit[0] });
}
const perks = perkMenu({ view, state: stash, sound: uiSound, slots: () => openSlots('perk'), changed: () => { save(); if (!local()) gear(); show(); } });
const tries = perkTrials(view, p => { if (match?.practice) { tryPerk(match, p); uiSound('select'); if (p >= 0) hud.say(PERKS[p].name, 'mid', 1.1); } });
const wares = goods({ view, state: stash, inspect, tryOut(i) { closeAll(); preview(i); practice(); } });
const rewards = rewardMenu({ state: stash, goods: wares, sound: uiSound, call: trade, online: () => acct.mode !== 'down' });
const shop = shopMenu({ state: stash, goods: wares, account: acct, call: trade, sound: uiSound });
const skins = skinMenu({ view, state: stash, sound: uiSound, shop: () => shop.open('weekly'), changed() { if (local()) { storage.set('start', WEAPONS[stash.start].id); save(); } else gear(); show(); } });
const poster = makePoster();
const menu = lobby({
  view, look, stash, kit, perks, practice, skins, poster, slots: () => openSlots('weapon'),
  select(i) {
    uiSound('select');
    if (owns(stash, i)) take(i);
    else preview(i);
  },
  browse(i) { if (i !== seen) { uiSound('select'); preview(i); } }, // durch die Stange scrollen wählt noch nichts aus
  slot(n) { uiSound('select'); place = n; menu.weapons(); preview(kit[n]); },
  choose(i) {
    if (i === look.skin) return;
    look.skin = i; if (unlocked(i, stash.fighters)) { pick.skin = i; storage.set('skin', i); } uiSound('select'); menu.fighter();
  },
});
function show() { if (local()) stash.gift = purse.gift(); menu.show(seen, place); rewards.show(); shop.show(); }
const stance = () => restingAngle(WEAPONS[seen].id);
let turn = stance(), drag = null, coast = 0;
const stage = $('stage');
function taunt() { view.taunt(look.skin); startAudio(); brawlSound({ type: 'taunt', skin: look.skin }); }
stage.onpointerdown = e => {
  if (!e.isPrimary || e.button !== 0) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, turn, moved: 0 };
  stage.setPointerCapture(e.pointerId);
};
stage.onpointermove = e => {
  if (drag?.id !== e.pointerId) return;
  turn = drag.turn + (e.clientX - drag.x) / Math.min(115, stage.clientWidth * .31);
  drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
};
stage.onpointerup = e => {
  if (drag?.id !== e.pointerId) return;
  if (drag.moved < 6) taunt(); else coast = .52;
  drag = null;
};
stage.onclick = e => { if (e.detail === 0) taunt(); };
stage.onlostpointercapture = stage.onpointercancel = () => { drag = null; };
stage.onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault(); turn += e.key === 'ArrowLeft' ? -.18 : .18; coast = 1;
  }
};
// Der Kämpfer schaut dem Zeiger nach, bis der eine Weile still steht
let seenAt = -9, pointer = null;
addEventListener('pointermove', e => { if (mode === 'menu') { pointer = e; seenAt = time; } }, { passive: true });
const gazeAt = r => pointer && time - seenAt < 4 ? { x: (pointer.clientX - r.x - r.width / 2) / innerWidth * 2.2, y: (pointer.clientY - r.y - r.height * .3) / innerHeight * 2 } : null;
// Wenn die Figur etwas zerschlägt, klatscht es aufs Plakat und das Logo zuckt mit
view.whenHit((x, y) => { poster.stain(x, y); document.querySelector('.logo').animate([{ transform: 'none' }, { transform: 'scale(1.035) rotate(-1.2deg)' }, { transform: 'scale(.99) rotate(.6deg)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.23,1,.32,1)' }); });

// Auf dem Handy öffnet die Einladung das Teilen-Menü, sonst landet sie in der Zwischenablage
const copyText = () => input.touch && phone.can.share ? 'Invite' : 'Copy link';
function setting(id, key, def, apply) {
  const all = [...document.querySelectorAll(id)]; let value = !!storage.get(key, def);
  const set = () => { for (const b of all) b.setAttribute('aria-pressed', value); apply(value); };
  for (const b of all) b.onclick = () => { value = !value; storage.set(key, value); set(); uiSound('toggle'); }; set();
}
setting('.audio', 'sound', true, v => { setSound(v); });
setting('#shake', 'shake', !matchMedia('(prefers-reduced-motion: reduce)').matches, v => { view.setShake(v); document.body.classList.toggle('calm', !v); });
setting('#blood', 'blood', true, v => { view.setBlood(v); poster.setBlood(v); menu.heads(); document.body.classList.toggle('noBlood', !v); });
for (const [id, ok] of [['#fullMode', phone.can.full], ['#buzzMode', phone.can.buzz]]) document.querySelector(id).hidden = !ok;
setting('#fullMode', 'full', true, v => { phone.full = v; });
setting('#buzzMode', 'buzz', true, v => { phone.buzzing = v; phone.buzz(25); });
setting('#aimMode', 'assist', true, v => { input.assist = v; });
setting('#touchMode', 'touch', matchMedia('(pointer: coarse)').matches, v => { input.touch = phone.touch = v; $('copy').lastElementChild.textContent = copyText(); document.body.classList.toggle('touch', v); view.setQuality($('quality').value, v); });
setting('#numbers', 'numbers', true, v => { document.body.classList.toggle('noNumbers', !v); });
const quality = () => { view.setQuality($('quality').value, input.touch); };
$('quality').value = ['low', 'medium', 'high'].includes(storage.get('quality', 'auto')) ? storage.get('quality', 'auto') : 'auto'; quality();
$('quality').onchange = () => { storage.set('quality', $('quality').value); quality(); uiSound('toggle'); };
setting('.noMouse', 'keys', false, v => { input.noMouse = v; keyLabels(); });
function keyLabels() { const v = input.noMouse; $('abi').querySelector('kbd').textContent = v ? 'K' : 'C'; $('ult').querySelector('kbd').textContent = v ? 'L' : 'F'; }
function updateSpeed() {
  input.speed = $('speed').valueAsNumber;
  $('speedText').value = $('speed').valueAsNumber.toFixed(1) + '×';
}
$('speed').value = storage.get('mouse', 1); updateSpeed();
$('speed').oninput = () => { updateSpeed(); storage.set('mouse', $('speed').valueAsNumber); };

// Auswahlfelder für Modus, Ziel, Zeit und Bots, einmal für Solo und einmal für Räume
function options(root, value, change) {
  // Nur die Erklärung des aktiven Modus braucht Platz. Die anderen bleiben
  // per Tastatur und als Titel der Modusknöpfe verfügbar.
  const symbols = { ffa: 'solo', ladder: 'practice', team: 'duel', crown: 'crown', lives: 'heart' };
  const radio = (title, key, list) => {
    const f = document.createElement('fieldset');
    f.dataset.key = key;
    f.innerHTML = `<legend>${title}</legend><div class="options by-${key}"></div>`;
    for (const [v, label, sub] of list) {
      const l = document.createElement('label'), icon = key === 'mode' ? symbols[v] : '';
      const small = sub && !icon && key !== 'end' ? `<small>${sub}</small>` : '';
      const art = icon ? `<svg aria-hidden="true"><use href="assets/icons.svg#${icon}"/></svg>` : '';
      l.innerHTML = `<input type="radio" name="${root.id + key}" ${value[key] === v ? 'checked' : ''} ${change ? '' : 'disabled'}><span>${art}${label}${small}</span>`;
      if (sub && !small) { l.title = sub; l.firstChild.setAttribute('aria-description', sub); }
      l.firstChild.onchange = () => change(key, v);
      f.lastChild.append(l);
    }
    if (key === 'mode') {
      const hint = document.createElement('p');
      hint.className = 'modeHint'; hint.setAttribute('aria-live', 'polite');
      hint.textContent = MODES[value.mode].text;
      f.append(hint);
    }
    return f;
  };
  // Vorschläge plus ein Feld für eine eigene Zahl, nur in Räumen. scale rechnet Minuten in Sekunden um.
  const own = (field, key, list, [min, max], scale = 1) => {
    if (!('fill' in value)) return field;
    const l = document.createElement('label'), n = document.createElement('input'), preset = list.includes(value[key]); l.className = 'own'; l.append(n);
    Object.assign(n, { type: 'number', min, max, step: 1, placeholder: 'Custom', disabled: !change, value: preset ? '' : value[key] / scale, title: `${min} to ${max}` }); n.inputMode = 'numeric'; n.setAttribute('aria-label', `Custom, ${min} to ${max}`); l.classList.toggle('on', !preset);
    n.onchange = () => { const v = Math.round(Number(n.value)); if (n.value && v) change(key, Math.min(max, Math.max(min, v)) * scale); else n.value = preset ? '' : value[key] / scale; };
    n.onkeydown = e => { if (e.key === 'Enter') n.blur(); }; field.lastChild.append(l); return field;
  };
  const { goals, range, unit, timed } = MODES[value.mode], byTime = timed && value.end === 'time', list = [radio('Mode', 'mode', Object.entries(MODES).map(([k, m]) => [k, m.name, m.text]))];
  if (timed) list.push(radio('Match ends', 'end', [['time', 'By time', 'Whoever leads when time runs out wins.'], ['goal', `By ${unit}`, 'Whoever reaches the goal first wins.']]));
  if (!byTime && goals.length > 1) list.push(own(radio(unit === 'lives' ? 'Lives per fighter' : `Goal (${unit})`, 'goal', goals.map(g => [g, g])), 'goal', goals, range));
  if (byTime) list.push(own(radio('fill' in value ? 'Time (minutes)' : 'Time', 'time', TIMES.map(t => [t, t / 60 + ' min'])), 'time', TIMES, MINUTES, 60));
  if ('players' in value && value.mode !== 'team') list.push(radio('Fighters', 'players', [2, 3, 4].map(n => [n, n])));
  if ('fill' in value) list.push(radio('Empty spots', 'fill', [[true, 'Fill with bots', 'You choose how many fighters.'], [false, 'No bots', 'Only the people in the room.']]));
  if (value.fill && value.mode !== 'team') list.push(radio('Fighters including bots', 'size', [2, 3, 4].map(n => [n, n])));
  if (value.fill !== false) list.push(radio('Bots', 'level', Object.entries(LEVELS).map(([k, l]) => [k, l.label])));
  // Beim Leben steht dabei, wie viel die eigene Figur damit wirklich hat
  if ('fill' in value) for (const [k, r] of Object.entries(RULES)) if (k !== 'random' && k !== 'perks' || value.mode !== 'ladder') list.push(radio(r.name, k, k === 'health' ? r.list.map(([v, l]) => [v, l, `${Math.round(BASE * FIGHTERS[pick.skin].hp * v)} for ${BOXERS[pick.skin].name}`]) : r.list));
  // Regelgruppen kommen und gehen, etwa bei einem Moduswechsel. Fokus und
  // eigene Zahl auf derselben Regel halten, auch wenn jemand dem Raum beitritt.
  const active = document.activeElement, field = root.contains(active) && active.closest('fieldset');
  const pos = field ? [...field.querySelectorAll('input')].indexOf(active) : -1;
  root.replaceChildren(...list);
  if (pos >= 0) {
    const again = list.find(f => f.dataset.key === field.dataset.key)?.querySelectorAll('input')[pos];
    if (again?.type === 'number' && active.type === 'number') again.value = active.value;
    again?.focus({ preventScroll: true });
  }
}
function soloOptions() {
  if (!MODES[setup.mode].goals.includes(setup.goal)) setup.goal = MODES[setup.mode].goals[0];
  options($('soloOptions'), setup, (key, value) => {
    setup[key] = value;
    if (key === 'mode' || key === 'end') soloOptions();
    storage.set('arena-setup', setup);
  });
}
$('chaos').setAttribute('aria-pressed', setup.events); $('chaos').onclick = () => { setup.events = !setup.events; $('chaos').setAttribute('aria-pressed', setup.events); storage.set('arena-setup', setup); uiSound('toggle'); };

// --- Ablauf ---
function screen(next) {
  if (next === 'menu') { if (acct.mode === 'down' || acct.saving && quests.refresh()) acct.open(); quests.refresh(); questBox.show(); saveQuests(); seen = pick.weapon = kit[0]; look.skin = pick.skin; show(); }
  stopReplay(); closeAll(); mode = next; document.body.dataset.mode = next; $('menu').hidden = next !== 'menu'; $('game').hidden = next === 'menu'; input.reset();
  if (next === 'play') { document.activeElement?.blur(); input.capture(); phone.begin(); } else { input.release(); phone.awake(); }
}
let round = null; // was von diesem Kampf ans Konto gemeldet wird
let lesson = 3; // die ersten drei Kämpfe auf dem Handy erklären kurz die Daumen
function begin(m, seat, net = false) {
  round = { id: newId(), day: quests.day, had: quests.save.have, sent: net || !!m.practice }; capped = failed = false; cups = null;
  tape.reset(); filmed = false; quests.refresh(); questBox.begin();
  match = m; me = seat; online = net; shown = []; acc = freeze = endT = 0; prize = null; settled = m.phase === 'end'; paid = false; snapView = true;
  if (m.royale) R.enter(); else R?.leave(); keyLabels(); // eigene Welt für Battle Royale
  view.reset(); hud.reset(); input.face(m.fighters[me].yaw); startAudio(); screen('play');
  lesson = input.touch ? storage.get('lessons', 0) : 3; if (lesson < 3) storage.set('lessons', lesson + 1);
}
function solo() {
  pick.weapon = kit[0];
  const seed = Math.floor(Math.random() * 2 ** 32), count = setup.mode === 'team' ? 4 : setup.players, names = botNames(count, seed);
  const skins = [...BOXERS.keys()].filter(i => i !== pick.skin).sort(() => Math.random() - .5), guns = WEAPONS.map((_, i) => i).filter(i => i !== pick.weapon).sort(() => Math.random() - .5);
  const players = armBots([{ name: myName(), ...pick, perks: fitsOf(stash), coats: stash.coats }, ...names.slice(1).map((name, i) => ({ name, skin: skins[i], weapon: guns[i], bot: true }))]);
  bots = players.map((p, i) => p.bot ? createBot(setup.level, seed + i) : null);
  begin(createBrawl({ players, mode: setup.mode, end: setup.end, goal: setup.goal, time: setup.time, events: setup.events, seed }), 0);
}
async function soloRoyale() {
  await loadRoyale(); const r = R.solo({ name: myName(), skin: pick.skin, weapon: stash.start, perks: fitsOf(stash), coats: stash.coats, level: setup.level });
  bots = r.bots; begin(r.match, 0);
}
function practice() { // alle Waffen an der Puppe ausprobieren, auch die angesehene gesperrte
  const players = practicePlayers(myName(), look.skin, seen); Object.assign(players[0], { perks: fitsOf(stash), coats: stash.coats });
  bots = [null, dummyBot]; begin(createBrawl({ players, practice: true, seed: Math.floor(Math.random() * 2 ** 32) }), 0);
}
const trials = new Map(), trialTab = tileKeys($('trials'));
function trialInfo(w) {
  $('trialName').textContent = w.name;
  $('trialAbility').textContent = w.abi.name;
  $('trialUlt').textContent = w.ult.name;
}
function selectedTrial() {
  const current = match.fighters[me].weapon;
  trialTab(trials.get(current));
  trials.forEach((b, i) => b.setAttribute('aria-pressed', i === current));
  trialInfo(WEAPONS[current]);
  tries.show(match.fits[me][current]);
}
function showTrials() {
  const practice = !!match.practice, panel = $('practiceBody'), grid = $('trials');
  panel.hidden = grid.hidden = !practice;
  $('pauseTitle').textContent = practice ? 'Training' : 'Paused';
  if (!practice) return;
  if (!trials.size) for (const i of SORTED) {
    const w = WEAPONS[i], b = document.createElement('button');
    b.style.setProperty('--r', RARITY[w.rarity].color);
    b.setAttribute('aria-label', w.name);
    b.innerHTML = '<img alt="">';
    b.firstChild.src = view.weapon(i);
    b.onpointerenter = b.onfocus = () => trialInfo(w);
    b.onclick = () => { pickWeapon(i); selectedTrial(); };
    grid.append(b); trials.set(i, b);
  }
  grid.onpointerleave = grid.onfocusout = () => { if (match?.practice) trialInfo(WEAPONS[match.fighters[me].weapon]); };
  selectedTrial();
  panel.scrollTop = 0;
}
function pause() { if (mode !== 'play' || match?.phase === 'end') return; input.release(); input.reset(); if (!online) { pauseAudio(); mode = 'pause'; } $('pauseNote').hidden = !online; showTrials(); showDialog('pause'); }
function resume() { $('pause').close(); startAudio(); mode = 'play'; input.capture(); phone.begin(); }
function leave() { const early = online; report(true); if (match && !paid && match.phase !== 'end' && earnCups(placement(match, me), true) !== null) { storage.set('joined', null); save(); } R?.leave(); if (online || room) net.stop(); room = null; online = false; match = null; quietCrowd(); engines({}); startAudio(false); unlink(); screen('menu'); if (early && acct.saving) setTimeout(() => { if (!match) acct.open(); }, 900); } // der Server hat inzwischen abgerechnet
$('pause').addEventListener('cancel', e => { e.preventDefault(); resume(); });
$('pause').addEventListener('keydown', e => {
  if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault(); e.stopPropagation(); resume();
  }
});
// --- Wiederholung des besten Moments ---
function startReplay(clip) {
  replay = player(clip); view.reset(); snapView = true; document.body.classList.add('replay'); $('replay').hidden = false;
  $('replayWho').textContent = match.fighters[clip.who].name; $('replayWhat').textContent = clip.text; $('replaySkip').textContent = input.touch ? 'Tap to skip' : 'Click or press Space to skip';
}
function stopReplay() {
  if (!replay) return;
  replay = null; view.reset(); document.body.classList.remove('replay'); $('replay').hidden = true;
}
function playReplay(dt) {
  const { state, events, who, at, slow, pace, done } = replay.step(dt), f = state.fighters[who];
  for (const e of events) { const p = state.fighters[e.who] ?? e; const far = Math.hypot((p.x ?? 0) - view.eye.x, (p.z ?? 0) - view.eye.z); view.onEvent(e, state, who); if (!state.royale || far < HEAR) brawlSound(e, Math.max(0, 1 - far / 26), e.by === who); }
  view.draw(state, dt * pace, who, { yaw: f.yaw, pitch: f.pitch }, { film: { who, at, slow }, snap: snapView }); snapView = false; noise(state);
  if (done) stopReplay();
}
// Kurz warten, damit wildes Klicken aus dem Kampf nicht gleich alles überspringt
const skip = () => { if (replay?.age > .8) stopReplay(); };
addEventListener('pointerdown', skip); addEventListener('keydown', e => { if (replay && ['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); if (!e.repeat) skip(); } });

// Auszahlen. Kills des Bots, den man abgelöst hat, zählen nicht.
function pay() {
  if (paid) return;
  paid = true; const f = match.fighters[me], spot = placement(match, me), won = !!match.result?.winners.includes(me);
  if (!local()) { report(false, { won, ...spot, kills: f.kills - (f.before ?? 0) }); return; }
  prize = reward(stash, online ? 'online' : setup.level, { won, ...spot, kills: f.kills - (f.before ?? 0) }, online ? match.key : null, match.royale ? 2 : worth(match));
  if (prize) { achieved(quests.finish({ won, place: spot.place }, !!match.royale)); cups = earnCups({ won, ...spot }); } saveQuests(); save(); show();
}
// Trophäen ohne Konto: dieselben Regeln wie auf dem Server, gezählt wird hier. null: in diesem Kampf gibt es keine.
function earnCups(spot, left = false) {
  if (!local() || !online || !room || room.code) return null;
  return purse.cups(trophiesFor({ open: true, royale: !!match.royale, late: round.late, ranked: !round.late || round.from < LATE, left, spot }));
}
// Kampf gegen Bots melden, jeden genau einmal. Den Lohn legt der Server fest, online zählt er sogar selbst.
function report(left, result = {}) {
  if (!match || !round || round.sent || local()) return;
  if (!left && !match.practice) achieved(quests.finish(result, !!match.royale));
  const have = quests.save.have, mine = round, news = Object.fromEntries(Object.entries(have).map(([id, n]) => [id, n - (mine.had[id] ?? 0)]).filter(([, n]) => n > 0));
  mine.sent = true;
  if (!acct.saving || left && !Object.keys(news).length) return;
  acct.call('bots', { match: { ...result, id: mine.id, left, level: setup.level, royale: !!match.royale, share: match.royale ? 2 : worth(match), day: mine.day, quests: news } }, left)
    .then(r => { if (round === mine && match) received(r); }).catch(() => { if (round === mine && match) { failed = true; showPrize(); } });
}
let capped = false, failed = false, cups = null; // cups: Trophäen aus diesem Kampf
const cupText = () => cups ? `, ${cups > 0 ? '+' : '−'}${Math.abs(cups)} trophies` : '';
function received(r) { failed = false; prize = r.prize ?? null; cups = r.trophies ?? null; capped = !!r.capped; quests.set(r.state?.quests ?? quests.save); showPrize(); if (match?.royale && match.fighters[me].out && prize?.total) hud.say(`+${prize.total} coins${cupText()}`, cups < 0 ? 'bad' : 'good', 2.2); }
function showPrize() {
  if (!$('end').open) return;
  rewards.end(cups); const lost = !local() && !prize && !match.late; $('prize').hidden = !prize && !lost; $('prize').classList.toggle('lost', lost); questBox.end();
  if (lost) $('prizeNote').textContent = !acct.saving ? 'Progress isn’t being saved right now.' : failed ? 'Your coins from this match couldn’t be saved.' : 'Counting your coins …';
  if (!prize) return;
  const won = match.result.winners.includes(me);
  $('prizeSum').textContent = prize.total; $('prizeNote').textContent = `${prize.kills} for kills, ${prize.place} for ${won ? 'the win' : `place ${placement(match, me).place}`}.${capped ? ' You reached today’s coin limit for bot matches.' : ''} You now have ${stash.money}${stash.money >= COST ? ', enough for the slot machine.' : '.'}`;
}
// Battle Royale: wer ausscheidet, bekommt seinen Lohn sofort und darf gehen
function out() {
  pay(); const { place } = placement(match, me);
  hud.say(`You placed #${place}!${prize?.total ? ` +${prize.total} coins` : ''}${cupText()}`, place <= 10 ? 'good' : 'bad', 3.2);
}
function settle(dt) {
  pay();
  if (settled ? !match.late : false) return;
  endT += dt;
  if (!filmed && !match.late && endT > 2.2) { filmed = true; const clip = tape.best(match.result.winners); if (clip) { endT = 9; startReplay(clip); return; } }
  if (endT < 3.4) return; settled = true; match.late = false; input.release();
  const win = match.result.winners, won = win.includes(me);
  $('endTitle').textContent = !win.length ? 'Draw' : won ? 'You win!' : match.mode === 'team' ? 'Defeat' : `${match.fighters[win[0]].name} wins`;
  $('endText').textContent = match.result.how === 'left' ? 'Everyone else left the arena.' : won ? 'The crowd wipes the blood off their faces and cheers.' : 'At least there’s a bit of you everywhere.';
  $('endCards').replaceChildren(resultTable(match, me, view)); const mineRow = $('endCards').querySelector('.sum'); $('again').hidden = online; $('endNote').hidden = !online; $('endNote').textContent = 'Back to the room in a moment.';
  for (const d of document.querySelectorAll('dialog[open]')) d.close(); showDialog('end'); showPrize(); $($('again').hidden ? 'toMenu' : 'again').focus();
  $('endCards').scrollTop = mineRow ? mineRow.offsetTop - $('endCards').clientHeight / 2 : 0; // eigene Zeile in die Mitte
}
function pickWeapon(i) {
  if (match?.royale) return; // Waffen gibt es dort nur aus Truhen
  if (match?.practice) { swap(match, i); uiSound('select'); hud.say(WEAPONS[i].name, 'mid', 1.1); return; }
  if (!match || match.mode === 'ladder' || match.random || !kit.includes(i)) return;
  pick.weapon = i; uiSound('select');
  match.fighters[me].pick = i; if (online) net.send({ type: 'pick', weapon: i });
  if (match.fighters[me].alive) hud.say('Next life: ' + WEAPONS[i].name, 'mid', 1.1);
}
function browsing() { const f = match?.fighters[me]; return !!f && !replay && match.phase === 'fight' && match.mode !== 'ladder' && !match.random && !match.royale && !f.alive && !f.out; }
function browse(dir) { const list = mine(), n = list.indexOf(match?.practice ? match.fighters[0].weapon : pick.weapon); if (list.length > 1) pickWeapon(list[(n + dir + list.length) % list.length]); }
// Ohne Maus ist immer jemand anvisiert: der Nächste, oder mit Tab der Reihe nach
let chosen = 0;
// Von wo der Spieler gerade schaut und zielt: im Papierflieger aus dem Flugzeug
const seat = () => seatOf(match, match.fighters[me]);
const nearest = () => { const f = seat(), d = o => Math.hypot(o.x - f.x, o.z - f.z); return noticed(match, f).filter(o => !o.far && !o.carry && d(o) < (f.fly ? 60 : 30)).map(o => [o.id, d(o)]).sort((a, b) => a[1] - b[1]); };
function nextTarget() { const ids = nearest().map(o => o[0]).sort((a, b) => a - b); input.target = ids.find(i => i > (input.target ?? -1)) ?? ids[0] ?? null; chosen = 2.5; }
function autoTarget(dt) {
  chosen -= dt; const list = nearest(), now = list.find(o => o[0] === input.target);
  if (!now || chosen <= 0 && list[0][1] < 5 && now[1] > 9) input.target = list[0]?.[0] ?? null;
}
function lockOn() {
  if (!match || match.royale) return; // im Battle Royale gibt es kein Anvisieren
  if (input.noMouse) { nextTarget(); return; }
  const f = seat(), aim = input.aim(f), list = noticed(match, f).map(o => { const a = Math.atan2(o.x - f.x, o.z - f.z) - aim.yaw; return [Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 8 + Math.hypot(o.x - f.x, o.z - f.z) * .3, o.id]; }).sort((a, b) => a[0] - b[0]);
  input.target = input.target === null ? list[0]?.[1] ?? null : null;
}

// --- Online ---
// Ein Battle-Royale-Kampf vom Server braucht erst die eigene Welt
function startNet(state, late) {
  if (state.royale && !R) { loadRoyale().then(() => startNet(state, late)); return; }
  if (!late) storage.set('joined', state.key); else if (storage.get('joined') === state.key) late = false; // nach dem Neuladen ist man kein Nachzügler
  if (state.royale) state = R.unpack(state);
  state.late = state.phase === 'end'; snap = state; snapAt = performance.now(); begin(state, me, true); Object.assign(round, { late, from: state.t }); if (state.late) settled = false;
}
const net = network({
  seat(s) { me = s; $('netError').hidden = true; },
  room(r) {
    const modeName = r.options.mode === 'royale' ? 'Battle Royale' : MODES[r.options.mode].name;
    const entered = !room || room.code !== r.code || mode !== 'menu';
    clearInterval(room?.timer);
    room = r; const host = r.players[me]?.host, fill = r.options.fill !== false, alone = !fill && r.players.filter(p => p && !p.away).length < 2; if (!r.playing && mode !== 'menu') { match = null; online = false; engines({}); screen('menu'); }
    if (r.playing && mode !== 'menu') return;
    $('lobby').hidden = true; $('room').hidden = false; $('roomTitle').textContent = r.code ? 'Your room' : r.options.mode === 'royale' ? 'Battle Royale' : 'Arena found'; $('invite').hidden = !r.code; $('roomCode').textContent = r.code ?? '';
    $('seats').replaceChildren(...r.players.map((p, i) => { const d = document.createElement('div'); if (p) { const a = new Image(), b = new Image(), s = document.createElement('span'); a.src = view.face(p.skin); b.src = view.weapon(p.weapon); a.alt = ''; b.alt = WEAPONS[p.weapon].name; s.textContent = p.name + (i === me ? ' (you)' : '') + (p.away ? ' …' : ''); d.append(a, s, b); if (p.host && r.code) d.className = 'host'; } else { d.className = 'empty'; d.textContent = fill ? 'Open, or a bot fills in' : 'Open'; } return d; }));
    $('roomOptions').hidden = !r.code; if (r.code) options($('roomOptions'), r.options, host ? (k, v) => net.send({ type: 'options', [k]: v, ...(k === 'mode' ? {} : { goal: k === 'goal' ? v : r.options.goal }) }) : null);
    $('beginRoom').hidden = !(host && r.code) || r.playing; $('beginRoom').disabled = alone; const until = performance.now() + (r.left ?? 0);
    const tell = () => {
      if (room !== r || mode !== 'menu') { clearInterval(r.timer); return; }
      $('roomText').textContent = r.playing ? 'A match is running. You join the next one.'
          : !r.code ? `${modeName} starts in ${Math.max(0, Math.ceil((until - performance.now()) / 1000))} s. Bots fill the empty spots.`
        : alone ? 'Invite another player or turn on bots to start.'
        : host ? 'Invite friends with the link or room code.' : 'The host starts the match.';
    };
    tell(); if (!r.code) r.timer = setInterval(tell, 250);
    $('online').setAttribute('aria-labelledby', 'roomTitle');
    showDialog('online');
    if (entered) {
      $('copyFallback').hidden = true;
      $('room').querySelector('.setupBody').scrollTop = 0;
      $(r.code ? 'copy' : 'leaveRoom').focus({ preventScroll: true });
    }
  },
  start(state, late) { startNet(state, late); },
  state(state, events) {
    if (!online) return; if (state.royale) state = R.unpack(state); state.late = false; snap = state; snapAt = performance.now(); match = ahead(snap, 0); tape.add(state, events, false); for (const e of events) emit(e);
    if ($('connection').open) { $('connection').close(); input.capture(); }
  },
  // Der Server hat einen Online-Kampf abgerechnet
  paid(r) {
    if (r.failed) { failed = true; if (match) showPrize(); return; }
    const before = quests.save.have; adopt(r.state); if (!match) return;
    for (const q of r.done) if ((before[q.id] ?? 0) < (quests.list.find(o => o.id === q.id)?.goal ?? Infinity)) hud.quest(q);
    received(r);
  },
  // Wartet auf das Konto, aber nicht ewig: ohne Karte geht es auch, nur ohne eigenen Spielstand
  async ticket() {
    if (!acct.ready) await Promise.race([acct.open(), new Promise(r => setTimeout(r, 4000))]);
    return acct.saving ? (await acct.call('ticket')).ticket : null;
  },
  lost() { if (online) { input.release(); showDialog('connection'); } },
  fail(text) { const playing = online; room = null; if (playing) leave(); showLobby(); $('netError').textContent = text; $('netError').hidden = false; showDialog('online'); },
});
const enter = (type, code) => { startAudio(false); $('netError').hidden = true; net.enter(type, { name: myName() === 'You' ? BOXERS[pick.skin].name : myName(), skin: pick.skin, weapon: pick.weapon, perks: fitsOf(stash), coats: stash.coats, start: stash.start }, code); };
$('quick').onclick = () => enter('search');
$('royale').onclick = () => { $('royaleError').hidden = true; skins.start(); showDialog('royaleBox'); loadRoyale().catch(() => {}); };
const noIsland = () => { $('royaleError').textContent = 'Battle Royale could not load.'; $('royaleError').hidden = false; };
$('royaleBots').onclick = () => soloRoyale().catch(noIsland);
$('royaleOnline').onclick = () => loadRoyale().then(() => { closeAll(); enter('royale'); }).catch(noIsland); $('host').onclick = () => enter('create');
$('join').onsubmit = e => { e.preventDefault(); enter('join', $('code').value.trim().toUpperCase()); };
$('beginRoom').onclick = () => net.send({ type: 'begin' });
function showLobby() {
  $('room').hidden = true; $('lobby').hidden = false;
  $('online').setAttribute('aria-labelledby', 'onlineTitle');
}
const exitRoom = () => { net.stop(); room = null; showLobby(); unlink(); };
$('leaveRoom').onclick = exitRoom; $('online').addEventListener('close', () => { if (room && mode === 'menu' && !online) exitRoom(); });
$('copy').onclick = async () => { const link = `${location.origin}${location.pathname}?room=${room.code}`; if (input.touch && phone.can.share) { try { await navigator.share({ title: 'Rampaws', text: `Join my Rampaws room ${room.code}`, url: link }); } catch { /* Teilen abgebrochen */ } return; } try { await navigator.clipboard.writeText(link); $('copy').lastElementChild.textContent = 'Copied!'; } catch { $('copyFallback').hidden = false; $('copyFallback').value = link; $('copyFallback').select(); } setTimeout(() => { $('copy').lastElementChild.textContent = copyText(); }, 1600); };

// --- Automaten für Waffen und Perks ---
const slots = slotMachine({
  view, state: () => stash,
  async spin(kind) { startAudio(false); if (!acct.ready) await acct.open(); const r = local() ? kind === 'perk' ? rollPerk(stash) : roll(stash) : acct.saving ? (await acct.call('spin', { kind, id: newId() })).result : null; if (r) save(); return r && { ...r, index: r.perk ?? r.weapon }; },
  done(kind, i) { $('slots').close(); if (kind === 'perk') perks.open(kit[place], i); else take(i); },
});
const openSlots = kind => { slots.open(kind); showDialog('slots'); };
$('openSlots').onclick = () => openSlots();
$('slots').addEventListener('close', show);

// --- Knöpfe ---
$('solo').onclick = () => { soloOptions(); showDialog('setup'); $('soloOptions').parentNode.scrollTop = 0; };
$('start').onclick = solo; $('practice').onclick = practice;
$('multi').onclick = () => { if (!room) showLobby(); showDialog('online'); };
function guide(id) {
  for (const tab of $('helpTabs').children) {
    const section = tab.getAttribute('aria-controls');
    tab.setAttribute('aria-pressed', section === id);
    $(section).hidden = section !== id;
  }
  $(id).parentNode.scrollTop = 0;
}
for (const tab of $('helpTabs').children) tab.onclick = () => guide(tab.getAttribute('aria-controls'));
$('controls').onclick = $('pauseControls').onclick = () => {
  guide(input.touch ? 'touchGuide' : 'keysGuide');
  showDialog('help');
};
$('settings').onclick = $('pauseSettings').onclick = () => showDialog('settingsBox');
$('resume').onclick = resume; $('quit').onclick = $('toMenu').onclick = $('exitNet').onclick = leave; $('again').onclick = () => match?.royale ? soloRoyale() : solo(); $('pauseKey').onclick = pause;
$('end').addEventListener('cancel', e => e.preventDefault()); $('connection').addEventListener('cancel', e => e.preventDefault());
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => b.closest('dialog').close();
document.addEventListener('click', e => { if (e.target.closest('.btn:not(.audio),label')) uiSound('click'); });
document.addEventListener('visibilitychange', () => { if (document.hidden && !online) pause(); else if (!document.hidden && mode === 'play') startAudio(); });

// --- Tagesaufgaben ---
function achieved(list) {
  if (acct.mode === 'down') return; // nichts versprechen, was nicht gespeichert wird
  for (const q of list) { if (local()) stash.money += q.pay; hud.quest(q); uiSound('select'); }
  if (list.length) { save(); saveQuests(); questBox.show(); }
}
addEventListener('pagehide', () => { saveQuests(); if (match) report(true); });
const accounts = accountMenu(acct, uiSound); const paidAt = new URLSearchParams(location.search).get('gems'); if (paidAt) unlink(); acct.open().then(() => { if (paidAt && acct.saving) shop.back(paidAt); });

// --- Bildschleife ---
function emit(e) {
  if (!match.practice) achieved(quests.event(e, me, !!match.royale));
  const f = match.fighters[e.who], p = ['boom', 'squeak', 'thud', 'crate'].includes(e.type) ? e : f, far = p ? Math.hypot((p.x ?? 0) - view.eye.x, (p.z ?? 0) - view.eye.z) : 0;
  view.onEvent(e, match, me); hud.onEvent(e, match, me); if (!match.royale || far < HEAR || e.by === me || e.who === me || R.carries(e, far)) brawlSound(e, Math.max(0, 1 - far / (match.royale ? HEAR : 26)), e.by === me || e.who === me);
  if (match.royale && e.type === 'ray' && e.who !== me && R.passing(e, match.fighters[me]) < 3) brawlSound({ type: 'whizz' }); // knapp vorbei oder getroffen
  if (!online && e.type === 'kill' && e.by === me) freeze = .07;
  if (e.type === 'kill' && e.who === me) phone.buzz(190); else if (e.type === 'kill' && e.by === me) phone.buzz([35, 45, 70]);
  else if (e.type === 'hit' && e.who === me) phone.buzz(Math.min(70, 18 + e.dmg), 110); else if (e.type === 'hit' && e.by === me) phone.buzz(14, 110);
  if (e.type === 'home' && e.who === me) { snapView = true; if (!input.noMouse) input.face(f.yaw); } // zurück im eigenen Körper
  if (e.type === 'flip' && (e.who === me || e.to === me) || e.type === 'rewind' && e.who === me) snapView = true;
  if (e.type === 'spawn' && e.who === me) { input.face(e.yaw); snapView = true; }
  if (e.type === 'blink' && e.who === me) { snapView = true; if (e.yaw !== undefined && !input.noMouse) input.face(e.yaw); }
  if (e.type === 'kill' && e.who === me) killer = e.by;
  if (e.type === 'kill' && e.who === input.target) input.target = null;
  if (match.royale) { R.onEvent(e, match, me); if (e.type === 'kill' && e.who === me && e.out) out(); }
  if (e.who === me) { if (e.type === 'ability') input.used('ability'); if (e.type === 'ult') input.used('ult'); if (e.type === 'jump') input.used('jump'); if (e.type === 'dodge') { input.used('dodgeL'); input.used('dodgeR'); } }
}
function smooth(m, dt) { // Serverkorrekturen weich einblenden
  const k = 1 - Math.exp(-14 * dt);
  return { ...m, fighters: m.fighters.map((f, i) => { const s = shown[i]; if (!s || !f.alive || Math.hypot(s.x - f.x, s.z - f.z) > 3) { shown[i] = { x: f.x, y: f.y, z: f.z }; return f; } for (const a of ['x', 'y', 'z']) { s[a] += f['v' + a] * dt * (a === 'y' && !f.air ? 0 : 1); s[a] += (f[a] - s[a]) * k; } return { ...f, ...s }; }) };
}
let scoped = false; // hat das Zielfernrohr schon benutzt, dann braucht es keinen Hinweis mehr
let manual = false; // Tests treiben die Uhr selbst an
let menuWidth = 0, menuHeight = 0, quiet = null; // quiet: Spielknöpfe links und Leiste rechts als Anteil des Bildschirms
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.1, (now - last) / 1000 || DT); last = now; if (!manual) advance(real, now); view.develop(mode === 'play' ? 2 : 6);
}
function advance(real, now) {
  time += real;
  if (mode === 'menu' || !match) {
    // Bei verdeckter Bühne nur nach einer Größenänderung neu zeichnen.
    if (menuWidth === innerWidth && menuHeight === innerHeight && document.querySelector('dialog[open]')) return;
    if (!quiet || menuWidth !== innerWidth || menuHeight !== innerHeight) { const a = $('solo').parentNode.getBoundingClientRect(), b = $('foot').getBoundingClientRect(); quiet = a.width ? [a.right / innerWidth, a.top / innerHeight, b.left / innerWidth, b.top / innerHeight] : null; }
    menuWidth = innerWidth; menuHeight = innerHeight;
    const calm = document.body.classList.contains('calm');
    if (!drag && (coast -= real) <= 0) {
      const diff = stance() + (calm ? 0 : Math.sin(time * .83) * .043) - turn;
      turn += Math.atan2(Math.sin(diff), Math.cos(diff)) * (calm ? 1 : 1 - Math.exp(-7 * real));
    }
    const r = $('stage').getBoundingClientRect();
    view.menu(real, { skin: look.skin, weapon: seen, coats: stash.coats }, { x: (r.x + r.width / 2) / innerWidth - .5, y: (r.y + r.height / 2) / innerHeight - .5, h: r.height / innerHeight, w: r.width / innerWidth, turn, quiet: quiet ?? [0, 9, 1, 9], gaze: gazeAt(r) });
    return;
  }
  if (replay) { playReplay(real); view.watchSpeed(real); return; }
  if (mode === 'pause') {
    if (view.needsResize()) view.draw(match, 0, me, input.aim(match.fighters[me]));
    return;
  }
  const f = match.fighters[me], foe = () => { const t = match.fighters[input.target]; return t?.alive ? t : null; };
  if (input.target !== null && !foe()) input.target = null;
  if (input.noMouse && f.alive && match.phase !== 'end') autoTarget(real);
  if (input.target !== null && veiled(match, seat(), foe())) input.target = null; // getarnt oder im Schaum: Anvisieren reißt ab
  input.zoom = f.alive && f.scope ? view.zoom : 1; input.track(seat(), foe(), real, f.alive && match.phase === 'fight' ? noticed(match, seat()) : [], active(match, f) === 'dark' ? 11 : 22); let aim = input.aim(seat(), foe());
  if (online) {
    const d = input.read(aim, real, seat(), foe()); if (!playing()) { d.m = [0, 0]; d.b = 0; }
    if (d.s !== undefined) slotOut = d.s; // Waffenplatz geht nicht verloren, auch wenn gerade nicht gesendet wird
    const bits = d.b, mv = d.m.map(v => v.toFixed(1)).join(); if (now - sentAt > 48 || bits & ~sentBits || mv !== sentMove || slotOut !== null) if (now - sentAt > 12) { net.send({ type: 'input', m: d.m, y: Number((d.y % (Math.PI * 2)).toFixed(4)), p: Number(d.p.toFixed(4)), b: bits, ...(slotOut !== null && { s: slotOut }) }); sentAt = now; sentBits = bits; sentMove = mv; slotOut = null; }
    match = smooth(ahead(snap, (now - snapAt) / 1000), real); refresh(match.walls);
  } else if ((freeze -= real) <= 0) {
    acc = Math.min(.1, acc + real);
    for (; acc >= DT && match; acc -= DT) { const mine = playing() ? cleanInput(input.read(aim, DT, seat(), foe())) : { move: [0, 0] }; const news = step(match, match.fighters.map((_, i) => bots[i] ? bots[i](match, i, DT) : mine), DT); tape.add(match, news); for (const e of news) emit(e); }
  }
  if (!match) return;
  aim = input.aim(seat(), foe()); aim = { ...aim, pitch: aim.pitch };
  let eyeOf = me; // Battle Royale: Ausgeschiedene schauen anderen über die Schulter
  if (match.royale) { R.sync(match); eyeOf = R.eye(match, me); if (eyeOf !== me) { const w = match.fighters[eyeOf]; aim = { yaw: w.yaw, pitch: w.pitch ?? 0, face: w.yaw, tilt: w.pitch ?? 0 }; } }
  view.draw(match, freeze > 0 ? real * .15 : real, eyeOf, aim, { snap: snapView, killer: killer }); snapView = false; view.watchSpeed(real);
  hud.update(match, me, real, { time, yaw: aim.yaw, eye: match.royale ? R.eye(match, me) : me, target: input.target, hint: hint(), pick: match.practice ? f.weapon : pick.weapon, touch: input.touch }); if (match.royale) R.update(match, me, real); if (match.phase === 'end') settle(real); noise();
}
function hint() {
  const p = match.fighters[me]; if (p.alive && p.potato && match.phase === 'fight') return `Bomb goes off in ${Math.max(1, Math.ceil(p.potato.t))}. Touch someone to pass it on!`;
  if (match.phase !== 'fight') return '';
  if (p.alive && p.carry) return input.touch ? 'Tap Jump again and again to shake loose!' : 'Press Space again and again to shake loose!';
  const craft = p.alive && planeOf(match, p);
  if (craft) { const [a, h, j] = input.touch ? ['Attack', 'Ability', 'Jump'] : input.noMouse ? ['J', 'K', 'Space'] : ['Click', 'Right click', 'Space']; return craft.kind === 'jumbo' ? `Fly into enemies to pick them up · ${a}: drop them · ${j}: back to your body` : craft.stop ? `Look around · ${a}: fly on · ${j}: back to your body` : `${input.noMouse ? 'Tab: pick a target' : 'Look to steer'} · ${h}: hover · ${j}: back to your body`; }
  if (input.touch && match.royale) return p.alive && p.chute && lesson < 3 ? 'Left thumb steers · Swipe right to look · Hold Dive to drop faster' : '';
  if (input.touch) return !p.alive || match.t > 16 ? '' : match.practice ? 'Tap pause for all weapons and perks' : lesson < 3 ? 'Left thumb moves · Swipe right to look · Hold Attack and drag to aim' : '';
  const f = match.fighters[me]; scoped ||= !!f.scope; if (!input.noMouse && !document.pointerLockElement && playing()) return 'Click the screen to capture the mouse';
  if (!f.alive) return '';
  if (!scoped && WEAPONS[f.weapon].abi.hold) return input.noMouse ? 'Hold K to look through the scope' : 'Hold right click or C to look through the scope';
  if (match.practice) return 'Scroll or V / B to switch · P for weapons and perks';
  if (match.royale) return f.ult >= 100 ? 'F: Ultimate' : match.t < 25 ? 'E: open chests and take weapons · Q: roll the way you move · 1 to 3: switch weapon · M: map' : '';
  return f.ult >= 100 ? (input.noMouse ? 'L' : 'F') + ': Ultimate' : match.t < 20 ? input.noMouse ? 'J: attack, K: ability, L: ultimate, Tab: next enemy' : 'Tab: lock on to an enemy' : '';
}
let lastBeat = 0;
function ticking(m) { // Kuckucksuhren hört man im Takt, eine mit Alarm viel lauter
  const n = Math.floor(m.t / CLOCK.beat); if (n === lastBeat) return; lastBeat = n; let best = null;
  for (const f of m.fighters) if (f.alive && WEAPONS[f.weapon].id === 'cuckoo') { const d = f.id === me ? 0 : Math.hypot(f.x - view.eye.x, f.z - view.eye.z) / (f.alarm ? 34 : 14); if (d < 1 && (!best || d - (f.alarm ? 1 : 0) < best.d - (best.loud ? 1 : 0))) best = { d, loud: !!f.alarm }; }
  if (best) brawlSound({ type: 'tick', high: n % 2, loud: best.loud }, 1 - best.d);
}
function noise(m = match) { // Motoren und Wind nach Entfernung
  const l = { saw: 0, flame: 0, beam: 0, rev: 0, wind: active(m, m.fighters[me]) === 'storm' ? 1 : 0 };
  for (const f of m.fighters) { if (!f.alive) continue; const n = Math.max(0, 1 - Math.hypot(f.x - view.eye.x, f.z - view.eye.z) / 20), w = WEAPONS[f.weapon].id, on = f.act?.kind === 'atk' || f.ch; if (w === 'saw' || w === 'mower') { l.saw = Math.max(l.saw, n * (on ? 1 : .28)); if (on) l.rev = Math.max(l.rev, n); } if (w === 'flame' && on) l.flame = Math.max(l.flame, n); if (f.ch?.kind === 'beam') l.beam = Math.max(l.beam, n); }
  engines(l); ticking(m);
}
screen('menu'); $('loading').hidden = true;
const query = new URL(location.href).searchParams, code = query.get('room') ?? query.get('raum'); // alte Links gelten weiter
if (code) { $('code').value = code; enter('join', code.toUpperCase()); } else net.restore();
requestAnimationFrame(frame);
if (['localhost', '127.0.0.1'].includes(location.hostname)) window.arena = { get match() { return match; }, get me() { return me; }, view, input, begin, createBrawl, createBot, setBots: b => { bots = b; }, tick(s, dt = DT) { manual = true; for (let i = 0; i < Math.round(s / dt); i++) advance(dt, performance.now()); }, get mode() { return mode; } };
