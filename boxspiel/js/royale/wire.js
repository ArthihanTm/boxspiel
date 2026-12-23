// Battle Royale übers Netz: jeder Spieler bekommt nur, was um ihn herum passiert, und das so knapp wie möglich.
// Die nächsten Kämpfer kommen ausführlich, alle anderen als kurzer Eintrag mit Lage, Haltung, Waffe und Zustand.
// forPlayer packt auf dem Server, unpack stellt auf dem Client wieder den gewohnten Zustand her.
import { MAP } from './map.js';
import { ITEMS, missing } from './rules.js';
import { coatOf } from '../brawl/economy.js';
import { BASE, stats } from '../brawl/fighters.js';

export const NEAR = 75, SEE = 170, LOOT = 75, RATE = 4; // Meter voll, Meter für Schüsse und Treffer, Meter für Beute; alle 4 Takte senden
const CLOSE = 12, PILES = 48, FLYING = 30, LIMBS = 14, CROWDED = 50; // Obergrenzen, damit eine Nachricht auch im größten Gedränge klein bleibt

const cents = v => Math.round(v * 100) / 100, tenths = v => Math.round(v * 10) / 10;
const away = (o, at) => Math.hypot(o.x - at.x, o.z - at.z);
const nearest = (list, at, r, n) => {
  const all = list.filter(o => away(o, at) < r);
  return all.length <= n ? all : all.sort((a, b) => away(a, at) - away(b, at)).slice(0, n);
};

// Was fast immer gleich ist, reist nicht mit
const BLANK = {
  home: null, pick: null, bot: false, kills: 0, deaths: 0, score: 0, lives: 0, parts: 0, out: false, gone: false, swing: 0,
  alive: true, wait: 0, safe: 0, hp: 200, st: 100, ult: 0, cd: 0, lost: 0, bleed: 0, burn: 0, burnBy: -1, stun: 0, slide: 0, giant: 0, rage: 0, slow: 0,
  act: null, ch: null, air: false, jumped: 0, sprint: false, vx: 0, vy: 0, vz: 0, y: 0, pitch: 0, streak: 0, multi: 0, multiT: 0, hitBy: -1, hitT: 0, tauntCd: 0,
  slot: 0, own: 0, armor: 0, want: null, sip: null, chute: false, useCd: 0, dry: 0,
};
const SELF = new Set(['bag', 'kit', 'slot', 'want', 'useCd', 'dry', 'foe', 'pick', 'home', 'st', 'cd', 'tauntCd', 'wait', 'jumped', 'multiT', 'latch', 'spring', 'top', 'bouncy', 'pigT', 'cash', 'tab', 'seen', 'socks', 'sockT', 'fly', 'regrow', 'stole', 'sting', 'own', 'start', 'perk', 'lv', 'itch', 'spice', 'fuse', 'saved', 'grown', 'fled', 'last']); // geht nur einen selbst etwas an
const PLACE = new Set(['x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch', 'hp', 'ult']);

const own = f => Object.fromEntries(Object.entries(f).filter(([k, v]) => k !== 'team' && v !== BLANK[k]).map(([k, v]) => [k, MINE[k] ? MINE[k](v) : v]));
const close = f => Object.fromEntries(Object.entries(f).filter(([k, v]) => k !== 'team' && !SELF.has(k) && v !== BLANK[k]).map(([k, v]) => [k, PLACE.has(k) ? cents(v) : BRIEF[k] ? BRIEF[k](v) : v]).filter(([k, v]) => v !== BLANK[k] && v !== undefined));
const worn = f => { const o = close(f), n = coatOf(f.coats, f.weapon); delete o.coats; if (n >= 0) o.coats = [n]; return o; }; // von anderen zählt nur der Skin in der Hand
const FAR = ['id', 'name', 'skin', 'weapon', 'bot', 'alive', 'out', 'outAt', 'gone', 'chute', 'kills', 'score', 'air', 'sprint', 'lost', 'giant', 'tiny', 'stun', 'max', 'scope', 'small', 'mute', 'glide'];
const neck = n => ({ h: tenths(n.h) }); // vom langen Hals zählt für andere nur die Höhe
// Was andere von einem Zustand sehen müssen, und mehr nicht
const MINE = { alarm: a => ({ t: tenths(a.t) }), seen: s => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, tenths(v)])) }; // auch einem selbst genügt das
const BRIEF = { neck, tiny: v => v && tenths(v) || v, rush: v => v && tenths(v) || v, slick: v => v && tenths(v) || v, headless: v => v && tenths(v) || v, potato: p => ({ t: tenths(p.t) }), giant: v => v && tenths(v) || v, small: v => v && tenths(v) || v, puff: v => v && tenths(v) || v, mute: v => v && tenths(v) || v, stuck: v => v && tenths(v) || v, camo: c => c.on ? { on: true } : undefined, mask: k => ({ t: tenths(k.t), skin: k.skin }), alarm: a => ({ t: tenths(a.t) }), carry: c => ({ id: c.id, by: c.by }),
  snap: s => ({ x: tenths(s.x), y: tenths(s.y), z: tenths(s.z), t: tenths(s.t) }), tow: w => ({ to: w.to, t: tenths(w.t), ...(w.to === undefined && { x: tenths(w.x), y: tenths(w.y), z: tenths(w.z) }) }) };
function far(f) {
  const o = { far: 1, x: tenths(f.x), y: cents(f.y), z: tenths(f.z), yaw: tenths(f.yaw) };
  for (const k of FAR) if (f[k] !== undefined && f[k] !== BLANK[k]) o[k] = f[k];
  if (f.neck) o.neck = neck(f.neck);
  if (f.mask) o.mask = BRIEF.mask(f.mask);
  if (f.puff) o.puff = tenths(f.puff);
  if (f.camo?.on) o.camo = { on: true };
  if (!f.alive) return o;
  for (const k of ['vx', 'vy', 'vz', 'pitch']) if (tenths(f[k])) o[k] = tenths(f[k]);
  o.hp = Math.ceil(f.hp / (f.max ?? 200) * 4) / 4 * (f.max ?? 200); // nur in Vierteln
  if (f.act) { const { kind, t, time, wind, to } = f.act; o.act = { kind, t: cents(t), time, wind, to: to === undefined ? undefined : cents(to) }; }
  if (f.ch) { const { kind, t, x, y, z, d, truck } = f.ch; o.ch = { kind, t: cents(t), x, y, z, d, truck }; }
  return o;
}

// Was sich von selbst versteht, ergänzt unpack: Nummer, Bot, volles Leben der Figur, Punkte gleich Kills
const whole = f => Math.round(BASE * stats(f).hp);
const lean = (make, f) => { const { id, bot, max, score, ...o } = make(f); if (!f.bot) o.bot = false; if (f.max !== whole(f)) o.max = f.max; if (f.score !== f.kills) o.score = f.score; return o; };
const LEAN = { worn: f => lean(worn, f), far: f => lean(far, f) };

const KINDS = ['gun', ...Object.keys(ITEMS)];
const heap = l => [l.id, KINDS.indexOf(l.kind), l.x, l.z, cents(l.y), l.kind === 'gun' ? l.weapon : l.n ?? 0];
const pile = ([id, kind, x, z, y, extra]) => ({ id, kind: KINDS[kind], x, z, y, ...(kind ? extra && { n: extra } : { weapon: extra }) });

// Geöffnete Truhen als Bitfeld. Die von Anfang an fehlenden kennt jeder aus der Rundenzahl.
const bits = list => { const out = Array(Math.ceil(MAP.chests.length / 4)).fill(0); for (const i of list) out[i >> 2] |= 1 << (i & 3); return out.map(n => n.toString(16)).join(''); };
const listed = text => [...text].flatMap((c, i) => { const n = parseInt(c, 16); return [0, 1, 2, 3].filter(b => n & 1 << b).map(b => i * 4 + b); });
let known = { roll: null, list: [] };
const absent = roll => { if (known.roll !== roll) known = { roll, list: [...missing(roll)] }; return known.list; };

const UNSEEN = new Set(['hit', 'dmg', 'gore', 'knock', 'boom', 'pierce', 'burn', 'curse', 'dps', 'weapon', 'again', 'bounce', 'grav', 'plow', 'plane', 'every', 'lift']); // Trefferregeln braucht nur der Server
const sock = o => ({ id: o.id, kind: o.kind, by: o.by, x: tenths(o.x), y: tenths(o.y), z: tenths(o.z), t: tenths(o.t) }); // davon liegen viele herum
const limb = o => ({ id: o.id, kind: o.kind, part: o.part, skin: o.skin, x: tenths(o.x), y: cents(o.y), z: tenths(o.z), t: tenths(o.t), time: o.time }); // davon noch mehr
const brick = w => ({ ...thing(w), by: undefined, hp: Math.ceil(w.hp) });
const thing = o => o.kind === 'limb' ? limb(o) : o.kind === 'sock' && o.by !== undefined && o.vx === undefined ? sock(o) : Object.fromEntries(Object.entries(o).filter(([k]) => !UNSEEN.has(k)).map(([k, v]) => [k, typeof v === 'number' ? (k[0] === 'v' ? tenths : cents)(v) : v]));
const LISTS = { shots: SEE, strikes: SEE, zones: SEE, saws: LOOT };

// Gepackt wird jeder Eintrag nur einmal je Schnappschuss, egal wie viele Spieler ihn bekommen
const packed = new WeakMap(), once = (make, o) => { let p = packed.get(o); if (!p) packed.set(o, p = new Map()); if (!p.has(make)) p.set(make, make(o)); return p.get(make); };

// state ist ein fertiger Schnappschuss, at die Stelle, von der aus geschaut wird
export function forPlayer(state, at) {
  const s = state.storm, full = new Set(nearest(state.fighters.filter(f => f.id !== at.id && !f.out), at, NEAR, CLOSE).map(f => f.id));
  const out = { ...state, small: 1,
    fighters: state.fighters.map(f => (f.id === at.id ? lean(own, f) : once(full.has(f.id) ? LEAN.worn : LEAN.far, f))),
    loot: nearest(state.loot, at, LOOT, PILES).map(l => once(heap, l)),
    opened: once(bits, state.opened),
    storm: { x: s.x, z: s.z, r: s.r, stage: s.stage, moving: s.moving, left: s.left, to: s.to, dps: s.dps } };
  for (const [k, r] of Object.entries(LISTS)) { // eigene Geschosse sieht man immer
    const mine = state[k].filter(o => o.by === at.id && away(o, at) >= r);
    out[k] = [...nearest(k === 'zones' ? state[k].filter(o => o.kind !== 'limb') : state[k], at, r, FLYING), ...mine].map(o => once(thing, o));
  }
  // Abgetrennte Glieder zuletzt: nur nahe, und nur so viele, wie noch Platz ist
  const room = Math.min(LIMBS, CROWDED - out.shots.length - out.zones.length - out.strikes.length);
  if (room > 0) out.zones.push(...nearest(state.zones.filter(o => o.kind === 'limb'), at, LOOT, room).map(o => once(thing, o)));
  if (state.walls) out.walls = nearest(state.walls, at, SEE, 12).map(w => once(brick, w));
  return out;
}

export function unpack(state) {
  if (!state?.small) return state;
  const { small, ...rest } = state;
  return { ...rest, fighters: state.fighters.map((f, i) => ({ ...BLANK, bag: [-1, -1, -1], id: i, team: i, bot: true, max: whole(f), ...f, score: f.score ?? f.kills ?? 0 })),
    loot: state.loot.map(pile), opened: [...new Set([...absent(state.roll), ...listed(state.opened)])] };
}

// Wo ein Ereignis passiert. Strahlen tragen in x/z ihre Richtung, also zählt dort der Schütze.
export function spot(e, m) {
  const f = m.fighters[e.who];
  if (e.type === 'ray' || e.x === undefined) return f ? { x: f.x, z: f.z } : null;
  return { x: e.x, z: e.z };
}
// Abstand von p zur Bahn eines Schusses, für Vorbeiflug und Einschlag
export function passing(e, p) {
  const [x, y, z] = e.from, t = Math.max(0, Math.min(e.d, (p.x - x) * e.x + ((p.y ?? y) - y) * e.y + (p.z - z) * e.z));
  return Math.hypot(x + e.x * t - p.x, z + e.z * t - p.z);
}
const SHARED = new Set(['kill', 'left', 'end', 'spawn', 'warning', 'event', 'calm', 'zone', 'final', 'supply', 'thud', 'crate']);
const LOUD = new Set(['attack', 'ray', 'arc', 'hit', 'boom', 'ability', 'ult', 'block', 'evade', 'sever', 'wall', 'rubble', 'ring', 'flip']); // sieht oder hört man auch von weitem
// Erfährt der Spieler an der Stelle at von diesem Ereignis? Wer schießt oder getroffen wird, immer.
export function concerns(e, m, at) {
  if (SHARED.has(e.type) || e.who === at.id || e.by === at.id) return true;
  const s = spot(e, m);
  return !s || away(s, at) < (LOUD.has(e.type) ? SEE : NEAR + 20) || e.type === 'ray' && !!e.from && passing(e, at) < NEAR;
}
// Zahlen in Ereignissen für die Leitung runden
export const slim = events => events.map(e => Object.fromEntries(Object.entries(e).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1000) / 1000 : v])));

// Wen schaut ein Spieler an? Sich selbst, solange er im Spiel ist, sonst den gewählten oder seinen Bezwinger.
export function focus(m, seat, watch) {
  const f = m.fighters[seat];
  if (f && !f.out) return f;
  const alive = m.fighters.filter(o => !o.out && o.alive);
  return alive.find(o => o.id === watch) ?? alive.find(o => o.id === f?.hitBy) ?? alive[0] ?? f;
}
