// Eigene Bühne für die Auswahl. Orthografisch einpassen, damit weder
// Arenageometrie noch die Perspektive bei schmalen Bildern die Füße verdecken.
import { T, C, V, add, group, band, oval, bake, starShape, canvasTex, mood, clamp, lerp } from '../art.js';
import { BOXERS } from '../roster.js';
import { gladiator } from './gladiator.js';
import { makeBackdrop } from './backdrop.js';
import { cloud, FIRE, RED, SMOKE, TOY } from './gore.js';
import { OVERHEAD, THRUST } from './grip.js';
import { ammo, boneShot, part, weapon } from './models.js';
import { larderAmmo } from './larder-models.js';
import { gadgetAmmo } from './gadget-models.js';
import { RARITY, WEAPONS, indexOf } from './weapons.js';

const TAU = Math.PI * 2, rand = (a = 1) => (Math.random() - .5) * 2 * a, any = list => list[Math.floor(Math.random() * list.length)];
function podium(scene) {
  const base = group(scene);
  const disk = (r, y, h, color, line = 2) =>
    add(base, band(r, h, Math.min(.035, h * .35)), color, [0, y, 0], undefined, line);
  disk(1.005, -.205, .12, 0x382161, 3);
  disk(.976, -.132, .18, 0x8852d9);
  disk(1.01, -.046, .09, 0xffb338, 3);
  disk(.966, -.01, .025, 0xffe490, 0);
  disk(.897, -.002, .018, 0xc887ff, 1);
  disk(.853, .004, .013, 0x8253d1, 0);
  for (let j = -6; j <= 6; j++) {
    const a = j * TAU / 30;
    const light = group(base, [Math.sin(a) * .977, -.138, Math.cos(a) * .977]);
    light.rotation.y = a;
    if (!(j % 3)) add(light, starShape(5, .053), C.yellow, [0, 0, .005], undefined, 0);
    else oval(light, C.cream, [0, 0, 0], [.031, .031, .025], 1.3, 10);
  }
  bake(base);
  // Lauflicht: zwei Gruppen Schein über den Birnen, die sich abwechseln
  const shine = [0, 1].map(() => new T.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, depthWrite: false }));
  for (let j = -6; j <= 6; j++) {
    if (!(j % 3)) continue;
    const a = j * TAU / 30, glow = new T.Mesh(new T.CircleGeometry(.04, 16), shine[j & 1]);
    glow.position.set(Math.sin(a) * .977, -.128, Math.cos(a) * .977 + .06); scene.add(glow);
  }
  const soft = canvasTex(128, 128, g => {
    const fade = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    fade.addColorStop(0, '#160e3bee'); fade.addColorStop(.55, '#180d44aa'); fade.addColorStop(1, '#180d4400');
    g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  });
  for (const [y, w, h] of [[-.28, 2.5, 2.8], [.017, 1.35, 1.02]]) {
    const shade = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2; shade.position.y = y; scene.add(shade);
  }
  return (time, cheer) => shine.forEach((m, i) => { m.opacity = .75 * clamp(.5 + 1.6 * Math.sin(time * (3.2 + (cheer > .2 ? 9 : 0)) + i * Math.PI)); });
}


// Teilchen, Spritzer und Trefferstern rund um das Podest
function effects(scene) {
  const dir = V(), tone = new T.Color(), up = V(0, 1, 0);
  const onTop = p => p.y < .02 && p.y > -.12 && Math.hypot(p.x, p.z) < .86;
  const marks = Array.from({ length: 22 }, () => {
    const m = new T.Mesh(new T.CircleGeometry(1, 14), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m);
    return { m, t: 0, r: 0 };
  });
  let next = 0;
  const drops = cloud(scene, 260, 0, (d, dt, o) => {
    d.v.y -= 11 * dt; d.p.addScaledVector(d.v, dt);
    if (onTop(d.p)) {
      if (d.r > .028) { const s = marks[next++ % marks.length]; s.t = 3.2; s.r = d.r * (1.5 + Math.random()); s.m.position.set(d.p.x, .02 + next % 22 * .0004, d.p.z); s.m.material.color.copy(d.color); }
      return false;
    }
    o.position.copy(d.p); o.quaternion.setFromUnitVectors(up, dir.copy(d.v).normalize());
    o.scale.set(d.r, d.r * (1 + Math.min(2.5, d.v.length() * .25)), d.r);
    return d.p.y > -1.6;
  });
  const puffs = cloud(scene, 160, 1, (d, dt, o) => {
    const k = 1 - d.t / d.life;
    d.v.multiplyScalar(Math.exp(-3 * dt)); d.v.y += d.rise * dt; d.p.addScaledVector(d.v, dt);
    o.position.copy(d.p); o.rotation.set(k * 2, d.life * 40, 0); o.scale.setScalar(Math.max(.001, d.r * Math.sin(Math.min(1, k * 1.4 + .25) * Math.PI / 2) * (1 - k * k * k)));
    if (d.ramp) d.color.copy(tone.set(d.ramp[Math.min(d.ramp.length - 1, Math.floor(k * d.ramp.length))]));
    return true;
  });
  const burst = group(scene); burst.visible = false;
  const rays = [[.37, 0xffffff], [.27, 0xffd45e]].map(([r, c], i) => { const m = new T.Mesh(starShape(9, r, .56), new T.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false })); m.renderOrder = 5 + i; burst.add(m); return m; });
  const beam = new T.Mesh(new T.CylinderGeometry(.032, .032, 1, 8), new T.MeshBasicMaterial({ transparent: true, depthWrite: false })); beam.visible = false; scene.add(beam);
  let pop = 0, flash = 0;
  return {
    splash(at, colors, n = 46, speed = 2.6) {
      for (let i = 0; i < n; i++) { const d = drops.take(), v = speed * (.3 + Math.random()); d.p.copy(at); d.v.set(rand(v), v * (.2 + Math.random()), rand(v)); d.r = .014 + Math.random() * Math.random() * .05; d.t = 4; d.color.set(any(colors)); }
    },
    puff(at, n, { ramp = SMOKE, speed = 1, size = .12, life = .5, rise = .5, x = 0, y = 0, z = 0, flat = 1 } = {}) {
      for (let i = 0; i < n; i++) {
        const d = puffs.take(); d.p.copy(at); d.v.set(x + rand(speed), y + rand(speed) * flat, z + rand(speed)); d.r = size * (.55 + Math.random() * .8); d.life = d.t = life * (.6 + Math.random() * .7); d.rise = rise;
        d.ramp = ramp.length > 3 ? ramp : null; d.color.set(any(ramp));
      }
    },
    star(at, color) { pop = .2; burst.visible = true; burst.position.copy(at).add(dir.set(0, .1, 1)); burst.rotation.z = rand(1); rays[1].material.color.set(color); },
    ray(from, to, color) { flash = .11; beam.visible = true; beam.position.copy(from).lerp(to, .5); beam.scale.set(1, from.distanceTo(to), 1); beam.quaternion.setFromUnitVectors(up, dir.copy(to).sub(from).normalize()); beam.material.color.set(color); },
    update(dt) {
      drops.update(dt); puffs.update(dt);
      for (const s of marks) { s.t = Math.max(0, s.t - dt); s.m.visible = s.t > 0; if (s.m.visible) { s.m.scale.setScalar(s.r * clamp((3.2 - s.t) * 14, .3, 1)); s.m.material.opacity = clamp(s.t / 1.2); } }
      if ((pop -= dt) <= 0) burst.visible = false; else { const k = 1 - pop / .2; burst.scale.setScalar(.55 + .75 * Math.sqrt(k)); for (const m of rays) m.material.opacity = clamp((1 - k) * 2.4); }
      if ((flash -= dt) <= 0) beam.visible = false; else { const k = flash / .11; beam.scale.x = beam.scale.z = k; beam.material.opacity = k; }
    },
    clear() { drops.clear(); puffs.clear(); pop = flash = 0; burst.visible = beam.visible = false; for (const s of marks) { s.t = 0; s.m.visible = false; } },
  };
}

// Was aus dem Publikum geflogen kommt. Ohne Blut sind es Spielsachen.
const MEAT = ['skull', 'heart', 'brain', 'stomach', 'ribs', 'head', 'head', 'meat'], TOYS = ['duck', 'pizza', 'goose', 'bowling'];
const BIG = { meat: 2.6, heart: 2.1, brain: 1.8, stomach: 1.9, skull: 1.25, ribs: 1.35, head: .72 };
export const SHOT = { pizza: s => weapon(s, indexOf('pizza')), duck: s => weapon(s, indexOf('duck')), bone: boneShot, ball: s => weapon(s, indexOf('bowling')), bee: ammo.bee, note: ammo.note, gnome: ammo.gnome, snow: s => { const o = larderAmmo.snow(s), g = new T.Group(); s.add(g); g.add(o); o.scale.setScalar(.3); return g; }, scoop: larderAmmo.scoop, dart: larderAmmo.dart, splat: gadgetAmmo.splat, sock: gadgetAmmo.sock0, plane: gadgetAmmo.plane };
const FLIGHT = .95, TRAVEL = .15; // Flugzeit des Wurfs und der eigenen Geschosse

export function makeStage() {
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 25);
  const hero = gladiator(scene), fx = effects(scene), backdrop = makeBackdrop();
  const idle = { x: 0, y: .018, z: 0, vx: 0, vy: 0, vz: 0, pitch: 0, hp: 100, alive: true, lost: 0, safe: 0, stun: 0, giant: 0, act: null, ch: null, air: false };
  const lights = podium(scene);
  cam.position.set(0, 2.67, 10); cam.lookAt(V(0, 1.05, 0));
  let clock = 0, last = -1, held = -1, drop = 0, squash = 0, cheer = 0, hold = 0, wait = 2.4, blood = true, blink = 2, yaw = 0, onHit = () => {};
  let item = null, shot = null, turns = 0, reduced = false;
  const gaze = new T.Vector2(), loose = [], spot = V(), from = V(), tmp = V();

  // Wo die Waffe trifft, vom Kämpfer aus gesehen
  function reach(id, out) {
    const { kind } = WEAPONS[idle.weapon].atk, far = kind !== 'melee' ? 1.45 : THRUST.has(id) ? 1.3 : id === 'saw' ? 1.2 : id === 'mower' ? 1.05 : OVERHEAD.has(id) ? 1.4 : id === 'scythe' ? 1.25 : 1.05;
    const y = id === 'mower' ? .3 : kind === 'cone' ? 1.05 : OVERHEAD.has(id) ? 1.05 : 1.25;
    return out.set(Math.sin(yaw) * far, y, Math.cos(yaw) * far);
  }
  function model(blood) {
    const kind = any(blood ? MEAT : TOYS);
    if (!blood) { const o = weapon(new T.Group(), indexOf(kind)); o.scale.setScalar(.8); return o; }
    const skins = BOXERS.map((_, i) => i).filter(i => i !== last), o = part(kind, kind === 'head' ? any(skins) : -1);
    o.visible = true; o.scale.setScalar(BIG[kind]); return o;
  }
  const strike = () => { const a = WEAPONS[idle.weapon].atk; return { kind: 'atk', t: 0, wind: Math.max(.18, a.wind), time: Math.max(a.loop ? .8 : .6, a.time), n: 1 }; };
  function fling(miss) {
    const o = model(blood), side = Math.sign(Math.sin(yaw)) || 1;
    scene.add(o); item = { o, t: 0, miss, size: o.scale.x, from: V(side * (1.1 + Math.random() * .3), 1.15, -3), spin: V(rand(7), rand(7), rand(9)), started: false };
  }
  // Nicht mehr erreichbare Stücke fallen einfach herunter
  function release(v = V(rand(.8), 1.2, .6)) { if (!item) return; loose.push({ o: item.o, v, spin: item.spin }); item = null; }
  function smash(at) {
    const w = WEAPONS[idle.weapon], colors = blood ? RED : TOY;
    fx.star(at, w.color); fx.splash(at, colors, 54, 3); fx.puff(at, 7, { ramp: w.id === 'flame' ? FIRE : blood ? [0xff4058, 0xd3122f, 0xff8e9b] : TOY, speed: 2.6, size: .17, life: .35 });
    for (const kind of blood ? ['meat', 'bone', 'meat', 'eyeball'] : []) { const o = part(kind); o.visible = true; o.scale.setScalar(1.3); o.position.copy(at); scene.add(o); loose.push({ o, v: V(rand(2.2) + Math.sin(yaw), 2 + Math.random() * 2, rand(1.2) + .6), spin: V(rand(9), rand(9), rand(9)) }); }
    scene.remove(item.o); item = null; cheer = 1; hold = .075; onHit();
  }
  function bonk(at) {
    idle.hp = 80; idle.stun = .95; idle.act = null; hold = .05; cheer = .75; squash = .7;
    fx.star(at, 0xffffff); fx.splash(at, blood ? RED : TOY, 16, 1.7); release(V(Math.sign(Math.sin(yaw)) * 1.7, 2.6, .9)); onHit();
  }

  function play(dt) {
    const w = WEAPONS[idle.weapon], { kind } = w.atk;
    if (!item && !shot && (wait -= dt) <= 0 && !idle.act && !idle.stun) {
      turns++; wait = 2.6 + Math.random() * 2.2;
      if (turns % 5 === 3) idle.act = { kind: 'taunt', t: 0, time: 1.5 }; else fling(turns % 5 === 0);
      if (idle.act) cheer = Math.max(cheer, .6);
    }
    if (item) {
      item.t += dt;
      const direct = kind !== 'shot', k = clamp(item.t / FLIGHT), act = strike(), lead = act.wind * (w.id === 'scythe' ? .88 : 1) + (direct ? 0 : TRAVEL);
      if (item.miss) spot.set(0, 2.02, .12); else reach(w.id, spot);
      const o = item.o; o.position.copy(item.from).lerp(spot, k); o.position.y += Math.sin(k * Math.PI) * (1.15 - .25 * spot.y);
      o.scale.setScalar(item.size * lerp(.45, 1, k)); o.rotation.x += item.spin.x * dt; o.rotation.y += item.spin.y * dt; o.rotation.z += item.spin.z * dt;
      if (!item.miss && !item.started && item.t >= FLIGHT - lead) { item.started = true; idle.act = act; }
      if (!item.miss && !direct && !shot && item.t >= FLIGHT - TRAVEL) { const s = SHOT[w.atk.shot](scene); s.visible = true; shot = { s, t: 0 }; from.copy(hero.muzzle); fx.puff(from, 5, { speed: .8, size: .1, life: .3 }); }
      if (kind === 'cone' && item.started) fx.puff(hero.muzzle, 2, { ramp: FIRE, speed: .35, size: .19, life: .34, rise: .8, x: Math.sin(yaw) * 3.6, z: Math.cos(yaw) * 3.6 });
      if (k === 1) {
        if (item.miss) bonk(spot);
        else { if (kind === 'ray') { fx.ray(hero.muzzle, spot, w.color); fx.puff(hero.muzzle, 4, { ramp: [0xffffff, 0xfff3a0, 0xffc22e], speed: .7, size: .1, life: .16 }); } if (kind === 'curse') fx.puff(spot, 14, { ramp: [0xb06ad9, 0x7b4be0, 0xe0a8ff], speed: 1.6, size: .2, life: .6 }); smash(spot); }
      }
    }
    if (shot) {
      shot.t += dt; shot.s.position.copy(from).lerp(reach(w.id, tmp), clamp(shot.t / TRAVEL)); shot.s.rotation.set(shot.t * 14, yaw, 0);
      if (shot.t >= TRAVEL) { scene.remove(shot.s); shot = null; }
    }
  }
  const interrupt = () => { if (item) { release(); } if (shot) { scene.remove(shot.s); shot = null; } idle.stun = 0; idle.hp = 100; wait = 3.2; };

  return {
    draw(renderer, dt, pick, pose, aspect, calm) {
      mood.dim.value = 0; mood.tint.value.set(1, 1, 1);
      if (calm && !reduced) {
        interrupt(); fx.clear();
        for (const l of loose) scene.remove(l.o);
        loose.length = 0; idle.act = null; drop = squash = hold = 0;
      }
      reduced = calm;
      const height = Math.max(2.75 / pose.h, 2.12 / (pose.w * aspect)), width = height * aspect;
      cam.left = (-.5 - pose.x) * width; cam.right = (.5 - pose.x) * width;
      cam.top = (.5 + pose.y) * height; cam.bottom = (-.5 + pose.y) * height;
      cam.updateProjectionMatrix();
      if (last !== pick.skin) {
        interrupt();
        if (last !== -1) { drop = calm ? 0 : 1; cheer = Math.max(cheer, .5); }
        last = pick.skin; idle.act = null;
      }
      if (held !== pick.weapon) { if (held !== -1) interrupt(); idle.act = null; held = pick.weapon; }
      Object.assign(idle, pick); yaw = pose.turn;
      const real = dt; if ((hold -= dt) > 0) dt *= .08; // kurzer Stillstand beim Treffer
      if (idle.act && (idle.act.t += dt) > idle.act.time) idle.act = null;
      if (idle.stun && (idle.stun = Math.max(0, idle.stun - dt)) === 0) { idle.hp = 100; wait = Math.min(wait, .9); }
      if (calm) { cheer = 0; gaze.set(0, 0); } else {
        clock += dt; cheer *= Math.exp(-1.15 * real); play(dt);
        // Blick folgt dem Zeiger, sonst wandert er umher
        const g = pose.gaze; tmp.set(g ? clamp(g.x, -1, 1) : Math.sin(clock * .7) * .6, g ? clamp(g.y, -1, 1) : Math.sin(clock * .43) * .35, 0);
        if (item) tmp.set(clamp(item.o.position.x, -1, 1), clamp(1.6 - item.o.position.y, -1, 1), 0);
        gaze.x += (tmp.x - gaze.x) * (1 - Math.exp(-6 * dt)); gaze.y += (tmp.y - gaze.y) * (1 - Math.exp(-6 * dt));
      }
      if ((blink -= dt) < -.13) blink = Math.random() < .2 ? .12 : 1.6 + Math.random() * 3;
      for (let i = loose.length; i--;) {
        const l = loose[i], p = l.o.position; l.v.y -= 9 * dt; p.addScaledVector(l.v, dt); l.o.rotation.x += l.spin.x * dt; l.o.rotation.z += l.spin.z * dt;
        if (p.y < .07 && p.y > -.1 && Math.hypot(p.x, p.z) < .95 && l.v.y < 0) { p.y = .07; l.v.y *= -.45; l.v.x *= 1.15; }
        if (p.y < -2.4) { scene.remove(l.o); loose.splice(i, 1); }
      }
      // Ein neuer Kämpfer springt herein und landet mit Staub
      const was = drop; drop = Math.max(0, drop - dt * 3.4);
      if (was && !drop) { squash = 1; for (let i = 0; i < 10; i++) fx.puff(tmp.set(Math.sin(i / 10 * TAU) * .4, .06, Math.cos(i / 10 * TAU) * .3), 1, { x: Math.sin(i / 10 * TAU) * 1.6, z: Math.cos(i / 10 * TAU) * 1.2, speed: .2, size: .13, life: .5 }); }
      squash *= Math.exp(-7 * dt); const flat = squash * Math.cos((1 - squash) * 9) * .16;
      const high = (1 - (1 - drop) ** 2) * 1.1;
      hero.update({ ...idle, y: idle.y + high, air: drop > 0, yaw: yaw - drop * .5 }, dt, clock, { exact: true, preview: true, gaze, lids: blink < 0 && !calm ? 1 : 0 });
      hero.holder.scale.set(1 + flat * .6, 1 - flat, 1 + flat * .6);
      lights(clock, cheer); fx.update(dt);
      const auto = renderer.autoClear, tall = aspect <= 1.1 && pose.tall;
      backdrop.draw(renderer, clock, cheer, gaze, tall ? { h: .6, w: .6 * 16 / 9 / aspect } : { h: 1, w: 1 });
      renderer.autoClear = false; renderer.render(scene, cam); renderer.autoClear = auto;
      return calm && !idle.act;
    },
    taunt() { interrupt(); idle.act = { kind: 'taunt', t: 0, time: 1.3 }; cheer = 1; },
    swing(w, calm) {
      const changed = w !== held;
      interrupt(); idle.weapon = held = w;
      if (calm) { idle.act = null; return; }
      idle.act = changed ? { kind: 'equip', time: .32, t: 0 } : { ...strike(), time: Math.max(.55, WEAPONS[w].atk.time) };
      cheer = Math.max(cheer, .45);
      fx.puff(tmp.set(-.32, .92, .4), changed ? 9 : 15, { ramp: [RARITY[WEAPONS[w].rarity].color, 0xffffff, WEAPONS[w].color], speed: 2.1, size: .049, life: .38 });
    },
    setBlood(on) { blood = on; interrupt(); fx.clear(); }, whenHit(fn) { onHit = fn; },
  };
}
