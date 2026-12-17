// Eigene Bühne für die Auswahl. Orthografisch einpassen, damit weder
// Arenageometrie noch die Perspektive bei schmalen Bildern die Füße verdecken.
import { T, C, V, add, group, band, oval, bake, starShape, canvasTex, mood } from '../art.js';
import { gladiator } from './gladiator.js';
import { WEAPONS } from './weapons.js';

const TAU = Math.PI * 2;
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
  const soft = canvasTex(128, 128, g => {
    const fade = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    fade.addColorStop(0, '#160e3bee'); fade.addColorStop(.55, '#180d44aa'); fade.addColorStop(1, '#180d4400');
    g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  });
  for (const [y, w, h] of [[-.28, 2.5, 2.8], [.017, 1.35, 1.02]]) {
    const shade = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2; shade.position.y = y; scene.add(shade);
  }
}

export function makeStage() {
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 25);
  const hero = gladiator(scene);
  const idle = { x: 0, y: .018, z: 0, vx: 0, vy: 0, vz: 0, pitch: 0, hp: 100, alive: true, lost: 0, safe: 0, stun: 0, giant: 0, act: null, ch: null, air: false };
  podium(scene);
  cam.position.set(0, 2.67, 10); cam.lookAt(V(0, 1.05, 0));
  let clock = 0, last = -1, enter = 0;
  return {
    draw(renderer, dt, pick, pose, aspect, calm) {
      mood.dim.value = 0; mood.tint.value.set(1, 1, 1);
      const height = Math.max(2.75 / pose.h, 2.12 / (pose.w * aspect)), width = height * aspect;
      cam.left = (-.5 - pose.x) * width; cam.right = (.5 - pose.x) * width;
      cam.top = (.5 + pose.y) * height; cam.bottom = (-.5 + pose.y) * height;
      cam.updateProjectionMatrix();
      if (last !== pick.skin) {
        if (last !== -1) enter = 1;
        last = pick.skin; idle.act = null;
      }
      if (idle.act && (idle.act.t += dt) > idle.act.time) idle.act = null;
      enter = Math.max(0, enter - dt * 3.5);
      const hop = calm ? 0 : Math.sin(enter * Math.PI);
      clock += calm ? 0 : dt;
      hero.update({ ...idle, ...pick, y: idle.y + hop * .09, yaw: pose.turn - hop * .18 }, dt, clock, { exact: true, preview: true });
      renderer.render(scene, cam);
    },
    taunt() { idle.act = { kind: 'taunt', t: 0, time: 1.3 }; },
    swing(w) {
      const a = WEAPONS[w].atk;
      idle.act = { kind: 'atk', t: 0, wind: Math.max(.18, a.wind), time: Math.max(.55, a.time), n: 1 };
    },
  };
}
