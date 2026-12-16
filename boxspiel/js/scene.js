// Halle, Ring, Publikum und Boxer als 3D-Objekte. Die Bewegung macht view.js.
import * as T from 'three';

const INK = 0x1b1f3b, V = (x, y, z) => new T.Vector3(x, y, z), lerp = (a, b, k) => a + (b - a) * k;
const C = { skin: 0xc98058, mySkin: 0xe8a47c, red: 0xe8394a, teal: 0x35d0c8, coral: 0xff7a59, yellow: 0xffd45e, cream: 0xfff6e3, white: 0xfaf8ff, hair: 0x3a3048,
  purple: 0xa66bff, blue: 0x4d7dff, green: 0x57b357, pink: 0xff7fb5, wall: 0x6f5fc9, wallSide: 0x5e4fb5, ceil: 0x45358f, steel: 0xaab6c8, wood: 0xc98f5a };

/* Material: wenige harte Lichtstufen und eine gleichmäßig dicke Tuschelinie */
const ramp = new T.DataTexture(new Uint8Array([105, 105, 105, 215, 255, 255]), 6, 1, T.RedFormat);
ramp.minFilter = ramp.magFilter = T.NearestFilter; ramp.needsUpdate = true;
const toons = {};
const toon = c => toons[c] ??= new T.MeshToonMaterial({ color: c, gradientMap: ramp });
const res = { value: new T.Vector2(1, 1) };
const inks = {};
const ink = px => inks[px] ??= (() => {
  const m = new T.MeshBasicMaterial({ color: INK, side: T.BackSide });
  m.onBeforeCompile = s => {
    s.uniforms.uRes = res;
    s.vertexShader = 'uniform vec2 uRes;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec3 nv = normalize(normalMatrix * normal);
      vec2 dir = (projectionMatrix * vec4(nv, 0.0)).xy * uRes;
      gl_Position.xy += dir / max(length(dir), 1e-4) * ${(px * 1.25).toFixed(2)} * 2.0 / uRes * gl_Position.w;`);
  };
  m.customProgramCacheKey = () => 'ink' + px;
  return m;
})();

const scene = new T.Scene(); scene.background = new T.Color(C.ceil);
function add(par, geo, color, [x, y, z] = [0, 0, 0], scale = [1, 1, 1], line = 2.6) {
  const g = new T.Group(); g.position.set(x, y, z); g.scale.set(...scale);
  const m = new T.Mesh(geo, color.isMaterial ? color : toon(color)); m.castShadow = m.receiveShadow = true; g.add(m);
  if (line) g.add(new T.Mesh(geo, ink(line)));
  par.add(g); return g;
}
const ball = r => new T.SphereGeometry(r, 36, 26);
const tube = (r, l) => new T.CylinderGeometry(r, r, l, 14);
/* Ring mit runden Kanten, z. B. für Bündchen */
const band = (r, h, e = .012) => { const p = []; for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI, s = Math.sin(a); p.push(new T.Vector2(r - e + Math.cos(a) * e, Math.sign(s) * (h / 2 - e) + s * e)); } return new T.LatheGeometry([new T.Vector2(.001, -h / 2), ...p, new T.Vector2(.001, h / 2)], 36); };
/* Quader mit runden Kanten */
function rbox(w, h, d, r) {
  const g = new T.BoxGeometry(2, 2, 2, 8, 8, 8), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2];
  const map = (t, half) => { const i = Math.round(Math.abs(t) * 4), s = Math.sign(t); return s * [0, half - r, half - r * .62, half - r * .25, half][i]; };
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)].map((t, k) => map(t, H[k])), c = q.map((t, k) => Math.max(-H[k] + r, Math.min(H[k] - r, t)));
    const v = V(q[0] - c[0], q[1] - c[1], q[2] - c[2]).normalize();
    p.setXYZ(i, c[0] + v.x * r, c[1] + v.y * r, c[2] + v.z * r); n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }

/* ---------- Licht ---------- */
scene.add(new T.AmbientLight(0xd9d2ff, Math.PI * .46));
const sun = new T.DirectionalLight(0xfffaf0, Math.PI * .58); sun.position.set(-2.2, 4.6, 3); sun.target.position.set(0, 1, -.4); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; sun.shadow.radius = 2;
Object.assign(sun.shadow.camera, { left: -4.4, right: 4.4, top: 4, bottom: -3, near: .5, far: 14 }); scene.add(sun, sun.target);

/* ---------- Halle ---------- */
const plane = (w, h, mat, pos, rot = [0, 0, 0]) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(...pos); m.rotation.set(...rot); m.receiveShadow = true; scene.add(m); return m; };
plane(14, 5.2, toon(C.wall), [0, 2.1, -5.4]);
plane(12, 5.2, toon(C.wallSide), [-7, 2.1, 0], [0, Math.PI / 2, 0]); plane(12, 5.2, toon(C.wallSide), [7, 2.1, 0], [0, -Math.PI / 2, 0]);
plane(14, 12, new T.MeshBasicMaterial({ color: C.ceil }), [0, 4.7, 0], [Math.PI / 2, 0, 0]);
for (const x of [-7, 7]) add(scene, tube(.02, 5.2), INK, [x, 2.1, -5.38], undefined, 0);
const top = add(scene, tube(.02, 14), INK, [0, 4.69, -5.38], undefined, 0); top.rotation.z = Math.PI / 2;
plane(14, 8, toon(0x57489f), [0, -.5, -2.5], [-Math.PI / 2, 0, 0]);

const floor = canvasTex(1024, 1024, (g, w) => {
  const n = 6, s = w / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? '#d0c1ff' : '#e6dbff'; g.fillRect(x * s, y * s, s, s); }
  g.strokeStyle = '#1b1f3b'; g.lineCap = 'round';
  for (let i = 1; i < n; i++) for (const flip of [0, 1]) { g.lineWidth = 6; g.beginPath(); for (let k = 0; k <= 60; k++) { const a = k / 60 * w, b = i * s + Math.sin(k * .5 + i * 3) * 1.6; flip ? g.lineTo(a, b) : g.lineTo(b, a); } g.stroke(); }
});
const ring = plane(5.4, 5.4, new T.MeshToonMaterial({ map: floor, gradientMap: ramp }), [0, .005, -.2], [-Math.PI / 2, 0, 0]);
add(scene, rbox(5.6, .5, 5.6, .06), C.coral, [0, -.256, -.2]);
for (const [y, c] of [[.48, C.teal], [.86, C.cream], [1.24, C.coral]]) {
  const b = add(scene, tube(.032, 4.7), c, [0, y, -2.5], undefined, 2); b.rotation.z = Math.PI / 2;
  for (const x of [-2.35, 2.35]) { const q = add(scene, tube(.032, 4.7), c, [x, y, -.15], undefined, 2); q.rotation.x = Math.PI / 2; }
}
for (const x of [-2.4, 2.4]) { add(scene, band(.085, 1.62, .03), C.steel, [x, .8, -2.55]); add(scene, ball(.11), C.yellow, [x, 1.65, -2.55]); for (const y of [.48, .86, 1.24]) { const p = add(scene, rbox(.3, .26, .2, .07), C.yellow, [x * .965, y, -2.46]); p.rotation.y = -Math.sign(x) * .78; } }

/* Fenster mit Nachthimmel */
const sky = canvasTex(1024, 480, (g, w, h) => {
  g.fillStyle = '#232a5c'; g.fillRect(0, 0, w, h);
  const star = (x, y, r) => { g.fillStyle = '#fff6e3'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  for (let i = 0; i < 46; i++) star((i * 197) % w, (i * 83) % 300, 1.5 + i % 3);
  g.fillStyle = '#ffd45e'; g.strokeStyle = '#1b1f3b'; g.lineWidth = 8; g.beginPath(); g.arc(800, 130, 66, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#eebf49'; for (const [x, y, r] of [[780, 110, 15], [825, 150, 11], [815, 98, 8]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const house = ['#4d7dff', '#a66bff', '#35a9b8', '#5e4fb5'];
  for (let i = 0; i < 13; i++) { const x = i * 82 - 10, t = 235 + (i * 67) % 130; g.fillStyle = house[i % 4]; g.lineWidth = 7; g.fillRect(x, t, 84, 300); g.strokeRect(x, t, 84, 300); g.fillStyle = '#ffd45e'; for (let a = 0; a < 2; a++) for (let b = 0; b < 5; b++) if ((a + b + i) % 3) g.fillRect(x + 17 + a * 30, t + 20 + b * 38, 17, 21); }
});
plane(5.2, 2.2, new T.MeshBasicMaterial({ map: sky }), [0, 2.5, -5.36]);
for (const y of [1.36, 3.64]) add(scene, rbox(5.7, .24, .3, .08), C.yellow, [0, y, -5.28]);
for (const x of [-2.73, 2.73]) add(scene, rbox(.24, 2.3, .3, .08), C.yellow, [x, 2.5, -5.28]);

function sign(text, color, w, pos, ry = 0) {
  const t = canvasTex(512, Math.round(512 * .34 / w), (g, W, H) => { g.fillStyle = '#1b1f3b'; g.fillRect(0, 0, W, H); g.fillStyle = color; g.beginPath(); g.roundRect(12, 12, W - 24, H - 24, 22); g.fill(); g.fillStyle = '#1b1f3b'; g.font = `700 ${H * .5}px Fredoka, system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + H * .04); });
  const m = new T.Mesh(new T.PlaneGeometry(w, .34), new T.MeshBasicMaterial({ map: t })); m.position.set(...pos); m.rotation.y = ry; scene.add(m);
}

/* Publikum, mit einfacheren Kugeln, weil weit weg */
const dot = r => new T.SphereGeometry(r, 18, 13);
add(scene, rbox(9, .85, .2, .08), C.coral, [0, .28, -3.35]);
const fans = [];
const skins = [0xf3c6a5, 0x8d5a3b, 0xe8a47c, 0xc98f5a], shirts = [C.yellow, C.purple, C.green, C.pink, C.teal, C.blue, C.white];
for (let i = 0; i < 10; i++) {
  const f = new T.Group(); f.position.set(-3.6 + i * .8, .78 + (i % 2) * .1, -3.85 - (i % 2) * .35); scene.add(f);
  add(f, dot(.27), shirts[i % 7], [0, 0, 0], [1, 1.25, .8], 2.2);
  add(f, dot(.19), skins[(i * 3) % 4], [0, .47, 0], [1, 1.05, .95], 2.2);
  if (i % 3 === 0) { add(f, band(.17, .13, .05), shirts[(i + 3) % 7], [0, .64, -.01], undefined, 2.2); add(f, rbox(.24, .03, .16, .014), shirts[(i + 3) % 7], [0, .585, .2], undefined, 2); }
  else add(f, new T.SphereGeometry(.2, 16, 8, 0, 7, 0, 1.25), [C.hair, 0x8a5a44, C.yellow][i % 3], [0, .49, -.02], undefined, 2.2);
  for (const k of [-1, 1]) add(f, dot(.022), INK, [k * .065, .48, .178], [1, 1.3, .5], 0);
  add(f, dot(.035), INK, [0, .385, .168], [1, .75, .4], 0);
  for (const k of [-1, 1]) add(f, dot(.075), skins[(i * 3) % 4], [k * .32, i % 2 ? .42 : .02, .1], undefined, 2);
  f.traverse(x => { x.castShadow = false; });
  fans.push(f);
}

/* ---------- Boxer ---------- */
function limb(par, r1, r2, color, line) {
  const c = add(par, new T.CylinderGeometry(r2, r1, 1, 28, 4, true), color, undefined, undefined, line), a = add(par, ball(r1), color, undefined, undefined, line), b = add(par, ball(r2), color, undefined, undefined, line);
  return (p, q) => { c.position.copy(p).lerp(q, .5); c.scale.y = p.distanceTo(q); c.quaternion.setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()); a.position.copy(p); b.position.copy(q); };
}
function glove(par, color, side, trim, line) {
  const g = new T.Group(); par.add(g);
  add(g, ball(.084), color, [0, -.004, .012], [1.02, .95, 1.12], line);
  const f = add(g, ball(.07), color, [0, .022, .066], [1.2, .84, .92], line); f.rotation.x = .12;
  const th = add(g, ball(.036), color, [-side * .074, .004, .034], [.9, .95, 1.75], line); th.rotation.y = side * .22;
  const cuff = add(g, band(.066, .085, .016), color, [0, -.004, -.082], undefined, line); cuff.rotation.x = Math.PI / 2;
  const tr = add(g, band(.073, .036, .014), trim, [0, -.004, -.118], undefined, line); tr.rotation.x = Math.PI / 2;
  return g;
}
const o = new T.Group(); scene.add(o);
const prof = [[.001, .88], [.14, .89], [.155, .97], [.152, 1.06], [.17, 1.16], [.2, 1.27], [.212, 1.35], [.19, 1.43], [.12, 1.485], [.06, 1.505], [.001, 1.508]].map(p => new T.Vector2(...p));
add(o, new T.LatheGeometry(new T.SplineCurve(prof).getPoints(40), 44), C.skin, undefined, [1, 1, .7]);
const inkShape = (par, pts, pos, r = .0045) => { const m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), 20, r, 6), new T.MeshBasicMaterial({ color: INK })); m.position.set(...pos); par.add(m); return m; };
for (const k of [-1, 1]) {
  inkShape(o, [[k * .012, 1.262, .139], [k * .06, 1.245, .139], [k * .115, 1.262, .117], [k * .142, 1.295, .1]], [0, 0, .004]);
  for (const y of [1.175, 1.115]) inkShape(o, [[k * .018, y, .118], [k * .05, y - .005, .112], [k * .078, y + .006, .101]], [0, 0, .003], .0035);
  add(o, ball(.09), C.skin, [k * .212, 1.4, 0]);
  limb(o, .1, .074, C.skin)(V(k * .1, .76, 0), V(k * .17, .46, .05)); limb(o, .07, .052, C.skin)(V(k * .17, .46, .05), V(k * .19, .14, -.03));
  add(o, ball(.085), C.white, [k * .19, .075, .03], [.85, .8, 1.5]);
  const leg = add(o, band(.145, .34, .04), C.yellow, [k * .1, .74, .012]); leg.rotation.z = k * .15;
}
add(o, band(.185, .2, .04), C.yellow, [0, .88, 0], [1, 1, .76]); add(o, band(.182, .065, .02), C.red, [0, .975, 0], [1, 1, .76]);
add(o, band(.062, .14, .01), C.skin, [0, 1.52, .01]);

const head = new T.Group(); o.add(head);
const H = new T.Group(); H.scale.setScalar(1.36); H.position.y = .045; head.add(H);
const L = 2.8;
for (const k of [-1, 1]) add(H, ball(.028), C.skin, [k * .112, -.002, -.008], [.55, 1.15, .9], L);
add(H, ball(.12), C.skin, [0, .004, 0], [.94, 1.1, .98], L);
const hair = add(H, new T.SphereGeometry(.124, 36, 20, 0, Math.PI * 2, 0, 1.22), C.hair, [0, .014, -.008], [.94, 1.1, .99], L); hair.rotation.x = -.24;
const lids = [];
for (const k of [-1, 1]) {
  add(H, ball(.027), C.white, [k * .041, .014, .098], [1, 1.12, .55], 1.8);
  add(H, ball(.0125), INK, [k * .036, .01, .1115], [1, 1.2, .5], 0);
  const b = add(H, rbox(.058, .017, .02, .008), C.hair, [k * .046, .053, .104], undefined, 0); b.rotation.set(0, k * .34, k * .3); lids.push([b, k]);
}
add(H, ball(.023), C.skin, [0, -.018, .12], [1.05, .95, 1], 2);
const mouth = inkShape(H, [[-.032, -.006, -.006], [-.012, .004, 0], [.012, .004, 0], [.032, -.006, -.006]], [0, -.066, .107], .0042);
const ouch = add(H, ball(.024), INK, [0, -.068, .098], [1, 1, .6], 0); add(ouch, ball(.014), C.red, [0, -.009, .013], [1, .7, 1], 0);
add(H, rbox(.052, .02, .012, .005), C.cream, [-.07, -.034, .084], undefined, 1.6).rotation.set(0, -.65, .35);

const arms = [-1, 1].map(k => ({ k, up: limb(o, .07, .056, C.skin), fo: limb(o, .058, .048, C.skin), g: glove(o, C.red, k, C.cream, 2.8) }));
for (const a of arms) a.g.scale.setScalar(1.2);

/* ---------- Eigene Fäuste ---------- */
const cam = new T.PerspectiveCamera(52, 1.5, .05, 40); scene.add(cam);
const mine = [-1, 1].map(k => { const f = limb(cam, .068, .052, C.mySkin, 3.4), g = glove(cam, C.teal, -k, C.yellow, 3.4); g.scale.setScalar(1.0); return { k, f, g }; });

/* Trefferstern */
const starShape = (n, r, s) => { const sh = new T.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI + .2, q = i % 2 ? r : r * s; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); } return new T.ShapeGeometry(sh); };
const hitFx = new T.Group(); scene.add(hitFx);
[[.215, INK, 0], [.188, C.yellow, .002], [.11, C.cream, .004]].forEach(([r, c, z]) => { const m = new T.Mesh(starShape(9, r, .62), new T.MeshBasicMaterial({ color: c })); m.position.z = z; hitFx.add(m); });

await Promise.race([document.fonts.load('700 40px Fredoka'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
sign('RING 1', '#ffd45e', 1.15, [-4.3, 2.7, -5.34]); sign('CHAMPS', '#ff7fb5', 1.25, [4.3, 2.7, -5.34]);

export { T, V, lerp, C, INK, scene, res, cam, fans, hitFx, starShape, head, lids, mouth, ouch, o as opponent, arms as opponentArms, mine as ownArms };
