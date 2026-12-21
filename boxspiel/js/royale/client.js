// Battle Royale im Browser: Welt einhängen, Anzeigen, Zuschauen, Spiel gegen Bots.
// Wird erst geladen, wenn jemand Battle Royale wählt, die Map kostet beim Laden etwas Zeit.
import { use } from '../brawl/place.js';
import { WEAPONS, RARITY } from '../brawl/weapons.js';
import { botNames } from '../brawl/bots.js';
import { createRoyale, ROYALE, STAGES } from './rules.js';
import { createRoyaleBot } from './bots.js';
import { ROYALE_PLACE } from './place.js';
import { makeRoyaleStage } from './scene.js';
import { focus } from './wire.js';
import { MAP } from './map.js';
import { BOXERS } from '../roster.js';

export { ROYALE_PLACE };
const FAR = 900; // Sichtweite der Kamera auf der großen Map
const clockText = s => `${Math.floor(Math.max(0, Math.ceil(s)) / 60)}:${String(Math.max(0, Math.ceil(s)) % 60).padStart(2, '0')}`;
const el = (tag, cls, parent, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; parent?.append(e); return e; };

const STYLE = `
#royaleHud{position:absolute;inset:0;pointer-events:none;font-family:Fredoka,sans-serif;color:#fff6e3}
#royaleHud[hidden]{display:none}
#rMap{position:absolute;right:14px;top:14px;width:min(200px,26vw);aspect-ratio:1;border:4px solid #1b1f3b;border-radius:14px;background:#5aa7d6;box-shadow:0 5px 0 #1b1f3b}
#rTop{position:absolute;right:14px;top:calc(min(200px,26vw) + 30px);display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;max-width:min(260px,40vw)}
#rTop b{background:#1b1f3bcc;border-radius:10px;padding:3px 9px;font-weight:650;font-size:15px}
#rZone{position:absolute;right:14px;top:calc(min(200px,26vw) + 62px);background:#9364dccc;border-radius:10px;padding:3px 9px;font-size:14px;font-weight:600;max-width:min(260px,40vw);text-align:right}
#rZone.hot{background:#f63c52dd}
#rShield{height:9px;margin-top:4px;border:3px solid #1b1f3b;border-radius:8px;background:#1b1f3b88;overflow:hidden}
#rShield i{display:block;height:100%;background:#508dff;transform-origin:left;transform:scaleX(0)}
#rSlots{position:absolute;left:50%;bottom:16px;transform:translateX(-50%);display:flex;gap:8px}
#rSlots div{width:62px;height:62px;border:4px solid #1b1f3b;border-radius:12px;background:#fff6e3cc;position:relative;box-shadow:0 4px 0 #1b1f3b}
#rSlots div.on{transform:translateY(-6px);background:#ffd45e}
#rSlots img{width:100%;height:100%;object-fit:contain}
#rSlots kbd{position:absolute;left:-6px;top:-8px;background:#1b1f3b;border-radius:6px;padding:0 5px;font-size:12px}
#rSlots div::after{content:'';position:absolute;inset:auto 4px 3px;height:4px;border-radius:3px;background:var(--r,transparent)}
#rPrompt{position:absolute;left:50%;top:62%;transform:translateX(-50%);background:#1b1f3bdd;border-radius:12px;padding:6px 14px;font-size:18px;font-weight:650}
#rPrompt kbd{background:#ffd45e;color:#1b1f3b;border-radius:6px;padding:0 7px;margin-right:6px}
#rWatch{position:absolute;left:50%;top:14px;transform:translateX(-50%);background:#1b1f3bdd;border-radius:12px;padding:6px 14px;font-size:17px;font-weight:650;text-align:center}
body.touch #rSlots{bottom:auto;top:12px;left:12px;transform:none}
body.touch #rSlots div{width:46px;height:46px}
`;

export function royaleClient({ view, hud }) {
  let stage = null, watch = null, base = null, drawn = 0;
  const box = el('div', '', document.getElementById('game')); box.id = 'royaleHud'; box.hidden = true;
  if (!document.getElementById('royaleStyle')) { const s = el('style', '', document.head); s.id = 'royaleStyle'; s.textContent = STYLE; }
  const map = el('canvas', '', box), ctx = map.getContext('2d'); map.id = 'rMap'; map.width = map.height = 256;
  const top = el('div', '', box), alive = el('b', '', top), kills = el('b', '', top), place = el('b', '', top); top.id = 'rTop';
  const zone = el('div', '', box); zone.id = 'rZone';
  const slots = el('div', '', box); slots.id = 'rSlots';
  const cells = [0, 1, 2].map(i => { const d = el('div', '', slots), img = el('img', '', d); img.alt = ''; el('kbd', '', d, String(i + 1)); return { d, img, w: null }; });
  const prompt = el('div', '', box); prompt.id = 'rPrompt'; prompt.hidden = true;
  const watching = el('div', '', box); watching.id = 'rWatch'; watching.hidden = true;
  const shield = el('div', '', null); shield.id = 'rShield'; const shieldBar = el('i', '', shield);

  function build() {
    if (stage) return stage;
    stage = makeRoyaleStage(view.scene, { weaponIcon: i => view.weapon(i) });
    base = stage.minimap(512, 512);
    return stage;
  }
  const at = ([x, z]) => [map.width / 2 + x * map.width / (MAP.size * 1.02), map.height / 2 + z * map.height / (MAP.size * 1.02)];
  const len = r => r * map.width / (MAP.size * 1.02);
  function drawMap(m, f) {
    ctx.drawImage(base, 0, 0, map.width, map.height);
    const s = m.storm;
    ctx.fillStyle = '#6d2fb055'; ctx.beginPath(); ctx.rect(0, 0, map.width, map.height); ctx.arc(...at([s.x, s.z]), len(s.r), 0, Math.PI * 2, true); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#d98cff'; ctx.beginPath(); ctx.arc(...at([s.x, s.z]), len(s.r), 0, Math.PI * 2); ctx.stroke();
    if (s.to && s.to.r < s.r - .5) { ctx.strokeStyle = '#fff'; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.arc(...at([s.to.x, s.to.z]), len(Math.max(.5, s.to.r)), 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]); }
    const e = m.event; if (e?.area) { ctx.strokeStyle = '#ff4060'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(...at([e.area.x, e.area.z]), len(e.area.r), 0, Math.PI * 2); ctx.stroke(); }
    if (!f) return;
    const [x, y] = at([f.x, f.z]);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI - f.yaw);
    ctx.fillStyle = '#ffd45e'; ctx.strokeStyle = '#1b1f3b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
  }
  function near(m, f) {
    if (!f?.alive || f.chute) return '';
    const reach = p => Math.hypot(p.x - f.x, p.z - f.z) < ROYALE.reach && Math.abs((p.y ?? 0) - f.y) < 1.6;
    if (MAP.chests.some((c, i) => !m.opened.includes(i) && reach(c))) return 'Open chest';
    const gun = (m.loot ?? []).filter(l => l.kind === 'gun' && reach(l)).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z))[0];
    if (gun) return (f.bag.includes(-1) ? 'Take ' : 'Swap for ') + WEAPONS[gun.weapon].name;
    return '';
  }

  return {
    get loaded() { return !!stage; },
    // Spiel gegen 24 Bots
    solo({ name, skin, level = 'mittel' }) {
      const seed = Math.floor(Math.random() * 2 ** 32), names = botNames(8, seed);
      const players = [{ name, skin }, ...Array.from({ length: ROYALE.seats - 1 }, (_, i) => ({ name: names[(i + 1) % 8] + (i + 1 >= 8 ? ' ' + (1 + Math.floor((i + 1) / 8)) : ''), skin: (skin + 1 + i) % BOXERS.length, bot: true }))];
      const match = createRoyale({ players, seed });
      return { match, bots: players.map((p, i) => (p.bot ? createRoyaleBot(level, seed + i) : null)) };
    },
    enter() { build(); view.setStage(stage, FAR); use(ROYALE_PLACE); box.hidden = false; watch = null; document.body.classList.add('royale'); document.getElementById('vitals').querySelector('div').append(shield); },
    leave() { if (stage) view.setStage(null); use(); box.hidden = true; shield.remove(); document.body.classList.remove('royale'); },
    // Wen die Kamera zeigt: sich selbst oder, wenn ausgeschieden, jemand anderen
    eye(m, me) { return focus(m, me, watch)?.id ?? me; },
    next(m, me) { const list = m.fighters.filter(o => o.alive && !o.out && o.id !== me).map(o => o.id); const now = this.eye(m, me); watch = list.find(i => i > now) ?? list[0] ?? null; return watch; },
    sync(m) { stage?.sync(m); },
    update(m, me, dt) {
      const f = m.fighters[me], eye = m.fighters[this.eye(m, me)], left = m.fighters.filter(o => !o.out && !o.gone).length, s = m.storm, stg = STAGES[s.stage];
      alive.textContent = `${left} alive`; kills.textContent = `${f.kills} kills`;
      place.hidden = !f.out; if (f.out) place.textContent = `#${left + 1 - (m.phase === 'end' ? 1 : 0)}`;
      zone.textContent = !stg ? 'Final zone' : s.moving ? `Zone closing · ${clockText(s.left)}` : `Zone closes in ${clockText(s.left)}`;
      zone.textContent += m.t < ROYALE.reload ? ` · Respawns ${clockText(ROYALE.reload - m.t)}` : ' · No respawns';
      zone.classList.toggle('hot', !!eye && Math.hypot(eye.x - s.x, eye.z - s.z) > s.r);
      shieldBar.style.transform = `scaleX(${Math.min(1, (f.armor ?? 0) / 100).toFixed(3)})`; shield.hidden = !f.alive;
      slots.hidden = !f.alive || f.out;
      cells.forEach((c, i) => {
        const w = f.bag?.[i] ?? -1;
        if (c.w !== w) { c.w = w; c.img.hidden = w < 0; if (w >= 0) { c.img.src = view.weapon(w); c.d.style.setProperty('--r', RARITY[WEAPONS[w].rarity].color); } else c.d.style.removeProperty('--r'); }
        c.d.classList.toggle('on', f.slot === i);
      });
      const what = near(m, f); prompt.hidden = !what; if (what) prompt.innerHTML = `<kbd>E</kbd>${what}`;
      watching.hidden = !f.out || m.phase === 'end';
      if (f.out && eye && eye !== f) watching.textContent = `Watching ${eye.name} · click for the next one`;
      if ((drawn -= dt) <= 0 && base) { drawn = .1; drawMap(m, eye); }
    },
    onEvent(e, m, me) {
      if (e.type === 'zone' && e.moving) hud.say('The zone is closing!', 'mid', 1.6);
      if (e.type === 'final') hud.say('No more respawns!', 'big', 2.2);
      if (e.type === 'land' && e.who === me && e.chute) hud.say('Find a chest!', 'mid', 1.1);
      if (e.type === 'loot' && e.who === me) hud.say(e.kind === 'gun' ? WEAPONS[e.weapon].name : { snack: '+50 health', feast: '+100 health', shard: '+25 shield', plate: '+50 shield' }[e.kind], 'good', .9);
    },
  };
}
