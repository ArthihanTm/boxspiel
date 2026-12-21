// Geschosse, Fallen und Effekte der dritten Waffenlieferung. Die Arenaansicht ruft nur diese Funktionen auf.
import { T, V, C, group, clamp, lerp } from '../art.js';
import { DUST } from './gore.js';
import { gladiator } from './gladiator.js';
import { larderAmmo } from './larder-models.js';
import { newAmmo } from './arsenal-models.js';
import { part } from './models.js';
import { thrust } from './grip.js';
import { WEAPONS, indexOf } from './weapons.js';
import { size } from './sim.js';

const TAU = Math.PI * 2, rand = (a = 1) => (Math.random() - .5) * 2 * a;
const SNOW = [0xffffff, 0xdff4ff, 0xa9d8f5], SLIME = [0xd8ff9c, 0x7bd13a, 0x3f7a22], CRUMBS = [0xffe6b0, 0xd98f3f, 0x9a5c22], SWEET = [0xffffff, 0xff9fc6, 0xa8f0d8], PARTY = [0xff4f7b, 0xffd23f, 0x35d0c8, 0xffffff];
const MINE = new Set(['scoop', 'snow', 'dart', 'spore', 'needle', 'zombie']), ORGANS = ['heart', 'bone', 'brain', 'meat', 'eyeball'];

export function larderView({ scene, gore, world, actors, pooled, effect, ringWave, bump, between }) {
  const tmp = V(), tmp2 = V();
  const get = kind => pooled('larder-' + kind, () => larderAmmo[kind](scene));
  const ice = () => {
    const g = group(scene), geo = new T.BoxGeometry(1.15, 2.25, 1.15), m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xa9e4ff, transparent: true, opacity: .42, depthWrite: false }));
    const edge = new T.LineSegments(new T.EdgesGeometry(geo), new T.LineBasicMaterial({ color: 0xffffff })); g.add(m, edge); for (const o of g.children) o.position.y = 1.12; return g;
  };
  // Eingefärbte Figuren: Zombies grün, Spiegelbilder blau. Nur die Farbe ist eigen, die Dunkelheit kommt von der Arena.
  const dyes = new Map();
  function dye(root, r, g, b) {
    root.traverse(o => {
      const m = o.material; if (!m?.userData.paint || m.userData.dyed) return;
      const key = [m.uuid, r, g, b].join();
      if (!dyes.has(key)) { const c = m.clone(); c.uniforms.uTint = { value: new T.Vector3(r, g, b) }; c.uniforms.uDim = m.uniforms.uDim; c.userData = { ...m.userData, dyed: true }; dyes.set(key, c); }
      o.material = dyes.get(key);
    });
  }
  const figure = (kind, skin, weapon, f, o, time, color) => { // je Figur und Waffe ein eigener Vorrat
    const h = pooled(`${kind}${skin}/${weapon}`, () => { const g = gladiator(scene); g.holder.glad = g; return g.holder; }), dt = clamp(time - (h.seen ?? time), 0, .05); h.seen = time;
    h.glad.update({ skin, weapon, hp: 100, max: 100, st: 100, alive: true, lost: 0, vx: 0, vy: 0, vz: 0, stun: 0, pitch: 0, ...f }, dt, time, { exact: true, ...o });
    if (!h.dyed) { dye(h, ...color); h.dyed = true; } return h;
  };
  const clown = r => { // springt aus der Kiste
    const g = group(scene), box = larderAmmo.box(g), spring = larderAmmo.spring(g), head = larderAmmo.puppet(g); spring.rotation.x = -Math.PI / 2; g.scale.setScalar(r > 2 ? 1.35 : 1); return Object.assign(g, { box, spring, head });
  };

  return {
    shot(s, time, rate) {
      if (!MINE.has(s.kind)) return false;
      const yaw = Math.atan2(s.vx, s.vz), v = Math.hypot(s.vx, s.vz);
      if (s.kind === 'zombie') {
        const k = clamp(Math.min(s.t * 2.2, (s.life - s.t) * 2.5)); // steigt aus dem Sand und versinkt wieder
        figure('zombie', s.skin, indexOf('zombie'), { x: s.x, y: s.y - s.r - 1.9 * (1 - k), z: s.z, vx: s.vx, vz: s.vz, yaw, lost: s.id % 2 ? 16 : 32 }, { unarmed: true, undead: true }, time, [.55, .95, .5]);
        if (k < 1 ? rate(40) : rate(7)) gore.puff(tmp.set(s.x + rand(.4), k < 1 ? .15 : s.y + rand(.6), s.z + rand(.4)), 1, { ramp: k < 1 ? DUST : SLIME, speed: 1, y: k < 1 ? 3 : 1, size: k < 1 ? .3 : .1, life: .5, rise: k < 1 ? -6 : 1 });
        return true;
      }
      const o = get(s.kind); o.position.set(s.x, s.y, s.z);
      if (s.kind === 'snow') {
        o.scale.setScalar(s.r); o.rotation.set(0, yaw, 0); o.rotateX(s.t * v / Math.max(.3, s.r) * .8);
        if (rate(20 + s.r * 40)) gore.puff(tmp.set(s.x + rand(s.r), s.y + rand(s.r), s.z + rand(s.r)), 1, { ramp: SNOW, speed: .5, size: .08 + s.r * .2, life: .4, rise: -1 });
      } else if (s.kind === 'scoop') { o.rotation.set(time * 5 + s.id, yaw, 0); if (rate(18)) gore.puff(o.position, 1, { ramp: SWEET, speed: .5, size: .1, life: .35, rise: -2 }); }
      else { o.rotation.set(-Math.atan2(s.vy, v), yaw, s.kind === 'needle' ? 0 : time * 16); if (s.kind === 'dart' ? rate(26) : s.kind === 'spore' && rate(60)) gore.puff(o.position, 1, { ramp: s.kind === 'spore' ? [0xe9c9ff, 0xb06ad9, 0x7bd13a] : SLIME, speed: .4, size: s.kind === 'spore' ? .16 : .07, life: .35 }); }
      return true;
    },
    zone(z, time, rate) {
      if (z.kind === 'cactus') {
        const o = get('plant'), k = z.t < .6 ? z.t / .6 * .25 : clamp(Math.min(.25 + (z.t - .6) * 8, (z.time - z.t) * 4)); o.position.set(z.x, z.y ?? 0, z.z); o.scale.setScalar(Math.max(.01, k * (1 + .04 * Math.sin(time * 4 + z.id)))); o.rotation.set(0, z.id * 1.7, Math.sin(time * 2 + z.id) * .04);
        if (z.t < .7 && rate(40)) gore.puff(tmp.set(z.x + rand(.6), (z.y ?? 0) + .1, z.z + rand(.6)), 1, { ramp: DUST, speed: 1, y: 3, size: .25, life: .5, rise: -5 });
        return true;
      }
      if (z.kind === 'box') {
        const o = get('box'), hot = z.pop ? clamp(z.t / z.pop) : 0; o.position.set(z.x, z.y ?? 0, z.z); o.rotation.set(Math.sin(time * 31 + z.id) * .12 * hot, z.id * 1.3, Math.sin(time * 37) * .12 * hot); o.scale.setScalar(Math.max(.01, clamp(z.t * 6)) * (z.pop ? 1.35 : 1));
        if (z.pop && rate(14)) gore.puff(tmp.set(z.x, (z.y ?? 0) + .9, z.z), 1, { ramp: PARTY, speed: 1.5, y: 2, size: .1, life: .4, grow: false });
        return true;
      }
      if (z.kind !== 'reflect') return false;
      figure('mirror', z.skin, z.weapon, { x: z.x, y: z.y, z: z.z, yaw: z.yaw, act: { kind: 'atk', t: z.t, wind: z.wait, time: z.time, n: z.id % 2 } }, {}, time, [.6, .85, 1.7]);
      if (rate(26)) gore.puff(tmp.set(z.x + rand(.4), z.y + 1 + rand(.8), z.z + rand(.4)), 1, { ramp: [0xffffff, 0xbfe0ff, 0x7aa8ff], speed: .6, size: .09, life: .35, grow: false });
      return true;
    },
    strike(s, time) {
      if (s.kind !== 'baguette') return;
      const o = get('loaf'), left = 1 - clamp(s.t / s.time); o.position.set(s.x, (s.y ?? 0) + 1 + left * 17, s.z); o.rotation.set(.25, s.id * 1.9 + time * 3, .2);
    },
    fighter(f, i, own, time, rate) {
      const k = size(f), mine = i === own, s = Math.sin(f.yaw), c = Math.cos(f.yaw), over = y => tmp.set(f.x, f.y + y * k, f.z), id = WEAPONS[f.weapon].id;
      const puff = (n, at, o) => { if (rate(n)) gore.puff(at, 1, { grow: false, ...o }); };
      if (f.frozen && !mine) { const o = pooled('larder-ice', ice); o.position.set(f.x, f.y, f.z); o.rotation.y = f.yaw; o.scale.setScalar(k); }
      if (f.frozen || f.chill) puff(f.frozen ? 24 : f.chill.n * 6, over(1).add(tmp2.set(rand(.6), rand(.8), rand(.6))), { ramp: SNOW, speed: .4, size: .08, life: .5, rise: -1 });
      if (f.venom) puff(4 + f.venom.n * 5, over(1.1).add(tmp2.set(rand(.4), rand(.7), rand(.4))), { ramp: SLIME, speed: .4, y: 1.3, size: mine ? .06 : .11, life: .6, rise: 1 });
      if (f.thorn && !mine) for (let n = 0; n < 6; n++) { const o = get('thorn'), a = f.yaw + n * 1.05 + .4; over(.85 + (n * .37) % .6); o.position.set(tmp.x + Math.sin(a) * .3 * k, tmp.y, tmp.z + Math.cos(a) * .3 * k); o.rotation.set(-.2, a, 0); }
      if (f.miss) puff(26, over(1.75).add(tmp2.set(Math.sin(time * 6) * .4, rand(.15), Math.cos(time * 6) * .4)), { ramp: [0xe9c9ff, 0xb06ad9, 0x7bd13a], speed: .3, size: mine ? .07 : .17, life: .5 });
      for (let n = 0; n < (f.orbit ?? 0); n++) { // abgerissene Teile kreisen
        const what = ORGANS[n], o = pooled('orbit-' + what, () => { const g = group(scene); g.add(what === 'meat' ? newAmmo.meat(g) : part(what)); return g; }), a = time * 4.2 + n / f.orbit * TAU;
        o.position.set(f.x + Math.sin(a) * 1.75, f.y + (.95 + .25 * Math.sin(time * 3 + n * 2)) * k, f.z + Math.cos(a) * 1.75); o.rotation.set(time * 5 + n, time * 4, 0); o.scale.setScalar(1.5); if (rate(4)) gore.spray(o.position, 1, .6);
      }
      if (f.mirrors) puff(20, over(1).add(tmp2.set(Math.sin(time * 5) * 1.1, rand(), Math.cos(time * 5) * 1.1)), { ramp: [0xffffff, 0xbfe0ff, 0x7aa8ff], speed: .4, size: .12, life: .4 });
      if (id === 'jack' && f.act?.kind === 'atk') { // Handschuh an der Feder
        const q = Math.max(0, thrust(f.act, 0, 1)), from = actors[i].muzzle; if (q > .04) {
          const p = tmp.set(f.x + s * (.8 + 2.9 * q) * k, f.y + lerp(1.25, 1.15, q) * k, f.z + c * (.8 + 2.9 * q) * k), o = get('glove'), w = get('spring'); o.position.copy(p); o.rotation.set(0, f.yaw, 0); o.scale.setScalar(1 + q * .5);
          w.position.copy(from); w.scale.set(1, 1, Math.max(.05, from.distanceTo(p) - .2)); w.lookAt(p);
        }
      }
      const ch = f.ch?.kind;
      if (ch === 'pouch' && !mine) { const o = get('roo'); o.position.set(f.x, f.y + Math.abs(Math.sin(time * 11)) * .18, f.z); o.rotation.set(0, f.yaw, Math.sin(time * 11) * .06); }
      if (f.ch?.truck) { if (!mine) { const o = get('truck'); o.position.set(f.x, f.y + Math.abs(Math.sin(time * 22)) * .05, f.z); o.rotation.set(0, f.yaw, Math.sin(time * 17) * .03); } puff(50, tmp.set(f.x - s * 1.4 + rand(.6), .2, f.z - c * 1.4 + rand(.6)), { ramp: SWEET, speed: 1, y: 2, size: .3, life: .6, grow: true }); }
      if (ch === 'uppercut') puff(40, tmp.set(f.x - s * .6, f.y + .3, f.z - c * .6), { ramp: DUST, speed: 1, size: .25, life: .4, grow: true });
    },
    event(e, m, me) {
      const f = m.fighters[e.who], p = tmp.set(e.x ?? 0, (e.y ?? 0) + .5, e.z ?? 0);
      switch (e.type) {
        case 'snack': gore.puff(actors[e.who].chest, 14, { ramp: CRUMBS, speed: 2.5, y: 2, size: .08, life: .6, rise: -7, grow: false }); return true;
        case 'venom': gore.puff(actors[e.who].chest, 2 + e.n, { ramp: SLIME, speed: 2, size: .12, life: .4 }); return true;
        case 'evade': return true;
        case 'rise': gore.puff(p, 24, { ramp: [...SLIME, 0x6b5138], speed: 2.5, y: 4, size: .3, life: .7, rise: -5 }); ringWave(e.x, 0, e.z, 1.8, 0x7bd13a, .5); return true;
        case 'curse':
          if (e.kind === 'frozen') { gore.puff(actors[e.who].chest, 30, { ramp: SNOW, speed: 4, size: .18, life: .5, grow: false }); ringWave(f.x, f.y, f.z, 1.6, 0xa9e4ff, .4); return true; }
          if (e.kind === 'miss') { gore.puff(actors[e.who].chest, 18, { ramp: [0xe9c9ff, 0xb06ad9, 0x7bd13a], speed: 2, size: .25, life: .7 }); return true; }
          if (e.kind === 'launch') { world.cheer(.7); gore.puff(tmp.set(f.x, f.y + .4, f.z), 26, { ramp: [0xffffff, C.yellow, C.red], speed: 4, y: 7, size: .25, life: .6 }); if (e.who === me || e.by === me) bump(.7); return true; }
          return false;
        case 'boom':
          if (e.kind === 'baguette') { gore.puff(p, 12, { ramp: CRUMBS, speed: 5, y: 3, size: .16, life: .6, rise: -8, grow: false }); gore.puff(p, 6, { ramp: DUST, speed: 3, flat: .3, size: .35, life: .5 }); bump(.25, p); return true; }
          if (e.kind === 'spore') { for (let n = 0; n < 26; n++) gore.puff(tmp.set(e.x + rand(e.r * .7), (e.y ?? 0) + rand(.8), e.z + rand(e.r * .7)), 1, { ramp: [0xe9c9ff, 0xb06ad9, 0x7bd13a, 0x3f7a22], speed: 1.5, size: .34, life: .9, drag: 3 }); ringWave(e.x, 0, e.z, e.r, 0xb06ad9, .6); bump(.35, p); return true; }
          if (e.kind !== 'box') return false;
          effect(.85, () => { const o = clown(e.r); o.position.set(e.x, e.y, e.z); o.rotation.y = Math.random() * TAU; return o; }, (o, k) => { const h = .7 + 1.9 * Math.min(1, k * 7) * (k < .7 ? 1 + .12 * Math.sin(k * 40) * (1 - k) : (1 - k) / .3); o.head.position.set(Math.sin(k * 25) * .12, h, 0); o.spring.position.y = .5; o.spring.scale.set(1.6, 1.6, Math.max(.05, h - .7)); });
          gore.puff(tmp.set(e.x, e.y + 1, e.z), 34, { ramp: PARTY, speed: 6, y: 4, size: .13, life: .9, rise: -6, grow: false }); ringWave(e.x, e.y, e.z, e.r, 0xff4f7b, .4); bump(.45, p); return true;
      }
      return false;
    },
  };
}
