// Was Perks in der Arena sichtbar machen: Blutlachen, Süßes, Seile, Bomben, fliegende Arme.
import { T, V, C, group, add, oval, rbox, bake, clamp } from '../art.js';
import { FIRE, SMOKE } from './gore.js';
import { part } from './models.js';
import { groundAt, size } from './sim.js';

const TAU = Math.PI * 2, rand = (a = 1) => (Math.random() - .5) * 2 * a;
const flat = (color, opacity) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide });
const SWEET = [C.pink, C.teal, C.yellow];

export function perkView({ scene, gore, world, actors, pooled, ringWave, bump }) {
  const tmp = V();
  const limb = (kind, skin) => { const o = pooled(`perk-${kind}${skin}`, () => { const p = part(kind, skin); scene.add(p); return p; }); o.scale.setScalar(1.25); return o; };
  const ring = () => { const m = new T.Mesh(new T.RingGeometry(.42, .52, 32), flat(0xffffff, .9)); m.rotation.x = -Math.PI / 2; scene.add(m); return m; };
  const puddle = () => {
    const g = group(scene);
    for (const [x, z, r] of [[0, 0, .78], [.5, .3, .45], [-.45, .4, .5], [.2, -.55, .42], [-.4, -.4, .4]]) { const m = new T.Mesh(new T.CircleGeometry(r, 24), flat(0xb10d2c, .8)); m.rotation.x = -Math.PI / 2; m.position.set(x, 0, z); g.add(m); }
    const shine = new T.Mesh(new T.RingGeometry(.4, .47, 24, 1, 1.7, 1.2), flat(0xffffff, .55)); shine.rotation.x = -Math.PI / 2; shine.position.y = .005; g.add(shine); return g;
  };
  const candy = color => {
    const g = group(scene); oval(g, color, [0, 0, 0], [.2, .2, .2], 2.6);
    for (const k of [-1, 1]) add(g, new T.ConeGeometry(.15, .2, 6), color, [k * .27, 0, 0], undefined, 2.4).rotation.z = k * Math.PI / 2;
    oval(g, C.white, [0, 0, .12], [.07, .17, .11], 0); return bake(g);
  };
  const gift = color => {
    const g = group(scene); add(g, rbox(.5, .42, .5, .04), color, [0, 0, 0], undefined, 2.8); add(g, rbox(.13, .45, .53, .03), C.yellow, [0, .005, 0], undefined, 0); add(g, rbox(.53, .45, .13, .03), C.yellow, [0, .005, 0], undefined, 0);
    for (const k of [-1, 1]) oval(g, C.yellow, [k * .11, .28, 0], [.12, .08, .06], 2.2); return bake(g);
  };
  const bomb = () => { const g = group(scene); const body = bake((() => { const b = group(g); oval(b, 0x3a3560, [0, 0, 0], [.22, .22, .22], 3); add(b, new T.CylinderGeometry(.07, .07, .1, 10), C.steel, [0, .23, 0], undefined, 2); return b; })()); const spark = new T.Mesh(new T.SphereGeometry(.07, 10, 8), new T.MeshBasicMaterial({ color: 0xffc93d })); spark.position.y = .33; g.add(spark); return Object.assign(g, { body, spark }); };
  const rope = () => {
    const g = group(scene), n = 22;
    for (let i = 0; i < n; i++) { const x = (i / (n - 1) - .5) * 4; oval(g, i % 2 ? 0xff8fa0 : 0xe86a80, [x, .14 + .05 * Math.sin(i * 1.3), .05 * Math.sin(i * 2.1)], [.125, .075, .075], 2, 10); }
    for (const k of [-1, 1]) oval(g, 0xfff6e3, [k * 2, .16, 0], [.07, .2, .07], 2, 10); return bake(g);
  };
  const fuse = (o, left, time) => { const k = 6 + 20 * clamp(1 - left); o.spark.material.color.set(Math.sin(time * k) > 0 ? 0xff2d45 : 0xffe07a); gore.puff(tmp.copy(o.position).setY(o.position.y + .35), Math.random() < .4 ? 1 : 0, { ramp: FIRE, speed: .6, size: .08, life: .25 }); };

  return {
    shot(s, time, rate) {
      if (s.kind !== 'slap') return false;
      const o = limb('arm', s.skin); o.position.set(s.x, s.y, s.z); o.rotation.set(time * 13, Math.atan2(s.vx, s.vz), time * 9); if (rate(40)) gore.spray(o.position, 1, 1); return true;
    },
    // viewer: durch wessen Augen man schaut. Lose Arme leuchten nur für den, der sie anlegen kann.
    zone(z, time, rate, viewer) {
      const y = z.y ?? groundAt(z.x, z.z, 1), left = z.time - z.t, pop = Math.max(.01, clamp(Math.min((z.t + .01) * 6, left * 3)));
      switch (z.kind) {
        case 'blood': { const o = pooled('perk-blood', puddle), tone = gore.on ? 0xb10d2c : 0x35b8c8; o.position.set(z.x, y + .014 + (z.id % 7) * .001, z.z); o.rotation.y = z.id; o.scale.set(z.r * pop, 1, z.r * pop); o.children.slice(0, 5).forEach(m => m.material.color.set(tone)); return true; }
        case 'limb': {
          if (viewer?.perk !== 'parts') return true;
          const o = limb(z.part, z.skin); o.position.set(z.x, y + .45 + .08 * Math.sin(time * 3 + z.id), z.z); o.rotation.set(.5, time * 1.6, .8); const r = pooled('perk-ring', ring); r.position.set(z.x, y + .03, z.z); r.material.color.set(C.yellow); r.scale.setScalar(1 + .12 * Math.sin(time * 5)); return true;
        }
        case 'candy': {
          const big = z.skin === 3, o = pooled('perk-candy' + z.skin + z.what, () => big ? gift(z.what === 'ult' ? 0x8a5cf0 : 0xff5a6e) : candy(SWEET[z.skin])), fall = z.t < 0 ? -z.t * 16 : 0;
          o.position.set(z.x, y + .42 + fall + (fall ? 0 : .07 * Math.sin(time * 4 + z.id)), z.z); o.rotation.set(fall ? time * 5 : .25, time * 2 + z.id, 0); o.scale.setScalar(fall ? 1 : pop); const r = pooled('perk-ring', ring); r.position.set(z.x, y + .03, z.z); r.material.color.set(z.what === 'ult' ? 0xb98bff : 0xff8fb5); r.scale.setScalar(big ? 1.5 : 1); return true;
        }
        case 'rope': { const o = pooled('perk-rope', rope), dx = z.x2 - z.x, dz = z.z2 - z.z; const dy = (z.y2 ?? y) - y; o.position.set((z.x + z.x2) / 2, (z.y ?? 0) + dy / 2, (z.z + z.z2) / 2); o.rotation.set(0, Math.atan2(-dz, dx), Math.atan2(dy, Math.hypot(dx, dz)), 'YXZ'); o.scale.set(Math.hypot(dx, dz) / 4, pop, pop); return true; }
        case 'grenade': { const o = pooled('perk-bomb', bomb), fall = z.t < 0 ? -z.t * 16 : 0; o.scale.setScalar(1.35); o.position.set(z.x, y + .3 + fall, z.z); o.rotation.set(.3, time * 3, .2); fuse(o, left, time); danger(z, y, time); return true; }
        case 'corpse': danger(z, y, time); gore.puff(tmp.set(z.x + rand(.4), y + .3, z.z + rand(.4)), 1, { ramp: FIRE, speed: 2, size: .25, life: .3 }); return true;
      }
      return false;
    },
    fighter(f, i, own, time, rate) {
      const k = size(f);
      if (f.potato && i !== own) { const o = pooled('perk-bomb', bomb); o.scale.setScalar(1.15); o.position.set(f.x, f.y + 2.35 * k + .12 * Math.abs(Math.sin(time * 8)), f.z); o.rotation.set(0, time * 4, .2); fuse(o, f.potato.t / 4, time); }
      if (f.headless && rate(70)) gore.spray(tmp.set(f.x, f.y + 1.42 * k, f.z), 2, 4 + Math.abs(Math.sin(time * 9)) * 2, { y: 1.1, spread: .25 });
      if (f.rush && rate(20)) gore.puff(tmp.set(f.x, f.y + .5, f.z), 1, { ramp: [0xffffff, 0xff5a6e, 0xffc1c6], speed: .4, size: i === own ? .08 : .18, life: .35 });
      if (f.slick && rate(14)) gore.spray(tmp.set(f.x, f.y + .05, f.z), 2, 1.6, { y: .5 });
    },
    event(e, m, me) {
      const f = m.fighters[e.who];
      if (e.type === 'boom' && ['potato', 'grenade', 'corpse'].includes(e.kind)) {
        tmp.set(e.x, e.y + .4, e.z); gore.puff(tmp, 26, { ramp: FIRE, speed: 6, size: .6, life: .5, drag: 4, rise: 1.5 }); gore.puff(tmp, 8, { ramp: SMOKE, speed: 3, size: .5, life: .8 });
        if (e.kind === 'corpse') { gore.spray(tmp, 90, 8, { y: .6 }); if (gore.on) for (const p of ['meat', 'bone', 'liver']) gore.chunk(p, -1, tmp.clone(), 5, { y: 6 }); }
        ringWave(e.x, Math.max(0, e.y - (e.kind === 'potato' ? 1 : .4)), e.z, e.r, 0xff9a3c); gore.stamp(e.x, e.z, e.r, 'burn'); bump(.6, tmp); return true;
      }
      if (e.type !== 'perk') return false;
      const at = actors[e.who].chest, sparkle = (ramp, n = 18) => gore.puff(at, n, { ramp, speed: 4, size: e.who === me ? .08 : .15, life: .5, grow: false });
      switch (e.id) {
        case 'headless': { const p = tmp.set(f.x, f.y + 1.7, f.z).clone(); gore.chunk('head', f.skin, p, 2, { y: 8 }); gore.spray(p, 80, 6, { y: 1, spread: .5 }); world.cheer(.6); bump(.5, p); break; }
        case 'nine': sparkle([0xffffff, C.yellow, 0xffa04a], 34); ringWave(f.x, f.y, f.z, 2.4, 0xffc93d); break;
        case 'final': ringWave(f.x, f.y, f.z, 6, 0xff6a3d, .7); gore.puff(at, 40, { ramp: FIRE, speed: 7, size: .5, life: .7, drag: 4 }); world.cheer(1); bump(.8, at); break;
        case 'parts': case 'meat': case 'candy': sparkle([0xffffff, 0x7be87b, C.pink]); break;
        case 'chicken': gore.puff(at, 20, { ramp: SMOKE, speed: 3, size: .35, life: .5 }); break;
        case 'crowd': world.cheer(1); break;
      }
      return true;
    },
  };
  function danger(z, y, time) {
    const o = pooled('perk-danger', () => { const g = group(scene), a = new T.Mesh(new T.CircleGeometry(1, 40), flat(0xff2d45, .25)), b = new T.Mesh(new T.RingGeometry(.94, 1, 48), flat(0xffffff, .9)); for (const m of [a, b]) { m.rotation.x = -Math.PI / 2; g.add(m); } b.position.y = .01; return g; });
    o.position.set(z.x, y + .03, z.z); o.scale.set(z.r, 1, z.r); o.children[0].material.opacity = .22 + .14 * Math.sin(time * 18);
  }
}
