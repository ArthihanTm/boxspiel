// Battle Royale im Browser: Welt einhängen, Anzeigen, Zuschauen, Spiel gegen Bots.
// Wird erst geladen, wenn jemand Battle Royale wählt, die Map kostet beim Laden etwas Zeit.
import { socksOf } from '../brawl/gadget-skills.js';
import { use } from '../brawl/place.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { full } from '../brawl/sim.js';
import { sensed } from '../brawl/traits.js';
import { botNames } from '../brawl/bots.js';
import { photos, fitIcon } from '../props.js';
import { V } from '../art.js';
import { createRoyale, ROYALE, STAGES, ITEMS, POUCHES, SUPPLY, choice, hotspot, missing } from './rules.js';
import { ARMS } from './arms.js';
import { createRoyaleBot } from './bots.js';
import { armBots } from '../brawl/perks.js';
import { ROYALE_PLACE } from './place.js';
import { makeRoyaleStage, goodModel } from './scene.js';
import { SEE, focus, passing, unpack } from './wire.js';
import { MAP } from './map.js';
import { BOXERS } from '../roster.js';
import { STYLE } from './style.js';

export { ROYALE_PLACE };
const FAR = 1200; // Sichtweite der Kamera auf der großen Map
const clockText = s => `${Math.floor(Math.max(0, Math.ceil(s)) / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.append(e); return e; };

const GOODS = ['snack', 'feast', 'shard', 'plate', 'supply'], GIVES = k => (ITEMS[k].heal ? `+${ITEMS[k].heal} health` : `+${ITEMS[k].armor} shield`);

export function royaleClient({ view, hud, choose, grab }) {
  let stage = null, watch = null, base = null, drawn = 0, told = 0, rolled = null, gone = new Set(), stageNo = -1, wasMoving = null, taught = 0, span = 1, watched = -1, panelOf = '';
  const box = el('div', '', document.getElementById('game')); box.id = 'royaleHud'; box.hidden = true;
  if (!document.getElementById('royaleStyle')) { const s = el('style', '', document.head); s.id = 'royaleStyle'; s.textContent = STYLE; }
  const gale = el('div', '', box); gale.id = 'rStorm'; // Bildrand außerhalb der Zone
  const side = el('div', '', box); side.id = 'rSide';
  const frame = el('div', 'rCard', side), map = el('canvas', '', frame), ctx = map.getContext('2d'); frame.id = 'rMap'; map.width = map.height = 400; el('kbd', '', frame, 'M');
  const zone = el('div', 'rCard', side); zone.id = 'rZone';
  const line = () => { const p = el('p', '', zone); return { name: el('span', '', p), time: el('b', '', p), p }; }, closing = line(), lives = line(), hits = line(), bar = el('i', '', zone);
  const big = el('div', 'rCard', box), head = el('header', '', big); big.id = 'rBig'; big.hidden = true; el('h3', '', head, MAP.name);
  const close = el('span', '', head); el('kbd', '', close, 'M'); close.append('Close');
  const chart = el('canvas', '', big), wide = chart.getContext('2d'); chart.width = chart.height = 1100;
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !box.hidden && !e.repeat && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) { big.hidden = !big.hidden; drawn = 0; } });
  for (const e of [frame, big]) e.addEventListener('pointerdown', ev => { ev.preventDefault(); big.hidden = !big.hidden; drawn = 0; }); // Handy: Karte antippen
  const name = el('div', '', box); name.id = 'rName';
  const slots = el('div', '', box); slots.id = 'rSlots';
  const cells = [0, 1, 2].map(i => { const d = el('div', '', slots), img = el('img', '', d); img.alt = ''; el('kbd', '', d, String(i + 1)); return { d, img, w: null }; });
  const pictures = {}, pouches = POUCHES.map((_, i) => { const d = el('div', 'pouch', slots), img = el('img', '', d), n = el('b', '', d); img.alt = ''; el('kbd', '', d, String(i + 4)); return { d, img, n, kind: null }; });
  [...cells, ...pouches].forEach((c, i) => c.d.addEventListener('pointerdown', e => { e.preventDefault(); choose(i); })); // Handy: antippen
  const sip = el('div', 'rCard', box), sipText = el('span', '', sip), sipBar = el('i', '', sip); sip.id = 'rSip'; sip.hidden = true;
  const prompt = el('div', 'rCard', box); prompt.id = 'rPrompt'; prompt.hidden = true; el('kbd', '', prompt, 'E');
  const picture = el('img', '', prompt), words = el('span', '', prompt), what = el('b', '', words), detail = el('small', '', words); picture.alt = ''; prompt.addEventListener('pointerdown', e => { e.preventDefault(); grab(); });
  const useKey = document.getElementById('touchUse'), [usePic, , useText] = useKey.children, jumpText = document.querySelector('#pads [data-do=jump] span'); // die Knöpfe unter dem rechten Daumen
  const watching = el('div', 'rCard', box); watching.id = 'rWatch'; watching.hidden = true;
  const set = (e, text) => { if (e.textContent !== text) e.textContent = text; };
  const shield = el('div', '', null); shield.id = 'rShield'; const shieldBar = el('i', '', shield);

  function build() {
    if (stage) return stage;
    stage = makeRoyaleStage(view.scene);
    stage.prime(view.renderer); base = stage.minimap(1536, 1536);
    for (const _ of photos(view.renderer, GOODS.map(k => s => { const g = goodModel(k); g.scale.setScalar(1); s.add(g); fitIcon(g); }), [...GOODS.keys()], (i, url) => { pictures[GOODS[i]] = url; })) { /* alle Bilder gleich fertig machen */ }
    return stage;
  }
  const FULL = MAP.size * 1.02, CLOSE = 240; // Meter auf der großen und auf der kleinen Karte
  let hatch = null;
  function stripes(ctx) { // außerhalb der Zone: schräge Streifen
    if (hatch) return hatch;
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 24; g.fillStyle = '#7a35c98c'; g.fillRect(0, 0, 24, 24); g.strokeStyle = '#4c1c8c8c'; g.lineWidth = 7;
    for (const o of [-24, 0, 24]) { g.beginPath(); g.moveTo(o - 4, 28); g.lineTo(o + 28, -4); g.stroke(); } return hatch = ctx.createPattern(c, 'repeat');
  }
  function drawMap(ctx, m, f, span) {
    const map = ctx.canvas, full = span === FULL, k = map.width / span, u = full ? 1.5 : 1.35, lim = (FULL - span) / 2, cx = Math.max(-lim, Math.min(lim, f?.x ?? 0)), cz = Math.max(-lim, Math.min(lim, f?.z ?? 0)), px = base.width / FULL, INK = '#1b1f3b';
    const at = ([x, z]) => [map.width / 2 + (x - cx) * k, map.height / 2 + (z - cz) * k], len = r => r * k;
    const loop = (x, z, r, color, width, dash = []) => { for (const [w, c] of [[width + 4 * u, INK], [width, color]]) { ctx.setLineDash(w === width ? dash : []); if (w !== width && dash.length) continue; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(...at([x, z]), len(r), 0, Math.PI * 2); ctx.stroke(); } ctx.setLineDash([]); };
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(base, (cx - span / 2 + FULL / 2) * px, (cz - span / 2 + FULL / 2) * px, span * px, span * px, 0, 0, map.width, map.height);
    const s = m.storm, e = m.event;
    ctx.fillStyle = stripes(ctx); ctx.beginPath(); ctx.rect(0, 0, map.width, map.height); ctx.arc(...at([s.x, s.z]), len(Math.max(0, s.r)), 0, Math.PI * 2, true); ctx.fill();
    loop(s.x, s.z, Math.max(0, s.r), '#c98bff', 4 * u);
    if (s.to && s.to.r < s.r - .5) loop(s.to.x, s.to.z, Math.max(.5, s.to.r), '#fff', 3.5 * u, [11 * u, 7 * u]);
    if (e?.area) loop(e.area.x, e.area.z, e.area.r, '#ff4060', 3 * u);
    const words = (text, x, y, px, color) => { ctx.font = `400 ${px}px Titan, sans-serif`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; ctx.lineWidth = px * .34; ctx.strokeStyle = INK; ctx.fillStyle = color; ctx.strokeText(text, x, y); ctx.fillText(text, x, y); };
    if (m.roll) { // Hotspot: goldener Stern
      const h = hotspot(m.roll), [a, b] = at([h.x, h.z]), R = full ? 24 : 20; if (full) loop(h.x, h.z, h.r, '#ffd45e', 4 * u, [10 * u, 8 * u]);
      ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? R * .48 : R; ctx.lineTo(a + Math.cos(q) * r, b + Math.sin(q) * r); } ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#ffd45e'; ctx.fill();
    }
    if (full) { const taken = []; for (const p of MAP.pois) { ctx.font = '400 25px Titan, sans-serif'; const w = ctx.measureText(p.name).width / 2 + 9; let [a, b] = at([p.x, p.z]); a = Math.max(w, Math.min(map.width - w, a)); b -= 34; for (let t = 0; t < 8 && taken.some(o => Math.abs(o[0] - a) < o[2] + w && Math.abs(o[1] - b) < 29); t++) b += t % 2 ? -29 * (t + 1) : 29 * (t + 1); taken.push([a, b, w]); words(p.name, a, b, 25, '#fff6e3'); } }
    for (const d of m.drops ?? []) { // Supply Drop: Kiste am Ballon, am Rand der kleinen Karte bleibt sie sichtbar
      const q = full ? 1.9 : 1.75, edge = 17 * q; let [a, b] = at([d.x, d.z]); a = Math.max(edge, Math.min(map.width - edge, a)); b = Math.max(edge, Math.min(map.height - edge, b));
      ctx.save(); ctx.translate(a, b + 6 * q); ctx.scale(q, q); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = INK;
      if (d.left > 0) { ctx.beginPath(); ctx.moveTo(-4, -4); ctx.lineTo(-7, -14); ctx.moveTo(4, -4); ctx.lineTo(7, -14); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -17, 9.5, 0, Math.PI * 2); ctx.fillStyle = '#ff4060'; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, -17, 3.6, 9.5, 0, 0, Math.PI * 2); ctx.fillStyle = '#fff6e3'; ctx.fill(); }
      ctx.beginPath(); ctx.roundRect(-8, -7, 16, 14, 4); ctx.fillStyle = '#ffd45e'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff4060'; ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    if (!f) return;
    const [x, y] = at([f.x, f.z]); // man selbst: Pfeil mit hellem Rand
    ctx.save(); ctx.translate(x, y); ctx.scale(full ? 2.1 : 1.9, full ? 2.1 : 1.9); ctx.rotate(Math.PI - f.yaw); ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(8, 9); ctx.lineTo(0, 4.5); ctx.lineTo(-8, 9); ctx.closePath();
    for (const [w, c] of [[8.5, INK], [4.5, '#fff6e3']]) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); } ctx.fillStyle = '#ff4060'; ctx.fill(); ctx.restore();
  }
  // Was in Reichweite liegt: { text, detail, weapon }
  function near(m, f) {
    if (!f?.alive || f.chute) return null;
    const reach = p => Math.hypot(p.x - f.x, p.z - f.z) < ROYALE.reach && Math.abs((p.y ?? 0) - f.y) < 1.6;
    const chest = MAP.chests.find((c, i) => !m.opened.includes(i) && !gone.has(i) && reach(c));
    if (chest) return { text: 'Open chest', detail: ['', 'Common loot', 'Better loot', 'Best loot'][chest.tier] };
    if (m.drops?.some(d => !d.left && Math.hypot(d.x - f.x, d.z - f.z) < ROYALE.reach + .6 && Math.abs(d.y - f.y) < 1.6)) return { text: 'Open supply drop', detail: 'Epic weapons or better', image: pictures.supply, tone: '#ffb53c' };
    const gun = (m.loot ?? []).filter(l => l.kind === 'gun' && reach(l)).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
    if (!gun) return null;
    const w = WEAPONS[gun.weapon], full = !f.bag.includes(-1), range = ARMS[gun.weapon].atk;
    return { gun: true, text: w.name, image: view.weapon(gun.weapon), tone: RARITY[w.rarity].color, detail: `${RARITY[w.rarity].name} · ${range.kind === 'melee' ? 'Melee' : `${Math.round(range.range)} m`}${full ? ` · swaps ${WEAPONS[f.bag[f.slot]]?.name ?? ''}` : ''}` };
  }

  return {
    get loaded() { return !!stage; }, unpack, passing,
    // Schüsse hört man leise auch von weit her
    carries: (e, far) => e.type === 'attack' && far < SEE && ARMS[e.weapon]?.atk.kind === 'ray',
    // Spiel gegen 24 Bots
    solo({ name, skin, weapon, perks, coats, level = 'mittel' }) {
      const seed = Math.floor(Math.random() * 2 ** 32), names = botNames(ROYALE.seats, seed);
      const players = armBots([{ name, skin, weapon, perks, coats }, ...Array.from({ length: ROYALE.seats - 1 }, (_, i) => ({ name: names[i], skin: (skin + 1 + i) % BOXERS.length, weapon: ROYALE.start, bot: true }))]);
      const match = createRoyale({ players, seed });
      return { match, bots: players.map((p, i) => (p.bot ? createRoyaleBot(level, seed + i) : null)) };
    },
    enter() { build(); view.setStage(stage, FAR); stage.air(true); use(ROYALE_PLACE); box.hidden = false; big.hidden = true; watch = null; watched = stageNo = -1; document.body.classList.add('royale'); document.getElementById('vitals').querySelector('div').append(shield); },
    leave() { if (stage) { view.setStage(null); view.setPanel(null); panelOf = ''; stage.air(false); } use(); box.hidden = useKey.hidden = true; set(jumpText, 'Jump'); shield.remove(); document.body.classList.remove('royale'); },
    // Wen die Kamera zeigt: sich selbst oder, wenn ausgeschieden, jemand anderen
    eye(m, me) { return focus(m, me, watch)?.id ?? me; },
    next(m, me) { const list = m.fighters.filter(o => o.alive && !o.out && o.id !== me).map(o => o.id); const now = this.eye(m, me); watch = list.find(i => i > now) ?? list[0] ?? null; return watch; },
    sync(m) { stage?.sync(m); },
    update(m, me, dt) {
      if (m.roll && told !== m.roll && m.t < 20) { told = m.roll; hud.say(`Hotspot: ${hotspot(m.roll).name}!`, 'big', 3); }
      const f = m.fighters[me], eye = m.fighters[this.eye(m, me)], left = m.fighters.filter(o => !o.out && !o.gone).length, s = m.storm, stg = STAGES[s.stage];
      if (rolled !== m.roll) { rolled = m.roll; gone = missing(m.roll); }
      const shut = new Set(m.opened); stage?.sense(eye ? sensed(eye, MAP.chests, i => !shut.has(i) && !gone.has(i)) : []);
      set(closing.name, !stg ? 'Final zone' : s.moving ? 'Zone closing' : 'Zone closes in'); set(closing.time, stg ? clockText(s.left) : '');
      const back = ROYALE.reload - m.t; set(lives.name, f.out ? 'Your place' : back > 0 ? 'Respawns end in' : 'No respawns'); set(lives.time, f.out ? `#${left + 1 - (m.phase === 'end' ? 1 : 0)}` : back > 0 ? clockText(back) : '');
      set(hits.name, 'Kills'); set(hits.time, String(f.kills));
      if (s.stage !== stageNo || s.moving !== wasMoving) { stageNo = s.stage; wasMoving = s.moving; span = Math.max(1, s.left); }
      bar.style.transform = `scaleX(${stg ? Math.max(0, Math.min(1, s.left / span)).toFixed(3) : 1})`; zone.classList.toggle('moving', !!stg && !!s.moving);
      const outside = !!eye && m.phase !== 'end' && Math.hypot(eye.x - s.x, eye.z - s.z) > s.r; zone.classList.toggle('hot', outside); gale.classList.toggle('on', outside);
      shieldBar.style.transform = `scaleX(${Math.min(1, (f.armor ?? 0) / 100).toFixed(3)})`; shield.hidden = !f.alive;
      slots.hidden = !f.alive || f.out;
      cells.forEach((c, i) => {
        const w = f.bag?.[i] ?? -1, src = w < 0 ? '' : view.weapon(w, f.coats);
        if (c.w !== w || c.src !== src) { c.w = w; c.src = src; c.img.hidden = w < 0; if (w >= 0) { c.img.src = src; c.d.style.setProperty('--r', RARITY[WEAPONS[w].rarity].color); } else c.d.style.removeProperty('--r'); }
        c.d.classList.toggle('on', f.slot === i); c.d.classList.toggle('empty', w < 0);
      });
      if (f.kit) pouches.forEach((c, i) => { // zeigt, was die Taste als Nächstes benutzt
        const [gives, kinds] = POUCHES[i], use = choice(f, i), kind = use ?? kinds.findLast(k => f.kit[k] > 0) ?? kinds[0], n = kinds.reduce((s, k) => s + f.kit[k], 0);
        if (c.kind !== kind) { c.kind = kind; c.img.src = pictures[kind]; } set(c.n, n ? String(n) : '');
        c.d.classList.toggle('empty', !n); c.d.classList.toggle('need', !!use && (gives === 'heal' ? f.hp < full(f) * .5 : f.armor < 26)); c.d.classList.toggle('on', !!f.sip && kinds.includes(f.sip.kind));
      });
      sip.hidden = !f.alive || !f.sip; if (f.sip) { set(sipText, `${ITEMS[f.sip.kind].name} ${GIVES(f.sip.kind)}`); sipBar.style.transform = `scaleX(${Math.min(1, f.sip.t / f.sip.time).toFixed(3)})`; }
      name.hidden = slots.hidden; set(name, WEAPONS[f.weapon].name + (f.pig ? ` +${f.pig * 10}%` : '') + (WEAPONS[f.weapon].id === 'washer' ? ` ${socksOf(f)}/6` : ''));
      const item = near(m, f); prompt.hidden = useKey.hidden = !item || !big.hidden; set(jumpText, f.chute ? 'Dive' : 'Jump');
      if (item) { set(what, item.text); set(detail, item.detail); picture.hidden = !item.image; if (item.image) { if (picture.src !== item.image) picture.src = item.image; prompt.style.setProperty('--r', item.tone); } usePic.hidden = !item.gun; if (item.gun && usePic.src !== item.image) usePic.src = item.image; set(useText, item.gun ? 'Take' : 'Open'); }
      watching.hidden = !f.out || m.phase === 'end';
      if (!watching.hidden && eye && eye !== f && watched !== eye.id) { watched = eye.id; watching.replaceChildren('Watching ', el('b', '', null, eye.name), ` · ${document.body.classList.contains('touch') ? 'Tap for the next fighter' : 'Click for the next fighter · P: menu'}`); }
      if (panelOf !== innerWidth + '/' + innerHeight) { panelOf = innerWidth + '/' + innerHeight; const r = side.getBoundingClientRect(); view.setPanel({ left: r.left / innerWidth * 2 - 1, right: r.right / innerWidth * 2 - 1, bottom: 1 - r.bottom / innerHeight * 2 }); } // die Waffe hält Abstand
      if ((drawn -= dt) <= 0 && base) { drawn = .1; drawMap(ctx, m, eye, CLOSE); if (!big.hidden) drawMap(wide, m, eye, FULL); }
    },
    onEvent(e, m, me) {
      if (e.type === 'zone' && e.moving) hud.say('The zone is closing!', 'mid', 1.6);
      if (e.type === 'bounce' && e.who === me) hud.say('BOING!', 'good', .5);
      if (e.type === 'final') hud.say('No more respawns!', 'big', 2.2);
      if (e.type === 'land' && e.who === me && e.chute) hud.say('Find a chest!', 'mid', 1.1);
      if (e.type === 'loot' && e.who === me) {
        const pouch = POUCHES.findIndex(p => p[1].includes(e.kind)), first = pouch >= 0 && !(taught & 1 << pouch); if (first) taught |= 1 << pouch;
        hud.say(e.kind === 'gun' ? WEAPONS[e.weapon].name : first ? `${ITEMS[e.kind].name}! ${document.body.classList.contains('touch') ? 'Tap it' : `Press ${pouch + 4}`} to use` : `${ITEMS[e.kind].name}${e.n > 1 ? ` x${e.n}` : ''}`, 'good', first ? 2.2 : .9);
      }
      if (e.type === 'healed' && e.who === me) hud.say(GIVES(e.kind), 'good', .9);
      if (e.type === 'supply') hud.say('Supply drop incoming!', 'big', 2.4);
      if (e.type === 'thud') { view.gore.puff(V(e.x, e.y + .3, e.z), 34, { ramp: [0xfff0d2, 0xe8d2a4, 0xffffff], speed: 5.5, flat: .25, size: .7, life: .9, rise: .5, drag: 3 }); if (Math.hypot(e.x - m.fighters[me].x, e.z - m.fighters[me].z) > 6) hud.say('The supply drop has landed', 'mid', 1.4); }
      if (e.type === 'crate') { view.gore.puff(V(e.x, e.y + 1, e.z), 40, { ramp: [0xffd45e, 0x35d0c8, 0xfff6e3], speed: 5, y: 4, size: .09, life: 1.3, rise: -3, grow: false }); if (e.who !== me) hud.say(`${m.fighters[e.who].name} opened the supply drop`, 'mid', 1.4); }
    },
  };
}
