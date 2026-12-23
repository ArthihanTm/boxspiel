// Effekte der vierten Waffenlieferung: langer Hals, Blinken des Zielfernrohrs, Hüpfburg, Münzen.
import { T, V, C, clamp } from '../art.js';
import { DUST } from './gore.js';
import { circusAmmo } from './circus-models.js';
import { CASTLE, lift } from './circus-skills.js';
import { WEAPONS } from './weapons.js';
import { size } from './sim.js';
import { here } from './place.js';

const TAU = Math.PI * 2, rand = (a = 1) => (Math.random() - .5) * 2 * a;
const MONEY = [0xfff3a0, 0xffcb3d, 0xe09a1e], PARTY = [0xff81ad, 0xffd23f, 0x35d0c8, 0xb98bff], BILLS = [0xc9f7cf, 0x5fd38a, 0x2f8f5a], STARS = [0xffffff, 0xffe36b, 0x8fb0ff];
const GLINT = Math.cos(.21); // etwa zwölf Grad: so genau muss jemand hersehen, damit es blinkt

export function circusView({ scene, gore, actors, pooled, ringWave, bump, between, disc, rest, eye }) {
  const tmp = V(), tmp2 = V(), rises = [];
  const get = kind => pooled('circus-' + kind, () => circusAmmo[kind](scene));
  const flare = () => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#fff'); g.addColorStop(.18, '#fffbe0'); g.addColorStop(.4, '#ffe06a55'); g.addColorStop(1, '#ffe06a00'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    x.fillStyle = '#fff'; x.fillRect(0, 31, 64, 2); x.fillRect(31, 0, 2, 64);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, blending: T.AdditiveBlending })); scene.add(s); return s;
  };
  return {
    shot: () => false,
    zone(z, time, rate) {
      if (z.kind !== 'castle') return false;
      const k = clamp(Math.min(z.t * 4, (z.time - z.t) * 4)), n = 12, at = [];
      const o = pooled('castle-floor', disc); rest(o, z, .02); o.scale.set(z.r * k, 1, z.r * k); o.fill.material.color.set(0xff81ad); o.fill.material.opacity = .34; o.grow.material.color.set(0xffd23f); o.grow.material.opacity = .3; o.grow.scale.setScalar(.45 + .06 * Math.sin(time * 9)); o.ring.material.color.set(0xffffff);
      for (let i = 0; i < n; i++) { const a = i / n * TAU, x = z.x + Math.sin(a) * z.r, y = z.z + Math.cos(a) * z.r; at.push(V(x, here.ground(x, y, (z.y ?? 0) + 2.5), y)); }
      at.forEach((p, i) => {
        if (i % 3 === 0) { const t = get('tower' + i / 3); t.position.copy(p); t.rotation.set(0, i, Math.sin(time * 5 + i) * .05); t.scale.set(1, Math.max(.01, k * (1 + .07 * Math.sin(time * 11 + i))), 1); }
        const q = at[(i + 1) % n], h = .34 * k; between(get('roll' + i % 4), tmp.copy(p).setY(p.y + h * .8), tmp2.copy(q).setY(q.y + h * .8).clone(), h * (1 + .06 * Math.sin(time * 9 + i)));
      });
      if (rate(26)) { const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * z.r; gore.puff(tmp.set(z.x + Math.sin(a) * d, (z.y ?? 0) + .15, z.z + Math.cos(a) * d), 1, { ramp: [PARTY[Math.floor(Math.random() * 4)]], speed: .4, y: 4.5, size: .15, life: .8, rise: -7, grow: false }); }
      return true;
    },
    // Läuft auch für ferne Figuren, denn Hals und Blinken soll man von weitem sehen
    fighter(f, i, own, time, rate, dt, far) {
      const k = size(f), mine = i === own, id = WEAPONS[f.weapon].id, s = Math.sin(f.yaw), c = Math.cos(f.yaw), high = rises[i] = lift(f) || rises[i] ? (rises[i] ?? 0) + (lift(f) - (rises[i] ?? 0)) * (1 - Math.exp(-12 * dt)) : 0;
      if (high > .25) { // mit dem Kopf dort, wo die Kamera ist
        const from = f.y + 1.45 * k, top = mine ? high - 1.1 : high, wave = y => Math.sin(time * 1.6 + y * .35) * .1 * Math.min(1, y / 4);
        for (let y = 0; y < top; y++) { const o = get('neck'), part = Math.min(1, top - y); o.position.set(f.x + c * wave(y), from + y, f.z - s * wave(y)); o.rotation.set(0, f.yaw, 0); o.scale.set(1, part, 1); }
        if (!mine) { const o = get('head'); o.position.set(f.x + c * wave(high), from + high + .1, f.z - s * wave(high)); o.rotation.set(-(f.pitch ?? 0), f.yaw, 0, 'YXZ'); o.scale.setScalar(1); }
      } else if (!lift(f)) rises[i] = 0;
      if (f.scope && !mine) {
        const cp = Math.cos(f.pitch ?? 0), p = tmp.set(f.x + s * .75, f.y + 1.62 * k + high, f.z + c * .75), to = tmp2.subVectors(eye, p), d = to.length();
        const aim = (to.x * s * cp + to.y * Math.sin(f.pitch ?? 0) + to.z * c * cp) / Math.max(.01, d);
        if (aim > GLINT) { const o = pooled('glint', flare), beat = .72 + .28 * Math.sin(time * 17); o.position.copy(p); o.scale.setScalar((.95 + d * .05) * beat * clamp((aim - GLINT) / (1 - GLINT) * 3 + .35)); }
      }
      if (far) return;
      if (f.spring && rate(16)) gore.puff(tmp.set(f.x + rand(.4), f.y + .15, f.z + rand(.4)), 1, { ramp: STARS, speed: .5, y: 1.5, size: mine ? .07 : .13, life: .4, grow: false });
      if (id === 'piggy' && !mine && (f.pig ?? 0) > 1 && rate(f.pig * 1.4)) gore.puff(actors[i].muzzle, 1, { ramp: MONEY, speed: .8, y: 1, size: .09, life: .5, rise: -4, grow: false });
      if (f.cash && rate(34)) gore.puff(mine ? tmp.set(f.x + s * 1.1 + rand(.5), f.y + 1.2, f.z + c * 1.1 + rand(.5)) : actors[i].muzzle, 1, { ramp: MONEY, speed: .9, y: 1.4, size: mine ? .05 : .12, life: .5, grow: false });
      if (f.tab && !mine && rate(18)) { const a = Math.random() * TAU; gore.puff(tmp.set(f.x + Math.sin(a) * .6, f.y + .4 + Math.random() * 1.3, f.z + Math.cos(a) * .6), 1, { ramp: f.tab.t > 0 ? BILLS : [0xffa0a8, 0xff4058, 0x8a1230], speed: .3, y: 1.2, size: .15, life: .6, grow: false }); }
    },
    event(e, m, me) {
      const f = m.fighters[e.who];
      switch (e.type) {
        case 'stomp': { const p = tmp.set(f.x, f.y + 1.9 * size(f), f.z); gore.puff(p, 18, { ramp: STARS, speed: 4, y: 2, size: .16, life: .5, grow: false }); ringWave(f.x, f.y + 1.8 * size(f), f.z, 1.7, 0xffe36b, .35); if (e.by === me || e.who === me) bump(.45); return true; }
        case 'boing': gore.puff(tmp.set(f.x, f.y + .1, f.z), 7, { ramp: PARTY, speed: 2, y: 2, size: .13, life: .4, grow: false }); return true;
        case 'clink': { const p = e.who === me ? tmp.set(f.x + Math.sin(f.yaw) * 1.3, f.y + 1.2, f.z + Math.cos(f.yaw) * 1.3) : actors[e.who].muzzle; gore.puff(p, 2 + e.n, { ramp: MONEY, speed: 2.5, y: 2, size: .09, life: .6, rise: -8, grow: false }); return true; }
        case 'cash': if (e.n) gore.puff(actors[e.who].chest, 12, { ramp: MONEY, speed: 2.5, y: 2.5, size: .12, life: .6, rise: -6, grow: false }); return true;
        case 'coins': { const p = tmp.set(f.x + Math.sin(f.yaw) * 1.6, f.y + 1.2, f.z + Math.cos(f.yaw) * 1.6); gore.puff(p, 46, { ramp: MONEY, speed: 6, y: 4, size: .16, life: 1, rise: -9, grow: false }); ringWave(p.x, p.y, p.z, 2, 0xffcb3d, .4); if (e.who === me) bump(.4); return true; }
        case 'paid': gore.puff(actors[e.who].chest, 30, { ramp: BILLS, speed: 4, y: 4, size: .18, life: .9, rise: -3, grow: false }); return true;
        case 'ult': if (WEAPONS[f.weapon].id === 'pogo') { gore.puff(tmp.set(f.x, f.y + .3, f.z), 30, { ramp: DUST, speed: 7, flat: .2, size: .35, life: .6 }); ringWave(f.x, f.y, f.z, CASTLE.r, C.pink, .6); } return false;
      }
      return false;
    },
    reset() { rises.length = 0; },
  };
}
