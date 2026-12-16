// Setzt den Spielzustand in Bewegung um: Kamera, eigene Fäuste, Gegner, Effekte.
import { T, V, lerp, C, INK, scene, res, cam, fans, hitFx, starShape, head, lids, mouth, ouch, opponent, opponentArms, ownArms } from './scene.js';
import { PUNCHES } from './game.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = x => x * x * (3 - 2 * x);
const bezier = (a, c, b, k) => a.clone().multiplyScalar((1 - k) ** 2).addScaledVector(c, 2 * k * (1 - k)).addScaledVector(b, k * k);
const Z = V(0, 0, 1);

// Ablauf eines Schlags: ausholen (pull), vorschnellen (go), zurück
function reach(act) {
  const pullEnd = act.windup * 0.55;
  if (act.t < pullEnd) return { pull: ease(act.t / pullEnd), go: 0, back: false };
  if (act.t < act.windup) return { pull: 1, go: ((act.t - pullEnd) / (act.windup - pullEnd)) ** 1.7, back: false };
  return { pull: 0, go: 1 - ease(clamp(((act.t - act.windup) / act.recover - 0.15) / 0.75)), back: true };
}
const punchOf = (f, hand) => f.act?.type === 'punch' && PUNCHES[f.act.name].hand === hand ? f.act : null;
const dodgeCurve = a => a?.type === 'dodge' ? clamp(a.t / 0.09) * clamp((a.time - a.t) / 0.17) : 0;

export function createView(canvas) {
  const R = new T.WebGLRenderer({ canvas, antialias: true });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
  let narrow = 1, time = 0, cheer = 0, shake = 0, kick = 0, hurt = 0, hurtDir = 1, fx = null, allowShake = true, sharpness = 2, slow = 0;
  const s = { oDown: 0, mDown: 0, oBlock: 0, mBlock: 0, broken: 0, win: 0, lookY: 1.49 };
  const damp = (key, to, rate, dt) => { s[key] += (to - s[key]) * (1 - Math.exp(-rate * dt)); };

  // Sterne über dem Kopf nach Niederschlag oder gebrochener Deckung
  const dizzy = new T.Group(); scene.add(dizzy);
  for (let i = 0; i < 4; i++) {
    const g = new T.Group();
    [[0.075, INK, 0], [0.055, C.yellow, 0.002]].forEach(([r, c, z]) => { const m = new T.Mesh(starShape(5, r, 0.5), new T.MeshBasicMaterial({ color: c })); m.position.z = z; g.add(m); });
    dizzy.add(g);
  }

  function resize() {
    const w = innerWidth, h = innerHeight;
    R.setPixelRatio(Math.min(sharpness, devicePixelRatio)); R.setSize(w, h, false); res.value.set(w, h);
    cam.aspect = w / h; narrow = clamp(cam.aspect / 1.35, 0.55, 1); cam.updateProjectionMatrix();
  }

  function onEvent(e) {
    if (e.type === 'hit') {
      const power = clamp(e.dmg / 9, 0.25, 1.4), side = PUNCHES[e.name].hand === 'L' ? 1 : -1;
      if (e.target === 1) {
        if (!e.blocked) { hurt = Math.max(hurt, 0.45 + power * 0.6); hurtDir = side; }
        fx = { t: 0, pos: V(side * 0.12, e.body ? 1.2 : 1.6, 0.36), size: e.blocked ? 0.3 : 0.38 + power * 0.42, blocked: e.blocked };
        cheer = Math.min(1.5, cheer + power * (e.blocked ? 0.2 : 0.7));
      } else {
        shake = Math.max(shake, e.blocked ? 0.25 : 0.5 + power * 0.6); kick = side * (e.blocked ? 0.25 : power);
        cheer = Math.min(1.5, cheer + power * 0.4);
      }
    }
    if (e.type === 'down' || e.type === 'end') cheer = 1.8;
  }

  function moveOpponent(m, f, me, dt) {
    const bob = Math.sin(time * 4.2), a = f.act, dir = a?.type === 'dodge' ? a.dir : null, dc = dodgeCurve(a);
    damp('oBlock', f.block ? 1 : 0, 22, dt); damp('broken', a?.type === 'broken' ? 1 : 0, 14, dt);
    const downNow = m.phase === 'down' ? m.down.who : m.phase === 'end' && m.result.how !== 'points' ? 1 - m.result.winner : -1;
    damp('oDown', downNow === 1 ? 1 : 0, downNow === 1 ? 7 : 5, dt); damp('mDown', downNow === 0 ? 1 : 0, 6, dt);
    damp('win', m.phase === 'end' && m.result.winner === 1 ? 1 : 0, 5, dt);

    const L = punchOf(f, 'L'), Rr = punchOf(f, 'R'), l = L && reach(L), r = Rr && reach(Rr), go = Math.max(l?.go ?? 0, r?.go ?? 0);
    const fall = ease(clamp(s.oDown)), side = dir === 'left' ? 1 : dir === 'right' ? -1 : 0, back = dir === 'back' ? dc : 0;
    const twist = 0.14 + (r ? r.go * 0.3 - r.pull * (1 - r.go) * 0.25 : 0) - (l ? l.go * 0.4 - l.pull * (1 - l.go) * 0.25 : 0) - hurt * 0.12 * hurtDir;
    opponent.position.set(side * dc * 0.4 + Math.sin(time * 1.6) * 0.035 * (1 - fall),
      bob * 0.012 * (1 - fall) + fall * 0.16 + s.win * Math.abs(Math.sin(time * 7)) * 0.1,
      go * 0.12 - hurt * 0.09 - back * 0.42 + fall * 0.55 - s.mDown * 0.75);
    opponent.rotation.set(-fall * 1.5 - back * 0.12, twist * (1 - fall), -side * dc * 0.3 + s.broken * Math.sin(time * 9) * 0.08);
    opponent.updateMatrixWorld(true);

    head.position.set(0, 1.655 - s.oBlock * 0.03, 0.035 - hurt * 0.05);
    head.rotation.set(-hurt * 0.4 + s.broken * 0.25 + s.oBlock * 0.12, -0.14 * (1 - fall) + hurt * 0.4 * hurtDir, hurt * 0.2 * hurtDir + s.broken * Math.sin(time * 6) * 0.2);
    ouch.visible = hurt > 0.14 || s.broken > 0.4 || fall > 0.3 || s.win > 0.5; mouth.visible = !ouch.visible; ouch.scale.y = 0.6 + Math.min(1, hurt + s.win) * 0.6;
    for (const [b, k] of lids) b.rotation.z = k * lerp(0.3, -0.3, clamp(Math.max(hurt, s.broken, fall)));

    for (const { k, up, fo, g } of opponentArms) {
      const act = k > 0 ? L : Rr, q = k > 0 ? l : r;
      let gl = V(k * 0.175, (k < 0 ? 1.4 : 1.37) + bob * 0.006 - hurt * 0.1, k < 0 ? 0.25 : 0.31), hook = 0;
      gl.lerp(V(k * 0.088, 1.55, 0.27), s.oBlock).lerp(V(k * 0.33, 0.98, 0.12), s.broken).lerp(V(k * 0.55, 1.25, 0.05), fall).lerp(V(k * 0.36, 1.98, 0.02), s.win);
      if (act) {
        const w = (x, y, z) => opponent.worldToLocal(V(x, y, z)), name = act.name;
        const pull = { jab: V(k * 0.2, 1.42, 0.1), cross: V(k * 0.32, 1.4, -0.04), hook: V(k * 0.52, 1.38, 0.08), uppercut: V(k * 0.3, 0.98, 0.06) }[name];
        const target = w(k * 0.05, act.body ? 1.24 : name === 'uppercut' ? 1.46 : 1.5, me.block ? 0.72 : 0.88);
        const start = gl.clone().lerp(pull, q.pull);
        const ctrl = name === 'hook' ? w(k * 0.7, 1.46, 0.72) : name === 'uppercut' ? w(k * 0.12, 0.98, 0.7) : start.clone().lerp(target, 0.5);
        gl = q.back ? gl.lerp(target, q.go) : bezier(start, ctrl, target, q.go);
        hook = name === 'hook' ? Math.max(q.pull, q.go) : 0;
      }
      const sh = V(k * 0.222, 1.4, 0.02), d = sh.distanceTo(gl), bend = Math.sqrt(Math.max(0.0004, 0.0961 - d * d / 4));
      const axis = gl.clone().sub(sh).normalize(), out = V(k * lerp(0.5, 1.3, hook), lerp(-1, -0.1, hook), -0.1);
      out.addScaledVector(axis, -out.dot(axis)).normalize();
      const el = sh.clone().lerp(gl, 0.5).addScaledVector(out, bend), dirV = gl.clone().sub(el).normalize();
      up(sh, el); fo(el, gl.clone().addScaledVector(dirV, -0.12)); g.position.copy(gl); g.quaternion.setFromUnitVectors(Z, dirV);
    }
  }

  function moveCamera(me) {
    const a = me.act, dc = dodgeCurve(a), dir = a?.type === 'dodge' ? a.dir : null, side = dir === 'left' ? -1 : dir === 'right' ? 1 : 0, bob = Math.sin(time * 4.2 + 1);
    const l = punchOf(me, 'L'), r = punchOf(me, 'R'), go = Math.max(l ? reach(l).go : 0, r ? reach(r).go : 0), fall = ease(clamp(s.mDown)), tilt = allowShake ? 1 : 0.25;
    const rnd = () => (Math.random() - 0.5) * 0.07 * shake * tilt;
    cam.position.set(Math.sin(time * 1.6) * 0.02 + side * dc * 0.42 + rnd(),
      1.6 + bob * 0.008 - Math.abs(side) * dc * 0.1 - fall * 1.22 + rnd(),
      1.42 - go * 0.05 + (dir === 'back' ? dc * 0.36 : 0) + Math.abs(kick) * 0.06 + fall * 0.3);
    cam.lookAt(side * dc * 0.12, lerp(s.lookY, 1.35, fall), 0);
    cam.rotateZ(-side * dc * 0.16 + kick * 0.09 * tilt + fall * 0.5); cam.rotateY(kick * 0.1 * tilt);
    cam.updateMatrixWorld(true);
  }

  function moveOwn(me, op) {
    const bob = Math.sin(time * 4.2 + 1), low = Math.max(me.act?.type === 'broken' ? 1 : 0, clamp(s.mDown)), n = narrow;
    for (const { k, f, g } of ownArms) {
      const act = punchOf(me, k < 0 ? 'L' : 'R'), q = act && reach(act);
      let gl = V(k * 0.29 * n, (k < 0 ? -0.18 : -0.205) - bob * 0.006, k < 0 ? -0.68 : -0.61), go = 0;
      const el = V(k * 0.42 * n, -0.5, -0.3).lerp(V(k * 0.3, -0.5, -0.36), s.mBlock);
      gl.lerp(V(k * 0.125, -0.085, -0.5), s.mBlock).lerp(V(k * 0.36 * n, -0.4, -0.55), low);
      if (act) {
        const name = act.name; go = q.go;
        const pull = { jab: V(k * 0.31 * n, -0.2, -0.52), cross: V(k * 0.38 * n, -0.24, -0.45), hook: V(k * 0.56 * n, -0.17, -0.55), uppercut: V(k * 0.31 * n, -0.42, -0.55) }[name];
        const target = cam.worldToLocal(V(k * 0.03, act.body ? 1.2 : name === 'uppercut' ? 1.55 : 1.62, op.block ? 0.46 : 0.27));
        const start = gl.clone().lerp(pull, q.pull);
        const ctrl = name === 'hook' ? V(k * 0.66, 0, -0.95) : name === 'uppercut' ? V(k * 0.1, -0.55, -0.95) : start.clone().lerp(target, 0.5);
        gl = q.back ? gl.lerp(target, go) : bezier(start, ctrl, target, go);
        el.lerp(name === 'hook' ? V(k * 0.58, -0.22, -0.6) : name === 'uppercut' ? V(k * 0.16, -0.5, -0.62) : V(k * 0.24, -0.28, -0.55), name === 'hook' ? Math.max(q.pull, go) : go);
      }
      const d = gl.clone().sub(el).normalize(), aim = d.clone().lerp(V(-k * 0.15, lerp(0.25, 0.9, s.mBlock), -1).normalize(), 0.55 * (1 - go * 0.6)).normalize();
      f(el, gl.clone().addScaledVector(aim, -0.12)); g.position.copy(gl); g.quaternion.setFromUnitVectors(Z, aim); g.rotateZ(Math.PI);
    }
  }

  function effects(dt) {
    if (fx && (fx.t += dt) >= 0.2) fx = null;
    hitFx.visible = !!fx;
    if (fx) {
      const k = fx.t / 0.2;
      hitFx.position.copy(fx.pos); hitFx.scale.setScalar(fx.size * (0.6 + Math.min(1, k * 3) * 0.5) * (k > 0.7 ? (1 - k) / 0.3 : 1));
      hitFx.quaternion.copy(cam.quaternion).multiply(new T.Quaternion().setFromAxisAngle(Z, k)); hitFx.children[1].material.color.set(fx.blocked ? C.steel : C.yellow);
    }
    dizzy.visible = Math.max(s.broken, s.oDown * 1.5 - 0.5) > 0.3;
    if (dizzy.visible) {
      head.getWorldPosition(dizzy.position); dizzy.position.y += 0.28;
      dizzy.children.forEach((g, i) => { const a = time * 3.2 + i * Math.PI / 2; g.position.set(Math.cos(a) * 0.26, Math.sin(a * 2) * 0.02, Math.sin(a) * 0.2); g.quaternion.copy(cam.quaternion); });
    }
    fans.forEach((p, i) => { p.position.y = 0.78 + (i % 2) * 0.1 + Math.abs(Math.sin(time * (2.2 + i % 3 * 0.4) + i * 1.7)) * (0.04 + cheer * 0.16); });
  }

  // Läuft das Spiel dauerhaft unter etwa 45 Bildern pro Sekunde, wird die Auflösung schrittweise gesenkt.
  // Hilft das nicht (z. B. weil der Browser im Akkubetrieb drosselt), kommt die volle Schärfe zurück.
  let average = 1 / 60, trial = null, settled = false;
  function watchSpeed(frameTime) {
    if (settled) return;
    average += (frameTime - average) * 0.05;
    slow = frameTime > 0.022 ? slow + frameTime : Math.max(0, slow - frameTime * 2);
    if (slow < 2) return;
    const now = Math.min(sharpness, devicePixelRatio); slow = 0;
    if (trial && average > trial.average * 0.92) { sharpness = trial.full; settled = true; resize(); return; }
    if (now <= 0.75) { settled = true; return; }
    trial = { average, full: trial?.full ?? sharpness }; sharpness = Math.max(0.75, now - 0.25); resize();
  }

  function render(m, dt) {
    time += dt;
    hurt *= Math.exp(-5 * dt); shake *= Math.exp(-8 * dt); kick *= Math.exp(-7 * dt); cheer *= Math.exp(-1.1 * dt);
    const [me, op] = m.fighters;
    damp('mBlock', me.block ? 1 : 0, 24, dt);
    damp('lookY', s.oDown > 0.3 ? 0.75 : 1.49, 4, dt);
    moveOpponent(m, op, me, dt); moveCamera(me); moveOwn(me, op); effects(dt);
    R.render(scene, cam);
  }
  resize(); addEventListener('resize', resize);
  return { renderer: R, render, watchSpeed, onEvent, setShake: on => { allowShake = on; } };
}
