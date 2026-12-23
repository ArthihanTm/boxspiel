// Skins auf den Waffenmodellen: tauscht Farben und malt ein Muster. Nur im Browser, die Liste mit Preisen steht in economy.js.
import { T, follow } from '../art.js';
import { SKINS } from './economy.js';

const NOISE = `
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 h2(vec2 p){ return vec2(h1(p), h1(p + 17.3)); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+1.), f.x), f.y); }
float edge(float d){ float w = fwidth(d) * .8 + .0001; return smoothstep(-w, w, d); }
// Abstand zur Zellgrenze und Zellnummer
vec3 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.; vec2 id; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), c = i + o; float d = length(o + .15 + .7 * h2(c) - f); if (d < a) { b = a; a = d; id = c; } else b = min(b, d); } return vec3(a, b - a, h1(id)); }
float ns3(vec3 p){ float i = floor(p.z), f = fract(p.z); f = f*f*(3.-2.*f); return mix(ns(p.xy + i * 37.7), ns(p.xy + (i + 1.) * 37.7), f); }
vec2 flat2(vec3 p, vec3 n){ vec3 a = abs(n); return a.x > a.y && a.x > a.z ? p.zy : a.y > a.z ? p.xz : p.xy; }
`;
// map: alte Farbe -> neue Farbe. on: ursprüngliche Farben, die das Muster bekommen.
// glsl: verändert col an der Stelle p des Modells mit der Richtung n.
const LOOKS = {
  leopard: { map: { '5d6c9b': 'ff8cc6', '99abd3': 'ffb0da', '373558': '5a2347', '303354': '5a2347', 'ef4152': 'ffd45e' }, on: ['5d6c9b', '99abd3'],
    glsl: `vec2 q = flat2(p, n) * 21.; vec3 k = cell(q); float w = .1 * ns(q * 3.); col = mix(col, vec3(.29,.09,.2), edge(.4 + w - k.x) * edge(.06 + ns(q * 2.5) * .5 - .12)); col = mix(col, vec3(.93,.3,.6), edge(.2 + w - k.x));` },
  picnic: { map: { '3a3f58': 'c9283c', '565c7c': 'f63c52', '6d7391': 'fff6ea' }, on: ['6d7391', '3a3f58'],
    glsl: `if (p.y > .3) { vec2 q = step(.5, fract(p.xy * 8.5)); float s = q.x + q.y; col = s > 1.5 ? vec3(.9,.17,.25) : s > .5 ? vec3(1.,.6,.62) : vec3(1.,.97,.93); }` },
  candy: { map: { 'd98f3f': 'fffaf4', 'ffe6b0': 'ffffff', 'b56d28': 'ffd3d8', '984b2a': 'b3202f', '743d28': 'b3202f' }, on: ['d98f3f', 'b56d28', 'ffe6b0'],
    glsl: `float a = atan(p.x, p.z) / 6.28318, s = fract(p.y * 4.2 + a); col = mix(col, vec3(.93,.14,.24), edge(.24 - abs(s - .5))); col = mix(col, vec3(.2,.72,.43), edge(.035 - abs(fract(s + .5) - .5)));` },
  melon: { map: { '465182': '49b84c', '424970': 'ff4d61', '849acc': '2c8f45', 'aab6dc': 'ff7a88', 'f63c52': 'e8ffd0', 'ffd45e': 'e8ffd0' }, on: ['465182', '849acc', '424970'],
    glsl: `if (abs(n.x) > .8 && abs(p.x) > .29) { vec2 q = p.yz - vec2(.98, 0.); float r = length(q), a = atan(q.x, q.y); col = r < .166 ? vec3(1.,.3,.38) : r < .19 ? vec3(.93,1.,.8) : vec3(.17,.56,.27); float g = fract(a / 6.28318 * 9.) - .5; col = mix(col, vec3(.16,.07,.13), edge(1. - length(vec2(g * r * .7 / .011, (r - .105) / .019)))); }
      else { float a = atan(p.y - .98, p.z) / 6.28318 * 9. + .28 * sin(p.x * 46.) ; col = mix(col, vec3(.08,.36,.2), edge(.2 + .07 * sin(p.x * 31.) - abs(fract(a) - .5))); }` },
  hotrod: { map: { 'ff6a3d': '2b2347', 'dfe8ff': 'fff1c9' }, on: ['ff6a3d', 'dfe8ff'],
    glsl: `if (p.z > .345) { float tip = .5 + .5 * sin(p.y * 170. + 1.8 * sin(p.z * 14.)), f = .62 - (p.z - .35) / .85 - .42 * (1. - tip); col = mix(col, vec3(.96,.2,.17), edge(f + .13)); col = mix(col, vec3(1.,.55,.12), edge(f)); col = mix(col, vec3(1.,.87,.32), edge(f - .18)); return col; } vec2 q = abs(n.y) > .7 ? p.zx : p.zy; float t = (.36 - q.x) / .4; float tongue = .5 + .5 * sin(q.y * 62. + 2.2 * sin(q.x * 15.)); float f = 1.05 - t * 1.25 - .52 * (1. - tongue); col = mix(col, vec3(.96,.2,.17), edge(f)); col = mix(col, vec3(1.,.55,.12), edge(f - .17)); col = mix(col, vec3(1.,.87,.32), edge(f - .36));` },
  galaxy: { map: { '4f62dc': '2a1c66', '8ba9ff': 'c78bff', 'b4d6ff': 'ffffff', 'ff7a59': '3ee0e0' }, on: ['4f62dc'],
    glsl: `vec3 c = (p - vec3(0.,.1,.26)) * 6.; float k = ns3(c * 1.5 + 4.) * .62 + ns3(c * 3.6 + 9.) * .38, b = k - .26 * abs(c.y * .8 - c.x * .5 + .2 * sin(c.z * 2.)); col = mix(col, vec3(.45,.2,.75), edge(b - .24)); col = mix(col, vec3(.93,.35,.72), edge(b - .38)); col = mix(col, vec3(1.,.72,.75), edge(b - .5));
      vec2 q = flat2(c, n) * 1.9; vec3 s = cell(q); if (s.z > .35) col = mix(col, vec3(1.,1.,.92), edge(.05 + .11 * s.z * step(.75, s.z) - s.x));` },
  zebra: { map: { 'ff3d8b': 'fffaf2', 'a42665': '2bd1c4', 'fff6e3': 'ffd45e' }, on: ['ff3d8b'],
    glsl: `float s = p.z * 15. + 1.5 * sin(p.x * 13. + 1.) + 1.2 * ns(p.xz * 11.); col = mix(col, vec3(.13,.11,.2), edge(.23 + .1 * sin(p.x * 21.) - abs(fract(s) - .5)));` },
  molten: { map: { '8f7bd8': '3b2736', 'f0eaff': 'ffb52e', '9364dc': 'ff6a1f', '3a2748': '2a1a28', 'ffd45e': 'ff9a2e' }, on: ['8f7bd8', '3a2748'],
    glsl: `vec3 k = cell(flat2(p, n) * 13.); col *= .85 + .4 * k.z; col = mix(col, vec3(1.,.33,.08), edge(.13 - k.y)); col = mix(col, vec3(1.,.8,.25), edge(.055 - k.y));` },
};
const rgb = h => [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
const paints = new Map();
// Ein Material je Skin und Fassung. Es teilt sich Licht, Nebel und Schatten mit der normalen Farbe.
function paintOf(id, base) {
  if (paints.has(id)) return paints.get(id);
  const [head, body] = base.fragmentShader.split('void main() {');
  const m = new T.ShaderMaterial({ uniforms: base.uniforms, defines: { ...base.defines },
    vertexShader: base.vertexShader.replace('void main() {', 'attribute float mark; varying float vMark; varying vec3 vP, vNo;\n void main() { vMark = mark; vP = position; vNo = normal;'),
    fragmentShader: head + NOISE + 'varying float vMark; varying vec3 vP, vNo;\n vec3 skinned(vec3 col, vec3 p, vec3 n) { ' + LOOKS[id].glsl + ' return col; }\n void main() { vec3 own = vMark > .5 ? skinned(vTint, vP, normalize(vNo)) : vTint;' + body.replaceAll('vTint', 'own') });
  m.userData = { ...base.userData }; paints.set(id, m);
  return follow(m); // im Freien gilt dasselbe Licht wie für die normale Farbe
}
// root ist ein gebackenes Modell. Zurück kommen Farben aus der Liste, die es nicht gibt, für den Test.
export function wearCoat(root, n) {
  const { id } = SKINS[n], look = LOOKS[id], mesh = root.children[0], geo = mesh.geometry.clone(), tint = geo.attributes.tint.array.slice(), count = tint.length / 3, mark = new Float32Array(count), found = new Set();
  for (let i = 0; i < count; i++) {
    const key = [0, 1, 2].map(j => Math.round(tint[i * 3 + j] * 255).toString(16).padStart(2, '0')).join('');
    if (look.on.includes(key)) { mark[i] = 1; found.add(key); }
    if (look.map[key]) { found.add(key); rgb(look.map[key]).forEach((v, j) => { tint[i * 3 + j] = v / 255; }); }
  }
  geo.setAttribute('tint', new T.BufferAttribute(tint, 3)); geo.setAttribute('mark', new T.BufferAttribute(mark, 1));
  mesh.geometry = geo; mesh.material = paintOf(id, mesh.material);
  return [...new Set([...look.on, ...Object.keys(look.map)])].filter(k => !found.has(k));
}
