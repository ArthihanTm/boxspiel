// Effekte der fünften Waffenlieferung: Seile, Farbumrisse, Tarnung, Schaum, Mauern, Zeichen über Köpfen, Flugzeuge.
import { T, V, C, clamp } from '../art.js';
import { DUST } from './gore.js';
import { gadgetAmmo } from './gadget-models.js';
import { PAINT, fogged, inFoam } from './gadget-skills.js';
import { offBeat } from './works-skills.js';
import { FORT, WALL, boxesOf } from './walls.js';
import { WEAPONS } from './weapons.js';
import { attackOf, size } from './sim.js';

const TAU = Math.PI * 2, rand = (a = 1) => (Math.random() - .5) * 2 * a;
const SUDS = [0xffffff, 0xdff4ff, 0xb6e4ff], PINK = [0xffd6f3, 0xff6fd0, 0xc93a9c], GOLD = [0xffffff, 0xffe36b, 0xe09a1e], GREY = [0xc7cbd6, 0xa9adb8, 0x8b90a0], PAPER = [0xffffff, 0xe8eefc, 0xccd8f2], HUES = [0xff4058, 0x35d0c8, 0xffe36b, 0x508dff, 0xff81ad];

export function gadgetView({ scene, gore, actors, pooled, effect, ringWave, bump, between, eye }) {
  const tmp = V(), tmp2 = V(), cabin = { id: -1, at: V() };
  const get = kind => pooled('gadget-' + kind, () => gadgetAmmo[kind](scene));
  const picture = (w, h, draw, o = {}) => () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, ...o })); s.renderOrder = 6; scene.add(s); return s;
  };
  // Umriss, den nur der Maler sieht, auch durch Wände
  const outline = picture(128, 256, x => {
    const body = () => { x.beginPath(); x.arc(64, 74, 42, 0, TAU); x.roundRect(30, 112, 68, 88, 26); x.roundRect(34, 186, 24, 56, 11); x.roundRect(70, 186, 24, 56, 11); x.roundRect(12, 120, 24, 66, 12); x.roundRect(92, 120, 24, 66, 12); };
    x.shadowColor = '#ff6fd0'; x.shadowBlur = 9; x.lineWidth = 13; x.strokeStyle = '#ff6fd0'; body(); x.stroke(); x.shadowBlur = 0; x.lineWidth = 5; x.strokeStyle = '#fff'; body(); x.stroke();
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; body(); x.fill(); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#ff6fd040'; body(); x.fill();
  }, { depthTest: false });
  const badge = (x, color) => { x.fillStyle = '#1b1f3b'; x.beginPath(); x.arc(64, 64, 60, 0, TAU); x.fill(); x.fillStyle = color; x.beginPath(); x.arc(64, 64, 51, 0, TAU); x.fill(); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 9; };
  const signs = {
    mute: picture(128, 128, x => { badge(x, '#7a5cff'); x.beginPath(); x.moveTo(30, 52); x.lineTo(46, 52); x.lineTo(66, 34); x.lineTo(66, 94); x.lineTo(46, 76); x.lineTo(30, 76); x.closePath(); x.fill(); x.beginPath(); x.moveTo(80, 52); x.lineTo(102, 76); x.moveTo(102, 52); x.lineTo(80, 76); x.stroke(); }),
    alarm: picture(128, 128, x => { badge(x, '#f63c52'); x.beginPath(); x.arc(64, 68, 27, 0, TAU); x.moveTo(64, 68); x.lineTo(64, 52); x.moveTo(64, 68); x.lineTo(75, 73); x.moveTo(34, 42); x.lineTo(46, 31); x.moveTo(94, 42); x.lineTo(82, 31); x.stroke(); }),
  };
  const cord = () => { const g = new T.Group(); for (const [r, c] of [[1, C.ink], [.68, C.red]]) { const m = new T.Mesh(new T.CylinderGeometry(r, r, 1, 8), new T.MeshBasicMaterial({ color: c, side: r === 1 ? T.BackSide : T.FrontSide })); g.add(m); if (r < 1) g.red = m; } scene.add(g); return g; };
  function rope(a, b, slack, time) { // schlaff dick und dunkel, gespannt dünn und hell
    const o = pooled('gadget-cord', cord); between(o, a, b, .075 - .035 * slack); o.red.material.color.set(slack > .85 && Math.sin(time * 30) > 0 ? 0xffffff : 0xff3d5e);
  }
  const foamIn = () => { const m = new T.Mesh(new T.SphereGeometry(1, 40, 24), new T.MeshBasicMaterial({ color: 0xe6f4fd, side: T.BackSide })); scene.add(m); return m; };
  const chest = i => actors[i]?.chest ?? tmp2;
  const crack = side => () => { const m = new T.Mesh(new T.PlaneGeometry(WALL.hw * 1.9, WALL.h * .94), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d'); x.strokeStyle = '#1b1f3b'; x.lineWidth = 5; for (let i = 0; i < 6; i++) { let a = i * 1.05 + side, px = 128 + side * 50, py = 80; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 5; k++) { a += Math.sin(i * 7 + k * 3) * .7; px += Math.cos(a) * 26; py += Math.sin(a) * 20; x.lineTo(px, py); } x.stroke(); } return new T.CanvasTexture(c); })() })); scene.add(m); return m; };

  function walls(m, rate) {
    for (const w of m.walls ?? []) {
      const k = clamp(w.t / .22), sink = (1 - k * k) * 2.9, left = w.time - w.t, shake = left < 1.2 || w.hp < .35 * w.max ? rand(.018) : 0;
      if (w.kind === 'slab') {
        const o = get('slab'), s = (WALL.h + 1.2 + (w.lift ?? 0)) / (WALL.h + 1.2); o.position.set(w.x + shake, w.y - 1.2 + 1.2 * s - sink, w.z + shake); o.rotation.set(0, w.rot, 0); o.scale.set(1, s, 1);
        [.7, .4].forEach((n, i) => { if (w.hp > n * w.max) return; for (const q of [-1, 1]) { const c = pooled('gadget-crack' + i, crack(i ? 1 : -.6)); c.position.set(w.x + Math.sin(w.rot) * q * (WALL.hd + .035), w.y + WALL.h / 2 - sink, w.z + Math.cos(w.rot) * q * (WALL.hd + .035)); c.rotation.set(0, w.rot, 0); } });
      } else for (const b of boxesOf(w)) {
        const o = get(b.i < 2 ? ['longlow', 'longhigh'][b.i] : b.i < 6 ? ['sidelow', 'sidehigh'][b.i % 2] : 'backfull'); o.position.set(b.x + shake, (b.y0 + b.y1) / 2 - sink, b.z + shake); o.rotation.set(0, w.rot + (b.i > 1 && b.i < 6 ? Math.PI / 2 : 0), 0); o.scale.set(1, 1, 1);
      }
      if (k < 1 || left < 1 && rate(12)) gore.puff(tmp.set(w.x + rand(1.8), w.y + .2, w.z + rand(1.8)), k < 1 ? 3 : 1, { ramp: GREY, speed: 1.8, y: 1, size: .3, life: .5 });
    }
  }
  return {
    walls,
    // Was der Betrachter von f sieht: 'gone' gar nichts, 'faint' ein Schimmern, sonst alles
    veil(m, me, f) {
      const own = m.fighters[me]; if (f.id === me || !own || !f.alive) return '';
      if (fogged(m, { x: eye.x, y: eye.y - 1, z: eye.z }, { x: f.x, y: f.y + .4, z: f.z })) return 'gone';
      return f.camo?.on && !(m.mode === 'team' && f.team === own.team) ? 'faint' : '';
    },
    // Auge im Flugzeug, weich nachgeführt, damit es übers Netz nicht ruckelt
    seat(m, f, dt) {
      const s = f.fly && m.shots.find(o => o.id === f.fly.id); if (!s) { cabin.id = -1; return null; }
      if (cabin.id !== s.id) { cabin.id = s.id; cabin.at.set(s.x, s.y, s.z); } else { cabin.at.x += s.vx * dt; cabin.at.y += s.vy * dt; cabin.at.z += s.vz * dt; cabin.at.lerp(tmp.set(s.x, s.y, s.z), 1 - Math.exp(-14 * dt)); }
      return { ...s, x: cabin.at.x, y: cabin.at.y, z: cabin.at.z };
    },
    shot(s, time, rate, own, m) {
      const yaw = Math.atan2(s.vx, s.vz);
      switch (s.kind) {
        case 'splat': { const o = get('splat'); o.position.set(s.x, s.y, s.z); o.rotation.set(-Math.atan2(s.vy, Math.hypot(s.vx, s.vz)), yaw, Math.sin(time * 14) * .3, 'YXZ'); o.scale.set(1 + .1 * Math.sin(time * 26), 1 - .1 * Math.sin(time * 26), 1.1); if (rate(24)) gore.puff(o.position, 1, { ramp: GREY, speed: .5, size: .1, life: .4, rise: -7, grow: false }); return true; }
        case 'sock': { const o = get('sock' + s.id % 6); o.position.set(s.x, s.y, s.z); o.rotation.set(time * 13 + s.id, yaw, 0, 'YXZ'); o.scale.setScalar(1.25); return true; }
        case 'suds': { const o = get('suds'); o.position.set(s.x, s.y, s.z); o.rotation.set(time * 5, yaw, 0); o.scale.setScalar(1 + .08 * Math.sin(time * 20)); if (rate(40)) gore.puff(o.position, 1, { ramp: SUDS, speed: .6, size: .16, life: .5, rise: .6, grow: false }); return true; }
        case 'plane': case 'jumbo': {
          const o = get(s.kind), mine = s.by === own, big = s.kind === 'jumbo', p = mine && cabin.id === s.id ? cabin.at : tmp.set(s.x, s.y, s.z), cp = Math.cos(s.pitch), roll = Math.sin(time * (s.stop ? 3 : 7)) * (big ? .03 : .06);
          o.position.copy(p); if (mine) o.position.add(tmp2.set(Math.sin(s.yaw) * cp, Math.sin(s.pitch), Math.cos(s.yaw) * cp).multiplyScalar(big ? .9 : .62)).y -= big ? 1.25 : .34; // die eigene Nase ragt unten ins Bild
          o.rotation.set(-s.pitch, s.yaw, roll, 'YXZ'); o.scale.setScalar(mine && !big ? .8 : 1); if (!s.stop && rate(big ? 40 : 22)) gore.puff(tmp2.set(s.x - Math.sin(s.yaw) * (big ? 1.8 : .5), s.y, s.z - Math.cos(s.yaw) * (big ? 1.8 : .5)), 1, { ramp: PAPER, speed: .2, size: big ? .34 : .13, life: .7 }); return true;
        }
      }
      return false;
    },
    zone(z, time, rate, own) {
      if (z.kind === 'sock') { const o = get('sock' + z.id % 6), mine = z.by === own; o.position.set(z.x, z.y + .09 + (mine ? .07 + .05 * Math.sin(time * 4 + z.id) : 0), z.z); o.rotation.set(-1.5, z.id * 1.7, 0, 'YXZ'); o.scale.setScalar(1.15); if (mine && rate(3)) gore.puff(tmp.set(z.x, z.y + .2, z.z), 1, { ramp: SUDS, speed: .4, y: 1, size: .08, life: .5, grow: false }); return true; }
      if (z.kind !== 'foam') return false;
      const k = clamp(Math.min(z.t * 3.5, (z.time - z.t) * 3.5)), r = z.r * k * (1 + .008 * Math.sin(time * 4)), y = z.y ?? 0; if (k < .02) return true;
      const o = get('foam'); o.position.set(z.x, y, z.z); o.rotation.set(0, time * .05, 0); o.scale.setScalar(r); const q = pooled('gadget-foamin', foamIn); q.position.copy(o.position); q.scale.setScalar(r * .985);
      for (const n of [1, 2]) if (rate(34)) { const a = Math.random() * TAU, d = n === 1 ? r * (.95 + Math.random() * .2) : Math.sqrt(Math.random()) * r * .9; gore.puff(tmp.set(z.x + Math.sin(a) * d, y + Math.random() * (n === 1 ? 1.5 : 3), z.z + Math.cos(a) * d), 1, { ramp: SUDS, speed: .5, y: .9, size: .22, life: 1, rise: .3, grow: false }); }
      return true;
    },
    // Läuft auch für ferne Figuren: Umrisse und Zeichen sollen von weitem zu sehen sein
    fighter(f, i, own, time, rate, m, seen) {
      const k = size(f), mine = i === own, me = m.fighters[own];
      if (!mine && me?.seen?.[i] && eye.distanceTo(tmp.set(f.x, f.y, f.z)) < PAINT.see) { const o = pooled('gadget-outline', outline); o.position.set(f.x, f.y + .93 * k, f.z); o.scale.set(1.02 * k, 2.04 * k, 1); o.material.opacity = clamp(me.seen[i] * 2) * (.8 + .2 * Math.sin(time * 6)); }
      if (seen === 'gone') return;
      if (seen === 'faint') { const d = eye.distanceTo(tmp.set(f.x, f.y + 1, f.z)), near = d < PAINT.close + 1; if (rate(near ? 46 : 2.5)) gore.puff(tmp.set(f.x + rand(.35), f.y + .2 + Math.random() * 1.5 * k, f.z + rand(.35)), 1, { ramp: [0xffffff, 0xdfe6ff, 0xb9c6ee], speed: .15, size: near ? .1 : .05, life: .35, grow: false }); return; }
      const top = f.y + (mine ? 0 : 2.35 * k + .25); let n = 0;
      if (!mine) for (const [name, on] of [['mute', f.mute], ['alarm', f.alarm]]) if (on) { const o = pooled('gadget-' + name, signs[name]), far = Math.max(1, eye.distanceTo(tmp.set(f.x, top, f.z)) / 14); o.position.set(f.x, top + .45 + n++ * .6 * far, f.z); o.scale.setScalar(.55 * far * (name === 'alarm' ? 1 + .16 * Math.max(0, 1 - offBeat(m.t) * 8) : 1)); }
      if (f.snap) { const s = f.snap, a = get('anchor'), d = Math.hypot(f.x - s.x, f.z - s.z); a.position.set(s.x, s.y, s.z); a.rotation.set(0, 0, 0); rope(tmp.set(s.x, s.y + .3, s.z), mine ? tmp2.set(f.x, f.y + .7, f.z) : chest(i), clamp(d / 7), time); }
      if (f.tow) { const w = f.tow, e = w.to === undefined ? null : m.fighters[w.to]; if (!e) { const a = get('anchor'); a.position.set(w.x, w.y, w.z); a.rotation.set(0, 0, 0); rope(tmp.set(w.x, w.y + .3, w.z), mine ? tmp2.set(f.x, f.y + .7, f.z) : chest(i), clamp(Math.hypot(f.x - w.x, f.z - w.z) / 4), time); } else if (e.alive && (w.to > i || e.tow?.to !== i)) rope(mine ? tmp.set(f.x, f.y + .7, f.z) : tmp.copy(chest(i)), e.id === own ? tmp2.set(e.x, e.y + .7, e.z) : chest(e.id), clamp(Math.hypot(f.x - e.x, f.z - e.z) / 4), time); }
      if (f.stuck && rate(14)) gore.puff(tmp.set(f.x + rand(.35), f.y + .12, f.z + rand(.35)), 1, { ramp: GREY, speed: .4, y: .5, size: .2, life: .4, rise: -3 });
      if (f.small && rate(12)) gore.puff(tmp.set(f.x + rand(.3), f.y + .3 + Math.random() * .7, f.z + rand(.3)), 1, { ramp: SUDS, speed: .3, y: 1, size: .11, life: .5, grow: false });
      if (WEAPONS[f.weapon].id === 'cuckoo' && !mine && offBeat(m.t) < .03 && rate(60)) gore.puff(actors[i].muzzle, 1, { ramp: GOLD, speed: .8, y: 1, size: .12, life: .35, grow: false });
    },
    event(e, m, me) {
      const f = m.fighters[e.who], own = e.who === me, p = f && tmp.set(f.x, f.y + 1.1 * size(f), f.z);
      switch (e.type) {
        case 'attack': {
          const id = WEAPONS[f.weapon].id; if (id !== 'bungee') return false; const { wind, range } = attackOf(f);
          gore.later(wind * .7, () => {
            const k = size(f), s = Math.sin(f.yaw), c = Math.cos(f.yaw), from = V(f.x - c * .32, f.y + 1.2 * k, f.z + s * .32), reach = range * Math.max(1, k), rise = Math.sin(own ? 0 : f.pitch ?? 0) * reach, to = V();
            effect(.24, () => { const g = new T.Group(), o = cord(), tip = new T.Mesh(new T.SphereGeometry(.1, 10, 8), new T.MeshBasicMaterial({ color: 0xffe36b })); scene.remove(o); g.add(o, tip); g.o = o; g.tip = tip; scene.add(g); return g; },
              (g, q) => { const l = reach * Math.sin(Math.min(1, q * 1.15) * Math.PI); to.set(from.x + s * l + c * (1 - q) * .3, from.y + rise * q - .1 + .3 * Math.sin(q * 9), from.z + c * l - s * (1 - q) * .3); between(g.o, from, to, .035); g.tip.position.copy(to); });
          }); return true;
        }
        case 'crack': gore.puff(p, 9, { ramp: [0xffffff, 0xffe36b, 0xff5f7a], speed: 5, size: .12, life: .25, grow: false }); ringWave(f.x, f.y + 1, f.z, .8, 0xffffff, .2); return true;
        case 'snapback': gore.puff(p, 14, { ramp: DUST, speed: 3, size: .25, life: .4 }); if (own) bump(.5); return true;
        case 'slam': gore.puff(p, 16, { ramp: GOLD, speed: 4, size: .15, life: .4, grow: false }); if (own) bump(.5); return true;
        case 'masks': ringWave(f.x, f.y, f.z, PAINT.area, 0xff6fd0, .7); for (const o of m.fighters) if (o.mask) gore.puff(tmp.set(o.x, o.y + 1, o.z), 22, { ramp: PINK, speed: 2.4, y: 1, size: .3, life: .6 }); return true;
        case 'fade': case 'reveal': gore.puff(p, 12, { ramp: PINK, speed: 1.4, size: .2, life: .4 }); return true;
        case 'flip': { const o = m.fighters[e.to]; for (const a of [f, o]) { gore.puff(tmp.set(a.x, a.y + 1, a.z), 24, { ramp: HUES, speed: 3, y: 1, size: .16, life: .45, grow: false }); ringWave(a.x, a.y, a.z, 1.6, 0x8f8bff, .35); } if (own || e.to === me) bump(.35); return true; }
        case 'sockup': gore.puff(tmp.set(f.x, f.y + .5, f.z), 5, { ramp: SUDS, speed: 1, y: 1.5, size: .1, life: .4, grow: false }); return true;
        case 'wall': gore.puff(tmp.set(e.x, e.y + .3, e.z), 24, { ramp: GREY, speed: 4, flat: .4, size: .34, life: .6 }); bump(.3, tmp.clone()); return true;
        case 'rubble': {
          for (let i = 0; i < (e.fort ? 10 : 5); i++) { const x = e.x + rand(e.fort ? FORT.s : 1.6), z = e.z + rand(e.fort ? FORT.s : .5), vx = rand(2.4), vz = rand(2.4), h = .4 + Math.random() * 1.9, s = .7 + Math.random() * .8; effect(1.1, () => { const g = new T.Mesh(new T.BoxGeometry(.32, .26, .28), new T.MeshBasicMaterial({ color: GREY[i % 3] })); scene.add(g); return g; }, (g, k) => { g.position.set(x + vx * k, e.y + Math.max(.1, h + 2.2 * k - 6 * k * k), z + vz * k); g.rotation.set(k * 6 * vx, k * 5, 0); g.scale.setScalar(s * Math.min(1, (1 - k) * 4)); }); }
          gore.puff(tmp.set(e.x, e.y + 1, e.z), 26, { ramp: GREY, speed: 3.4, size: .5, life: .8 }); bump(.3, tmp.clone()); return true;
        }
        case 'boom': if (e.kind !== 'plane' && e.kind !== 'paper') return false; gore.puff(tmp.set(e.x, e.y + .2, e.z), e.kind === 'plane' ? 36 : 12, { ramp: PAPER, speed: e.r * 2.4, size: .2, life: .8, drag: 3, rise: -1, grow: false }); if (e.kind === 'plane') { gore.puff(tmp, 14, { ramp: [0xffffff, 0xffd45e, 0xff8b4d], speed: e.r * 2, size: .45, life: .4, drag: 4 }); ringWave(e.x, e.y, e.z, e.r, 0xffffff, .4); bump(.5, tmp.clone()); } return true;
        case 'beat': ringWave(f.x, f.y + .9, f.z, 1.2, 0xffcb3d, .25); gore.puff(p, 6, { ramp: GOLD, speed: 3, size: .1, life: .3, grow: false }); return true;
        case 'rewind': { const from = V(e.x, (e.y ?? 0) + 1, e.z); for (let i = 0; i <= 8; i++) gore.puff(tmp.copy(from).lerp(tmp2.set(f.x, f.y + 1, f.z), i / 8), 4, { ramp: GOLD, speed: .8, size: .16, life: .3 + i * .05, grow: false }); ringWave(f.x, f.y, f.z, 1.8, 0xffcb3d, .4); return true; }
        case 'ring': for (const r of [3, 6, 10]) ringWave(f.x, f.y + .8, f.z, r, 0xffcb3d, .5 + r * .03); if (own) bump(.5); return true;
        case 'rung': gore.puff(p, 18, { ramp: GOLD, speed: 5, size: .16, life: .4, grow: false }); return true;
        case 'dropped': case 'loose': case 'relaunch': case 'shake': gore.puff(p, 6, { ramp: PAPER, speed: 2, size: .14, life: .4, grow: false }); return true;
        case 'hit': { const a = m.fighters[e.by], id = a && WEAPONS[e.weapon]?.id, ramp = { paint: PINK, cement: GREY, washer: SUDS, remote: HUES }[id]; if (ramp) gore.puff(p, 9, { ramp, speed: 3, size: .2, life: .4, grow: false }); return false; }
        case 'fizzle': case 'home': case 'drained': return true;
      }
      return false;
    },
    // Weißer Schleier, solange die Kamera im Schaum steckt
    soaked: m => inFoam(m, { x: eye.x, y: eye.y, z: eye.z }),
    reset() { cabin.id = -1; },
  };
}
