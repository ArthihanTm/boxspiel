// Kämpfer in der Ferne: ein Körper, zwei Beine und eine angedeutete Waffe statt der ausführlichen Figur.
// Haltung, Rolle, Schlag und Verletzung bleiben erkennbar, Finger, Gesicht und Nähte nicht.
import { V, C, add, bake, ball, clamp, group, tube } from '../art.js';
import { BOXERS } from '../roster.js';
import { CREATURES } from '../creatures.js';
import { GUNS, THRUST } from './grip.js';
import { rollWay, size } from './sim.js';
import { WEAPONS } from './weapons.js';

const LINE = 1.1, axis = V(), ease = x => x * x * (3 - 2 * x);
const bodies = new Map(), legs = new Map(), arms = new Map();
const cached = (map, key, make) => { if (!map.has(key)) { const root = group(group({ add() {} })); make(root); map.set(key, bake(root)); } return map.get(key).clone(); };

const body = skin => cached(bodies, skin, g => {
  const s = BOXERS[skin], blob = (color, pos, scale) => add(g, ball(1, 10), color, pos, scale, LINE);
  blob(s.suit, [0, .86, 0], [.33, .4, .27]); blob(s.fur, [0, 1.62, .01], [.4, .37, .36]);
  for (const k of [-1, 1]) { if (skin === 1 || skin === 3) blob(s.fur, [k * .27, 1.94, 0], [.14, .16, .09]); blob(s.glove, [k * .38, 1.08, .36], [.15, .15, .16]); } // Bär und Frosch haben runde Ohren und Augen
  if (skin === 0) blob(s.glove, [0, 2, .02], [.08, .17, .24]); // Hahnenkamm
  if (skin === 2) blob(s.fur, [0, 2.02, -.04], [.09, .28, .2]); // Haiflosse
  CREATURES[skin]?.far(blob, s);
});
const leg = skin => cached(legs, skin, g => { const s = BOXERS[skin]; add(g, tube(.09, .42, .09, 7), s.fur, [0, -.22, 0], null, LINE); add(g, ball(1, 8), s.glove, [0, -.46, .06], [.15, .11, .21], LINE); });
// Schusswaffen zeigen nach vorn, alles andere steht als Stiel mit schwerem Ende in der Hand
const pointed = id => GUNS.has(id) || THRUST.has(id);
const arm = i => cached(arms, i, g => {
  const w = WEAPONS[i];
  if (pointed(w.id)) { add(g, tube(.07, .85, .09, 7), w.color, [0, 0, .3], null, LINE).rotation.x = Math.PI / 2; add(g, ball(1, 8), C.ink, [0, -.1, -.05], [.09, .14, .1], 0); }
  else { add(g, tube(.045, .8, .045, 6), 0x9a6236, [0, .25, 0], null, LINE); add(g, ball(1, 8), w.color, [0, .7, 0], [.22, .24, .12], LINE); }
});

export function distant(scene) {
  const holder = group(scene), root = group(holder), hand = group(root), hips = [-1, 1].map(k => { const h = group(root, [k * .16, .56, 0]); h.userData.k = k; return h; });
  let skin = -1, held = -1, torso = null, phase = 0, yaw = null, hurt = 0, lastHp = 0;
  holder.visible = false;
  return {
    hide() { holder.visible = false; yaw = null; },
    // muzzle und chest gehören zur ausführlichen Figur: Strahlen und Treffer finden so auch die ferne
    update(f, dt, corpse, muzzle, chest) {
      if (skin !== f.skin) { torso?.removeFromParent(); torso = body(f.skin); root.add(torso); for (const h of hips) h.clear().add(leg(f.skin)); skin = f.skin; }
      if (held !== f.weapon) { hand.clear().add(arm(f.weapon)); held = f.weapon; }
      if (f.hp < lastHp - 2) hurt = 1; lastHp = f.hp; hurt *= Math.exp(-5 * dt);
      const act = f.alive ? f.act : null, big = size(f), v = f.alive && !f.air ? Math.hypot(f.vx, f.vz) : 0;
      yaw = yaw === null ? f.yaw : yaw + Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)) * (1 - Math.exp(-14 * dt));
      phase += v * dt * 1.75;
      const s = Math.sin(yaw), c = Math.cos(yaw), low = (f.lost & 12) === 12, swing = act?.kind === 'atk' ? Math.sin(clamp(act.t / act.time) * Math.PI) : 0, gun = pointed(WEAPONS[f.weapon].id);
      holder.visible = true; holder.position.set(f.x, f.y - (low ? .45 : 0) + Math.abs(Math.sin(phase)) * .05 * clamp(v / 4), f.z); holder.rotation.y = yaw; holder.scale.setScalar(big);
      const weak = f.alive && f.hp < .35 * (f.max ?? 200) ? .16 : 0; // angeschlagen: gebückt
      root.rotation.set(clamp((f.vx * s + f.vz * c) / 8, -1, 1) * .2 + weak + (gun ? 0 : swing * .35), 0, f.stun ? .25 : hurt * .2); root.position.set(0, 0, 0);
      torso.scale.set(f.puff ? 1.35 : 1, f.puff ? 1.12 : 1, f.puff ? 1.4 : 1); if (f.glide === 1) { root.rotation.x += .9; root.position.set(0, .5, -.7); }
      if (act?.kind === 'dodge') {
        const way = rollWay(act, yaw), roll = ease(clamp(act.t / act.time)) * Math.PI * 2, back = -.85 * Math.sin(roll);
        root.quaternion.setFromAxisAngle(axis.set(way.z, 0, -way.x).normalize(), roll); root.position.set(way.x * back, .85 - .85 * Math.cos(roll), way.z * back);
      }
      if (corpse) { const fall = clamp((corpse.t - .1) / .5); root.rotation.set(-Math.PI / 2 * fall * fall, 0, 0); root.position.y = .25 * fall; }
      for (const h of hips) { h.visible = !low && !(f.lost & (h.userData.k > 0 ? 4 : 8)); h.rotation.x = f.air ? -.35 * h.userData.k : Math.sin(phase + (h.userData.k > 0 ? 0 : Math.PI)) * .75 * clamp(v / 5); }
      const k = f.lost & 2 ? 1 : -1; hand.visible = f.alive;
      hand.position.set(k * .38, 1.08, .42); hand.rotation.set(gun ? -(f.pitch ?? 0) : .25 + swing * 1.5, 0, 0);
      chest.set(f.x, f.y + 1.1 * big, f.z);
      const reach = gun ? 1.15 : .7; muzzle.set(f.x + s * reach * big + c * k * .38 * big, f.y + (1.08 + (gun ? Math.sin(f.pitch ?? 0) * .7 : 0)) * big, f.z + c * reach * big - s * k * .38 * big);
    },
  };
}
