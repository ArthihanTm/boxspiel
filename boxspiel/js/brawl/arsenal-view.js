// Geschosse, Türen und Effekte der zweiten Waffenlieferung. Die Arenaansicht ruft nur diese Funktionen auf.
import { T, V, C, group, clamp } from '../art.js';
import { FIRE, DUST } from './gore.js';
import { newAmmo } from './arsenal-models.js';
import { WEAPONS, indexOf } from './weapons.js';
import { weapon } from './models.js';
import { coatOf } from './economy.js';
import { groundAt, size } from './sim.js';

const TAU = Math.PI * 2, rand = (a = 1) => (Math.random() - .5) * 2 * a;
const flat = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide });
const MINE = new Set(['plunger', 'staple', 'goose', 'ball', 'bigball', 'meat', 'fin']);

export function arsenalView({ scene, gore, world, actors, pooled, effect, ringWave, bump, between }) {
  const tmp = V(), tmp2 = V();
  const get = kind => pooled('new-' + kind, () => newAmmo[kind](scene));
  // Die Kugel fliegt im selben Skin, in dem sie in der Hand lag
  const BALL = indexOf('bowling'), bowl = (kind, coat) => coat < 0 ? get(kind) : pooled('new-' + kind + coat, () => {
    const g = group(scene), o = weapon(g, BALL, coat), k = (kind === 'ball' ? .42 : 1.8) / .25; o.scale.setScalar(k); o.position.set(0, -.1 * k, -.26 * k); return g;
  });
  const gate = () => {
    const g = group(scene), ring = new T.Mesh(new T.TorusGeometry(.95, .09, 8, 36), flat(0xffffff, 1)), hole = new T.Mesh(new T.CircleGeometry(.92, 32), flat(0xffffff, .55));
    const swirl = [0, 1, 2].map(i => new T.Mesh(new T.RingGeometry(.2 + i * .24, .27 + i * .24, 30, 1, i * 2, 4.2), flat(0xffffff, .8)));
    g.add(ring, hole, ...swirl); for (const o of g.children) o.position.y = 1.02;
    return Object.assign(g, { ring, hole, swirl });
  };
  const board = () => { // Zielscheibe auf der Übungspuppe
    const g = group(scene); [[.27, 0xfff6e3], [.2, 0xe2203f], [.13, 0xfff6e3], [.06, 0xe2203f]].forEach(([r, color], i) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, .03, 28), new T.MeshBasicMaterial({ color })); o.rotation.x = Math.PI / 2; o.position.z = i * .012; g.add(o); }); return g;
  };
  // Faden zwischen Puppe und Opfer
  function thread(a, b) {
    const p = a.clone(), q = b.clone();
    effect(.22, () => { const m = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 6, 1, true), flat(0xd27bff, .9)); scene.add(m); return m; }, (m, k) => { between(m, p, q, .035 * (1 - k)); m.material.opacity = .9 * (1 - k); });
  }

  return {
    // Gibt true zurück, wenn das Geschoss hier gezeichnet wurde
    shot(s, time, rate, coats) {
      if (!MINE.has(s.kind)) return false;
      const o = s.kind === 'ball' || s.kind === 'bigball' ? bowl(s.kind, coatOf(coats, BALL)) : get(s.kind), yaw = Math.atan2(s.vx, s.vz), v = Math.hypot(s.vx, s.vz); o.position.set(s.x, s.y, s.z);
      if (s.kind === 'ball' || s.kind === 'bigball') {
        const small = s.kind === 'ball'; o.rotation.set(0, yaw, 0); o.rotateX(s.t * v / (small ? .42 : 1.8));
        if (rate(small ? 14 : 50)) gore.puff(tmp.set(s.x + rand(s.r * .6), s.y - s.r * .7, s.z + rand(s.r * .6)), 1, { ramp: DUST, speed: 1, size: small ? .16 : .45, life: .5 });
      } else if (s.kind === 'goose') {
        o.rotation.set(.35 + .12 * Math.sin(time * 22), yaw, .22 * Math.sin(time * 18)); if (rate(7)) gore.puff(o.position, 1, { ramp: [0xffffff, 0xf4f1e6], speed: 1.2, size: .09, life: .7, rise: -1 });
      } else if (s.kind === 'fin') {
        o.position.y -= .12; o.rotation.set(0, yaw + .2 * Math.sin(time * 9), 0); if (rate(40)) gore.puff(tmp.set(s.x, s.y, s.z), 1, { ramp: DUST, x: -s.vx * .2, z: -s.vz * .2, y: 1.8, speed: .9, size: .2, life: .4, rise: -5 });
      } else if (s.kind === 'meat') { o.rotation.set(time * 13 + s.id, time * 9, 0); if (rate(16)) gore.spray(o.position, 1, .8); }
      else o.rotation.set(-Math.atan2(s.vy, v), yaw, s.kind === 'staple' ? time * 14 : 0);
      return true;
    },
    zone(z, time, rate) {
      if (z.kind !== 'door') return false;
      for (const [x, y, color, high = 0] of [[z.x, z.z, 0x2ee0c0, z.y], [z.x2, z.z2, 0xff9a3c, z.y2]]) {
        const o = pooled('new-door', gate), a = Math.atan2(z.x2 - z.x, z.z2 - z.z);
        o.position.set(x, groundAt(x, y, high + 1), y); o.rotation.y = a; o.scale.setScalar(Math.max(.01, clamp(Math.min(z.t * 5, (z.time - z.t) * 4))));
        for (const m of [o.ring, o.hole, ...o.swirl]) m.material.color.set(color);
        o.hole.material.color.multiplyScalar(.35); o.swirl.forEach((m, i) => { m.rotation.z = time * (4 - i); });
        if (rate(18)) { const q = Math.random() * TAU; gore.puff(tmp.set(x + Math.cos(a) * Math.cos(q), high + 1 + Math.sin(q), y - Math.sin(a) * Math.cos(q)), 1, { ramp: [0xffffff, color], speed: .8, size: .09, life: .4, grow: false }); }
      }
      return true;
    },
    strike(s, time) {
      if (s.kind !== 'moon') return;
      const o = get('luna'), left = 1 - clamp(s.t / s.time); o.position.set(s.x + left * 9, (s.y ?? 0) + 2.5 + left * 34, s.z + left * 5); o.rotation.set(left * 1.5, time * .6, 0);
      gore.puff(tmp.copy(o.position).add(tmp2.set(rand(3), 3, rand(3))), 1, { ramp: FIRE, speed: 1, size: 1.3, life: .6, rise: 2 });
    },
    // Sichtbare Flüche und laufende Ultimates
    fighter(f, i, own, time, rate, m) {
      const k = size(f), s = Math.sin(f.yaw), c = Math.cos(f.yaw), mine = i === own, over = y => tmp.set(f.x, f.y + y * k, f.z), id = WEAPONS[f.weapon].id;
      const puff = (n, at, o) => { if (rate(n)) gore.puff(at, 1, { grow: false, ...o }); };
      if (f.blind && !mine) { const o = get('suction'); over(1.62); o.position.set(tmp.x + s * .12, tmp.y, tmp.z + c * .12); o.rotation.set(Math.sin(time * 9) * .12, f.yaw + Math.sin(time * 12) * .12, 0); }
      if (!mine && m.fighters.some(p => p.alive && p.mark?.id === i)) { const o = get('pin'); o.position.copy(over(1.95)); o.rotation.set(.35, time * 2, .25); }
      if (f.dummy) { const o = pooled('target', board); over(1.02); o.position.set(tmp.x + s * .36 * k, tmp.y, tmp.z + c * .36 * k); o.rotation.y = f.yaw; }
      if (f.dizzy) puff(16, over(2).add(tmp2.set(Math.sin(time * 7) * .45, 0, Math.cos(time * 7) * .45)), { ramp: [C.yellow, 0xffffff], speed: .2, size: .1, life: .4 });
      if (f.fear) puff(18, over(1.9).add(tmp2.set(rand(.3), 0, rand(.3))), { ramp: [0xffffff, 0x9fdcff], speed: 1.6, y: 2, size: .07, life: .45, rise: -7 });
      if (f.root) puff(9, over(.1), { ramp: [0xffffff, C.steel], speed: 1.2, size: .07, life: .3 });
      if (f.float || f.drop) puff(22, over(.2).add(tmp2.set(rand(.5), rand(.3), rand(.5))), { ramp: [0xffffff, 0xcfc4ff, 0x8f7bd8], speed: .4, y: f.drop ? 4 : .8, size: .13, life: .5 });
      if (f.pain) puff(30, over(1).add(tmp2.set(rand(.5), rand(.8), rand(.5))), { ramp: [0xd27bff, 0xff2e4d, 0x4a1030], speed: .6, y: 1.5, size: mine ? .08 : .2, life: .5, rise: 1 });
      if (id === 'mower' && (f.act?.kind === 'atk' || f.ch)) puff(f.ch ? 40 : 22, tmp.set(f.x + s * 1.2, f.y + .2, f.z + c * 1.2), { ramp: [0x7bd86a, 0x4fae45, 0x2f7a31], x: rand(2), z: rand(2), y: 3, speed: 1.6, size: .1, life: .5, rise: -8 });
      if (f.ch?.kind === 'mulch') { const q = f.yaw + rand(.7), d = 3 + Math.random() * 4; puff(40, tmp.set(f.x + Math.sin(q) * d, f.y + .5 + Math.random(), f.z + Math.cos(q) * d), { ramp: [0xd3122f, 0xf0566a, 0x8d0c28], x: -Math.sin(q) * 11, z: -Math.cos(q) * 11, speed: .4, size: .12, life: .4, drag: 0 }); }
    },
    // Gibt true zurück, wenn das Ereignis hier erledigt ist
    event(e, m, me) {
      const f = m.fighters[e.who];
      switch (e.type) {
        case 'stab': thread(actors[e.who].muzzle, actors[e.to].chest); gore.puff(actors[e.to].chest, 5, { ramp: [0xffffff, 0xd27bff, 0xb06ad9], speed: 2.5, size: .12, life: .3 }); return true;
        case 'blink':
          for (const [x, z] of [[e.x, e.z], [f.x, f.z]]) { gore.puff(tmp.set(x, f.y + 1, z), 20, { ramp: [0xffffff, 0x8f7bd8, 0x3a2748], speed: 3.5, size: e.who === me ? .12 : .3, life: .5, drag: 3, rise: 1 }); ringWave(x, f.y, z, 1.6, 0xb9a6ff, .4); }
          return true;
        case 'mend': gore.puff(actors[e.who].chest, 26, { ramp: [0xffffff, 0xffc1c6, C.steel], speed: 4, size: .12, life: .5, grow: false }); return true;
        case 'reap':
          for (const turn of [0, Math.PI]) effect(.45, () => { const o = new T.Mesh(new T.RingGeometry(.55, 1, 40, 1, 0, 2.4), flat(0xb9a6ff, .85)); o.rotation.x = -Math.PI / 2; o.position.set(f.x, f.y + 1, f.z); scene.add(o); return o; }, (o, k) => { o.scale.setScalar(e.r * (.45 + .55 * k)); o.rotation.z = turn - k * 7; o.material.opacity = .85 * (1 - k); });
          world.cheer(.4); bump(.4, tmp.set(f.x, f.y, f.z)); return true;
        case 'bite': {
          const { x, z } = e, y = Math.random() * TAU;
          effect(.75, () => { const o = pooledFree('jaws'); o.rotation.y = y; return o; }, (o, k) => { o.position.set(x, -2.2 + Math.sin(k * Math.PI) * 2.9, z); });
          gore.puff(tmp.set(x, .2, z), 22, { ramp: DUST, speed: 3, y: 5, size: .35, life: .7, rise: -7 }); bump(.35, tmp.set(x, 0, z)); return true;
        }
        case 'curse':
          if (e.kind === 'drop') { ringWave(f.x, 0, f.z, 2, 0xff9a3c, .6); gore.puff(tmp.set(f.x, .6, f.z), 22, { ramp: [0xffffff, 0xff9a3c, 0x2ee0c0], speed: 3, y: 3, size: .22, life: .5 }); if (e.who === me) bump(.5); }
          return true;
        case 'boom':
          if (e.kind === 'float') { for (let i = 1; i < 4; i++) ringWave(e.x, e.y, e.z, e.r * i / 3, 0xcfc4ff, .3 + i * .15); return true; }
          if (e.kind !== 'moon') return false;
          gore.puff(tmp.set(e.x, 1.5, e.z), 40, { ramp: FIRE, speed: 12, size: 1.1, life: .7, drag: 4, rise: 2 }); gore.puff(tmp.set(e.x, .5, e.z), 60, { ramp: DUST, speed: 17, flat: .25, size: 1.2, life: 1.1, drag: 2.5, rise: 1 });
          for (const r of [5, 9, e.r]) ringWave(e.x, 0, e.z, r, 0xe8e3ff, .5 + r * .03);
          gore.stamp(e.x, e.z, 7, 'burn'); world.flash(.8); bump(1.1); return true;
      }
      return false;
    },
  };
  // Einmalige Figur. Eigene Geometrie, weil abgelaufene Effekte ihre freigeben.
  function pooledFree(kind) { return newAmmo[kind](scene); }
}
