// Blut, Innereien, Rauch und Feuer. Reine Darstellung, keine Spielregeln.
import { here } from './place.js';
import { T, V, C, group, canvasTex, clamp } from '../art.js';
import { makeRng } from '../rng.js';
import { BLOCKS, R, groundAt } from './sim.js';
import { INNARDS, part, weapon } from './models.js';

const SPREAD = 18, MAP = 2048, MAX_PARTS = 84;
export const RED = [0xe30b34, 0xb10d36, 0xff1a31, 0x990828, 0xff3748], TOY = [C.teal, C.yellow, C.coral, C.blue, C.pink];
export const SMOKE = [0xfff6e3, 0xd8cbe6, 0xa898c4], DUST = [0xf8dcae, 0xe6bb80, 0xd09e66];
export const FIRE = [0xfff3a0, 0xffc22e, 0xff7a1f, 0xe03418, 0x4a2838];
const rand = (a = 1) => (Math.random() - .5) * 2 * a, up = V(0, 1, 0);

export const stains = () => new T.WebGLRenderTarget(MAP, MAP, { depthBuffer: false, generateMipmaps: false });

// Stempelt Flecken dauerhaft in die Bodenkarte
function stamper(target) {
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-SPREAD, SPREAD, SPREAD, -SPREAD, -1, 1), queue = [], N = 256;
  const map = canvasTex(256, 256, g => {
    const rng = makeRng(12), dot = (x, y, r, a) => { const l = g.createRadialGradient(x, y, 0, x, y, r); l.addColorStop(0, `rgba(255,255,255,${a})`); l.addColorStop(.55, `rgba(255,255,255,${a * .72})`); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); };
    dot(128, 128, 84, 1);
    for (let i = 0; i < 9; i++) { const a = i * .7 + rng(), d = 48 + rng() * 26; dot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 18 + rng() * 20, .9); }
    for (let i = 0; i < 8; i++) { const a = rng() * 6.3, d = 92 + rng() * 22; dot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 6 + rng() * 8, 1); }
  });
  map.colorSpace = T.NoColorSpace;
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map, transparent: true, blending: T.AdditiveBlending, depthTest: false, depthWrite: false }), N);
  mesh.frustumCulled = false; scene.add(mesh);
  const o = new T.Object3D(), color = { blood: new T.Color(1, 0, 0), burn: new T.Color(0, 1, 0) };
  mesh.setColorAt(0, color.blood);
  let wipe = true, dry = 0;
  // Altes Blut trocknet langsam weg, sonst wäre nach einer Minute alles rot
  const fade = new T.Scene(); fade.add(new T.Mesh(new T.PlaneGeometry(SPREAD * 2, SPREAD * 2), new T.MeshBasicMaterial({ color: new T.Color(1 / 255, 1 / 255, 0), transparent: true, blending: T.CustomBlending, blendEquation: T.ReverseSubtractEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, depthTest: false, depthWrite: false })));
  return {
    stamp(x, z, size, kind = 'blood', stretch = 1, angle = Math.random() * 6.3) { if (queue.length < 1500 && here.stains(x, z)) queue.push([x, z, size, kind, stretch, angle]); },
    clear() { queue.length = 0; wipe = true; },
    flush(renderer, dt) {
      dry += dt; const fading = dry > .3; if (fading) dry = 0;
      if (!wipe && !queue.length && !fading) return;
      const n = Math.min(N, queue.length);
      for (let i = 0; i < n; i++) {
        const [x, z, s, kind, k, a] = queue[i];
        o.position.set(x, -z, 0); o.rotation.z = a; o.scale.set(s * k, s, 1); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, color[kind]);
      }
      queue.splice(0, n); mesh.count = n; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      const auto = renderer.autoClear, old = renderer.getClearColor(new T.Color()), alpha = renderer.getClearAlpha();
      renderer.setRenderTarget(target);
      if (wipe) { renderer.setClearColor(0, 1); renderer.clear(); renderer.setClearColor(old, alpha); wipe = false; }
      renderer.autoClear = false;
      if (fading) renderer.render(fade, cam);
      if (n) renderer.render(scene, cam);
      renderer.autoClear = auto; renderer.setRenderTarget(null);
    },
  };
}

// Feste Zahl von Instanzen mit einfacher Physik
export function cloud(scene, n, detail, move) {
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, detail), new T.MeshBasicMaterial(), n);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; scene.add(mesh);
  const dots = Array.from({ length: n }, () => ({ p: V(), v: V(), color: new T.Color(), t: 0 })), o = new T.Object3D();
  let next = 0;
  return {
    take: () => dots[next++ % n],
    clear() { for (const d of dots) d.t = 0; mesh.count = 0; },
    update(dt) {
      let count = 0;
      for (const d of dots) {
        if (d.t <= 0) continue;
        d.t -= dt;
        if (d.t <= 0 || !move(d, dt, o)) { d.t = 0; continue; }
        o.updateMatrix(); mesh.setMatrixAt(count, o.matrix); mesh.setColorAt(count++, d.color);
      }
      mesh.count = count;
      if (count) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
  };
}

export function makeGore(scene, target) {
  const floor = stamper(target), root = group(scene), parts = [], waiting = [];
  let gore = true;
  const dir = V(), tone = new T.Color();

  const drops = cloud(scene, 1100, 0, (d, dt, o) => {
    d.v.y -= 13 * dt; d.p.addScaledVector(d.v, dt);
    const ground = groundAt(d.p.x, d.p.z, d.p.y + .3);
    if (d.p.y <= ground + .01) {
      if (gore) { const v = Math.hypot(d.v.x, d.v.z); floor.stamp(d.p.x, d.p.z, d.r * (5 + Math.random() * 5), 'blood', 1 + Math.min(1.6, v * .13), -Math.atan2(d.v.z, d.v.x)); }
      return false;
    }
    o.position.copy(d.p); o.quaternion.setFromUnitVectors(up, dir.copy(d.v).normalize());
    o.scale.set(d.r, d.r * (1 + Math.min(3, d.v.length() * .22)), d.r);
    return true;
  });
  const puffs = cloud(scene, 620, 1, (d, dt, o) => {
    const k = 1 - d.t / d.life;
    d.v.multiplyScalar(Math.exp(-d.drag * dt)); d.v.y += d.rise * dt; d.p.addScaledVector(d.v, dt);
    o.position.copy(d.p); o.rotation.set(k * 2, d.life * 40, 0);
    o.scale.setScalar(Math.max(.001, d.r * (d.grow ? Math.sin(Math.min(1, k * 1.4 + .25) * Math.PI * .5) * (1 - k * k * k) : 1 - k)));
    if (d.ramp) d.color.copy(tone.set(d.ramp[Math.min(d.ramp.length - 1, Math.floor(k * d.ramp.length))]));
    return true;
  });

  function spray(at, n, speed, o = {}) {
    const { x = 0, y = .5, z = 0, spread = 1, size = 1 } = o, palette = gore ? RED : TOY;
    for (let i = 0; i < n; i++) {
      const d = drops.take(), s = speed * (.35 + Math.random() * .9);
      d.p.copy(at); d.v.set((x + rand(spread)) * s, (y + rand(spread * .7)) * s, (z + rand(spread)) * s);
      d.r = (.014 + Math.random() * Math.random() * .055) * size; d.t = 4; d.color.set(palette[i % 5]);
    }
  }
  function puff(at, n, o = {}) {
    const { speed = 1, size = .3, life = .5, ramp = SMOKE, rise = .6, drag = 2.5, x = 0, y = 0, z = 0, spread = 1, flat = 1, box = 0, grow = true } = o;
    for (let i = 0; i < n; i++) {
      const d = puffs.take();
      d.p.copy(at).add(dir.set(rand(box), rand(box * flat), rand(box))); d.v.set(x + rand(spread) * speed, y + rand(spread) * speed * flat, z + rand(spread) * speed);
      Object.assign(d, { r: size * (.55 + Math.random() * .8), life: life * (.6 + Math.random() * .7), rise, drag, grow, ramp: ramp.length > 3 ? ramp : null });
      d.t = d.life; d.color.set(ramp[Math.floor(Math.random() * ramp.length)]);
    }
  }

  const SIZE = { head: .26, upper: .25, lower: .24, arm: .09, leg: .11, guts: .05, gutsLong: .05, ribs: .13, weapon: .12, skull: .2 };
  function toss(obj, kind, at, v, spin = 1) {
    root.add(obj); obj.position.copy(at); obj.rotation.set(rand(3), rand(3), rand(3));
    parts.push({ obj, kind, v: v.clone(), w: V(rand(9), rand(9), rand(9)).multiplyScalar(spin), r: SIZE[kind] ?? .08, drip: 0, still: false, age: 0, wet: kind !== 'weapon' && kind !== 'bone' });
    if (parts.length > MAX_PARTS) root.remove(parts.shift().obj);
  }
  function chunk(kind, skin, at, speed, o = {}) {
    const v = V((o.x ?? 0) + rand(speed), (o.y ?? speed * .9) * (.6 + Math.random() * .7), (o.z ?? 0) + rand(speed));
    const obj = kind === 'weapon' ? weapon(new T.Group(), skin) : part(kind, skin < 0 ? -1 : ['arm', 'leg', 'upper', 'lower', 'head'].includes(kind) ? skin : -1);
    obj.visible = true; obj.scale.setScalar(o.scale ?? (['heart', 'brain', 'liver', 'stomach', 'lung', 'kidney', 'guts', 'gutsLong', 'meat'].includes(kind) ? 1.35 : 1));
    toss(obj, kind, at.clone().add(V(rand(.2), rand(.25), rand(.2))), v);
  }
  // Teile, die noch am Körper hängen
  const limbs = lost => [...['arm', 'arm'].filter((_, i) => !(lost & (1 << i))), ...['leg', 'leg'].filter((_, i) => !(lost & (4 << i)))];
  function burst(f, at, { how, lost, dir: push = V(), weaponId = f.weapon }) {
    const o = (y, k = 1) => ({ x: push.x * k, z: push.z * k, y });
    const organs = (n, speed, y) => { if (gore) for (let i = 0; i < n; i++) chunk(INNARDS[i % INNARDS.length], -1, at, speed, o(y)); };
    if (how !== 'melt') chunk('weapon', weaponId, at, 3, o(5));
    switch (how) {
      case 'half':
        chunk('upper', f.skin, at, 1.6, o(6.5, 1.2)); chunk('head', f.skin, at, 2.2, o(7.5, 1.3)); chunk('lower', f.skin, at, 1, o(2, .3));
        for (const l of limbs(lost)) chunk(l, f.skin, at, 3.2, o(5)); organs(9, 3.4, 5.5); spray(at, 130, 6.5, { y: .75, x: push.x * .1, z: push.z * .1 }); break;
      case 'boom':
        for (const l of ['head', 'upper', 'lower', ...limbs(lost)]) chunk(l, f.skin, at, 5.5, o(9)); organs(15, 6, 8.5); spray(at, 230, 9.5, { y: .7 }); puff(at, 14, { ramp: gore ? [0xff4058, 0xd3122f, 0x8d0c28] : TOY, speed: 4, size: .5, life: .4, drag: 5 }); break;
      case 'head':
        chunk('head', f.skin, at.clone().add(V(0, .6, 0)), 1.6, o(9.5, .8)); if (gore) { chunk('brain', -1, at, 2, o(6)); chunk('eyeball', -1, at, 2.6, o(6)); chunk('eyeball', -1, at, 2.6, o(5)); } spray(at.clone().add(V(0, .4, 0)), 90, 6, { y: 1, spread: .55 }); break;
      case 'melt':
        if (gore) for (const b of ['skull', 'ribs', 'bone', 'bone', 'bone', 'meat']) chunk(b, -1, at, 1.6, o(2.6)); chunk('weapon', weaponId, at, 1.5, o(3));
        puff(at, 34, { ramp: FIRE, speed: 2.6, size: .55, life: .8, rise: 3 }); puff(at, 16, { ramp: [0x3b3150, 0x54476b, 0x2a2340], speed: 1.6, size: .6, life: 1.5, rise: 2.4 }); floor.stamp(at.x, at.z, 3.2, 'burn'); spray(at, 30, 3); break;
      case 'squash':
        organs(8, 5.5, 2.5); if (gore) { chunk('eyeball', -1, at, 5, o(5)); chunk('eyeball', -1, at, 5, o(5)); } spray(at, 160, 8, { y: .22 }); break;
      default: spray(at, 40, 3);
    }
    if (gore && how !== 'melt') for (let i = 0; i < 5; i++) floor.stamp(at.x + rand(.7), at.z + rand(.7), 1.5 + Math.random() * 1.5);
  }
  // Liegengebliebene Leiche zerfällt beim Wiedereinstieg in ihre Teile
  function remains(f, how, lost, at) {
    for (const l of how === 'squash' ? ['upper', 'lower'] : [...(how === 'drop' ? ['head'] : []), 'upper', 'lower', ...limbs(lost)]) chunk(l, f.skin, at, 1.1, { y: 1.6 });
    if (gore && how !== 'squash') for (const l of ['guts', 'liver', 'stomach']) chunk(l, -1, at, 1.3, { y: 2 });
  }

  function update(dt, calm) {
    for (const p of parts) {
      if (p.still) continue;
      p.age += dt;
      const o = p.obj.position, g = groundAt(o.x, o.z, o.y + .2) + p.r;
      p.v.y -= 15 * dt; o.addScaledVector(p.v, dt);
      p.obj.rotation.x += p.w.x * dt; p.obj.rotation.y += p.w.y * dt; p.obj.rotation.z += p.w.z * dt;
      const d = Math.hypot(o.x, o.z);
      if (!here.arena) { const q = here.clamp(o.x, o.z, .2, o.y - .3), dx = q.x - o.x, dz = q.z - o.z, n = Math.hypot(dx, dz); if (n > 1e-4) { const nx = dx / n, nz = dz / n, k = p.v.x * nx + p.v.z * nz; if (k < 0) { p.v.x -= 1.5 * k * nx; p.v.z -= 1.5 * k * nz; } o.x = q.x; o.z = q.z; } }
      else if (d > R - .2) { const nx = o.x / d, nz = o.z / d, k = p.v.x * nx + p.v.z * nz; if (k > 0) { p.v.x -= 1.5 * k * nx; p.v.z -= 1.5 * k * nz; } o.x = nx * (R - .2); o.z = nz * (R - .2); if (gore && p.wet && k > 2) spray(o, 6, 2); }
      if (here.arena) for (const b of BLOCKS) { const dx = o.x - b.x, dz = o.z - b.z, q = Math.hypot(dx, dz) || 1; if (o.y < b.h - .1 && q < b.r + p.r) { o.x = b.x + dx / q * (b.r + p.r); o.z = b.z + dz / q * (b.r + p.r); } }
      if (gore && p.wet && (p.drip -= dt) < 0) { p.drip = .05 + Math.random() * .05; if (o.y > g + .1) spray(o, 1, .6); else floor.stamp(o.x, o.z, .35 + p.r * 1.6); }
      if (o.y < g) {
        o.y = g;
        if (p.v.y < -2.2) { p.v.y *= -.36; p.w.multiplyScalar(.6); if (gore && p.wet) floor.stamp(o.x, o.z, .7 + p.r * 2.4); } else p.v.y = 0;
        const k = Math.exp(-5 * dt); p.v.x *= k; p.v.z *= k; p.w.multiplyScalar(Math.exp(-6 * dt));
        if (p.v.lengthSq() < .04 && p.age > .5) { p.still = true; if (p.kind === 'upper' || p.kind === 'lower') p.obj.rotation.z = Math.PI / 2 * Math.sign(p.obj.rotation.z || 1); if (gore && p.wet) floor.stamp(o.x, o.z, 1 + p.r * 4); }
      }
      if (o.y < -2 || !Number.isFinite(o.y)) p.still = true;
    }
    for (let i = waiting.length; i--;) if ((waiting[i].t -= dt) <= 0) waiting.splice(i, 1)[0].fn();
    drops.update(dt); puffs.update(dt);
  }
  return {
    spray, puff, chunk, burst, remains, update, stamp: floor.stamp, flush: floor.flush, later: (t, fn) => waiting.push({ t, fn }),
    get on() { return gore; }, set(v) { gore = v; if (!v) floor.clear(); },
    clear() { for (const p of parts) root.remove(p.obj); parts.length = waiting.length = 0; drops.clear(); puffs.clear(); floor.clear(); },
  };
}
