// Anzeigen während des Kampfes.
import { $ } from '../menu.js';
import { clamp } from '../art.js';
import { WEAPONS, MODES, LIMIT, SORTED, RARITY } from './weapons.js';
import { EVENTS, active } from './events.js';
import { ranking, INTRO } from './sim.js';
import { SEAT, TEAM } from './view.js';

const HOW = { half: 'wurde halbiert', head: 'hat den Kopf verloren', boom: 'ist geplatzt', melt: 'ist durchgegart', squash: 'ist jetzt platt', drop: 'ist verblutet' };
const HAZARD = { bolt: 'Blitz', meteor: 'Meteorit', saws: 'Säge', bleed: 'Verblutet', flame: 'Verbrannt', duck: 'Riesenente' };
const MULTI = { 2: 'Doppelmord!', 3: 'Dreifach zerlegt!', 4: 'Viererpack!' }, STREAK = { 3: 'Metzger!', 5: 'Schlachtfest!', 8: 'Fleischgott!' };
const clockText = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
// Nur schreiben, was sich geändert hat
const cache = new WeakMap();
function put(node, key, value) {
  let c = cache.get(node); if (!c) cache.set(node, c = {});
  if (c[key] === value) return; c[key] = value;
  if (key === 'text') node.textContent = value; else if (key === 'hidden') node.hidden = value; else if (key === 'src') node.src = value; else if (key[0] === '.') node.classList.toggle(key.slice(1), value); else node.style.setProperty(key, value);
}

// owned() liefert die eigenen Waffen in fester Reihenfolge
export function makeHud(view, onPick, owned) {
  const color = (m, f) => m.mode === 'team' ? TEAM[f.team] : SEAT[f.id];
  const rows = [0, 1, 2, 3].map(() => { const r = el('div', 'row', $('scores')); return { r, img: el('img', '', r), name: el('span', '', r), score: el('b', '', r) }; });
  const tags = [0, 1, 2, 3].map(() => { const t = el('div', 'tag', $('tags')); return { t, name: el('span', '', t), hp: el('i', '', el('div', 'bar', t)) }; });
  const picks = new Map(SORTED.map(i => { const w = WEAPONS[i], b = el('button', '', $('picks')); b.title = w.name; b.style.setProperty('--c', w.color); b.style.setProperty('--r', RARITY[w.rarity].color); b.innerHTML = '<kbd></kbd>'; b.onclick = () => onPick(i); return [i, b]; }));
  function stock() { // nur was man besitzt, die ersten zehn mit Zifferntaste
    const mine = owned();
    for (const [i, b] of picks) { const n = mine.indexOf(i), key = b.querySelector('kbd'); b.hidden = n < 0; key.hidden = n > 9; key.textContent = (n + 1) % 10; }
  }
  const numbers = Array.from({ length: 22 }, () => ({ n: el('div', 'dmg', $('tags')), t: 0 }));
  let sayT = 0, next = 0, splat = 0, pain = 0, mark = 0, killer = null, feed = [], ready = true;

  function say(text, cls = '', time = 1.5) {
    const s = $('say'); s.textContent = text; s.className = cls; sayT = time; s.getAnimations().forEach(a => a.cancel());
    if (!document.body.classList.contains('calm')) s.animate([{ transform: 'translate(-50%,-50%) rotate(-4deg) scale(1.7)', opacity: 0 }, { transform: 'translate(-50%,-50%) rotate(-4deg) scale(1)', opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  }
  function onEvent(e, m, me) {
    const name = i => i === me ? 'Du' : m.fighters[i]?.name, f = m.fighters[e.who];
    switch (e.type) {
      case 'entrance': say(e.who === me ? 'Dein Auftritt!' : f.name, 'mid', 1); break;
      case 'count': say(String(e.n), 'big', .55); break;
      case 'start': say('Zerlegt sie!', 'big', 1.2); break;
      case 'hit':
        if (e.who === me) { pain = Math.min(1, pain + e.dmg / 60); splat = Math.min(1, splat + e.dmg / 90); }
        if (e.by === me && e.who !== me) {
          mark = .16; const d = numbers[next++ % 22], p = view.chest(e.who);
          if (p.ok) { d.t = .7; d.x = p.x + (Math.random() - .5) * 46; d.y = p.y - 34; d.n.textContent = Math.max(1, Math.round(e.dmg)); d.n.className = 'dmg' + (e.dmg > 45 ? ' huge' : ''); }
        }
        break;
      case 'sever': if (e.who === me) say({ 1: 'Linker Arm weg!', 2: 'Rechter Arm weg!', 4: 'Bein weg!', 8: 'Bein weg!', 16: 'Auge raus!', 32: 'Auge raus!' }[e.part], 'bad', 1.3); break;
      case 'kill': {
        const item = el('div', e.by === me || e.who === me ? 'mine' : '', $('feed')), a = m.fighters[e.by];
        if (a) { const s = el('b', '', item); s.textContent = a.name; s.style.color = color(m, a); }
        if (typeof e.weapon === 'number') el('img', '', item).src = view.weapon(e.weapon); else el('em', '', item).textContent = HAZARD[e.weapon] ?? '?';
        const v = el('b', '', item); v.textContent = f.name; v.style.color = color(m, f); feed.push({ item, t: 5 }); if (feed.length > 5) feed.shift().item.remove();
        if (e.who === me) { killer = { by: e.by, how: e.how, weapon: e.weapon }; splat = 1; }
        if (e.by === me) say(MULTI[e.multi] ?? STREAK[e.streak] ?? (e.first ? 'Erstes Blut!' : `${f.name} ${HOW[e.how] ?? 'ist Geschichte'}`), e.multi > 1 || STREAK[e.streak] ? 'big' : 'good', 1.6);
        else if (e.first) say('Erstes Blut!', 'mid', 1.2);
        if (e.next != null && e.by === me) say((e.last ? 'Letzte Waffe: ' : 'Neue Waffe: ') + WEAPONS[e.next].name, e.last ? 'big' : 'good', 1.8);
        else if (e.last && e.by !== me) say(`${a.name} hat die letzte Waffe!`, 'bad', 2);
        if (e.out) say(e.who === me ? 'Ausgeschieden!' : `${f.name} ist raus!`, 'bad', 2);
        break;
      }
      case 'spawn': if (e.who === me) { killer = null; splat = 0; say('Frisches Fleisch!', 'mid', .9); } break;
      case 'ult': if (e.who !== me) say(`${f.name}: ${WEAPONS[e.weapon].ult.name}!`, 'bad', 1.2); else say(WEAPONS[e.weapon].ult.name + '!', 'good', 1.3); break;
      case 'crown': say(e.who === me ? 'Du hast die Krone!' : `${f.name} hat die Krone!`, e.who === me ? 'good' : 'bad', 1.5); break;
      case 'event': say(EVENTS[e.kind].name + '!', 'big', 1.7); break;
      case 'hurry': say('Noch 30 Sekunden!', 'mid', 1.5); break;
      case 'overtime': say('Verlängerung!', 'big', 2); break;
      case 'end': say(m.result?.winners.includes(me) ? 'Sieg!' : 'Schluss!', 'big', 2.4);
    }
  }

  function update(m, me, dt, o) {
    const f = m.fighters[me], w = WEAPONS[f.weapon], team = m.mode === 'team', fight = m.phase === 'fight';
    if (sayT > 0 && (sayT -= dt) <= 0) $('say').textContent = '';
    put($('clock'), 'text', m.phase === 'intro' ? String(Math.max(1, Math.ceil(INTRO - m.t))) : m.over ? '+' + Math.floor(m.over) : clockText(m.end === 'time' ? m.clock : Math.floor(LIMIT - m.clock))); put($('clock'), '.last', fight && m.clock < 30);
    put($('modeName'), 'text', MODES[m.mode].name); put($('goalText'), 'text', m.mode === 'lives' ? 'Überlebe' : m.mode === 'ladder' ? `Waffe ${Math.min(m.goal, f.score + 1)} von ${m.goal}` : m.end === 'time' ? MODES[m.mode].timed : `Ziel: ${m.goal} ${MODES[m.mode].unit}`);
    const units = ranking(m); // Einzelne Kämpfer oder zwei Teams
    rows.forEach((r, i) => {
      const u = units[i]; put(r.r, 'hidden', !u); if (!u) return; const a = m.fighters[u.who[0]];
      put(r.r, '--c', team ? TEAM[u.team] : SEAT[a.id]); put(r.r, '.me', u.who.includes(me)); put(r.r, '.out', a.out); put(r.img, 'src', view.face(a.skin));
      put(r.name, 'text', team ? u.who.map(i => m.fighters[i].name).join(' + ') : a.name); put(r.score, 'text', m.mode === 'lives' ? '♥'.repeat(Math.min(8, u.lives)) || '✕' : String(Math.floor(u.score)));
    });
    for (const i of feed) if ((i.t -= dt) <= 0) i.item.remove(); feed = feed.filter(i => i.t > 0);

    tags.forEach((t, i) => {
      const a = m.fighters[i], p = a?.alive && i !== me && m.phase !== 'end' ? view.tag(i) : null, ok = !!p?.ok && !(active(m) === 'dark' && p.d > 12);
      put(t.t, 'hidden', !ok); if (!ok) return;
      t.t.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%) scale(${clamp(1.25 - p.d * .022, .62, 1.1).toFixed(2)})`;
      put(t.t, '--c', color(m, a)); put(t.t, '.target', o.target === i); put(t.name, 'text', (m.crown?.by === i ? '♛ ' : '') + a.name + (a.streak > 2 ? ` ×${a.streak}` : '')); put(t.hp, 'width', Math.max(0, a.hp).toFixed(0) + '%');
    });
    for (const d of numbers) { if (d.t <= 0) continue; d.t -= dt; d.y -= 62 * dt; put(d.n, 'opacity', clamp(d.t * 4).toFixed(2)); d.n.style.transform = `translate(${d.x}px,${d.y}px) translate(-50%,-50%)`; }

    put($('vitals'), 'hidden', !f.alive || m.phase === 'end'); put($('arms'), 'hidden', !f.alive || m.phase === 'end'); put($('cross'), 'hidden', !f.alive || !fight); put($('cross'), '.hit', (mark -= dt) > 0);
    put($('hp'), 'transform', `scaleX(${clamp(f.hp / 100).toFixed(3)})`); put($('hpText'), 'text', String(Math.max(0, Math.ceil(f.hp)))); put($('st'), 'transform', `scaleX(${clamp(f.st / 100).toFixed(3)})`); put($('vitals'), '.low', f.hp < 35);
    for (const p of $('body').querySelectorAll('[data-bit]')) put(p, '.lost', !!(f.lost & Number(p.dataset.bit)));
    put($('weaponImg'), 'src', view.weapon(f.weapon)); put($('weaponName'), 'text', w.name); put($('abiName'), 'text', w.abi.name); put($('ultName'), 'text', w.ult.name); put($('arms'), '--c', w.color);
    put($('abi'), '--k', (1 - clamp(f.cd / w.abi.cd)).toFixed(2)); put($('abi'), '.ready', !f.cd); put($('abiTime'), 'text', f.cd ? String(Math.ceil(f.cd)) : '');
    const full = f.ult >= 100; put($('ult'), '--k', (f.ult / 100).toFixed(2)); put($('ult'), '.ready', full); put($('ultTime'), 'text', full ? '' : Math.floor(f.ult) + '%');
    if (full && !ready && fight) say('Ultimate bereit!', 'good', 1.1); ready = full;

    const e = m.event; put($('event'), 'hidden', !e);
    if (e) { const d = EVENTS[e.kind], warn = e.t < 0; put($('event'), '.warning', warn); put($('eventName'), 'text', (warn ? 'Achtung: ' : '') + d.name); put($('eventHint'), 'text', d.hint); put($('eventBar'), 'transform', `scaleX(${clamp(warn ? -e.t / 3 : 1 - e.t / d.time).toFixed(3)})`); }
    const dead = !f.alive && m.phase !== 'end'; put($('dead'), 'hidden', !dead);
    if (dead) {
      const a = m.fighters[killer?.by]; put($('deadBy'), 'text', a ? `Zerlegt von ${a.name}` : `Erledigt: ${HAZARD[killer?.weapon] ?? 'Pech gehabt'}`);
      put($('deadIn'), 'text', f.out ? 'Du bist raus. Schau den anderen beim Sterben zu.' : `Neuer Körper in ${Math.max(0, f.wait).toFixed(1)}`); put($('picks'), 'hidden', f.out || m.mode === 'ladder');
      const chosen = f.pick ?? f.home ?? f.weapon; picks.forEach((b, i) => { put(b, '.on', i === chosen); if (!b.hidden && !b.firstElementChild.src) { const g = new Image(); g.src = view.weapon(i); g.alt = WEAPONS[i].name; b.prepend(g); } });
    }
    pain *= Math.exp(-3 * dt); splat *= Math.exp(-(f.alive ? .9 : .25) * dt);
    put($('pain'), 'opacity', Math.max(pain, f.alive && f.hp < 35 ? .35 + .15 * Math.sin(o.time * 6) : 0).toFixed(2)); put($('splat'), 'opacity', (splat > .04 ? splat * .6 : 0).toFixed(2));
    put($('blindL'), '.shut', f.alive && !!(f.lost & 16)); put($('blindR'), '.shut', f.alive && !!(f.lost & 32));
    put($('hintLine'), 'hidden', !o.hint); put($('hintLine'), 'text', o.hint ?? '');
  }
  return { update, onEvent, say, reset() { stock(); for (const i of feed) i.item.remove(); feed = []; killer = null; splat = pain = 0; sayT = 0; $('say').textContent = ''; for (const d of numbers) { d.t = 0; put(d.n, 'opacity', '0'); } } };
}

export function resultTable(m, me, view) {
  const list = [...m.fighters].sort((a, b) => (m.result.winners.includes(b.id) - m.result.winners.includes(a.id)) || b.score - a.score || b.kills - a.kills), t = el('table');
  t.innerHTML = '<thead><tr><th>Kämpfer</th><th>Kills</th><th>Tode</th><th>Teile verloren</th></tr></thead>'; const body = el('tbody', '', t);
  for (const f of list) { const r = el('tr', f.id === me ? 'sum' : '', body), c = el('td', '', r); const i = el('img', '', c); i.src = view.face(f.skin); i.alt = ''; c.append((m.result.winners.includes(f.id) ? '♛ ' : '') + f.name); for (const v of [f.kills, f.deaths, f.parts]) el('td', '', r).textContent = v; }
  return t;
}
