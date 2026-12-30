// Prime Cut im Bild. Rohbau: alles steht an den Stellen aus data.js, hier wird nur gezeichnet.
import { T, C, mood, outdoor, AIR } from '../art.js';
import { casts, STILL, MOVING } from './light.js';
import { SIZE, HALF, WATER, heightAt } from './prime-land.js';
import { MAP, VIEW } from './prime-data.js';
import { Batch, Pen } from './pen.js';
import { water } from './ground.js';
import { terrain, minimap } from './prime-ground.js';
import { drawHouse, signBoards } from './houses.js';
import { DRAW, SMALL } from './things.js';
import { chestModel } from './chest.js';

const COUNT = 12, AREA = SIZE / COUNT; // Gebiete, die einzeln ein- und ausgeblendet werden
const INK = 130, NEAR = 72, LINES = [86, INK], FINE = [32, 50], Q = Math.PI / 2, TAU = Math.PI * 2;
const STEEL = 0xc3cdeb, DARK = 0x8a97c4, BONE = 0xfff0d2, GOLD = 0xffc845, WOOD = 0xb67f4c, PLUM = 0x2a1157;
// Wahrzeichen behalten ihre Kontur auf jede Entfernung, daran erkennt man, wo man ist
const LANDMARK = new Set(['heart', 'chain', 'cleaver', 'eye', 'molar', 'toadstool', 'crane', 'hairball']);

// Formen des Rohbaus. Jede Zeichnung steht am Boden, vorn ist +z, und ist so groß wie ihr Körper in den Regeln.
const FORMS = {
  stool(p) { p.cyl(STEEL, 0, .4, 0, .4, .8, 1.6); }, // Zellenklo
  block(p, o) { p.slab(o.c, 0, 0, o.w, o.d, -.8, o.h, 2.2); },
  drum(p, o) { p.cyl(o.c, 0, o.h / 2 - .4, 0, o.w, o.h + .8, 2.2, { n: 14 }); },
  mound(p, o) { p.cyl(o.c, 0, o.h * .22 - .4, 0, o.w, o.h * .44 + .8, 0, { n: 16 }).orb(o.c, 0, o.h * .44, 0, o.w, o.h * .58, o.w, 2.2); },
  coal(p, o) { p.gem(0x4a3340, 0, o.h * .4, 0, o.w * 1.06, o.h * .66, o.w * 1.06, 2.2, o.rot).lit(2.2).gem(0xff7a2e, o.w * .2, o.h * .2, o.w * .2, o.w * .95, o.h * .4, o.w * .95, 0, o.rot + .6); },
  deck(p, o) { p.crisp().slab(o.c, 0, 0, o.w, o.d, 0, o.h, 1.8); if (o.mat === 'wood') { const n = Math.round(o.d / 1.2); for (let i = 1; i < n; i++) p.box(PLUM, 0, o.h + .005, (i / n - .5) * o.d, o.w, .02, .05); } },
  slope(p, o) { const w = o.w / 2, d = o.d / 2, h = o.h; p.faces(o.c, [[[-w, 0, -d], [-w, h, d], [w, h, d], [w, 0, -d]], [[-w, 0, -d], [w, 0, -d], [w, h - .4, d], [-w, h - .4, d]], [[-w, 0, -d], [-w, h - .4, d], [-w, h, d]], [[w, 0, -d], [w, h, d], [w, h - .4, d]], [[w, h - .4, d], [w, h, d], [-w, h, d], [-w, h - .4, d]]], 2); const n = Math.round(o.d / 1.4); for (let i = 1; i < n; i++) p.box(PLUM, 0, h * i / n + .02, -d + o.d * i / n, o.w - .2, .03, .06); },
  rail(p, o) { p.box(o.c, 0, .62, 0, o.w, 1.24, .14, 1.6).box(PLUM, 0, .66, 0, o.w - .1, .04, .15).box(o.c, 0, 1.24, 0, o.w, .12, .24, 1.4); },
  rope(p, o) { p.cyl(o.c, 0, o.h / 2, 0, .075, o.w, 1.4, { rz: Q, n: 6 }); },
  heart(p, o) { const m = 0xe02447; p.cyl(0xb81c3c, 0, 2, 0, 6, 6, 3, { n: 18, top: .9 }).at(0, 7.5, 0).cone(m, 0, 0, 0, 1, 1, 0, 4); for (const s of [-1, 1]) p.orb(m, s * 5.2, 13, 0, 7.8, 8.6, 7.8, 3.4).orb(0xff8fa0, s * 5.6 - 1.4, 17, 4.6, 1.5, 2, 1.1); p.orb(m, 0, 8.6, 0, 8.2, 6.6, 7.6, 3).cyl(0x4f8fe0, -2.6, 22, 0, 1.6, 5, 2.6, { rz: .35 }).cyl(0xff6a7a, 2.8, 22.4, 0, 2, 5.5, 2.6, { rz: -.3 }); },
  chain(p, o) { for (let i = 0; i < 26; i++) p.ring(i % 2 ? STEEL : DARK, 0, 54 + i * 3.1, 0, 1.6, .42, 2.4, 0, i % 2 ? Q : 0); },
  cleaver(p, o) { p.box(STEEL, 0, 3.6, 0, 9, 7, .7, 3).box(0xf4f7ff, 0, .5, 0, 9, 1.2, .74, 0).cyl(PLUM, 3.6, 6, 0, .6, .8, 0, { rx: Q }).box(0x8f5c38, -6.4, 6.4, 0, 6, 1.4, 1, 2.6); },
  eye(p, o) { p.orb(0xfffaff, 0, 1, 0, 7.4, 4, 7.4, 3).orb(0x3fb8b0, 1, 3.2, 2.6, 3.6, 2.1, 3.6, 2).orb(PLUM, 1.3, 4, 3.4, 1.9, 1.5, 1.9).orb(0xffffff, 0, 5.2, 3.6, .6, .5, .6); },
  molar(p, o) { p.slab(0xfffdf2, 0, 0, o.w, o.d, -1, o.h * .84, 3); for (const a of [-1, 1]) for (const b of [-1, 1]) p.orb(0xfffdf2, a * o.w * .24, o.h * .82, b * o.d * .23, o.w * .27, o.h * .18, o.d * .28, 2.4); p.box(0xffe08a, 0, .6, 0, o.w + .06, 1.6, o.d + .06, 0); },
  sausage(p, o) { p.cyl(0xd9703f, 0, o.h / 2 - .1, 0, o.h / 2, o.w - o.h * .8, 2.4, { rz: Q, n: 14, rd: o.d / 2 }); for (const s of [-1, 1]) p.orb(0xc85f34, s * (o.w / 2 - o.h * .42), o.h / 2 - .1, 0, o.h * .46, o.h / 2, o.d / 2, 2.2); p.box(0xffc845, 0, o.h - .05, 0, o.w * .7, .14, .3); },
  toadstool(p, o) { p.cyl(0xfff0d2, 0, o.h / 2 - 1, 0, 1.1, o.h, 2.4, { n: 12, top: .8 }).orb(o.c, 0, o.h - 2, 0, o.d, 3, o.d, 3); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.orb(0xfffaff, Math.cos(a) * o.d * .6, o.h - .1, Math.sin(a) * o.d * .6, .9, .45, .9); } },
  hairball(p, o) { p.orb(0x7a3a2a, 0, 3, 0, 3.6, 4.4, 3.6, 3); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; p.cone(0x8f4a34, Math.cos(a) * 2, 5.6, Math.sin(a) * 2, 1, 3.6, 2, 6); } },
  geyser(p, o) { p.cyl(0xe0708a, 0, .35, 0, o.w, 1, 2, { n: 14 }).lit(1).cyl(0xbdf6ff, 0, .86, 0, o.w * .75, .05, 0).orb(0xe9fdff, 0, 1.6, 0, .7, 1.4, .7, 0).orb(0xe9fdff, .4, 3, .2, .5, .8, .5); },
  pool(p, o) { p.lit(.6).cyl(0x7fe3ee, 0, .12, 0, o.w, .1, 0, { n: 24 }); },
  track(p, o) { for (const s of [-1, 1]) p.box(DARK, 0, .1, s * .85, o.w, .14, .16); for (let i = 0; i < o.w / 2; i++) p.box(0x7a4a2e, -o.w / 2 + i * 2 + 1, .03, 0, .5, .1, 2.6); },
};
// Rohr entlang einer Kurve mit wechselnder Dicke
function pipe(path, r, n) {
  const pos = [], index = [], up = new T.Vector3(), P = path.map(p => new T.Vector3(...p)), a = new T.Vector3(), b = new T.Vector3(), t = new T.Vector3();
  P.forEach((p, i) => { t.copy(P[Math.min(P.length - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); if (!i) { up.set(Math.abs(t.y) > .9 ? 1 : 0, Math.abs(t.y) > .9 ? 0 : 1, 0); a.crossVectors(up, t).normalize(); } else a.addScaledVector(t, -a.dot(t)).normalize(); b.crossVectors(t, a); for (let k = 0; k < n; k++) { const w = k / n * TAU; pos.push(p.x + (a.x * Math.cos(w) + b.x * Math.sin(w)) * r[i], p.y + (a.y * Math.cos(w) + b.y * Math.sin(w)) * r[i], p.z + (a.z * Math.cos(w) + b.z * Math.sin(w)) * r[i]); if (i) { const o = (i - 1) * n, k1 = (k + 1) % n; index.push(o + k, o + k1, o + n + k, o + k1, o + n + k1, o + n + k); } } });
  for (const [i, s] of [[0, 1], [P.length - 1, 0]]) { const c = pos.length / 3; pos.push(P[i].x, P[i].y, P[i].z); for (let k = 0; k < n; k++) index.push(...(s ? [c, i * n + (k + 1) % n, i * n + k] : [c, i * n + k, i * n + (k + 1) % n])); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

const board = tex => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uMap: { value: tex }, uTint: mood.tint, uDim: mood.dim, uHaze: mood.haze, uAir: mood.air, uNight: outdoor.uNight },
  vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint; uniform float uDim,uNight; varying vec2 vUv; varying float vD; ${AIR} void main(){ vec4 c=texture2D(uMap,vUv); if(c.a<.02) discard; gl_FragColor=vec4(hazy(c.rgb/max(c.a,.01)*mix(uTint,vec3(1.),uNight*.7)*(1.-uDim*.97*smoothstep(5.,13.,vD)),vD),c.a); }` });

export function buildMap({ quality = 'high' } = {}) {
  const group = new T.Group(); group.name = MAP.name; const land = terrain(quality), sea = water(); group.add(land.mesh, sea.mesh);
  const areas = Array.from({ length: COUNT * COUNT }, (_, i) => ({ x: (i % COUNT + .5) * AREA - HALF, z: (Math.floor(i / COUNT) + .5) * AREA - HALF, main: new Batch(), near: new Batch(), tall: new Batch() }));
  const cap = v => Math.max(0, Math.min(COUNT - 1, Math.floor((v + HALF) / AREA))), area = (x, z) => areas[cap(z) * COUNT + cap(x)], pen = (x, y, z, rot = 0, kind = 'main') => new Pen(area(x, z)[kind]).at(x, y, z, rot);
  const signs = []; for (const b of VIEW.buildings) drawHouse(pen(b.x, 0, b.z, b.rot, b.top ? 'tall' : 'main'), pen(b.x, 0, b.z, b.rot, 'near'), b, signs);
  // Was im Haus steht, bekommt nachts das Licht des Zimmers
  const indoors = o => VIEW.buildings.some(b => { const x = o.x - b.x, z = o.z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); return Math.abs(x * c - z * s) < b.w / 2 - .2 && Math.abs(x * s + z * c) < b.d / 2 - .2 && o.y < b.base + b.floors * b.stock - .5; });
  for (const o of VIEW.props) { const draw = FORMS[o.kind] ?? DRAW[o.kind], room = indoors(o); if (!draw) { console.warn('Ohne Bild: ' + o.kind); continue; } draw(pen(o.x, o.y, o.z, o.rot, SMALL.has(o.kind) || room || o.kind === 'rope' ? 'near' : LANDMARK.has(o.kind) ? 'tall' : 'main').lit(room ? .85 : 0), o); }
  for (const t of VIEW.tubes) { const [x, , z] = t.path[Math.floor(t.path.length / 2)], big = Math.max(...t.r); pen(0, 0, 0).into(area(x, z).tall).lit(t.glow).form(pipe(t.path, t.r, big > 4 ? 14 : 10), t.c, 0, 0, 0, 0, t.line); }
  const plates = signBoards(signs, board); plates.mesh.renderOrder = 1; group.add(plates.mesh);
  for (const a of areas) {
    a.solid = a.main.build(LINES); a.extra = a.near.build(FINE, true); a.mark = a.tall.build(); a.main = a.near = a.tall = null; a.lines = [];
    for (const p of [a.solid, a.extra, a.mark]) if (p) { group.add(casts(p.fill, STILL)); if (p.ink) { p.ink.renderOrder = 1; group.add(p.ink); if (p !== a.mark) a.lines.push({ mesh: p.ink, close: p === a.extra }); } }
  }
  // Von vorn nach hinten: Dinge, Konturen, Boden, Wasser, Himmel. So malt die Grafikkarte kaum etwas doppelt.
  land.mesh.renderOrder = 2; sea.mesh.renderOrder = 3; group.traverse(o => { if (o.isMesh) o.matrixAutoUpdate = false; });
  return {
    group, chestModel,
    // eye: Kamera. Weit weg fallen erst Kleinkram, dann Konturen weg.
    update(dt, time, eye, fighters = []) {
      land.material.uniforms.uTime.value = sea.material.uniforms.uTime.value = time; if (!eye) return;
      const wet = sea.material.uniforms.uWet.value; let n = 0; // Wer steht im Wasser?
      for (const f of fighters) if (n < wet.length && f.alive && f.y < WATER && Math.hypot(f.x - eye.x, f.z - eye.z) < 60 && heightAt(f.x, f.z) < WATER - .08) wet[n++].set(f.x, f.z, .35 + .6 * Math.min(1, Math.hypot(f.vx ?? 0, f.vz ?? 0) / 4), f.id ?? 0);
      for (; n < wet.length; n++) wet[n].z = 0;
      for (const a of areas) {
        const dx = Math.max(0, Math.abs(eye.x - a.x) - AREA / 2), dz = Math.max(0, Math.abs(eye.z - a.z) - AREA / 2), d = Math.hypot(dx, dz, Math.max(0, eye.y - 30));
        if (a.extra) a.extra.fill.visible = d < NEAR; for (const l of a.lines) l.mesh.visible = d < (l.close ? FINE[1] : INK);
      }
    },
    minimap,
    dispose() { group.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); for (const m of [land, sea]) m.material.dispose(); land.tex.dispose(); land.foot.dispose(); plates.tex.dispose(); plates.mesh.material.dispose(); },
  };
}
