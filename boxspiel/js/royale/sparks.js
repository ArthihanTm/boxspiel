// Kampfeffekte auf der Insel: Mündungsfeuer, Leuchtspuren, Einschläge je Material, Wasserspritzer, Wind in der Zone.
// Nur Bild. Alles liest den Zustand und die Ereignisse, die es für den Kampf ohnehin gibt.
import { T, V } from '../art.js';
import { FIRE } from '../brawl/gore.js';
import { GUNS } from '../brawl/grip.js';
import { WEAPONS } from '../brawl/weapons.js';
import { WATER, heightAt } from './land.js';
import { materialAt, soilAt, wet } from './surface.js';

const DROPS = [0xffffff, 0xdcfaff, 0x8fe3ff], SOFT = new Set(['blowgun', 'snow']), COLD = { laser: 0x35f0e4, tesla: 0x9fd0ff };
// Je Material: Splitter, die fallen, und Staub, der schwebt
const HIT = {
  wood: { chips: [0xe0a867, 0x9c6339, 0xf0cf98], dust: [0xe8c79a] }, stone: { chips: [0xd9d5e6, 0x9a93b0, 0x77708f], dust: [0xd8d3e4, 0xbdb6cf] },
  metal: { chips: [0xfff3a0, 0xffd45e, 0xffffff], dust: [], fast: true }, sand: { chips: [0xffe5a8, 0xe9b566], dust: [0xffe5a8, 0xf5c97c], up: 3.2 },
  snow: { chips: [0xffffff, 0xdbe7fb], dust: [0xffffff, 0xeaf2ff], up: 2.4 }, grass: { chips: [0x7fcf4f, 0x5fa93f, 0x9b7a4c], dust: [0xc9b58a] },
};
const streaky = s => !s.pull && !s.home && Math.hypot(s.vx, s.vy ?? 0, s.vz) > 15;

export function makeSparks({ scene, gore, actors, pooled, effect, ringWave, between }) {
  const seen = new Map(), at = V(), tip = V(), star = new T.Shape();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? .42 : i % 4 ? 1 : .78; star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
  const shape = new T.ShapeGeometry(star), flashes = Array.from({ length: 14 }, () => {
    const g = new T.Group(), part = (c, k, z) => { const m = new T.Mesh(shape, new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, transparent: true, depthWrite: false })); m.scale.setScalar(k); m.position.z = z; g.add(m); return m; };
    const rim = part(0xff9a2e, 1, 0), core = part(0xfffbe0, .58, .01); g.visible = false; scene.add(g); return { g, rim, core, t: 0, who: -1 };
  }); let next = 0;
  function muzzle(who, id, own) {
    if (SOFT.has(id)) { gore.puff(actors[who].muzzle, 3, { ramp: [0xffffff, 0xe8f4ff], speed: .8, size: own ? .05 : .16, life: .16 }); return; }
    const f = flashes[next++ % flashes.length]; f.who = who; f.t = f.life = .065; f.size = (own ? .19 : .42) * (id === 'nailer' || id === 'stapler' ? .7 : 1) * (.85 + Math.random() * .3); f.spin = Math.random() * 6.3; f.rim.material.color.set(COLD[id] ?? 0xff9a2e);
  }
  function splash(x, z, big = 1) {
    // Eine schmale Säule nach oben, darum ein Kranz aus Tropfen
    at.set(x, WATER + .1, z); gore.puff(at, Math.round(4 + 4 * big), { ramp: DROPS, speed: .5, y: 5.4 * Math.sqrt(big), size: .15 + .08 * big, life: .6, rise: -10, drag: .4, grow: false });
    gore.puff(at, Math.round(7 + 8 * big), { ramp: DROPS, speed: 1.4 + .9 * big, y: 3.4 * Math.sqrt(big), size: .1 + .06 * big, life: .55, rise: -9, drag: .5, grow: false }); ringWave(x, WATER, z, .5 + .9 * big, 0xeaffff, .55);
  }
  // Einschlag. dir zeigt in Flugrichtung, die Splitter fliegen zurück.
  function impact(kind, x, y, z, dir, big = 1) {
    if (kind === 'water') return splash(x, z, .5 * big); const h = HIT[kind]; if (!h) return;
    at.set(x - dir.x * .12, Math.max(y - dir.y * .12, heightAt(x, z) + .06), z - dir.z * .12); const up = h.up ?? 1.6;
    gore.puff(at, Math.round((h.fast ? 7 : 5) * big), { ramp: h.chips, x: -dir.x * 2.2, z: -dir.z * 2.2, y: up, speed: h.fast ? 4.2 : 2, size: h.fast ? .045 : .075, life: h.fast ? .28 : .5, rise: -11, drag: .8, grow: false });
    if (h.dust.length) gore.puff(at, Math.round(3 * big), { ramp: h.dust, x: -dir.x * .7, z: -dir.z * .7, y: up * .25, speed: .7, size: .2 * Math.sqrt(big), life: .45 }); else gore.puff(at, 1, { ramp: [0xffffff, 0xfff3a0], speed: 0, size: .16, life: .08 });
  }
  // Von a in Richtung dir das getroffene Material suchen
  function strike(x, y, z, dir, big, reach = 3) { for (let i = 0; i <= reach; i++) { const d = i * .22, k = materialAt(x + dir.x * d, y + dir.y * d, z + dir.z * d); if (k) return impact(k, x + dir.x * d, y + dir.y * d, z + dir.z * d, dir, big); } }

  return {
    event(e, m, own) {
      const f = m.fighters[e.who], id = f && WEAPONS[f.weapon].id;
      if (e.type === 'attack' && f && GUNS.has(id) && WEAPONS[f.weapon].atk.kind === 'shot') gore.later(WEAPONS[f.weapon].atk.wind, () => muzzle(e.who, id, e.who === own));
      else if (e.type === 'ray' && f) {
        const [x, y, z] = e.from ?? [f.x, f.y + 1.3, f.z], q = V(x + e.x * e.d, y + e.y * e.d, z + e.z * e.d), p = actors[e.who].muzzle.clone(), d = p.distanceTo(q); muzzle(e.who, id, e.who === own);
        if (id !== 'laser' && id !== 'tesla' && d > 3) effect(Math.min(.13, Math.max(.05, d / 260)), () => { const t = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 6), new T.MeshBasicMaterial({ color: 0xfff6c2 })); scene.add(t); return t; }, (o, k) => between(o, tip.copy(p).lerp(q, Math.max(0, k - .3)), at.copy(p).lerp(q, k), .028 + d * .0007));
        if (m.fighters.some(o => o.alive && o.id !== e.who && Math.hypot(o.x - q.x, o.z - q.z) < 1 && q.y > o.y - .2 && q.y < o.y + 2.2)) return;
        if (q.y < WATER && y > WATER && wet(q.x, q.z)) { const k = (y - WATER) / (y - q.y); splash(x + (q.x - x) * k, z + (q.z - z) * k, .55); } else strike(q.x, q.y, q.z, e, id === 'nailer' ? .6 : 1);
      } else if (e.type === 'land' && f) { const water = wet(f.x, f.z) && f.y < WATER; if (water) splash(f.x, f.z, e.chute ? 2 : 1.3); else if (e.chute) impact(soilAt(f.x, f.z), f.x, f.y, f.z, { x: 0, y: -1, z: 0 }, 2.5); }
      else if (e.type === 'boom' && wet(e.x, e.z) && e.y < WATER + 1.5) splash(e.x, e.z, Math.min(3, e.r * .7));
    },
    // Geschosse verfolgen: Spur dahinter, und wo eines verschwindet, ein Einschlag
    shots(list, own) {
      for (const s of seen.values()) s.gone = true;
      for (const s of list) {
        const o = seen.get(s.id) ?? { wet: false, y: s.y }; seen.set(s.id, o); if (!o.wet && s.y < WATER && wet(s.x, s.z)) { o.wet = true; if (o.y > WATER) splash(s.x, s.z, .8); }
        Object.assign(o, { x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy ?? 0, vz: s.vz, boom: s.boom, gone: false });
        if (streaky(s) && !(s.by === own && s.t < .08)) { const v = Math.hypot(s.vx, s.vy ?? 0, s.vz), l = Math.min(1.5, v * .05) / v, t = pooled('streak', () => { const m = new T.Mesh(new T.CylinderGeometry(1, .15, 1, 6, 1, true), new T.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: .55, depthWrite: false })); scene.add(m); return m; }); between(t, tip.set(s.x - s.vx * l, s.y - (s.vy ?? 0) * l, s.z - s.vz * l), at.set(s.x, s.y, s.z), .05); }
      }
      for (const [id, s] of seen) if (s.gone) { seen.delete(id); if (s.boom || s.wet) continue; const v = Math.hypot(s.vx, s.vy, s.vz) || 1; strike(s.x, s.y, s.z, { x: s.vx / v, y: s.vy / v, z: s.vz / v }, 1.2, Math.ceil(v / 20) + 2); }
    },
    // Mündungsfeuer bleibt an der Waffe. outside: man steht in der Zone, violetter Wind zieht vorbei
    update(dt, eye, outside, calm) {
      for (const f of flashes) { if (f.t <= 0) { f.g.visible = false; continue; } f.t -= dt; f.g.visible = true; f.g.position.copy(actors[f.who].muzzle); f.g.lookAt(eye); f.g.rotateZ(f.spin); f.g.scale.setScalar(f.size * (.7 + .5 * Math.max(0, f.t) / f.life)); }
      if (outside && Math.random() < dt * (calm ? 8 : 38)) { const a = Math.random() * 6.3, d = 3 + Math.random() * 9; gore.puff(at.set(eye.x + Math.sin(a) * d, eye.y + Math.random() * 3 - 1.6, eye.z + Math.cos(a) * d), 1, { ramp: [0xd79bff, 0xb05cff, 0x7a2bd0, 0x4c1c8c], x: calm ? 1 : 7, z: calm ? .5 : 3, y: .5, speed: .4, size: .08, life: .9, drag: 0, grow: false }); }
    },
    clear() { seen.clear(); for (const f of flashes) f.t = 0; },
  };
}
