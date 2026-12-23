// Anzeigen während des Kampfes.
import { $ } from '../menu.js';
import { clamp } from '../art.js';
import { here } from './place.js';
import { WEAPONS, MODES, LIMIT, SORTED, RARITY } from './weapons.js';
import { EVENTS, active } from './events.js';
import { ranking, placement, INTRO } from './sim.js';
import { SEAT, TEAM } from './view.js';
import { hitDir } from './hit-dir.js';
import { seatOf, onBeat, planeOf, CLOCK } from './works-skills.js';
import { socksOf } from './gadget-skills.js';
import { cut } from './walls.js';
import { PERKS, PERK_KILL, perkIndex, perkText } from './perks.js';

const HOW = { half: 'got cut in half', head: 'lost their head', boom: 'popped', melt: 'is well done', squash: 'is flat now', drop: 'bled out' };
const HAZARD = { self: 'your own weapon', bolt: 'Lightning', meteor: 'Meteor', saws: 'Saw', bleed: 'Blood loss', flame: 'Fire', duck: 'Giant duck', zone: 'The zone', supply: 'Supply crate', spikes: 'Puff’s spikes', ...PERK_KILL };
const MULTI = { 2: 'Double kill!', 3: 'Triple butchery!', 4: 'Four-pack!' }, STREAK = { 3: 'Butcher!', 5: 'Slaughterfest!', 8: 'Meat God!' };
const CURSE = { blind: 'You can’t see a thing!', root: 'Stapled to the floor!', fear: 'Run from the goose!', dizzy: 'Left is right!', float: 'No gravity for you!', drop: 'Wrong exit!', frozen: 'Brain freeze!', miss: 'You can’t hit a thing!', launch: 'Up you go!',
  small: 'You shrank in the wash!', mute: 'Muted! No ability, no ultimate!', stuck: 'Stuck in concrete!', snap: 'You’re on a bungee! Stay close!', tow: 'Tied up! You can’t get away!', carry: 'Now boarding! Shake yourself loose!' };
const FIZZLE = { target: 'Nobody in reach', room: 'No room for a wall here', time: 'Nothing to rewind yet', plane: 'Hover works in flight. Throw a plane first!' };
// Meldungen zu Perks: für einen selbst und, wo es alle angeht, für die anderen
const PERK_SAY = { nine: ['Nine lives! Still standing!', 'good', 'refuses to die!'], headless: ['Headless! Keep swinging!', 'big', 'fights on without a head!'], final: ['FINAL FORM!', 'big', 'reached their final form!'], chicken: ['Chickening out!', 'mid'], rope: ['Tripped over guts!', 'bad'], parts: ['Spare part attached!', 'good'], potato: ['You’ve got the bomb!', 'bad'] };
const clockText = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
// Nur schreiben, was sich geändert hat
const cache = new WeakMap();
function put(node, key, value) {
  let c = cache.get(node); if (!c) cache.set(node, c = {});
  if (c[key] === value) return; c[key] = value;
  if (key === 'text') node.textContent = value;
  else if (key === 'hidden' || key === 'disabled' || key === 'src' || key === 'title') node[key] = value;
  else if (key === 'aria-pressed') { if (value === null) node.removeAttribute(key); else node.setAttribute(key, value); }
  else if (key[0] === '.') node.classList.toggle(key.slice(1), value);
  else node.style.setProperty(key, value);
}

// owned() liefert die eigenen Waffen in fester Reihenfolge
export function makeHud(view, onPick, owned) {
  const color = (m, f) => m.mode === 'team' ? TEAM[f.team] : SEAT[f.id % SEAT.length];
  const rows = [0, 1, 2, 3].map(() => { const r = el('div', 'row', $('scores')); return { r, img: el('img', '', r), name: el('span', '', r), score: el('b', '', r) }; });
  const tag = () => { const t = el('div', 'tag', $('tags')); return { t, name: el('span', '', t), hp: el('i', '', el('div', 'bar', t)) }; };
  const tags = [0, 1, 2, 3].map(tag); // Battle Royale braucht mehr, sie kommen bei Bedarf dazu
  const picks = new Map(SORTED.map(i => { const w = WEAPONS[i], b = el('button', '', $('picks')); b.title = w.name; b.style.setProperty('--c', w.color); b.style.setProperty('--r', RARITY[w.rarity].color); b.innerHTML = '<kbd></kbd>'; b.onclick = () => onPick(i); return [i, b]; }));
  // Nur was man besitzt, zehn je Seite, passend zu den Zifferntasten
  const PAGE = 10; let page = 0, last = null;
  function stock() {
    const mine = owned(), pages = Math.max(1, Math.ceil(mine.length / PAGE)); page = (page + pages) % pages;
    for (const [i, b] of picks) { const n = mine.indexOf(i); b.hidden = n < 0 || Math.floor(n / PAGE) !== page; b.style.order = n; b.querySelector('kbd').textContent = (n + 1) % 10; }
    $('pages').hidden = pages < 2; $('pageText').textContent = `Page ${page + 1} of ${pages}`;
  }
  const leaf = dir => { page += dir; stock(); };
  $('pagePrev').onclick = () => leaf(-1); $('pageNext').onclick = () => leaf(1);
  const numbers = Array.from({ length: 22 }, () => ({ n: el('div', 'dmg', $('tags')), t: 0 }));
  let sayT = 0, next = 0, splat = 0, pain = 0, mark = 0, done = 0, killer = null, feed = [], ready = true, test = null, body = 0;

  const from = hitDir($('hitDir'));

  function say(text, cls = '', time = 1.5) {
    const s = $('say'); s.textContent = text; s.className = cls; sayT = time; s.getAnimations().forEach(a => a.cancel());
    if (!document.body.classList.contains('calm')) s.animate([{ transform: 'translate(-50%,-50%) rotate(-4deg) scale(1.7)', opacity: 0 }, { transform: 'translate(-50%,-50%) rotate(-4deg) scale(1)', opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  }
  // Geschaffte Tagesaufgabe, läuft wie ein Abschuss oben rechts durch
  function quest(q) {
    const item = el('div', 'questDone', $('feed'));
    item.innerHTML = '<svg><use href="assets/icons.svg#check"/></svg>'; el('b', '', item).textContent = q.text; el('em', '', item).textContent = `+${q.pay}`;
    feed.push({ item, t: 6 });
  }

  // Battle Royale: was weit weg passiert, geht einen nichts an
  const away = (m, me, o, r) => { const f = m.fighters[me]; return m.royale && Math.hypot(o.x - f.x, o.z - f.z) > r; };
  const elsewhere = (m, me) => !!m.event?.area && away(m, me, m.event.area, m.event.area.r + 12);
  function onEvent(e, m, me) {
    const name = i => i === me ? 'You' : m.fighters[i]?.name, f = m.fighters[e.who]; from.onEvent(e, m, me);
    switch (e.type) {
      case 'count': say(String(e.n), 'big', .8); break;
      case 'cash': if (e.who === me) say(e.n ? `+${e.n} on your next hit!` : 'No damage taken, nothing to cash out', e.n ? 'good' : 'mid', 1.3); break;
      case 'paid': if (e.who === me) say('Debt cancelled!', 'good', 1.3); break;
      case 'fizzle': if (e.who === me && FIZZLE[e.why]) say(FIZZLE[e.why], 'mid', 1); break;
      case 'flip': if (e.to === me) say('Channel switched!', 'bad', 1.1); break;
      case 'snapback': if (e.who === me) say('Snap!', 'bad', .8); break;
      case 'rung': if (e.who === me) say('Wake up!', 'bad', 1.1); break;
      case 'loose': if (e.who === me) say('Free!', 'good', .9); break;
      case 'masks': if (e.who !== me && m.fighters[me].mask) say('Who is who?', 'mid', 1.3); break;
      case 'stomp': if (e.by === me) say('Boing!', 'good', .7); break;
      case 'curse': if (e.who === me && CURSE[e.kind]) say(CURSE[e.kind], 'bad', 1.2); break;
      case 'perk': {
        const s = PERK_SAY[e.id], mine = e.who === me;
        if (s && (mine || s[2])) say(mine ? s[0] : `${f.name} ${s[2]}`, mine ? s[1] : 'bad', 1.4);
        else if (mine && e.id === 'candy') say(e.what === 'ult' ? `+${e.n}% ultimate` : `+${e.n} health`, 'good', .9);
        else if (mine && e.id === 'crowd') say(e.what === 'bomb' ? 'The crowd threw a grenade!' : 'A gift from the crowd!', e.what === 'bomb' ? 'bad' : 'good', 1.5);
        break;
      }
      case 'mend': if (e.who === me) say('Good as new!', 'good', 1.2); break;
      case 'start':
        if (m.mode !== 'ladder') for (const o of m.fighters) if (WEAPONS[o.weapon].rarity === 'mythic') { // alle sollen es wissen
          const item = el('div', 'mythic', $('feed')), n = el('b', '', item); n.textContent = o.name; n.style.color = color(m, o); el('img', '', item).src = view.weapon(o.weapon); el('em', '', item).textContent = WEAPONS[o.weapon].name; feed.push({ item, t: 8 });
        }
        say('Tear them apart!', 'big', 1.2); break;
      case 'hit':
        if (e.who === me && f.fly) body = 1.2; // im Flug sieht man den eigenen Körper nicht
        if (e.who === me) { pain = Math.min(1, pain + e.dmg / 60); splat = Math.min(1, splat + e.dmg / 90); }
        if (e.by === me && e.who !== me) {
          mark = .16; const d = numbers[next++ % 22], p = view.chest(e.who);
          if (p.ok) { d.t = .7; d.x = p.x + (Math.random() - .5) * 46; d.y = p.y - 34; d.n.textContent = Math.max(1, Math.round(e.dmg)); d.n.className = 'dmg' + (e.dmg > 45 ? ' huge' : ''); }
        }
        break;
      case 'dot': // Gift und Stacheln: kleine Zahl in eigener Farbe, ohne Trefferanzeige
        if (e.by === me && e.who !== me) { const d = numbers[next++ % 22], p = view.chest(e.who); if (p.ok) { d.t = .6; d.x = p.x + (Math.random() - .5) * 46; d.y = p.y - 30; d.n.textContent = Math.max(1, Math.round(e.dmg)); d.n.className = 'dmg ' + e.kind; } }
        break;
      case 'regrow': if (e.who === me) say({ 1: 'Left arm grew back!', 2: 'Right arm grew back!', 4: 'Leg grew back!', 8: 'Leg grew back!', 16: 'Eye grew back!', 32: 'Eye grew back!' }[e.part], 'good', 1.3); break;
      case 'puff': if (e.who === me) say('Puffed up! Melee hits sting back', 'good', 1.1); break;
      case 'steal': if (e.from === me) say('Stamina stolen!', 'bad', .8); break;
      case 'sting': if (e.who === me) say('Ouch, spikes!', 'bad', .8); break;
      case 'sever': if (e.who === me) say({ 1: 'Left arm gone!', 2: 'Right arm gone!', 4: 'Leg gone!', 8: 'Leg gone!', 16: 'Eye out!', 32: 'Eye out!' }[e.part], 'bad', 1.3); break;
      case 'kill': {
        if (m.practice) { if (e.who === me) { killer = { by: -1, weapon: 'self' }; splat = 1; } else say('Dummy destroyed!', 'good', 1.4); break; }
        const item = el('div', e.by === me || e.who === me ? 'mine' : '', $('feed')), a = m.fighters[e.by];
        if (a) { const s = el('b', '', item); s.textContent = a.name; s.style.color = color(m, a); }
        if (typeof e.weapon === 'number') el('img', '', item).src = view.weapon(e.weapon); else el('em', '', item).textContent = HAZARD[e.weapon] ?? '?';
        const v = el('b', '', item); v.textContent = f.name; v.style.color = color(m, f); feed.push({ item, t: 5 }); if (feed.length > 5) feed.shift().item.remove();
        if (e.who === me) { killer = { by: e.by, how: e.how, weapon: e.weapon }; splat = 1; }
        if (e.by === me && m.royale) done = .5; // eigenes Zeichen im Fadenkreuz
        if (e.by === me) say(MULTI[e.multi] ?? STREAK[e.streak] ?? (e.first ? 'First blood!' : `${f.name} ${HOW[e.how] ?? 'is history'}`), e.multi > 1 || STREAK[e.streak] ? 'big' : 'good', 1.6);
        else if (e.first) say('First blood!', 'mid', 1.2);
        if (e.next != null && e.by === me) say((e.last ? 'Last weapon: ' : 'New weapon: ') + WEAPONS[e.next].name, e.last ? 'big' : 'good', 1.8);
        else if (e.last && e.by !== me) say(`${a.name} has the last weapon!`, 'bad', 2);
        if (e.out) say(e.who === me ? 'You’re out!' : `${f.name} is out!`, 'bad', 2);
        break;
      }
      case 'spawn': if (e.who === me) { killer = null; splat = 0; say('Fresh meat!', 'mid', .9); } break;
      case 'ult': if (e.who !== me && away(m, me, f, 45)) break; if (e.who !== me) say(`${f.name}: ${WEAPONS[e.weapon].ult.name}!`, 'bad', 1.2); else say(WEAPONS[e.weapon].ult.name + '!', 'good', 1.3); break;
      case 'left': say(`${f.name} left!`, 'bad', 2); break;
      case 'crown': say(e.who === me ? 'You have the crown!' : `${f.name} has the crown!`, e.who === me ? 'good' : 'bad', 1.5); break;
      case 'event': if (elsewhere(m, me)) break; say(EVENTS[e.kind].name + '!', 'big', 1.7); break;
      case 'hurry': say('30 seconds left!', 'mid', 1.5); break;
      case 'overtime': say('Overtime!', 'big', 2); break;
      case 'end': say(m.result?.winners.includes(me) ? 'You win!' : 'It’s over!', 'big', 2.4);
    }
  }

  function update(m, me, dt, o) {
    const f = m.fighters[me], w = WEAPONS[f.weapon], team = m.mode === 'team', fight = m.phase === 'fight';
    if (sayT > 0 && (sayT -= dt) <= 0) $('say').textContent = '';
    put($('clock'), 'text', m.phase === 'intro' ? String(clamp(Math.ceil(INTRO - m.t), 1, 3)) : m.over ? '+' + Math.floor(m.over) : clockText(m.end === 'time' ? m.clock : Math.floor(LIMIT - m.clock))); put($('clock'), '.last', fight && m.clock < 30);
    if (m.royale) { // Battle Royale: Uhr zeigt die Runde, darunter wer noch lebt
      put($('clock'), 'text', clockText(m.phase === 'end' ? 0 : m.t)); put($('clock'), '.last', false);
      put($('modeName'), 'text', 'Battle Royale'); put($('goalText'), 'text', `${m.fighters.filter(o => !o.out && !o.gone).length} left`);
    } else { put($('modeName'), 'text', MODES[m.mode].name); put($('goalText'), 'text', m.mode === 'lives' ? 'Survive' : m.mode === 'ladder' ? `Weapon ${Math.min(m.goal, f.score + 1)} of ${m.goal}` : m.end === 'time' ? MODES[m.mode].timed : `Goal: ${m.goal} ${MODES[m.mode].unit}`); }
    if (m.practice) { // Schaden an der Puppe seit dem ersten Treffer
      const d = m.fighters[1]; test ??= { hp: d.hp, sum: 0, from: 0, to: 0 };
      if (d.hp < test.hp) { if (!test.from || m.t - test.to > 4) Object.assign(test, { sum: 0, from: m.t }); test.sum += test.hp - d.hp; test.to = m.t; }
      test.hp = d.hp; put($('modeName'), 'text', 'Total damage'); put($('clock'), 'text', String(Math.round(test.sum))); put($('goalText'), 'text', `${Math.round(test.sum / Math.max(1, test.to - test.from))} per second`);
    }
    const units = m.practice ? [] : ranking(m); // Einzelne Kämpfer oder zwei Teams
    rows.forEach((r, i) => {
      const u = units[i]; put(r.r, 'hidden', !u); if (!u) return; const a = m.fighters[u.who[0]];
      put(r.r, '--c', team ? TEAM[u.team] : SEAT[a.id % SEAT.length]); put(r.r, '.me', u.who.includes(me)); put(r.r, '.out', a.out); put(r.img, 'src', view.face(a.skin));
      put(r.name, 'text', team ? u.who.map(i => m.fighters[i].name).join(' + ') : a.name); put(r.score, 'text', m.mode === 'lives' ? u.lives > 8 ? `♥ ${u.lives}` : '♥'.repeat(Math.max(0, u.lives)) || '✕' : String(Math.floor(u.score)));
    });
    for (const i of feed) if ((i.t -= dt) <= 0) i.item.remove(); feed = feed.filter(i => i.t > 0);

    while (tags.length < m.fighters.length) tags.push(tag());
    tags.forEach((t, i) => {
      const a = m.fighters[i];
      // Auf der Insel verrät kein Name, wer hinter einer Wand oder weit weg steht. Die Prüfung reicht ein paar Mal je Sekunde.
      if (m.royale && a) { if ((m.tick + i) % 8 === 0 || t.lost === undefined) { const v = seatOf(m, m.fighters[o.eye ?? me]); t.lost = Math.hypot(a.x - v.x, a.z - v.z) > 45 || here.hidden(v, a); } if (t.lost) { put(t.t, 'hidden', true); return; } }
      const p = a?.alive && !a.far && !a.chute && i !== me && m.phase !== 'end' && !(a.mask && !(team && a.team === f.team)) && !view.veiled(m, o.eye ?? me, i) && !(m.walls && cut(m.walls, seatOf(m, m.fighters[o.eye ?? me]), a, 1.4)) ? view.tag(i) : null, ok = !!p?.ok && !(active(m, f) === 'dark' && p.d > 12);
      put(t.t, 'hidden', !ok); if (!ok) return;
      t.t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%) scale(${clamp(1.25 - p.d * .022, .62, 1.1).toFixed(2)})`;
      put(t.t, '--c', color(m, a)); put(t.t, '.target', o.target === i); put(t.name, 'text', (m.crown?.by === i ? '♛ ' : '') + (f.perk === 'grudge' && f.foe === i ? '☠ ' : '') + a.name + (a.dummy ? ` ${Math.ceil(a.hp)}` : a.streak > 2 ? ` ×${a.streak}` : '')); put(t.hp, 'width', Math.max(0, a.hp / (a.max ?? 100) * 100).toFixed(0) + '%');
    });
    for (const d of numbers) { if (d.t <= 0) continue; d.t -= dt; d.y -= 62 * dt; put(d.n, 'opacity', clamp(d.t * 4).toFixed(2)); d.n.style.transform = `translate(${d.x}px,${d.y}px) translate(-50%,-50%)`; }

    put($('vitals'), 'hidden', !f.alive || m.phase === 'end'); put($('arms'), 'hidden', !f.alive || m.phase === 'end'); put($('cross'), 'hidden', !f.alive || !fight); put($('cross'), '.hit', (mark -= dt) > 0); put($('cross'), '.kill', (done -= dt) > 0);
    from.update(f, o.yaw, dt, f.alive && fight);
    put($('hp'), 'transform', `scaleX(${clamp(f.hp / (f.max ?? 100)).toFixed(3)})`); const owed = f.tab ? Math.round(f.tab.owed.reduce((n, x) => n + x.n, 0)) : 0; put($('hpText'), 'text', String(Math.max(0, Math.ceil(f.hp))) + (owed ? ` − ${owed}` : '')); put($('hpText'), '.debt', !!owed); put($('st'), 'transform', `scaleX(${clamp(f.st / 100).toFixed(3)})`); put($('vitals'), '.low', f.hp < .35 * (f.max ?? 100));
    for (const p of $('body').querySelectorAll('[data-bit]')) put(p, '.lost', !!(f.lost & Number(p.dataset.bit)));
    put($('perkImg'), 'hidden', !f.perk);
    if (f.perk) {
      const p = perkIndex(f.perk);
      put($('perkImg'), 'src', view.perk(p));
      put($('perkImg'), 'title', `${PERKS[p].name} · ${perkText(p, f.lv)}`);
    }
    put($('weaponImg'), 'src', view.weapon(f.weapon, f.coats)); put($('weaponName'), 'text', w.name + (f.pig ? ` +${f.pig * 10}%` : '') + (w.id === 'washer' ? ` ${socksOf(f)}/6` : '')); put($('abiName'), 'text', w.abi.name); put($('ultName'), 'text', w.ult.name); put($('arms'), '--c', w.color);
    const auto = !!w.abi.passive, cd = auto ? 0 : f.cd; put(document.body, '.passive', auto); // wirkt von selbst, also keine Taste und keine Abklingzeit
    put($('abi'), '--k', (1 - clamp(cd / (w.abi.cd || 1))).toFixed(2)); put($('abi'), '.ready', !cd && !f.mute); put($('abi'), '.muted', !!f.mute); put($('ult'), '.muted', !!f.mute); put($('abiTime'), 'text', cd ? String(Math.ceil(cd)) : auto && f.orbit ? String(f.orbit) : '');
    const full = f.ult >= 100; put($('ult'), '--k', (f.ult / 100).toFixed(2)); put($('ult'), '.ready', full && !f.mute); put($('ultTime'), 'text', full ? '' : Math.floor(f.ult) + '%');
    if (o.touch) {
      // Auf Touchgeräten sind die Anzeigen gleichzeitig die Tasten.
      const ability = $('touchAbility'), ult = $('touchUlt');
      put($('touchLock'), 'aria-pressed', o.target != null);
      put($('touchWeapon'), 'src', view.weapon(f.weapon, f.coats));
      put(ability, 'disabled', auto);
      put(ability.lastElementChild, 'text', auto ? 'Passive' : w.abi.hold ? 'Scope' : 'Ability');
      put(ability.firstElementChild, 'text', cd ? Math.ceil(cd) + 's' : auto && f.orbit ? String(f.orbit) : '');
      put(ability, '.ready', !cd && !auto); put(ability, 'aria-pressed', w.abi.hold ? !!f.scope : null);
      put(ult.firstElementChild, 'text', full ? '' : Math.floor(f.ult) + '%');
      put(ult, '.ready', full);
    }
    if (full && !ready && fight) say('Ultimate ready!', 'good', 1.1); ready = full;

    const eye = m.fighters[o.eye ?? me]; put($('scope'), 'hidden', !eye?.scope || !eye.alive || m.phase === 'end'); // auch beim Zuschauen
    // Fünfte Waffenlieferung: Schaum, Tarnung, Takt und Flug
    const live = f.alive && m.phase !== 'end', craft = live ? planeOf(m, f) : null; body = craft ? body - dt : 0;
    put($('foam'), 'hidden', !live || !view.soaked(m)); put($('camo'), 'hidden', !live || !f.camo); put($('camo'), '.on', !!f.camo?.on); put($('beat'), 'hidden', !live || w.id !== 'cuckoo' || !fight); put($('flight'), 'hidden', !craft);
    if (w.id === 'cuckoo') { const p = 1 - (((m.t % CLOCK.beat) + CLOCK.beat) % CLOCK.beat) / CLOCK.beat; put($('beat'), '--b', p.toFixed(2)); put($('beat'), '.now', onBeat(m.t)); put($('beat'), '.alarm', !!f.alarm); put($('beatText'), 'text', f.alarm ? String(Math.ceil(f.alarm.t)) : ''); }
    if (craft) { put($('flightTime'), 'text', craft.stop ? `Hovering ${craft.stop.toFixed(1)}` : Math.max(0, craft.left).toFixed(1)); put($('flight'), '.hit', body > 0); put($('flightBody'), 'text', body > 0 ? 'Your body is under attack!' : `Your body: ${Math.max(0, Math.ceil(f.hp))} health`); }
    const e = elsewhere(m, me) ? null : m.event; put($('event'), 'hidden', !e);
    if (e) { const d = EVENTS[e.kind], warn = e.t < 0; put($('event'), '.warning', warn); put($('eventName'), 'text', (warn ? 'Incoming: ' : '') + d.name); put($('eventHint'), 'text', d.hint); put($('eventBar'), 'transform', `scaleX(${clamp(warn ? -e.t / 3 : 1 - e.t / d.time).toFixed(3)})`); }
    put($('suction'), 'hidden', !f.blind || !f.alive || m.phase === 'end'); for (const [box, k] of [['frost', f.frozen], ['haze', f.miss], ['pouch', f.ch?.kind === 'pouch'], ['bill', f.tab]]) put($(box), 'hidden', !k || !f.alive || m.phase === 'end');
    const dead = !f.alive && m.phase !== 'end', now = o.pick + (dead ? ' tot' : '');
    if (now !== last) { last = now; const n = owned().indexOf(o.pick); if (n >= 0) page = Math.floor(n / PAGE); stock(); } // Seite folgt der Auswahl
    put($('dead'), 'hidden', !dead || m.royale && f.out); // Battle Royale: Zuschauen ohne Tafel
    put($('touch'), 'hidden', !f.alive || m.phase === 'end');
    if (dead) {
      const a = m.fighters[killer?.by]; put($('deadBy'), 'text', a ? `Butchered by ${a.name}` : `Killed by: ${HAZARD[killer?.weapon] ?? 'bad luck'}`);
      put($('deadIn'), 'text', f.out ? 'You’re out. Watch the others die.' : `${m.royale ? 'Back to the drop in' : 'New body in'} ${Math.max(0, f.wait).toFixed(1)}`); const choose = !f.out && m.mode !== 'ladder' && !m.random && !m.royale; put($('picks'), 'hidden', !choose); put($('pickName'), 'hidden', !choose); put($('pagesBox'), 'hidden', !choose); put($('pickHint'), 'hidden', !choose || o.touch || owned().length < 2);
      const chosen = o.pick; put($('pickName'), 'text', 'Next weapon: ' + WEAPONS[chosen].name); picks.forEach((b, i) => { put(b, '.on', i === chosen); if (!b.hidden && !b.firstElementChild.src) { const g = new Image(); g.src = view.weapon(i); g.alt = WEAPONS[i].name; b.prepend(g); } });
    }
    pain *= Math.exp(-3 * dt); splat *= Math.exp(-(f.alive ? .9 : .25) * dt);
    put($('pain'), 'opacity', Math.max(pain, f.alive && f.hp < .35 * (f.max ?? 100) ? .35 + .15 * Math.sin(o.time * 6) : 0).toFixed(2)); put($('splat'), 'opacity', (splat > .04 ? splat * .6 : 0).toFixed(2));
    put($('blindL'), '.shut', f.alive && !!(f.lost & 16)); put($('blindR'), '.shut', f.alive && !!(f.lost & 32));
    put($('hintLine'), 'hidden', !o.hint); put($('hintLine'), 'text', o.hint ?? '');
  }
  return { update, onEvent, say, quest, leaf, slot: n => owned()[page * PAGE + n], reset() { test = last = null; page = 0; stock(); for (const i of feed) i.item.remove(); feed = []; killer = null; splat = pain = 0; sayT = 0; from.clear(); $('say').textContent = ''; for (const d of numbers) { d.t = 0; put(d.n, 'opacity', '0'); } } };
}

export function resultTable(m, me, view) {
  const list = m.royale ? [...m.fighters].sort((a, b) => placement(m, a.id).place - placement(m, b.id).place || b.kills - a.kills) // Battle Royale: nach Platz
    : [...m.fighters].sort((a, b) => (m.result.winners.includes(b.id) - m.result.winners.includes(a.id)) || b.score - a.score || b.kills - a.kills), t = el('table');
  t.innerHTML = `<thead><tr><th>Fighter</th><th>Kills</th><th>Deaths</th><th>${m.royale ? 'Place' : 'Parts lost'}</th></tr></thead>`; const body = el('tbody', '', t);
  for (const f of list) { const r = el('tr', f.id === me ? 'sum' : '', body), c = el('td', '', r); const i = el('img', '', c); i.src = view.face(f.skin); i.alt = ''; c.append((m.result.winners.includes(f.id) ? '♛ ' : '') + f.name); for (const v of [f.kills, f.deaths, m.royale ? '#' + placement(m, f.id).place : f.parts]) el('td', '', r).textContent = v; }
  return t;
}
