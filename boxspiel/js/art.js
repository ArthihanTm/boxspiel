// Gemeinsamer Zeichenstil für Boxer, Zuschauer und Ring.
import * as T from 'three';

export { T };
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
export const C = {
  ink: 0x1b1f3b, yellow: 0xffd45e, cream: 0xfff6e3, white: 0xfffaff,
  coral: 0xff7a59, red: 0xf63c52, teal: 0x35d0c8, blue: 0x508dff,
  purple: 0x9364dc, plum: 0x462c83, pink: 0xff84ad, steel: 0xaab6dc,
};
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, k) => a + (b - a) * k;
// Stimmung der Arena: Dunkelheit mit der Entfernung und Farbton. Neutral im Boxring.
export const mood = { dim: { value: 0 }, tint: { value: new T.Vector3(1, 1, 1) },
  // Nur draußen im Battle Royale: Dunst in der Ferne
  haze: { value: 0 }, air: { value: new T.Vector3(.73, .9, 1) } };
// Plakat im Menü: Der Schatten wird zum Druckraster, Punktabstand in Bildpunkten. 0 überall sonst.
export const press = { value: 0 };
const LAMP = { value: new T.Vector3(-.54, .82, .57) }; // Scheinwerfer, dreht sich mit der Kamera
export const AIR = 'uniform float uHaze; uniform vec3 uAir; vec3 hazy(vec3 c, float d){ return mix(c, uAir, uHaze * smoothstep(50., 520., d)); }';
// Licht im Freien, nur auf der Insel: echte Schatten der Sonne nahe der Kamera, Wolkenschatten und Lampen in der Nacht.
// Die Karten füllt js/royale/light.js. Die Arena übersetzt dieselben Farben ohne diesen Teil, sie sieht aus wie immer.
export const outdoor = { uStill: { value: null }, uMoving: { value: null }, uShadeMat: { value: new T.Matrix4() },
  uShade: { value: new T.Vector3(0, 36, 47) }, // an oder aus, Beginn und Ende des Übergangs zu den gemalten Schatten
  uHand: { value: new T.Vector2() }, // 1: Waffe vor der Kamera, dazu wie sehr der Spieler im Schatten steht
  uNoise: { value: null }, uClock: { value: 0 }, uCloudy: { value: 0 }, uNight: { value: 0 } };
export const NOISE = `uniform sampler2D uNoise;
  float vn(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return texture2D(uNoise,(i+f+.5)/256.).r; }`;
export const SHADE = `precision highp sampler2DShadow; uniform sampler2DShadow uStill,uMoving; uniform mat4 uShadeMat; uniform vec3 uShade; uniform float uClock,uCloudy,uNight; ${NOISE}
  // x: Schatten an dieser Stelle, y: wie sehr er gilt (weiter weg zählen die gemalten)
  vec2 shaded(vec3 w, vec3 n, float d){
    if(uShade.x<.5||d>uShade.z) return vec2(0.);
    vec3 s=(uShadeMat*vec4(w+n*.09,1.)).xyz; s.z-=.0006;
    return vec2(1.-min(texture(uStill,s),texture(uMoving,s)),1.-smoothstep(uShade.y,uShade.z,d));
  }
  float clouds(vec2 p){ if(uCloudy<.01) return 0.; p+=vec2(uClock*1.5,uClock*.7); return smoothstep(.55,.64,vn(p*.012)*.68+vn(p*.034+9.)*.32)*uCloudy; }`;
export const res = { value: new T.Vector2(1, 1) };
const key = (color, width) => color + '/' + width;
const palette = new Map(), outlines = new Map(); let outside = false;
const rgb = color => new T.Color(color).convertLinearToSRGB();

// Drei Hauptfarben mit einer feinen weichen Kante, violettem Unterlicht
// und einem hellen Rand von den Scheinwerfern. Farben im sRGB-Ausgaberaum.
function paint(color) {
  if (palette.has(color)) return palette.get(color);
  const material = new T.ShaderMaterial({
    uniforms: { uColor: { value: rgb(color) }, uTint: mood.tint, uDim: mood.dim, uHaze: mood.haze, uAir: mood.air, uSun: LAMP, uPress: press, ...outdoor },
    defines: { ...(color === null ? { BATCHED: 1 } : {}), ...(outside ? { ISLAND: 1 } : {}) },
    vertexShader: `
      uniform vec3 uColor;
      #ifdef BATCHED
        attribute vec3 tint;
      #endif
      varying vec3 vN, vEye, vTint;
      #ifdef ISLAND
        attribute float glow; varying vec3 vW, vNW; varying float vGlow;
      #endif
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vN = normalMatrix * normal;
        vEye = -p.xyz;
        #ifdef BATCHED
          vTint = tint;
        #else
          vTint = uColor;
        #endif
        #ifdef ISLAND
          vW = (modelMatrix * vec4(position, 1.)).xyz; vNW = mat3(modelMatrix) * normal; vGlow = glow;
        #endif
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 uTint, uSun; uniform float uDim, uPress; ${AIR}
      varying vec3 vN, vEye, vTint;
      #ifdef ISLAND
        ${SHADE} uniform vec2 uHand; varying vec3 vW, vNW; varying float vGlow;
      #endif
      void main() {
        #ifdef FADING
          // Kleinkram löst sich an der Sichtgrenze auf, statt zu verschwinden
          if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) < smoothstep(56., 71., length(vEye))) discard;
        #endif
        vec3 n = normalize(vN);
        float light = dot(n, normalize(uSun));
        #ifdef ISLAND
          float dist = length(vEye); vec2 sh = uHand.x > .5 ? vec2(1., uHand.y) : shaded(vW, normalize(vNW), dist);
          light = mix(light, min(light, -.1), sh.x * sh.y);
        #endif
        float rim = 1. - max(0., isOrthographic ? n.z : dot(n, normalize(vEye)));
        // Die zwei Schattenstufen auch auf kleinen, bewegten Flächen glätten.
        float aa = clamp(.65 * fwidth(light), .028, .22);
        vec3 dark = vTint * vec3(.53,.48,.68) + vec3(.065,.04,.14);
        vec3 mid = vTint * vec3(.81,.73,.84) + vec3(.065,.025,.082);
        vec3 col = mix(dark, mid, smoothstep(-.39-aa, -.39+aa, light));
        col = mix(col, vTint, smoothstep(.045-aa,.045+aa,light));
        col += max(light - .24, 0.) * vec3(.067,.067,.039);
        float edge = smoothstep(.67, .93, rim) * smoothstep(-.48,.83,n.y + .22*n.x);
        #ifndef ISLAND
        if (uPress > 0.) {
          vec2 cell = fract(mat2(.866,.5,-.5,.866) * gl_FragCoord.xy / uPress) - .5;
          float inked = smoothstep(.08, -.08, length(cell) - smoothstep(.12, -.5, light) * .78) * step(light, .12);
          col = mix(vTint, vTint * vec3(.62,.42,.72) + vec3(.03,0.,.1), inked) + max(light - .24, 0.) * vec3(.067,.067,.039); edge = 0.;
        }
        #endif
        vec3 glow = mix(vec3(.49,.66,1.), vec3(1.,.965,.72), smoothstep(-.08,.08,light));
        col = mix(col, glow, .62*edge);
        if (vTint.r < .12 && vTint.g < .14) col = vTint;
        col *= uTint * (1. - uDim * .97 * smoothstep(5., 13., length(vEye)));
        #ifdef ISLAND
          if (uHand.x < .5) col *= 1. - .13 * clouds(vW.xz);
          // bis 1: von innen beleuchtet, 2: Fensterscheibe, manche bleiben dunkel, 2.5: Lampe
          if (vGlow > 2.2) col = mix(col, mix(vTint, vec3(1., .93, .66), .55), .35 + .65 * uNight);
          else if (vGlow > 1.5) col = mix(col, vec3(1., .84, .45), uNight * step(.42, vn(floor(vW.xz * .8) * 3.7 + floor(vW.y / 3.4) * 11.)));
          else if (vGlow > 0.) { // Zimmerlicht: Boden hell, Wände je Richtung etwas anders, Decke am dunkelsten
            vec3 q = normalize(vNW), lit = vTint * (.86 + .14 * q.y + .07 * abs(q.x) - .02 * abs(q.z));
            col = mix(mix(col, lit, .3), lit * vec3(1.08, .95, .74) + vec3(.05, .03, 0.), vGlow * uNight);
          }
        #endif
        gl_FragColor = vec4(hazy(col, length(vEye)),1.);
      }`,
  });
  material.userData = { paint: true, color };
  palette.set(color, material);
  return material;
}

// Die Kantendicke bleibt in Bildschirmpixeln definiert, auch bei Perspektive
// und bei der dynamischen Anpassung der Renderauflösung.
function ink(width) {
  if (outlines.has(width)) return outlines.get(width);
  const material = new T.ShaderMaterial({
    side: T.BackSide,
    defines: { ...(width === null ? { BATCHED: 1 } : {}), ...(outside ? { ISLAND: 1 } : {}) },
    uniforms: { uRes: res, uWidth: { value: width }, uInk: { value: rgb(C.ink) }, uHaze: mood.haze, uAir: mood.air },
    vertexShader: `
      uniform vec2 uRes; varying float vD;
      uniform float uWidth;
      #ifdef BATCHED
        attribute float lineWidth;
      #endif
      #ifdef FADING
        uniform vec2 uLines;
      #endif
      void main(){
        vec4 view = modelViewMatrix * vec4(position,1.);
        vec3 n = normalize(normalMatrix * normal);
        #ifdef BATCHED
          float w = lineWidth;
        #else
          float w = uWidth;
        #endif
        #ifdef FADING
          w *= 1. - smoothstep(uLines.x, uLines.y, length(view.xyz));
        #endif
        // Gleichmäßige Kontur am Rand, keine volle Extrusion auf fast
        // frontalen Deckeln. Die Hülle liegt hinter den Farbflächen.
        float px = 2. * (isOrthographic ? 1. : -view.z) / (projectionMatrix[1][1] * uRes.y);
        float stroke = w * clamp(uRes.y / 850., .57, 1.6) * px;
        view.xy += n.xy * (stroke / max(.56, length(n.xy)));
        view.z -= stroke * 1.15; vD = length(view.xyz);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform vec3 uInk; varying float vD; ${AIR} void main(){ gl_FragColor = vec4(hazy(uInk, vD),1.); }`,
  });
  material.userData = { ink: true, width };
  outlines.set(width, material);
  return material;
}

// Für große Welten, die ihre Teile selbst bündeln (js/royale/pen.js). Dort steht die Sonne fest am Himmel.
export const sun = { value: LAMP.value.clone() };
const bundles = new Map();
function bundle(id, make) { if (!bundles.has(id)) bundles.set(id, make()); return bundles.get(id); }
const copy = (from, defines, uniforms) => { const m = from.clone(); Object.assign(m.uniforms, from.uniforms, uniforms); m.defines = { BATCHED: 1, ISLAND: 1, ...defines }; return m; };
// lines: Entfernungen, zwischen denen die Kontur dünner wird und verschwindet. fading: die Fläche löst sich mit auf.
export const batched = {
  paint: fading => bundle('paint' + !!fading, () => copy(paint(null), fading && { FADING: 1 }, { uSun: sun })),
  ink: lines => bundle('ink' + lines, () => copy(ink(null), lines && { FADING: 1 }, lines && { uLines: { value: new T.Vector2(...lines) } })),
};
// Dieselben Farben mit oder ohne Licht im Freien. Fertig übersetzte Fassungen merkt sich Three.js.
// Eigene Fassungen der Farbe, etwa Skins, wechseln mit
const followers = new Set();
export const follow = m => { followers.add(m); return m; };
export function goOutside(on) {
  if (on === outside) return; outside = on;
  for (const m of [...palette.values(), ...outlines.values(), ...followers]) { if (on) m.defines.ISLAND = 1; else delete m.defines.ISLAND; m.needsUpdate = true; }
}

export function group(parent, pos = [0, 0, 0]) {
  const node = new T.Group();
  node.position.set(...pos);
  parent.add(node);
  return node;
}
export function add(parent, geo, color, pos, scale, line = 2.65) {
  const o = group(parent, pos);
  if (scale) o.scale.set(...scale);
  const m = new T.Mesh(geo, color.isMaterial ? color : paint(color));
  m.userData.width = line;
  o.add(m);
  if (line) o.add(new T.Mesh(geo, ink(line)));
  return o;
}

const geometry = new Map();
function cached(id, create) {
  if (!geometry.has(id)) geometry.set(id, create());
  return geometry.get(id);
}
export const ball = (r, seg = 24) => cached(key(r, seg), () => new T.SphereGeometry(r, seg, Math.max(8, Math.round(seg * .71))));
export const oval = (parent, color, pos, scale, line, seg) => add(parent, ball(1, seg), color, pos, scale, line);
export const tube = (r, h, bottom = r, seg = 24) => cached('t' + [r, h, bottom, seg], () => new T.CylinderGeometry(r, bottom, h, seg));

export function profile(points, segments = 32) {
  const curve = new T.SplineCurve(points.map(p => new T.Vector2(...p)));
  return new T.LatheGeometry(curve.getPoints(points.length * 3), segments);
}
export function band(r, h, e = .012) {
  e = Math.min(e, h * .49, r * .99);
  return cached('b' + [r, h, e], () => {
    const p = [new T.Vector2(0, -h / 2)];
    for (const s of [-1, 1]) for (let i = 0; i <= 3; i++) {
      const a = ((s === -1 ? i - 3 : i) / 6) * Math.PI;
      p.push(new T.Vector2(r - e + Math.cos(a) * e, s * (h / 2 - e) + Math.sin(a) * e));
    }
    return new T.LatheGeometry([...p, new T.Vector2(0, h / 2)], r > .6 ? 64 : r < .105 ? 20 : 32);
  });
}
export function rbox(w, h, d, r) {
  r = Math.min(r, .499 * Math.min(w, h, d));
  return cached('r' + [w, h, d, r], () => {
    const g = new T.BoxGeometry(2, 2, 2, 8, 8, 8), p = g.attributes.position, n = g.attributes.normal, half = [w/2,h/2,d/2];
    const map = (t, a) => Math.sign(t) * [0, a-r, a-r*.62, a-r*.25, a][Math.round(Math.abs(t)*4)];
    for (let i = 0; i < p.count; i++) {
      const q = [p.getX(i), p.getY(i), p.getZ(i)].map((t, k) => map(t, half[k]));
      const c = q.map((t, k) => clamp(t, -half[k]+r, half[k]-r));
      const v = V(q[0]-c[0], q[1]-c[1], q[2]-c[2]).normalize();
      p.setXYZ(i, c[0]+v.x*r, c[1]+v.y*r, c[2]+v.z*r);
      n.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  });
}
export function line(parent, points, radius, color = C.ink, width = 0) {
  const path = new T.CatmullRomCurve3(points.map(p => V(...p)));
  return add(parent, new T.TubeGeometry(path, Math.max(6, points.length * 4), radius, 8), color, undefined, undefined, width);
}
export function starShape(n, r, s = .5) {
  const shape = new T.Shape();
  for (let i = 0; i < n * 2; i++) {
    const a = i / n * Math.PI + Math.PI / 2, q = i % 2 ? r * s : r;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  return new T.ShapeGeometry(shape);
}
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export function plane(parent, w, h, material, pos, rot) {
  const m = new T.Mesh(new T.PlaneGeometry(w, h), material);
  m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  parent.add(m);
  return m;
}

// Kappen und Seiten einer Klinge haben an der Naht verschiedene Normalen.
// Nur für die Tusche dort dieselbe Richtung verwenden, die Lichtkante bleibt scharf.
const outlinesByShape = new WeakMap();
function strokeNormals(g) {
  if (outlinesByShape.has(g)) return outlinesByShape.get(g);
  const { position, normal } = g.attributes;
  if (!(g instanceof T.ExtrudeGeometry || g instanceof T.CylinderGeometry)) return normal;
  const groups = new Map(), points = [], v = V();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).multiplyScalar(1e5).round();
    const key = v.x + '/' + v.y + '/' + v.z;
    if (!groups.has(key)) groups.set(key, V());
    points.push(groups.get(key).add(v.fromBufferAttribute(normal, i)));
  }
  const result = normal.clone();
  for (const v of groups.values()) v.normalize();
  points.forEach((v, i) => { if (v.lengthSq()) result.setXYZ(i, v.x, v.y, v.z); });
  outlinesByShape.set(g, result);
  return result;
}

// Punkte und Richtungen direkt in den Zahlenfeldern umrechnen. Über Vektorobjekte
// dauert derselbe Schritt beim Start auf einem Handy spürbar länger.
function place(from, m, to, at, n) {
  for (let i = 0; i < n * 3; i += 3) {
    const x = from[i], y = from[i+1], z = from[i+2];
    to[at+i] = m[0]*x + m[4]*y + m[8]*z + m[12];
    to[at+i+1] = m[1]*x + m[5]*y + m[9]*z + m[13];
    to[at+i+2] = m[2]*x + m[6]*y + m[10]*z + m[14];
  }
}
function aim(from, m, to, at, n) {
  for (let i = 0; i < n * 3; i += 3) {
    const a = from[i], b = from[i+1], c = from[i+2];
    const x = m[0]*a + m[3]*b + m[6]*c, y = m[1]*a + m[4]*b + m[7]*c, z = m[2]*a + m[5]*b + m[8]*c;
    const l = Math.sqrt(x*x + y*y + z*z) || 1;
    to[at+i] = x / l; to[at+i+1] = y / l; to[at+i+2] = z / l;
  }
}

// Unbewegliche Teile eines Modells teilen sich nach dem Aufbau zwei Drawcalls
// (Farbe und Kontur). Nur Geometrie zusammenfassen, die sich gemeinsam bewegt.
export function bake(root) {
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const parts = [];
  let count = 0, indexCount = 0, outline = false;
  root.traverse(m => {
    if (!m.isMesh || m.material.userData.ink) return;
    if (!m.material.userData.paint) throw new Error('Ungeeignetes Material');
    parts.push(m);
    count += m.geometry.attributes.position.count;
    indexCount += m.geometry.index?.count ?? m.geometry.attributes.position.count;
    if (m.userData.width || m.parent.children.some(o => o.material?.userData.ink)) outline = true;
  });
  const pos = new Float32Array(count * 3), normals = new Float32Array(count * 3), tint = new Float32Array(count * 3), width = new Float32Array(count);
  const indices = count < 65535 ? new Uint16Array(indexCount) : new Uint32Array(indexCount);
  let offset = 0, index = 0, stroke = null;
  for (const part of parts) {
    const mat = inverse.clone().multiply(part.matrixWorld), normal = new T.Matrix3().getNormalMatrix(mat);
    const g = part.geometry, color = part.material.uniforms.uColor.value, n = g.attributes.position.count;
    const edge = part.userData.width || g.attributes.lineWidth ? strokeNormals(g) : g.attributes.normal;
    if (edge !== g.attributes.normal && !stroke) stroke = normals.slice();
    const at = offset * 3;
    place(g.attributes.position.array, mat.elements, pos, at, n);
    aim(g.attributes.normal.array, normal.elements, normals, at, n);
    if (stroke) aim(edge.array, normal.elements, stroke, at, n);
    // Bereits gebündelte Teile bringen Farbe und Konturbreite je Punkt mit
    if (g.attributes.tint) { tint.set(g.attributes.tint.array, at); width.set(g.attributes.lineWidth.array, offset); }
    else {
      for (let i = at; i < at + n * 3; i += 3) { tint[i] = color.r; tint[i+1] = color.g; tint[i+2] = color.b; }
      width.fill(part.userData.width, offset, offset + n);
    }
    const mirrored = mat.determinant()<0;
    for (let i = 0; i < (g.index?.count ?? n); i++) {
      const j = mirrored ? i + 2 - 2*(i%3) : i;
      indices[index++] = offset + (g.index ? g.index.getX(j) : j);
    }
    offset += n;
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new T.BufferAttribute(normals, 3));
  geo.setAttribute('tint', new T.BufferAttribute(tint, 3));
  geo.setAttribute('lineWidth', new T.BufferAttribute(width, 1));
  geo.setIndex(new T.BufferAttribute(indices, 1));
  root.clear();
  root.add(new T.Mesh(geo, paint(null)));
  if (outline) {
    // Rückseiten von ungerahmten Aufklebern und Details werden nie schwarz.
    const edge = new T.BufferGeometry(), normal = stroke ? new T.BufferAttribute(stroke, 3) : geo.attributes.normal;
    if (stroke) outlinesByShape.set(geo, normal);
    edge.setAttribute('position', geo.attributes.position);
    edge.setAttribute('normal', normal);
    edge.setAttribute('lineWidth', geo.attributes.lineWidth);
    const lines = new indices.constructor(indexCount);
    let used = 0;
    for (let i = 0; i < indexCount; i++) if (width[indices[i]] > 0) lines[used++] = indices[i];
    edge.setIndex(used === indexCount ? geo.index : new T.BufferAttribute(lines.subarray(0, used), 1));
    root.add(new T.Mesh(edge, ink(null)));
  }
  return root;
}
