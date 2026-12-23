// Zeichnet sehr viele kleine Teile direkt in gemeinsame Geometrien. Eine Insel mit tausenden
// Kisten, Balken und Blättern baut sich so ohne Umweg über einzelne Szenenobjekte auf.
import { T, batched } from '../art.js';
import { SCULPTS } from './sculpts.js';

const rgb = new Map(), color = c => { if (!rgb.has(c)) { const k = new T.Color(c).convertLinearToSRGB(); rgb.set(c, [k.r, k.g, k.b]); } return rgb.get(c); };
const shapes = new Map(), shape = (id, make) => { if (!shapes.has(id)) shapes.set(id, prepare(make())); return shapes.get(id); };

// Konturen brauchen an jeder Ecke eine gemeinsame Richtung, sonst reißen sie auf
function prepare(g) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, count = p.length / 3, sum = new Map(), key = i => Math.round(p[i] * 1e3) + '/' + Math.round(p[i + 1] * 1e3) + '/' + Math.round(p[i + 2] * 1e3), edge = new Float32Array(n.length);
  for (let i = 0; i < p.length; i += 3) { const k = key(i), s = sum.get(k) ?? [0, 0, 0]; s[0] += n[i]; s[1] += n[i + 1]; s[2] += n[i + 2]; sum.set(k, s); }
  for (let i = 0; i < p.length; i += 3) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; edge[i] = s[0] / l; edge[i + 1] = s[1] / l; edge[i + 2] = s[2] / l; }
  return { p, n, edge, count, index: g.index ? g.index.array : Uint32Array.from({ length: count }, (_, i) => i) };
}

// Kasten mit runden Kanten: gleich viele Ecken wie ein harter Kasten, aber die Kanten sind abgeschrägt
// und die Normalen laufen weich darüber. r ist die Rundung in Metern, w h d sind die Maße.
function roundBox(w, h, d, r) {
  const q = v => Math.min(.46, Math.round(r / v * 50) / 50), X = .5 - q(w), Y = .5 - q(h), Z = .5 - q(d);
  return shape('round' + [X, Y, Z].map(v => v.toFixed(2)), () => {
    const p = [], n = [], index = [], S = [-1, 1], at = (a, i, j, k) => (i * 4 + j * 2 + k) * 3 + a;
    // Je Ecke drei Punkte, einer auf jeder angrenzenden Seite
    for (const i of S) for (const j of S) for (const k of S) { p.push(i * .5, j * Y, k * Z, i * X, j * .5, k * Z, i * X, j * Y, k * .5); n.push(i, 0, 0, 0, j, 0, 0, 0, k); }
    const face = (list, out) => { // Drehsinn so wählen, dass die Fläche nach außen zeigt
      const v = list.map(e => p.slice(e * 3, e * 3 + 3)), a = v[1].map((x, e) => x - v[0][e]), b = v[2].map((x, e) => x - v[0][e]);
      if ((a[1] * b[2] - a[2] * b[1]) * out[0] + (a[2] * b[0] - a[0] * b[2]) * out[1] + (a[0] * b[1] - a[1] * b[0]) * out[2] < 0) list.reverse();
      for (let e = 2; e < list.length; e++) index.push(list[0], list[e - 1], list[e]);
    };
    for (const s of [0, 1]) for (const [a, f] of [[0, (u, v) => at(0, s, u, v)], [1, (u, v) => at(1, u, s, v)], [2, (u, v) => at(2, u, v, s)]]) { const o = [0, 0, 0]; o[a] = s * 2 - 1; face([f(0, 0), f(1, 0), f(1, 1), f(0, 1)], o); }
    for (const u of [0, 1]) for (const v of [0, 1]) { const U = u * 2 - 1, V = v * 2 - 1; face([at(1, 0, u, v), at(1, 1, u, v), at(2, 1, u, v), at(2, 0, u, v)], [0, U, V]); face([at(0, u, 0, v), at(0, u, 1, v), at(2, u, 1, v), at(2, u, 0, v)], [U, 0, V]); face([at(0, u, v, 0), at(0, u, v, 1), at(1, u, v, 1), at(1, u, v, 0)], [U, V, 0]); }
    for (const i of [0, 1]) for (const j of [0, 1]) for (const k of [0, 1]) face([at(0, i, j, k), at(1, i, j, k), at(2, i, j, k)], [i * 2 - 1, j * 2 - 1, k * 2 - 1]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setIndex(index); return g;
  });
}
// Zylinder mit gerundetem Rand
const roundCyl = (n, k, e, f) => shape(`can${n}/${k}/${e}/${f}`, () => {
  const g = new T.LatheGeometry([[0, -.5], [1 - e * 1.1, -.5], [1 - e * .3, -.5 + f * .3], [1, -.5 + f], [k, .5 - f], [k - e * .3, .5 - f * .3], [k - e * 1.1, .5], [0, .5]].map(([x, y]) => new T.Vector2(Math.max(0, x), y)), n); return g;
});

// Gebogenes, rundliches Blatt: wächst entlang z, steigt erst an und hängt dann durch
const frond = () => shape('frond', () => {
  const p = [], index = [], L = 9, R = 6;
  for (let i = 0; i <= L; i++) {
    const t = i / L, w = .34 * Math.sin(Math.PI * Math.min(1, .1 + t * .88)) ** .75 + .015, y = .5 * Math.sin(t * 2.1) - .95 * t * t * t, lean = Math.atan2(.5 * 2.1 * Math.cos(t * 2.1) - 2.85 * t * t, 1);
    for (let j = 0; j < R; j++) { const a = j / R * Math.PI * 2, h = Math.sin(a) * .055 - Math.abs(Math.cos(a)) * w * .32; p.push(Math.cos(a) * w, y + h * Math.cos(lean), t * (1 - .12 * t) - h * Math.sin(lean)); }
  }
  for (let i = 0; i < L; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R; index.push(a, b, a + R, b, b + R, a + R); }
  for (let j = 1; j < R - 1; j++) index.push(0, j + 1, j, L * R, L * R + j, L * R + j + 1);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
});

// Modelle aus Blender (tools/blender/models.py), einmal ausgepackt
const sculpts = new Map();
function sculpture(name) {
  if (sculpts.has(name)) return sculpts.get(name);
  const [head, low, k, text] = SCULPTS[name], raw = Uint8Array.from(atob(text), c => c.charCodeAt(0)), verts = head.reduce((s, h) => s + h[2], 0), total = head.reduce((s, h) => s + h[3], 0);
  const P = new Uint16Array(raw.buffer, 0, verts * 3), I = new Uint16Array(raw.buffer, verts * 6, total), N = new Int8Array(raw.buffer, verts * 6 + total * 2, verts * 3), out = [];
  let v = 0, i = 0;
  for (const [color, line, count, indices] of head) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(Float32Array.from(P.subarray(v * 3, (v + count) * 3), (x, j) => x * k + low[j % 3]), 3));
    g.setAttribute('normal', new T.BufferAttribute(Float32Array.from(N.subarray(v * 3, (v + count) * 3), x => x / 127), 3)); g.setIndex(new T.BufferAttribute(I.slice(i, i + indices), 1));
    out.push([color, line, prepare(g)]); v += count; i += indices;
  }
  sculpts.set(name, out); return out;
}

export class Batch {
  constructor() { this.parts = []; this.count = 0; this.total = 0; }
  // glow leuchtet nachts: bis 1 von innen beleuchtet, 2 Fensterscheibe, 2.5 Lampe. Mit inner gilt es nur für die Rückseite.
  push(s, m, c, width, inner, glow = 0) { this.parts.push([s, m, c, width, inner, glow]); this.count += s.count; this.total += s.index.length; }
  // Farbfläche und Kontur als zwei Netze. Entfernungen für das Ausblenden wie in batched.
  build(range, fading) {
    if (!this.count) return null;
    const n = this.count, pos = new Float32Array(n * 3), normal = new Float32Array(n * 3), edge = new Float32Array(n * 3), tint = new Float32Array(n * 3), width = new Float32Array(n), shine = new Float32Array(n), index = new Uint32Array(this.total), lines = new Uint32Array(this.total);
    let v = 0, k = 0, used = 0;
    for (const [s, m, c, w, inner, glow] of this.parts) {
      // m: a b c / d e f / g h i als Spalten, dann Verschiebung. Normalen brauchen die Kehrwerte der Skalierung.
      const sx = m[0] * m[0] + m[1] * m[1] + m[2] * m[2] || 1, sy = m[3] * m[3] + m[4] * m[4] + m[5] * m[5] || 1, sz = m[6] * m[6] + m[7] * m[7] + m[8] * m[8] || 1, col = color(c), other = inner === undefined ? null : color(inner);
      for (let i = 0; i < s.count; i++) {
        const j = i * 3, o = (v + i) * 3, x = s.p[j], y = s.p[j + 1], z = s.p[j + 2];
        pos[o] = m[0] * x + m[3] * y + m[6] * z + m[9]; pos[o + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; pos[o + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
        for (const [from, to] of [[s.n, normal], [s.edge, edge]]) {
          const a = from[j] / sx, b = from[j + 1] / sy, e = from[j + 2] / sz, X = m[0] * a + m[3] * b + m[6] * e, Y = m[1] * a + m[4] * b + m[7] * e, Z = m[2] * a + m[5] * b + m[8] * e, l = Math.sqrt(X * X + Y * Y + Z * Z) || 1;
          to[o] = X / l; to[o + 1] = Y / l; to[o + 2] = Z / l;
        }
        const q = other && s.n[j + 2] < -.5 ? other : col; tint[o] = q[0]; tint[o + 1] = q[1]; tint[o + 2] = q[2]; width[v + i] = w; shine[v + i] = other && q === col ? 0 : glow;
      }
      for (let i = 0; i < s.index.length; i++) { index[k++] = v + s.index[i]; if (w) lines[used++] = v + s.index[i]; }
      v += s.count;
    }
    const geo = (nrm, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', at); g.setAttribute('normal', new T.BufferAttribute(nrm, 3)); g.setIndex(new T.BufferAttribute(idx, 1)); return g; };
    const at = new T.BufferAttribute(pos, 3), fill = geo(normal, index); fill.setAttribute('tint', new T.BufferAttribute(tint, 3)); if (shine.some(Boolean)) fill.setAttribute('glow', new T.BufferAttribute(shine, 1));
    const out = { fill: new T.Mesh(fill, batched.paint(fading)), ink: null };
    if (used) { const g = geo(edge, lines.slice(0, used)); g.setAttribute('lineWidth', new T.BufferAttribute(width, 1)); out.ink = new T.Mesh(g, batched.ink(range)); }
    this.parts.length = 0; return out;
  }
}

// Stift mit eigenem Koordinatensystem. m sind drei Achsen und die Verschiebung.
export class Pen {
  // hard: scharfe Kanten, für Wände und Böden, die lückenlos aneinanderstoßen
  constructor(batch, m = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], hard = false, glow = 0) { this.batch = batch; this.m = m; this.hard = hard; this.glow = glow; }
  into(batch) { return new Pen(batch, this.m, this.hard, this.glow); }
  crisp() { return new Pen(this.batch, this.m, true, this.glow); }
  lit(glow = 1) { return new Pen(this.batch, this.m, this.hard, glow); }
  // Ein in Blender gebautes Modell. tone färbt die Teile, deren Farbe offen ist.
  sculpt(name, tone, s = 1, high = s) { const m = this.place(0, 0, 0, 0, 0, 0, s, high, s); for (const [c, line, g] of sculpture(name)) this.batch.push(g, m, c < 0 ? tone : c, line, undefined, this.glow); return this; }
  place(x, y, z, rx, ry, rz, sx, sy, sz) { // erst skalieren, dann um x, z, y drehen, dann verschieben
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz), m = this.m;
    // R = Ry * Rz * Rx
    const r = [c * e, f, -d * e, -c * f * a + d * b, e * a, d * f * a + c * b, c * f * b + d * a, -e * b, -d * f * b + c * a], s = [sx, sy, sz], out = new Array(12);
    for (let k = 0; k < 3; k++) { const X = r[k * 3] * s[k], Y = r[k * 3 + 1] * s[k], Z = r[k * 3 + 2] * s[k]; for (let i = 0; i < 3; i++) out[k * 3 + i] = m[i] * X + m[3 + i] * Y + m[6 + i] * Z; }
    for (let i = 0; i < 3; i++) out[9 + i] = m[i] * x + m[3 + i] * y + m[6 + i] * z + m[9 + i];
    return out;
  }
  at(x, y, z, ry = 0, s = 1, rx = 0, rz = 0) { return new Pen(this.batch, this.place(x, y, z, rx, ry, rz, s, s, s), this.hard, this.glow); }
  // Alle Teile nennen ihre Mitte. w, h, d sind volle Maße.
  box(c, x, y, z, w, h, d, line = 0, ry = 0, rx = 0, rz = 0) {
    const r = this.hard ? 0 : Math.min(.2, Math.min(w, h, d) * .24);
    this.batch.push(r > .012 ? roundBox(w, h, d, r) : shape('box', () => new T.BoxGeometry(1, 1, 1)), this.place(x, y, z, rx, ry, rz, w, h, d), c, line, undefined, this.glow); return this; }
  // Kasten von Unterkante bis Oberkante
  slab(c, x, z, w, d, y0, y1, line = 0) { return this.box(c, x, (y0 + y1) / 2, z, w, y1 - y0, d, line); }
  cyl(c, x, y, z, r, h, line = 0, o = {}) { const n = Math.max(o.n ?? 10, r > .35 ? r > 1.5 ? 28 : 16 : 0), k = o.top ?? 1, soft = !this.hard && line && r > .25 && h > .15; if (soft) { const q = Math.min(.25, r * .25, h * .3); this.batch.push(roundCyl(n, k, Math.round(q / r * 20) / 20 || .05, Math.round(q / h * 40) / 40 || .025), this.place(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, r, h, o.rd ?? r), c, line, undefined, this.glow); return this; }
    this.batch.push(shape('cyl' + n + '/' + k, () => new T.CylinderGeometry(k, 1, 1, n)), this.place(x, y, z, o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, r, h, o.rd ?? r), c, line, undefined, this.glow); return this; }
  cone(c, x, y, z, r, h, line = 0, n = 8, ry = 0) { if (n > 4 && r > .5) n = 14; this.batch.push(shape('cone' + n, () => new T.ConeGeometry(1, 1, n)), this.place(x, y, z, 0, ry, 0, r, h, r), c, line, undefined, this.glow); return this; }
  orb(c, x, y, z, w, h = w, d = w, line = 0, ry = 0) { const big = Math.max(w, h, d), n = big > 1 ? 24 : big > .4 ? 15 : 10; this.batch.push(shape('orb' + n, () => new T.SphereGeometry(1, n, Math.round(n * .65))), this.place(x, y, z, 0, ry, 0, w, h, d), c, line, undefined, this.glow); return this; }
  gem(c, x, y, z, w, h = w, d = w, line = 0, ry = 0, rx = 0) { this.batch.push(shape('gem', () => new T.IcosahedronGeometry(1, 0)), this.place(x, y, z, rx, ry, 0, w, h, d), c, line, undefined, this.glow); return this; }
  leaf(c, x, y, z, long, wide, line = 0, ry = 0, rx = 0) { this.batch.push(frond(), this.place(x, y, z, rx, ry, 0, wide, long, long), c, line, undefined, this.glow); return this; }
  ring(c, x, y, z, r, t, line = 0, rx = 0, ry = 0) { this.batch.push(shape('ring' + Math.round(t / r * 50), () => new T.TorusGeometry(1, t / r, 8, 32)), this.place(x, y, z, rx, ry, 0, r, r, r), c, line, undefined, this.glow); return this; }
  rod(c, a, b, r, line = 0, n = 6) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], flat = Math.hypot(dx, dz), l = Math.hypot(flat, dy);
    this.at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.atan2(dx, dz), 1, Math.atan2(flat, dy)).cyl(c, 0, 0, 0, r, l, line, { n }); return this;
  }
  // Eigene Form, einmalig. inner: andere Farbe für die Rückseite (Tapete)
  form(geometry, c, x = 0, y = 0, z = 0, ry = 0, line = 0, inner) { this.batch.push(prepare(geometry), this.place(x, y, z, 0, ry, 0, 1, 1, 1), c, line, inner, this.glow); return this; }
  // Flächen aus Eckpunkten, gegen den Uhrzeigersinn von außen gesehen
  faces(c, list, line = 0) {
    const a = []; for (const f of list) for (let i = 2; i < f.length; i++) a.push(...f[0], ...f[i - 1], ...f[i]);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals(); return this.form(g, c, 0, 0, 0, 0, line);
  }
}
