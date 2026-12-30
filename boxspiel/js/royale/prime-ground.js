// Boden und Minimap von Prime Cut: eine gemalte Karte wie eine Schneidetafel. Wasser und Himmel kommen aus ../ground.js.
import { T, mood, AIR, NOISE, SHADE, outdoor, canvasTex } from '../art.js';
import { SIZE, HALF, CELL, N, WATER, CUTS, ROADS, BUCKLE, HEART, bounds, body, beach, heights, heightAt, normalAt, noise, outline } from './prime-land.js';
import { MAP, VIEW } from './prime-data.js';
import { SUN, mask, footing } from './ground.js';

const TAU = Math.PI * 2, INK = '#2a1157', PAPER = '#fff6e3';
// Farbe je Teilstück: Grund und ein zweiter Ton für Flecken oder Streifen
export const TONE = { glove: ['#d9364b', '#c42a40'], wraps: ['#f1e3ca', '#e2cfae'], cast: ['#eef0f7', '#d9dfec'], mould: ['#8fc498', '#74ab84'], grill: ['#7d4e48', '#63393a'], spa: ['#ffb6c2', '#f79db0'], head: ['#ff9fab', '#f08a9b'], chuck: ['#ffb964', '#f2a24c'], brisket: ['#ee7a93', '#dd6480'], fat: ['#fdf3dc', '#f0e0bf'], ribs: ['#e2707a', '#cd5a68'], belt: ['#ffcf5c', '#f0b83e'], rump: ['#adc0de', '#97add0'], shorts: ['#5c8ee8', '#fdf8ee'] };
const PATH = { steel: '#b9c2dc', plaster: '#c9d3e6', coal: '#a37468', snow: '#cfe0f2' };
const trace = (g, pts, close) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); if (close) g.closePath(); };
let inner = null; // Linie zwischen Strand und Fleisch

export function paint(g, size, map = false) {
  const k = size / SIZE; inner ??= outline((x, z) => body(x, z) - 5 - noise(x * .08, z * .08) * 2, 3); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ffe6b0'; g.fillRect(0, 0, size, size);
  g.setTransform(k, 0, 0, k, size / 2, size / 2); g.lineJoin = g.lineCap = 'round'; g.save(); trace(g, inner, true); g.clip();
  // Zweite Farbe als Muster: Hosenstreifen, Holzbohlen, Grillspuren, sonst Flecken
  const stripes = (turn, step, wide, c) => { g.save(); g.rotate(turn); g.fillStyle = c; for (let i = -520; i < 520; i += step) g.fillRect(i, -520, wide, 1040); g.restore(); };
  const spots = (seed, n, r, c, [x0, z0, x1, z1]) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = Math.abs(Math.sin(i * 12.99 + seed) * 43758.5) % 1, b = Math.abs(Math.sin(i * 78.23 + seed) * 12543.1) % 1, q = Math.abs(Math.sin(i * 3.7 + seed) * 991) % 1; g.beginPath(); g.ellipse(x0 + a * (x1 - x0), z0 + b * (z1 - z0), r * (.5 + q), r * (.3 + .5 * q), a * 3, 0, TAU); g.fill(); } };
  for (const q of [...CUTS].reverse()) {
    const xs = q.poly.map(p => p[0]), zs = q.poly.map(p => p[1]), area = [Math.max(-310, Math.min(...xs)), Math.max(-150, Math.min(...zs)), Math.min(310, Math.max(...xs)), Math.min(215, Math.max(...zs))], [a, b] = TONE[q.id];
    g.save(); trace(g, q.poly, true); g.clip(); g.fillStyle = a; g.fillRect(-HALF, -HALF, SIZE, SIZE);
    if (q.id === 'shorts') stripes(-.37, 24, 6, b); else if (q.id === 'grill') stripes(.6, 16, 3, b); else if (q.id === 'wraps') stripes(.7, 11, 4, b); else if (q.id === 'rump') { stripes(0, 14, 1, b); } else spots(q.id.length * 7 + q.poly[0][0], Math.round((area[2] - area[0]) * (area[3] - area[1]) / 260), 7, b, area);
    g.restore();
  }
  // Schnittlinien des Metzgers
  g.save(); g.strokeStyle = PAPER; g.lineWidth = map ? 3.4 : 1.5; g.setLineDash(map ? [7, 7] : [3.4, 3.2]); for (const q of CUTS) { trace(g, q.poly, true); g.stroke(); } g.restore();
  g.fillStyle = TONE.belt[0]; g.beginPath(); g.arc(...BUCKLE, 36, 0, TAU); g.fill(); g.strokeStyle = TONE.belt[1]; g.lineWidth = 2; for (const r of [33, 24, 15]) { g.beginPath(); g.arc(...BUCKLE, r, 0, TAU); g.stroke(); }
  g.fillStyle = '#c94a68'; g.beginPath(); g.arc(...HEART, 24, 0, TAU); g.fill(); g.strokeStyle = '#a93655'; g.lineWidth = 1.6; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; g.beginPath(); g.moveTo(HEART[0] + Math.cos(a) * 8, HEART[1] + Math.sin(a) * 8); g.quadraticCurveTo(HEART[0] + Math.cos(a + .3) * 17, HEART[1] + Math.sin(a + .3) * 17, HEART[0] + Math.cos(a) * 24, HEART[1] + Math.sin(a) * 24); g.stroke(); }
  for (const pass of [0, 1]) for (const r of ROADS) { trace(g, r.pts); g.strokeStyle = pass ? PATH[r.kind] ?? '#f3d2a2' : map ? INK : '#00000022'; g.lineWidth = r.w * (map ? 1.15 : 1) + (pass ? 0 : map ? 3 : 1.6); g.stroke(); }
  g.strokeStyle = '#fff6e388'; g.lineWidth = .7; g.setLineDash([2.4, 2.8]); for (const [x, z] of MAP.finals) { g.beginPath(); g.arc(x, z, 9.5, 0, TAU); g.stroke(); } g.setLineDash([]);
  g.restore();
}

export function terrain(quality) {
  const n = (N + 1) ** 2, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), index = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const k = j * (N + 1) + i, x = i * CELL - HALF, z = j * CELL - HALF; pos.set([x, heights[k], z], k * 3); nor.set(normalAt(x, z), k * 3); if (i < N && j < N) index.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } // dieselbe Teilung wie heightAt
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(index);
  const size = quality === 'low' ? 1024 : 2048, tex = canvasTex(size, size, c => paint(c, size)), foot = canvasTex(size, size, c => {
    footing(c, size); const way = document.createElement('canvas'), w = way.getContext('2d'); way.width = way.height = size; mask(w, size); w.setTransform(1, 0, 0, 1, 0, 0); w.globalCompositeOperation = 'multiply'; w.fillStyle = '#00f'; w.fillRect(0, 0, size, size);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#ff0'; c.fillRect(0, 0, size, size); c.globalCompositeOperation = 'lighter'; c.drawImage(way, 0, 0); // blau: Schatten in der Ferne
  });
  for (const t of [tex, foot]) { t.colorSpace = T.NoColorSpace; t.flipY = false; t.anisotropy = 4; }
  const material = new T.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uFoot: { value: foot }, uSunW: { value: SUN }, uTint: mood.tint, uDim: mood.dim, uHaze: mood.haze, uAir: mood.air, uTime: { value: 0 }, ...outdoor },
    vertexShader: 'varying vec3 vW,vN; varying float vD; void main(){ vW=position; vN=normal; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform sampler2D uMap,uFoot; uniform vec3 uSunW,uTint; uniform float uDim,uTime; ${AIR} ${SHADE}
      varying vec3 vW,vN; varying float vD;
      float cut(float v,float e){ float w=max(fwidth(v),.004); return smoothstep(e-w,e+w,v); }
      void main(){
        vec2 p=vW.xz, uv=p/${SIZE.toFixed(1)}+.5; vec3 n=normalize(vN); float n1=vn(p*.085),n2=vn(p*.42+7.),n3=vn(p*1.9),near=1.-smoothstep(35.,90.,vD);
        vec3 c=texture2D(uMap,uv+(vec2(n2,n3)-.5)*.0012).rgb; c*=1.-.06*cut(n1*.65+n2*.35,.56); c=mix(c,vec3(1.),.22*cut(n3*.7+n2*.3,.72)*near);
        c=mix(c,c*vec3(.80,.76,.80),(1.-cut(vW.y+n2*.25,2.5))); // nasser Sand
        // Steile Hänge: Schnittfläche mit Fettstreifen
        float rock=cut(-n.y+(n2-.5)*.05,-.875); vec3 stone=mix(c*vec3(.72,.55,.62),vec3(1.,.90,.84),.55*cut(sin(vW.y*2.1+n1*5.),.45)); c=mix(c,stone,rock);
        float l=dot(n,uSunW), lit=cut(l,.43), low=cut(l,.2); vec3 shade=c*vec3(.66,.63,.84)+vec3(.02,.01,.06), foot=texture2D(uFoot,uv).rgb; vec2 sh=shaded(vW,n,vD);
        float dusk=mix(cut(foot.b,.5),sh.x,sh.y); c*=1.-.34*smoothstep(0.,1.,foot.r); c=mix(mix(shade*.82,shade,low),c,lit*(1.-dusk)); c+=vec3(.05,.05,.02)*cut(l,.86)*(1.-dusk);
        c*=1.-.13*clouds(p); vec3 day=c; c*=uTint*(1.-uDim*.97*smoothstep(5.,13.,vD)); c+=day*vec3(.62,.44,.16)*uNight*(cut(foot.g,.22)*.45+cut(foot.g,.55)*.45);
        gl_FragColor=vec4(hazy(c,vD),1.);
      }` });
  return { mesh: new T.Mesh(g, material), material, tex, foot };
}

// Übersichtskarte im Stil der Schneidetafel. Maßstab wie in client.js.
export function minimap(w, h) {
  const canvas = document.createElement('canvas'), k = Math.min(w, h) / (SIZE * 1.02), g = canvas.getContext('2d'), flat = document.createElement('canvas'), f = flat.getContext('2d'), M = Math.round(SIZE * k); canvas.width = w; canvas.height = h; flat.width = flat.height = M; paint(f, M, true);
  // Hänge als helle und dunkle Seite, flaches Wasser hell
  const n = 400, small = document.createElement('canvas'), s = small.getContext('2d'), img = s.createImageData(n, n); small.width = small.height = n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * SIZE / n - HALF, z = (j + .5) * SIZE / n - HALF, o = (j * n + i) * 4; if (heightAt(x, z) < WATER) { img.data.set([143, 228, 246, 255], o); continue; } const q = normalAt(x, z), lean = q[0] * -.6 + q[2] * .6; img.data.set(lean > .1 ? [255, 255, 255, 34] : lean < -.16 ? [42, 17, 87, 58] : lean < -.07 ? [42, 17, 87, 26] : [0, 0, 0, 0], o); }
  s.putImageData(img, 0, 0);
  g.fillStyle = '#2f9fe0'; g.fillRect(0, 0, w, h); g.setTransform(k, 0, 0, k, w / 2, h / 2); g.lineJoin = g.lineCap = 'round'; g.imageSmoothingQuality = 'high';
  for (const [width, c] of [[26, '#55bdf0'], [14, '#8fe4f6']]) { trace(g, bounds, true); g.lineWidth = width; g.strokeStyle = c; g.stroke(); }
  const line = (pts, width, c) => { trace(g, pts); g.lineWidth = width; g.strokeStyle = c; g.stroke(); };
  g.save(); trace(g, bounds, true); g.clip(); g.drawImage(flat, -HALF, -HALF, SIZE, SIZE); g.drawImage(small, -HALF, -HALF, SIZE, SIZE); g.restore();
  trace(g, inner, true); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  const at = (o, use) => { g.save(); g.translate(o.x, o.z); g.rotate(-(o.rot ?? 0)); use(); g.restore(); }, tile = (o, e, r, c) => { g.beginPath(); g.roundRect(-o.w / 2 - e, -o.d / 2 - e, o.w + 2 * e, o.d + 2 * e, r); g.fillStyle = c; g.fill(); };
  for (const o of VIEW.props) if (['deck', 'slope'].includes(o.kind)) at(o, () => { tile(o, 1, 1, INK); tile(o, 0, .6, '#d9a066'); });
  for (const o of MAP.pads) { g.beginPath(); g.arc(o.x, o.z, 3, 0, TAU); g.fillStyle = '#ff84ad'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); }
  const ROOF = { tower: '#8fa2dc', shop: '#ff9d7a', hut: '#d99a5c', cabin: '#b5713f', factory: '#9a8fc0', warehouse: '#6fa6ea', chalet: '#c07a4c', western: '#e59a5c', hotel: '#ff84ad', neon: '#7d58c9', brick: '#cf6a52' };
  for (const o of VIEW.buildings) at(o, () => { tile(o, 1.3, 2.4, INK); tile(o, 0, 1.4, ROOF[o.style] ?? '#ff7a59'); g.fillStyle = '#ffffff4d'; g.beginPath(); g.roundRect(-o.w / 2 + 1, -o.d / 2 + 1, o.w - 2, o.d * .3, 1); g.fill(); });
  // Knochen, Haken und Hörner von oben
  for (const t of VIEW.tubes) { const pts = t.path.map(p => [p[0], p[2]]), wide = Math.max(...t.r) * 1.7; line(pts, wide + 2.6, INK); line(pts, wide, '#' + t.c.toString(16).padStart(6, '0')); }
  for (const o of VIEW.props) if (o.kind === 'heart') { g.save(); g.translate(o.x, o.z); g.scale(1.5, 1.5); g.beginPath(); g.moveTo(0, 6); g.bezierCurveTo(-11, -2, -6, -9, 0, -4); g.bezierCurveTo(6, -9, 11, -2, 0, 6); g.fillStyle = '#e02447'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = INK; g.stroke(); g.restore(); }
  return canvas;
}
