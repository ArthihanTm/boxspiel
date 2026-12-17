// Ein Kämpfer in der Szene: Laufen, Schlagen, Rollen, Kriechen, fehlende Teile.
import { V, group, clamp, lerp } from '../art.js';
import { makeBoxer } from '../boxers.js';
import { weapon, paw, stump, GUNS, OVERHEAD } from './models.js';
import { size } from './sim.js';
import { WEAPONS } from './weapons.js';
import { THRUST } from './arsenal-models.js';

const Y = V(0, 1, 0), Z = V(0, 0, 1), ease = x => x * x * (3 - 2 * x);
const ARM = { '1': 1, '-1': 2 }, LEG = { '1': 4, '-1': 8 }, EYE = { '1': 16, '-1': 32 }; // k = 1 ist die eigene linke Seite

export function gladiator(scene) {
  const holder = group(scene), actors = new Map(), arms = new Map();
  let actor, held, phase = 0, speed = 0, hurt = 0, yaw = null, lean = 0, side = 0, big = 1, crouch = 0, lastHp = 100;
  const muzzle = V(), chest = V();

  function outfit(skin, w) {
    if (!actors.has(skin)) {
      const a = makeBoxer(holder, skin, paw);
      a.stumps = {};
      for (const k of [-1, 1]) {
        const arm = stump(a.body, .11), leg = stump(a.body, .1), eye = stump(a.head, .085);
        arm.position.set(k * .3, 1.25, .03); arm.rotation.y = k * 1.4;
        leg.position.set(k * .14, .53, .02); leg.rotation.x = Math.PI / 2;
        const e = a.eyes.find(e => e.k === k).eye; eye.position.copy(e.position); eye.rotation.copy(e.rotation);
        a.stumps[k] = { arm, leg, eye };
      }
      actors.set(skin, a);
    }
    for (const [id, a] of actors) a.root.visible = id === skin;
    actor = actors.get(skin);
    if (!arms.has(w)) arms.set(w, weapon(holder, w));
    for (const [id, a] of arms) a.visible = id === w;
    held = arms.get(w);
    if (held.parent !== actor.body) actor.body.add(held);
  }

  function legs(f, dt, time) {
    const gone = [1, -1].filter(k => f.lost & LEG[k]).length, air = f.air && gone < 2;
    phase += speed * dt * (gone === 1 ? 1.5 : 1.75);
    const stride = clamp(speed / 5) * .34, hop = gone === 1 ? Math.abs(Math.sin(phase)) * .16 * clamp(speed / 2) : 0;
    for (const { k, boot, shin } of actor.legs) {
      boot.visible = shin.visible = !(f.lost & LEG[k]);
      actor.stumps[k].leg.visible = !!(f.lost & LEG[k]);
      const s = Math.sin(phase + (k > 0 ? 0 : Math.PI)), c = Math.cos(phase + (k > 0 ? 0 : Math.PI));
      const lift = air ? .2 + k * .06 : Math.max(0, c) * stride * .7 + hop;
      const foot = V(k * .2 + side * s * .1, .215 + lift, (air ? -.12 + k * .16 : s * stride * 1.3) + k * .04);
      boot.position.set(foot.x, lift, foot.z);
      boot.rotation.set(air ? .4 : -s * stride * .9, k * .16, 0);
      const knee = V(k * .17, .56 + hop, foot.z * .4 + .05);
      shin.position.copy(foot).lerp(knee, .5);
      shin.scale.y = knee.distanceTo(foot) / .271;
      shin.quaternion.setFromUnitVectors(Y, knee.sub(foot).normalize());
    }
    crouch = lerp(crouch, gone === 2 ? 1 : 0, 1 - Math.exp(-9 * dt));
    return hop + Math.abs(Math.sin(phase)) * .05 * clamp(speed / 4) + Math.sin(time * 3) * .008;
  }

  // Lage der Waffe in Körperkoordinaten: Hand und Richtung
  function grip(f, k, time) {
    const id = WEAPONS[f.weapon].id, a = f.act, gun = GUNS.has(id), ch = f.ch?.kind;
    const teeth = (f.lost & 3) === 3;
    if (a?.kind === 'taunt' || f.cheer) {
      const up = f.cheer ? 1 : ease(clamp(Math.min(a.t / .2, (a.time - a.t) / .2)));
      return { hand: V(k * .3, lerp(1.2, 1.95, up), .1), dir: V(k * .12 * Math.sin(time * 11), 1, 0), both: up > .5 };
    }
    if (id === 'shield' || THRUST.has(id)) { // beide stoßen nach vorne
      const q = a?.kind === 'atk' ? a.t < a.wind ? -.15 : .37 * (1 - ease(clamp((a.t - a.wind) / (a.time - a.wind)))) : ch === 'guard' || ch === 'rush' ? .15 : 0;
      if (id === 'shield') return { hand: V(k * (ch === 'guard' ? .05 : .24), 1.02, .4 + q), dir: V(0, 1, 0) };
      return { hand: V(k * .38, 1.02, .2 + q), dir: V(-k * .08, .12 + clamp(f.pitch ?? 0, -.8, .8), 1), gun: true };
    }
    if (gun) {
      const kick = a?.kind === 'atk' ? Math.exp(-Math.abs(a.t - a.wind) * 18) * (WEAPONS[f.weapon].atk.loop ? .04 : .2) : 0;
      const buzz = id === 'saw' ? Math.sin(time * 90) * .012 : 0;
      const poke = id === 'saw' && (a?.kind === 'atk' || ch) ? .16 : 0;
      // Die Säge ragt in Ruhe schräg nach oben außen, damit man sie auch von hinten sieht
      const idle = id === 'saw' && !poke;
      if (id === 'mower') return { hand: V(k * .12, 1.04, .38), dir: V(0, -.34, 1), gun: true };
      return { hand: V(k * .47 + buzz, 1.14 + buzz, .27 - kick + poke), dir: idle ? V(k * .4, .85, .8) : V(k * .06, clamp(f.pitch ?? 0, -.8, .8) + kick * .8, 1), gun: true };
    }
    let hand = V(k * .5, 1.14, .3), dir = V(k * .42, 1, .4);
    if (ch === 'whirl' || ch === 'spin') return { hand: V(k * .5, 1.2, .35), dir: V(k * 1.1, .05, .9) };
    if (ch === 'leap') return { hand: V(k * .12, 1.85, .05), dir: V(0, .8, -.6), both: true };
    if (a?.kind === 'atk' || a?.kind === 'cast') {
      const wind = a.kind === 'atk' ? a.wind : .12, q = a.t / wind;
      // ausholen, durchziehen, zurück
      const t = q < 1 ? -ease(clamp(q / .62)) + 2 * Math.pow(clamp((q - .62) / .38), 1.5) : 1;
      const back = q < 1 ? 0 : ease(clamp((a.t - wind) / (a.time - wind) * 1.5 - .5));
      if (OVERHEAD.has(id) || id === 'pizza') {
        const s = .75 - t * 1.25; // Winkel über Kopf nach vorne unten
        hand.lerp(V(k * .14, 1.22 + Math.sin(s) * .5, Math.cos(s) * .5), 1 - back);
        dir.normalize().lerp(V(0, Math.sin(s), Math.cos(s)), 1 - back);
      } else {
        const s = k * (a.n ? -1 : 1) * -t * 1.5;
        hand.lerp(V(Math.sin(s) * .55, 1.2, Math.cos(s) * .55), 1 - back);
        dir.normalize().lerp(V(Math.sin(s * 1.2), .12, Math.cos(s * 1.2)), 1 - back);
      }
      return { hand, dir, both: id === 'hammer' || id === 'axe' };
    }
    if (ch === 'rush') return { hand: V(k * .3, 1.15, .5), dir: V(0, .1, 1) };
    if (teeth) return { hand, dir };
    return { hand, dir };
  }

  function update(f, dt, time, o = {}) {
    const dead = !f.alive && o.corpse;
    holder.visible = f.alive || !!dead;
    if (!holder.visible) { yaw = null; return; }
    if (dead) f = { ...f, ...dead.f, vx: 0, vz: 0, air: false, act: null, ch: null, stun: 0, alive: true, safe: 0, lost: dead.lost };
    outfit(f.skin, f.weapon);
    const { root, body, head, pivot, eyes, smile, surprised } = actor;
    if (f.hp < lastHp - 2) hurt = 1;
    lastHp = f.hp; hurt *= Math.exp(-5 * dt);
    yaw = yaw === null || o.exact ? f.yaw : yaw + Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)) * (1 - Math.exp(-18 * dt));
    big = lerp(big, size(f), 1 - Math.exp(-8 * dt));
    holder.position.set(f.x, f.y, f.z); holder.rotation.y = yaw; holder.scale.setScalar(big);
    const s = Math.sin(yaw), c = Math.cos(yaw), v = Math.hypot(f.vx, f.vz), k6 = 1 - Math.exp(-10 * dt);
    speed += ((f.air ? 0 : v) - speed) * k6;
    lean += (clamp((f.vx * s + f.vz * c) / 8, -1, 1) - lean) * k6;
    side += (clamp((-f.vx * c + f.vz * s) / 8, -1, 1) - side) * k6;
    const bob = legs(f, dt, time), act = f.act, ch = f.ch?.kind;

    // Rolle um die Körpermitte
    const roll = act?.kind === 'dodge' ? ease(clamp(act.t / act.time)) * Math.PI * 2 * act.dir : 0;
    root.rotation.set(0, 0, roll);
    root.position.set(.85 * Math.sin(roll), .85 - .85 * Math.cos(roll), 0);
    const swirl = ch === 'spin' || ch === 'whirl' || ch === 'blades' ? time * 19 : 0;
    body.rotation.set(lean * .24 + crouch * 1.2 + (f.ch ? .12 : 0), swirl, side * .16 + (f.stun ? Math.sin(time * 14) * .16 : 0) + hurt * Math.sin(time * 40) * .1);
    body.position.set(0, bob - crouch * .42, -crouch * .7);
    const wild = hurt * .5 + (f.stun ? .5 : 0);
    pivot.position.set(0, 1.627, .013);
    pivot.rotation.set(-crouch * .95 - (f.pitch ?? 0) * .4 - hurt * .35, Math.sin(time * 1.7) * .04, Math.sin(time * 13) * wild * .3);
    head.scale.set(1 + hurt * .12, 1 - hurt * .16, 1);
    const mad = !!(f.act?.kind === 'atk' || f.ch || f.cheer);
    smile.visible = !mad && wild < .3; surprised.visible = !smile.visible; surprised.scale.y = .9 + .25 * Math.sin(time * 20);
    for (const { k, eye, eyeball, cross, brow, pupil } of eyes) {
      const gone = !!(f.lost & EYE[k]);
      eye.visible = !gone; actor.stumps[k].eye.visible = gone;
      eyeball.visible = !f.stun; cross.visible = !!f.stun;
      pupil.scale.setScalar(mad ? .72 : 1); brow.rotation.z = k * .33; brow.position.y = .08;
    }

    // Arme und Waffe
    const teeth = (f.lost & 3) === 3, k = f.lost & 2 ? 1 : -1, g = grip(f, k, time);
    if (teeth) { // ohne Arme im Maul, geschlagen wird mit dem ganzen Körper
      held.scale.setScalar(1); held.position.set(0, 1.52, .42); held.rotation.set(0, 0, Math.PI / 2 * .96);
      if (g.gun) held.rotation.set(-(f.pitch ?? 0), 0, 0);
      if (act?.kind === 'atk') body.rotation.y += Math.sin(clamp(act.t / act.time) * Math.PI * 2) * (g.gun ? .12 : 1.3);
    } else {
      held.position.copy(g.hand); held.scale.setScalar(1.22);
      held.quaternion.setFromUnitVectors(g.gun ? Z : Y, g.dir.normalize());
    }
    for (const { k: j, up, fo, g: hand } of actor.arms) {
      const gone = !!(f.lost & ARM[j]);
      up.root.visible = fo.root.visible = hand.visible = !gone;
      actor.stumps[j].arm.visible = gone;
      if (gone) continue;
      let at = g.hand.clone();
      if (j !== k) {
        if (g.gun) at.add(g.dir.clone().multiplyScalar(.36)).add(V(0, -.02, 0));
        else if (g.both) at.add(g.dir.clone().multiplyScalar(-.2));
        else at = V(j * .4, 1.02 + Math.sin(phase) * .05 * j, .28 + Math.sin(phase) * .2 * clamp(speed / 5));
      }
      const shoulder = V(j * .284, 1.265, .039), d = Math.min(.74, shoulder.distanceTo(at)), axis = at.clone().sub(shoulder).normalize();
      const out = V(j * .8, -1, -.2); out.addScaledVector(axis, -out.dot(axis)).normalize();
      const elbow = shoulder.clone().lerp(at, .5).addScaledVector(out, Math.sqrt(Math.max(.0004, .142 - d * d / 4)));
      up(shoulder, elbow); fo(elbow, at);
      hand.position.copy(at); hand.quaternion.setFromUnitVectors(Z, at.clone().sub(elbow).normalize());
    }
    pivot.visible = dead?.how !== 'head'; held.visible = !dead && !o.unarmed;
    if (dead?.how === 'squash') { holder.scale.set(1.7, .07, 1.7); }
    else if (dead) { // kurz stehen bleiben, dann nach hinten umfallen
      const fall = Math.min(1, Math.max(0, dead.t - (dead.how === 'head' ? .75 : .1)) / .5); root.rotation.x = -Math.PI / 2 * fall * fall; root.position.y = .2 * fall;
      if (fall < 1) body.rotation.z += Math.sin(time * 22) * .12;
    }
    holder.updateMatrixWorld(true);
    held.localToWorld(muzzle.set(0, g.gun ? .03 : 1, g.gun ? .95 : 0));
    chest.set(f.x, f.y + 1.1 * big, f.z);
    // Blinken, solange der neue Körper geschützt ist
    root.visible = !(f.safe > 0 && o.blink && Math.sin(time * 30) > .55);
  }
  // Weltposition eines Stumpfes, dort spritzt es heraus
  function wound(bit, out) {
    const k = bit & 21 ? 1 : -1, kind = bit & 3 ? 'arm' : bit & 12 ? 'leg' : 'eye';
    return actor ? actor.stumps[k][kind].getWorldPosition(out) : out.copy(chest);
  }
  return { holder, update, wound, muzzle, chest, headTop: out => out.set(holder.position.x, holder.position.y + 2.15 * big, holder.position.z), get crownSpot() { return actor?.head; } };
}
