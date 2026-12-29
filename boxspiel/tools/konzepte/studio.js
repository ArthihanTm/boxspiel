// Studio für Konzeptinseln: gleiche Zeichenwerkzeuge wie im Spiel, aber eigenes Gelände.
import { T, C, mood, outdoor, goOutside, AIR, SHADE, NOISE, res } from '/js/art.js';
import { Batch, Pen } from '/js/royale/pen.js';
import { vn } from '/js/royale/light.js';
import { drawHouse, signBoards } from '/js/royale/houses.js';
import { DRAW } from '/js/royale/things.js';
import { skyDome, SUN } from '/js/royale/ground.js';
import { distant } from '/js/brawl/distant.js';

export const WATER = 2, TAU = Math.PI * 2, Q = Math.PI / 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967295; };
export function noise(x, z) { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1; }
export const capsule = (x, z, ax, az, bx, bz, r0, r1 = r0) => { const ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)); return mix(r0, r1, t) - Math.hypot(x - ax - ex * t, z - az - ez * t); };
export const ellipse = (x, z, cx, cz, rx, rz, rot = 0) => { const c = Math.cos(rot), s = Math.sin(rot), u = (x - cx) * c - (z - cz) * s, v = (x - cx) * s + (z - cz) * c, k = Math.hypot(u / rx, v / rz), l = Math.hypot(u / (rx * rx), v / (rz * rz)); return l < 1e-9 ? Math.min(rx, rz) : Math.max(-400, Math.min(Math.min(rx, rz), k * (1 - k) / l)); };
export const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
export const pathGap = (pts, x, z) => { let d = Infinity; for (let i = 1; i < pts.length; i++) d = Math.min(d, -capsule(x, z, ...pts[i - 1], ...pts[i], 0)); return d; };
export const curve = (pts, step = 4) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p = [pts[Math.max(0, i - 1)], pts[i], pts[i + 1], pts[Math.min(pts.length - 1, i + 2)]], n = Math.max(1, Math.round(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / step)); for (let k = 0; k < n; k++) { const t = k / n; out.push([0, 1].map(c => .5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t * t * t))); } } out.push(pts.at(-1)); return out; };
export const hex = c => [c >> 16 & 255, c >> 8 & 255, c & 255];

const board = tex => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uMap: { value: tex }, uTint: mood.tint, uHaze: mood.haze, uAir: mood.air, uNight: outdoor.uNight }, vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
  fragmentShader: `uniform sampler2D uMap; uniform vec3 uTint; uniform float uNight; varying vec2 vUv; varying float vD; ${AIR} void main(){ vec4 c=texture2D(uMap,vUv); if(c.a<.02) discard; gl_FragColor=vec4(hazy(c.rgb/max(c.a,.01)*mix(uTint,vec3(1.),uNight*.7),vD),c.a); }` });

export function makeIsland(k, renderer) {
  const SIZE = k.size ?? 640, HALF = SIZE / 2, N = k.cells ?? 256, CELL = SIZE / N, heights = new Float32Array((N + 1) ** 2);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) heights[j * (N + 1) + i] = k.height(i * CELL - HALF, j * CELL - HALF);
  const heightAt = (x, z) => { const u = clamp((x + HALF) / CELL, 0, N - 1e-6), v = clamp((z + HALF) / CELL, 0, N - 1e-6), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * (N + 1) + i; return mix(mix(heights[q], heights[q + 1], a), mix(heights[q + N + 1], heights[q + N + 2], a), b); };
  const flatten = (x, z, w, d, rot, y, soft = 7) => { const c = Math.cos(rot), s = Math.sin(rot); for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const dx = i * CELL - HALF - x, dz = j * CELL - HALF - z; if (dx * dx + dz * dz > (w + d + soft + 9) ** 2) continue; const u = Math.max(0, Math.abs(dx * c - dz * s) - w / 2 - 2), v = Math.max(0, Math.abs(dx * s + dz * c) - d / 2 - 2), q = j * (N + 1) + i; heights[q] = mix(y, heights[q], smooth(0, soft, Math.hypot(u, v))); } };
  const batch = new Batch(), glow = new Batch(), pen = new Pen(batch), signs = [], homes = [];
  const at = (x, z, rot = 0, y = null, s = 1) => pen.at(x, y ?? heightAt(x, z), z, rot, s);
  // Haus wie in map-data.js, nur ohne Möbel und Zufall
  function house(o) {
    const b = { rot: 0, floors: 1, roof: 'gable', doors: [0, 2], wide: [], stock: 3.4, style: 'suburb', tone: 0, top: 0, ...o }, { x, z, rot, w, d, stock: H } = b, y = b.y ?? heightAt(x, z); if (b.ground !== false) flatten(x, z, w + 1.5, d + 1.5, rot, y);
    b.y = y; b.base = y + .12; b.walls = []; b.slabs = [{ x: 0, z: 0, w, d, top: b.base, thick: .7 }];
    for (let f = 0; f < b.floors; f++) { b.slabs.push({ x: 0, z: 0, w: w + (b.roof === 'gable' ? .6 : 0), d: d + (b.roof === 'gable' ? .6 : 0), top: b.base + (f + 1) * H, thick: .22 });
      for (let s = 0; s < 4; s++) { const front = s % 2 === 0, L = front ? w : d - .6, n = Math.max(1, Math.floor((L - 1) / 3.1)), gap = L / n, opens = []; if (!f && b.wide.includes(s)) opens.push({ a: 0, w: Math.min(4.4, L - 2), low: 0, high: Math.min(H - .45, 3.6), type: 'gate' }); else if (!f && b.doors.includes(s)) opens.push({ a: 0, w: 1.8, low: 0, high: 2.7, type: 'door' });
        for (let i = 0; i < n; i++) { const a = (i + .5) * gap - L / 2; if (opens.some(p => Math.abs(p.a - a) < (p.w + 1.7) / 2 + .35)) continue; opens.push({ a, w: 1.6, low: .8, high: 2.95, type: 'window' }); } opens.sort((p, q) => p.a - q.a); b.walls.push({ k: f, s, L, opens }); } }
    b.pitch = b.pitch ?? Math.min(4.2, w * .27); homes.push(b); return b;
  }
  const lab = { k, SIZE, HALF, heightAt, flatten, at, pen, house, prop: (kind, x, z, o = {}) => { const p = { kind, tone: o.tone ?? Math.floor(Math.abs(x * 3 + z * 7)) % 5, w: 1, d: 1, h: 1, ...o }; DRAW[kind](pen.at(x, o.y ?? heightAt(x, z), z, o.rot ?? 0, o.s ?? 1), p); }, signs, beams: [], fighters: [], glow: new Pen(glow) };
  k.build(lab);
  for (const b of homes) { const p = new Pen(batch).at(b.x, 0, b.z, b.rot); drawHouse(p, p, b, signs); }
  const group = new T.Group(), parts = batch.build(); if (parts) group.add(parts.fill, parts.ink); parts.ink.renderOrder = 1;
  const plates = signBoards(signs, board); plates.mesh.renderOrder = 2; group.add(plates.mesh);
  // Farbkarte
  const M = k.texture ?? 4096, canvas = document.createElement('canvas'), n = 1024, small = document.createElement('canvas'), sg = small.getContext('2d'); small.width = small.height = n; canvas.width = canvas.height = M; const g = canvas.getContext('2d'), img = sg.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) / n * SIZE - HALF, z = (j + .5) / n * SIZE - HALF, c = hex(k.color(x, z, heightAt(x, z))); img.data.set([...c, 255], (j * n + i) * 4); }
  sg.putImageData(img, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, M, M);
  // Kanten der Farbfelder neu und scharf: k.regions zeichnet Pfade in Metern
  g.setTransform(M / SIZE, 0, 0, M / SIZE, M / 2, M / 2); g.lineCap = g.lineJoin = 'round'; k.paint?.(g, lab); g.resetTransform();
  const tex = new T.CanvasTexture(canvas); tex.colorSpace = T.NoColorSpace; tex.flipY = false; tex.anisotropy = 8;
  const count = (N + 1) ** 2, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), index = [], deep = new Float32Array(count);
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = j * (N + 1) + i, h = (a, b) => heights[clamp(b, 0, N) * (N + 1) + clamp(a, 0, N)], a = h(i - 1, j) - h(i + 1, j), b = h(i, j - 1) - h(i, j + 1), l = Math.hypot(a, 2 * CELL, b); pos.set([i * CELL - HALF, heights[q], j * CELL - HALF], q * 3); nor.set([a / l, 2 * CELL / l, b / l], q * 3); deep[q] = WATER - heights[q]; if (i < N && j < N) index.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
  const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(pos, 3)); lg.setAttribute('normal', new T.BufferAttribute(nor, 3)); lg.setIndex(index);
  const cliff = new T.Color(k.cliff ?? 0x9d8fb0).convertLinearToSRGB();
  const land = new T.Mesh(lg, new T.ShaderMaterial({ uniforms: { uMap: { value: tex }, uCliff: { value: new T.Vector3(cliff.r, cliff.g, cliff.b) }, uSunW: { value: SUN }, uTint: mood.tint, uHaze: mood.haze, uAir: mood.air, ...outdoor }, vertexShader: 'varying vec3 vW,vN; varying float vD; void main(){ vW=position; vN=normal; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform sampler2D uMap; uniform vec3 uSunW,uTint,uCliff; ${AIR} ${SHADE} varying vec3 vW,vN; varying float vD; float cut(float v,float e){ float w=max(fwidth(v),.004); return smoothstep(e-w,e+w,v); }
    void main(){ vec2 p=vW.xz; vec3 n=normalize(vN); float n1=vn(p*.085),n2=vn(p*.42+7.),n3=vn(p*1.9); vec3 c=texture2D(uMap,p/${SIZE.toFixed(1)}+.5).rgb; float near=1.-smoothstep(60.,200.,vD);
      c*=1.-.08*cut(n1*.65+n2*.35,.56); c=mix(c,c*1.1+.03,cut(n3*.7+n2*.3,.72)*near);
      float rock=cut(-n.y+(n2-.5)*.05,-${(k.steep ?? .8).toFixed(2)}); vec3 stone=uCliff*(1.-.13*cut(sin(vW.y*1.9+n1*5.),.1)-.09*cut(sin(vW.y*4.3+n2*4.),.55)); c=mix(c,stone,rock);
      c=mix(c,c*vec3(.80,.76,.80),1.-cut(vW.y+n2*.25,2.5));
      float l=dot(n,uSunW), lit=cut(l,.40), low=cut(l,.2); vec3 shade=c*vec3(.66,.60,.84)+vec3(.02,.01,.06); vec2 sh=shaded(vW,n,vD); c=mix(mix(shade*.82,shade,low),c,lit*(1.-sh.x)); c+=vec3(.05,.05,.02)*cut(l,.9)*(1.-sh.x);
      c*=uTint; gl_FragColor=vec4(hazy(c,vD),1.); }` })); land.renderOrder = 2; group.add(land);
  // Meer
  const wg = new T.BufferGeometry(), wp = [], wd = [], wi = []; for (let q = 0; q < count; q++) { wp.push(pos[q * 3], WATER, pos[q * 3 + 2]); wd.push(deep[q]); } for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * (N + 1) + i; if (Math.max(deep[q], deep[q + 1], deep[q + N + 1], deep[q + N + 2]) > -.2) wi.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
  const r0 = wp.length / 3, F = 3000; for (const [x, z] of [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF], [-F, -F], [F, -F], [F, F], [-F, F]]) { wp.push(x, WATER, z); wd.push(5); } for (let i = 0; i < 4; i++) { const a = r0 + i, b = r0 + (i + 1) % 4, c = a + 4, d = r0 + 4 + (i + 1) % 4; wi.push(a, b, c, b, d, c); }
  wg.setAttribute('position', new T.Float32BufferAttribute(wp, 3)); wg.setAttribute('deep', new T.Float32BufferAttribute(wd, 1)); wg.setIndex(wi); const wet = (k.sea ?? [[.45, .93, .90], [.23, .72, .91], [.17, .56, .86]]).map(c => `vec3(${c.map(v => v.toFixed(3)).join()})`);
  const sea = new T.Mesh(wg, new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: { value: 3 }, uTint: mood.tint, uHaze: mood.haze, uAir: mood.air, uNoise: outdoor.uNoise }, vertexShader: 'attribute float deep; varying float vDeep,vD; varying vec2 vP; void main(){ vDeep=deep; vP=position.xz; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float uTime,uHaze; uniform vec3 uTint,uAir; ${NOISE} varying float vDeep,vD; varying vec2 vP; float cut(float v,float e){ float w=max(fwidth(v),.004); return smoothstep(e-w,e+w,v); }
    void main(){ float a=vn(vP*.16+uTime*.12),b=vn(vP*.42-uTime*.2),near=1.-smoothstep(60.,420.,vD); vec3 c=mix(${wet[0]},${wet[1]},cut(vDeep+(a-.5)*.4,1.1)); c=mix(c,${wet[2]},cut(vDeep+(a-.5)*.8,3.1)); float line=1.-smoothstep(.02,.05,abs(a*.6+b*.4-.5)); c=mix(c,vec3(.80,.98,1.),line*near*.5);
      float edge=vDeep+(b-.5)*.18; if(edge<.03) discard; c=mix(c,vec3(.95,1.,1.),1.-cut(edge,.22)); c*=uTint; c=mix(c,uAir,uHaze*smoothstep(80.,900.,vD)); gl_FragColor=vec4(mix(c,uAir,smoothstep(700.,1800.,vD)),1.); }` })); sea.renderOrder = 3; group.add(sea);
  for (const [x, y, z, tx, ty, tz, r, c, o] of k.flat ? [] : lab.beams) { const a = new T.Vector3(x, y, z), b = new T.Vector3(tx, ty, tz), l = a.distanceTo(b), g = new T.CylinderGeometry(r, 1.2, l, 28, 1, true); g.translate(0, l / 2, 0); const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uC: { value: new T.Vector3(...c) }, uL: { value: l }, uO: { value: o } }, vertexShader: 'varying float v; uniform float uL; void main(){ v=position.y/uL; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 uC; uniform float uO; varying float v; void main(){ gl_FragColor=vec4(uC*uO*(1.-v)*(1.-v*.4),1.); }' })); m.position.copy(a); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()); m.renderOrder = 6; m.userData.noShadow = true; group.add(m); }
  // Kleine Kämpfer als Maßstab
  lab.fighters.forEach(([x, z, skin, weapon, yaw, y], i) => { const d = distant(group); d.update({ id: i, skin, weapon, x, z, y: y ?? heightAt(x, z), yaw, vx: 2, vy: 0, vz: 1, hp: 200, max: 200, lost: 0, alive: true, air: false, act: null, team: i }, .1, null, new T.Vector3(), new T.Vector3()); });
  return { group, land, sea, parts, heightAt, SIZE, triangles: parts.fill.geometry.index.count / 3 };
}

// Ein Schattenbild über die ganze Szene, damit auch die Ferne Schatten hat
export function shadows(renderer, scene, center, half = 200, size = 8192) {
  const dir = new T.Vector3(-.48, 1, .44).normalize(), cam = new T.OrthographicCamera(-half, half, half, -half, 1, 900), t = new T.WebGLRenderTarget(size, size), d = t.depthTexture = new T.DepthTexture(size, size, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter;
  const e = new T.WebGLRenderTarget(4, 4), d2 = e.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType); d2.compareFunction = T.LessEqualCompare;
  cam.up.set(0, 0, 1); cam.position.copy(center).addScaledVector(dir, 450); cam.lookAt(center); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const depth = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' }), hide = []; scene.traverse(o => { if (o.userData.noShadow) { hide.push(o); o.visible = false; } });
  renderer.setRenderTarget(e); renderer.clear(); renderer.setRenderTarget(t); renderer.clear(); scene.overrideMaterial = depth; renderer.render(scene, cam); scene.overrideMaterial = null; renderer.setRenderTarget(null); hide.forEach(o => { o.visible = true; });
  outdoor.uStill.value = t.depthTexture; outdoor.uMoving.value = e.depthTexture; outdoor.uShade.value.set(1, 5000, 6000); outdoor.uShadeMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
}
// Himmel und Farbstimmung wie in LOOK
export const MOODS = { day: { tint: [1, 1, 1], air: [.73, .9, 1], top: [.22, .52, .95], mid: [.4, .74, 1], haze: .55, night: 0 }, sunset: { tint: [1.05, .86, .78], air: [1, .74, .58], top: [.42, .32, .72], mid: [.98, .58, .5], haze: .6, night: 0 }, night: { tint: [.5, .52, .86], air: [.25, .26, .55], top: [.07, .08, .26], mid: [.17, .2, .5], haze: .6, night: 1 }, stage: { tint: [.94, .80, 1.0], air: [.86, .48, .70], top: [.15, .07, .36], mid: [.46, .20, .58], haze: .6, night: 1 } };
export { T, C, Pen, Batch, mood, outdoor, goOutside, res, skyDome, vn };
