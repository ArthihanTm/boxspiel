// Das lebende Publikum hinter der Bühne, dazu Konfetti, Funkeln und Kamerablitze.
// Alles liegt in den Koordinaten von assets/arena-night.svg (1600 x 900) und bewegt
// sich allein im Shader. Drei Zeichenaufrufe, keine Arbeit je Zuschauer.
import { T, canvasTex } from '../art.js';
import { makeRng } from '../rng.js';

const CELL = [128, 192], MID = [64, 80]; // Feld im Bildbogen und darin der Bauch des Zuschauers
const hex = c => [c >> 16 & 255, c >> 8 & 255, c & 255].map(v => v / 255);
// Reihen von hinten nach vorn: Lage, Neigung, Größe, Farbe und die Brüstung davor
const BACK = [-70, 421, 813, 527], FRONT = [-45, 567, 813, 604];
const ROWS = [
  [-64, 336, 8, .44, 0x7947bd, BACK], [-17, 367, 7.5, .57, 0x6339a4, BACK], [-20, 406, 7, .69, 0x482789, BACK],
  [-91, 480, 5.4, .85, 0x331c6d, FRONT], [-12, 531, 4, 1.15, 0x281853, FRONT],
];
const SEATING = [[2, 0, -6, 1, 1], [65, 3, 5, 1, 0], [129, -8, 0, 1, 0], [188, 3, 12, .88, 1], [248, 0, -6, 1, 0]];
const PARTY = [0x55ebec, 0xffe268, 0xff6f95, 0x8dff9a];

// Rot ist der Umriss, Grün sind die Augen, Blau ist der Leuchtstab.
function sheet() {
  const map = canvasTex(1024, 384, g => {
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 384); g.globalCompositeOperation = 'lighter'; g.lineCap = g.lineJoin = 'round';
    const dot = (x, y, rx, ry = rx) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); };
    for (let i = 0; i < 4; i++) {
      const bunny = i > 1, up = i % 2;
      g.setTransform(2, 0, 0, 2, (i * CELL[0] + MID[0]) * 2, MID[1] * 2);
      g.fillStyle = g.strokeStyle = '#f00';
      g.beginPath(); g.roundRect(-21, 10, 42, 130, 16); g.fill();
      dot(0, 0, 20);
      if (bunny) { dot(0, 29, 20, 24); g.fill(new Path2D('M-10-14Q-29-52-16-52Q-7-52-2-15M7-15Q3-55 16-53Q25-52 13-11Z')); } else { dot(-15, -14, 8); dot(15, -14, 8); }
      g.lineWidth = 10;
      const arms = up ? [['M-13 27Q-36 12-34-30', -34, -34], ['M14 27Q37 10 37-34', 37, -38]] : [['M-13 27Q-34 18-31-2', -31, -5], ['M14 27Q26 22 34 8', 34, 4]];
      for (const [d, x, y] of arms) { g.stroke(new Path2D(d)); dot(x, y, 9); }
      g.fillStyle = '#0f0'; dot(-6, -2, 2.8, 4.6); dot(6, -2, 2.8, 4.6);
      if (up) { g.strokeStyle = '#00f'; g.lineWidth = 6; g.stroke(new Path2D('M40-44L45-70')); }
    }
  });
  map.colorSpace = T.NoColorSpace;
  return map;
}

function cards(n, attributes) {
  const g = new T.InstancedBufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size, values] of attributes) g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(values), size));
  g.instanceCount = n;
  return g;
}

const HEAD = `
  uniform vec4 uFit; uniform float uTime, uCheer; uniform vec2 uLook;
  vec4 place(vec2 p) { return vec4(p * uFit.xy + uFit.zw, 0., 1.); }
  float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }`;

export function makeBackdrop() {
  const scene = new T.Scene(), cam = new T.Camera(), rng = makeRng(7);
  const uniforms = { uFit: { value: new T.Vector4() }, uTime: { value: 0 }, uCheer: { value: 0 }, uLook: { value: new T.Vector2() }, uMap: { value: sheet() } };
  const layer = (geometry, vertexShader, fragmentShader) => {
    const m = new T.Mesh(geometry, new T.ShaderMaterial({ uniforms, vertexShader: HEAD + vertexShader, fragmentShader, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = scene.children.length; scene.add(m);
  };

  const at = [], look = [], color = [], glow = [], rail = [];
  for (const [x, y, tilt, size, tone, line] of ROWS) for (const mirror of [0, 1]) for (let block = 0; block < 8; block++) for (const [fx, fy, lean, k, bunny] of SEATING) {
    const a = tilt * Math.PI / 180, px = (block * 310 + fx) * size, py = fy * size, ax = x + px * Math.cos(a) - py * Math.sin(a), ay = y + px * Math.sin(a) + py * Math.cos(a);
    if (ax > 812 || ax < -60) continue;
    at.push(mirror ? 1600 - ax : ax, ay, size * k, (mirror ? -1 : 1) * (tilt * .5 + lean) * Math.PI / 180);
    look.push(rng(), bunny, size, rng() < .5 ? -1 : 1); color.push(...hex(tone)); glow.push(...hex(PARTY[Math.floor(rng() * 4)]), rng() < .2 ? 1 : 0);
    rail.push(...line);
  }
  layer(cards(look.length / 4, [['at', 4, at], ['look', 4, look], ['tone', 3, color], ['glow', 4, glow], ['rail', 4, rail]]), `
    attribute vec4 at, look, glow, rail; attribute vec3 tone;
    varying vec2 vUv, vAt; varying vec3 vTone; varying vec4 vGlow, vRail;
    void main() {
      float seed = look.x;
      // La Ola läuft immer wieder durch die Reihen, Jubel hebt alle
      float front = mod(uTime * 330., 5200.) - 700., wave = exp(-pow((at.x - front) / 130., 2.));
      float wild = clamp(uCheer + wave, 0., 1.);
      float sway = abs(sin(uTime * (2.1 + seed) + seed * 40.)) * 3.5, hop = abs(sin(uTime * (5.2 + seed * 2.2) + seed * 40.));
      float jump = sway + hop * 22. * uCheer + wave * 26.;
      float up = step(.42 + seed * .3, max(wild, .5 + .5 * sin(uTime * (.5 + seed * .6) + seed * 60.) - .12));
      vec2 p = position.xy;
      vUv = vec2((p.x + look.y * 2. + up) / 4., 1. - p.y);
      p = (p * vec2(${CELL.map(v => v + '.')}) - vec2(${MID.map(v => v + '.')})) * vec2(look.w, 1.);
      float a = at.w + sin(uTime * (1.3 + seed) + seed * 30.) * (.05 + .07 * up);
      p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p * at.z;
      vAt = at.xy + p + vec2(-uLook.x * 9. * look.z, -jump * look.z);
      vTone = tone + (.05 + .03 * seed) * wild; vGlow = glow; vRail = rail;
      gl_Position = place(vAt);
    }`, `
    uniform sampler2D uMap; varying vec2 vUv, vAt; varying vec3 vTone; varying vec4 vGlow, vRail;
    void main() {
      vec3 t = texture2D(uMap, vUv).rgb;
      float x = vAt.x < 800. ? vAt.x : 1600. - vAt.x;
      float top = mix(vRail.y, vRail.w, (x - vRail.x) / (vRail.z - vRail.x)) - 4.;
      float stick = t.b * vGlow.a, alpha = max(t.r, stick) * smoothstep(top + .8, top - .8, vAt.y);
      if (alpha < .01) discard;
      vec3 col = mix(vTone, vec3(.76, .52, 1.), t.g * .56);
      gl_FragColor = vec4(mix(col, vGlow.rgb, stick), alpha);
    }`);

  // Feste Funkelsterne am Himmel und Blitzlichter, die nach jedem Aufleuchten weiterziehen
  const stars = [[260, 147, .48], [637, 207, .67], [961, 113, .83], [1103, 278, .58], [465, 247, .95], [1390, 108, .52], [818, 39, .46], [383, 59, .37], [1240, 190, .6], [120, 265, .5]];
  const spark = [...stars.flatMap(([x, y, s], i) => [x, y, s * 21, i / stars.length]), ...Array.from({ length: 18 }, (_, i) => [0, 0, 34, 2 + i / 18]).flat()];
  layer(cards(spark.length / 4, [['at', 4, spark]]), `
    attribute vec4 at; varying vec2 vUv; varying float vA;
    void main() {
      vec2 c = at.xy + uLook * -4.; float size = at.z, seed = at.w;
      if (seed < 1.5) { vA = .35 + .65 * pow(.5 + .5 * sin(uTime * (1. + seed) + seed * 50.), 3.); size *= .7 + .5 * vA; }
      else {
        float clock = uTime * (.22 + .2 * hash(seed)) + hash(seed * 3.) * 9., turn = floor(clock), q = fract(clock), x = hash(turn + seed) * 1600., s = x < 800. ? x : 1600. - x;
        c = vec2(x, 345. + s * .12 + hash(turn * 1.7 + seed) * 165.);
        vA = smoothstep(0., .02, q) * smoothstep(.075, .02, q); size *= (.6 + vA) * (1. + uCheer);
      }
      vec2 p = position.xy * 2. - 1.; vUv = p;
      gl_Position = place(c + p * size);
    }`, `
    varying vec2 vUv; varying float vA;
    void main() {
      vec2 p = abs(vUv); float star = smoothstep(1., .86, sqrt(p.x) + sqrt(p.y)), halo = .3 * pow(max(0., 1. - length(vUv)), 2.);
      gl_FragColor = vec4(1., .97, .84, max(star, halo) * vA);
    }`);

  // Konfetti rieselt immer, bei Jubel kommt der Rest dazu
  const N = 84, bits = Array.from({ length: N }, (_, i) => [rng() * 1600, rng(), 5 + rng() * 5, i / N]).flat(), paper = Array.from({ length: N }, () => hex(PARTY[Math.floor(rng() * 3)])).flat();
  layer(cards(N, [['at', 4, bits], ['tone', 3, paper]]), `
    attribute vec4 at; attribute vec3 tone; varying vec3 vTone; varying float vA;
    void main() {
      float seed = at.y, fall = fract(seed + uTime * (.045 + .04 * hash(at.w))), spin = uTime * (1.5 + 2.5 * seed) + seed * 20.;
      vec2 c = vec2(at.x + sin(uTime * .8 + seed * 30.) * 28. - uLook.x * 14., fall * 760. - 30.);
      vec2 p = (position.xy - .5) * vec2(1., 1.9) * at.z * 2.; p.y *= cos(spin);
      float a = seed * 6.3 + sin(spin * .5) * .9; p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
      vA = smoothstep(.0, .02, uCheer + .34 - at.w) * smoothstep(1., .86, fall);
      vTone = tone * (.82 + .18 * step(0., cos(spin)));
      gl_Position = place(c + p);
    }`, 'varying vec3 vTone; varying float vA; void main() { if (vA < .01) discard; gl_FragColor = vec4(vTone, vA); }');

  return {
    // fit: wie breit und hoch das Bild im Fenster liegt, oben mittig ausgerichtet
    draw(renderer, time, cheer, look, fit) {
      uniforms.uFit.value.set(2 * fit.w / 1600, -2 * fit.h / 900, -fit.w, 1);
      uniforms.uTime.value = time; uniforms.uCheer.value = cheer; uniforms.uLook.value.copy(look);
      renderer.render(scene, cam);
    },
  };
}
