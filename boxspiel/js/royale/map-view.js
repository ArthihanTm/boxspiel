// Knockout Cay · ein Freizeitpark auf einer kleinen Südseeinsel.
// Alles Begehbare stammt aus MAP. Das Spiel setzt Himmel, Licht und die Truhen.
import { T, V, C, add, group, bake, starShape, canvasTex, mood } from '../art.js';
import { makeRng } from '../rng.js';
import { MAP, skinOf } from './map-data.js';

const PI = Math.PI, Q = PI / 2, TAU = PI * 2, HALF = MAP.size / 2;
const { ink, yellow, cream, white, red, coral, teal, blue, pink, purple, plum } = C;
const gold = 0xffaf30, wood = 0xc36a3d, bark = 0x74374a, mint = 0x6df3cc, jade = 0x148f78;
const sky = 0x8eeaff, lime = 0xb3ed54, navy = 0x30345e, violet = 0x6742aa, berry = 0xd62e68;
const trim = [red, yellow, teal, pink, blue];
const color = {
  stand: red, hedge: 0x369e4d, booth: coral, bumper: red, glove: red, cup: gold,
  pool: 0x39b8de, lifeguard: red, float: coral, rings: pink, duck: gold, duckHead: yellow,
  cake: pink, cone: 0xffb5b4, gum: red, wafer: 0xd68d4b, macaron: purple,
  pier: 0xec9e55, ticket: berry, carousel: violet, bridge: navy, barrier: red,
  garage: blue, car: red, pierPost: navy, tires: ink, crate: 0xec9a46,
  ship: wood, mast: bark, cargo: teal, barrel: wood, diner: teal, shake: pink,
  counter: red, fries: gold, burger: gold, arcade: violet, stick: red, cabinet: plum,
  pixel: blue, temple: 0x628578, idol: gold, stone: 0x719990, totem: gold,
  palm: 0x35af65, rock: 0x8a94ae, bush: 0x509f50,
};
const hex = n => '#' + n.toString(16).padStart(6, '0');
const coast = new Path2D();
for (const [x, z] of MAP.bounds) coast.lineTo(x, z);
coast.closePath();

// Eine Einheit im Canvas entspricht einem Meter. Minimap und Boden nutzen
// denselben Grundriss, Norden liegt oben (-z), unabhängig vom Seitenverhältnis.
function brush(g) {
  const fill = (p, c) => { g.fillStyle = c; g.fill(p); };
  function stroke(p, c, w, dash = []) {
    g.lineWidth = w; g.strokeStyle = c; g.setLineDash(dash); g.stroke(p);
  }
  function rect(x, y, w, h, r = 0) {
    const p = new Path2D();
    if (r) p.roundRect(x - w / 2, y - h / 2, w, h, r);
    else p.rect(x - w / 2, y - h / 2, w, h);
    return p;
  }
  function oval(x, y, r, d = r, a = 0) {
    const p = new Path2D(); p.ellipse(x, y, r, d, a, 0, TAU); return p;
  }
  function star(x, z, r, a = 0, n = 5) {
    const p = new Path2D();
    for (let i = 0; i < n * 2; i++) {
      const angle = a + PI * i / n, d = i % 2 ? r * .49 : r;
      p.lineTo(x + Math.sin(angle) * d, z - Math.cos(angle) * d);
    }
    p.closePath(); return p;
  }
  function at(x, z, a, draw) {
    g.save(); g.translate(x, z); g.rotate(a); draw(); g.restore();
  }
  function clip(p, draw) { g.save(); g.clip(p); draw(); g.restore(); }
  function paw(x, z, r, c, a = 0) {
    at(x, z, a, () => {
      g.scale(r, r);
      for (const s of [-1, 1]) {
        fill(oval(s * .69, -.18, .205, .29, s * .47), c);
        fill(oval(s * .26, -.55, .216, .29, s * .14), c);
        fill(oval(s * .22, .37, .37, .44, -s * .8), c);
      }
      fill(oval(0, .14, .37), c);
    });
  }
  return { fill, stroke, rect, oval, star, at, clip, paw };
}

function park(g, n, low) {
  const { fill, stroke, rect, oval, star, at, clip, paw } = brush(g);
  const rng = makeRng(450);
  const ivory = '#fff6dc', sand = '#ffd783', turf = '#85d86a';
  g.setTransform(n / MAP.size, 0, 0, n / MAP.size, n / 2, n / 2);
  g.lineJoin = g.lineCap = 'round';
  fill(rect(0, 0, MAP.size, MAP.size), turf);
  for (let i = 0; i < 590; i++) {
    fill(oval(240 * rng() - 120, 240 * rng() - 120, 4 + rng() * 14, 2 + rng() * 6, rng() * PI),
      ['#76d570', '#a3e467', '#72ce6f', '#9fde71'][i % 4] + 'a6');
  }
  for (const b of MAP.cylinders) if (skinOf(b) === 'palm') {
    fill(oval(b.x, b.z, 7, 5, b.h), '#52be6b88');
    fill(oval(b.x, b.z, 3, 4), '#3eae6980');
  }
  for (let i = 0; i < (low ? 1750 : 3800); i++) {
    const x = rng() * 240 - 120, z = rng() * 240 - 120, a = rng() * PI;
    const c = ['#52b570', '#bde876', '#abeb6a', '#5fc76a'][i % 4];
    fill(oval(x, z, .55, .21, a), c); fill(oval(x + .46, z + .52, .29, .15, a - 1), c);
    if (i % 15 === 0) {
      fill(star(x, z, .57, a, 6), i % 2 ? ivory : '#ff9da4'); fill(oval(x, z, .2), '#ffb031');
    }
  }
  // Strand und eine gut erkennbare Grenze am Rand der Spielfläche.
  stroke(coast, '#b8e16c', 34); stroke(coast, '#ffea9e', 29); stroke(coast, sand, 24);
  stroke(coast, '#ffe79f', 9); stroke(coast, ivory, 2);
  for (const [x, z] of MAP.bounds) for (let i = 0; i < 25; i++) {
    const u = x * .95 + rng() * 10 - 5, v = z * .95 + rng() * 10 - 5;
    fill(oval(u, v, .14 + rng() * .5, .18, rng() * PI), i % 3 ? '#f2bb6d' : ivory);
    if (i === 0) fill(star(u, v, .94, x), '#ff9155');
  }

  // Sämtliche Wege vor den Plätzen malen, damit sich Kreuzungen öffnen.
  const roads = new Path2D('M-74 -70 Q-46 -94 0 -79 Q33 -64 68 -68 Q89 -49 83 0 Q70 34 66 69 Q33 90 -3 78 Q-42 62 -70 69 Q-89 40 -80 0 Q-70 -43 -74 -70 Z');
  const spokes = new Path2D('M-80 0 Q-43 7 0 0 T83 0 M0 -82 Q-6 -44 0 0 T-3 83 M-75 -72 L66 69 M-74 73 L70 -70');
  for (const [w, c] of [[10.8, '#72bc62'], [9.7, '#ffefab'], [8.1, '#fbb469'], [7.25, '#ffcd83']]) {
    stroke(roads, c, w); stroke(spokes, c, w);
  }
  stroke(roads, ivory, .4, [2.3, 2.2]); stroke(spokes, ivory, .4, [2.3, 2.2]);
  for (const [x, z] of MAP.finals.slice(1)) {
    fill(oval(x, z, 12.4), '#ffedac'); fill(oval(x, z, 11.6), '#f7b16a');
    fill(oval(x, z, 10.9), '#ffcf8d'); stroke(oval(x, z, 9), ivory, .36, [1, 1.36]);
    fill(star(x, z, 6.7, x > 0 ? .2 : -.2), '#fbb272'); paw(x, z, 2.5, '#ffeaa0');
  }

  plaza(g);

  // Die Wasserfläche ist ein flaches, gefliestes Planschbecken.
  const splash = new Path2D('M-102 -77 Q-100 -101 -69 -96 Q-49 -94 -50 -77 C-49 -59 -72 -63 -72 -48 Q-85 -36 -99 -53 Q-106 -62 -102 -77Z');
  stroke(splash, ivory, 4.2); stroke(splash, '#55b8df', 3.3); stroke(splash, ivory, 2.9, [2.2, 1.7]);
  fill(splash, '#39cddc');
  clip(splash, () => {
    stroke(splash, '#469dd2', 2);
    for (let i = -102; i < -40; i += 2.3) {
      fill(rect(i, -73, .1, 62), '#90f3e9'); fill(rect(-76, i, 60, .1), '#90f3e9');
    }
    for (let i = 0; i < 90; i++) {
      const x = -103 + 53 * rng(), z = -96 + 51 * rng();
      fill(oval(x, z, rng() * 2 + .3, .27, -.24), '#86f5ed');
      if (i % 6 === 0) stroke(oval(x, z, 1.3), '#a4fff3', .21);
    }
    for (let i = 0; i < 3; i++) stroke(oval(-93, -71, 4.7 + i * 1.5, 4 + i * 1.4), ivory, .32, [4, 1]);
    for (const x of [-81, -75, -69, -63]) stroke(rect(x, -74, .4, 25), '#478ace', .18, [2, 1]);
  });
  // Sugar Shores · Zuckerguss und Pfefferminzbonbons.
  const sweet = rect(-1, -83, 50, 45, 14);
  stroke(sweet, ivory, 3.2); stroke(sweet, '#ff5b84', 3, [2.2, 2.6]); fill(sweet, '#ffa9c3');
  clip(sweet, () => {
    at(0, -83, -.5, () => { for (let j = -36; j <= 36; j += 5) fill(rect(j, 0, 2, 80), '#ffbed2'); });
    for (let i = 0; i < 100; i++) {
      const x = rng() * 50 - 26, z = -106 + rng() * 45;
      at(x, z, rng() * PI, () => fill(rect(0, 0, 1.2, .42, .21), hex(trim[i % 5])));
    }
    fill(oval(-1, -79, 9), ivory);
    for (let i = 0; i < 8; i++) at(-1, -79, i * PI / 4, () =>
      fill(new Path2D('M0 0 Q0 -6 3 -8.2 Q4.5 -7.9 6 -6.3 Q1 -4 0 0'), '#f55878'));
  });

  // Star Pier · Fischgrät-Pier unter dem Riesenrad.
  at(71, -71, PI / 4, () => {
    const pier = rect(0, 0, 52, 39, 6);
    stroke(pier, '#994944', 2); stroke(pier, '#ffe39a', 1.3); fill(pier, '#df9654');
    clip(pier, () => {
      for (let i = -20; i < 20; i += 1.6) {
        fill(rect(0, i, 54, 1.47), i < 0 ? '#f7be75' : '#fbb066');
        for (let j = -27 + rng() * 10; j < 26; j += 10) {
          fill(rect(j, i, .14, 1.58), '#bc7348'); fill(oval(j + .38, i, .12), '#81414d');
        }
      }
      for (const x of [-17, 17]) {
        fill(rect(x, 0, 4, 41), '#d44052');
        for (let i = -15; i < 21; i += 4) fill(star(x, i, 1.54), '#ffdd72');
      }
      fill(star(0, 3, 15), '#c54a4b'); fill(star(0, 3, 13.5), '#ffda59');
      fill(star(0, 3, 8), ivory);
    });
  });

  // Turbo Track · die Mittellinie führt durch die Unterführung.
  const race = new Path2D('M83 -18 C83 -38 109 -35 109 -11 L109 10 Q109 30 90 30 L76 30 C47 30 53 -3 70 -3 Q83 -3 83 -18 Z');
  stroke(race, ivory, 11.3); stroke(race, '#fa4e58', 11, [1.5, 1.55]);
  stroke(race, '#434563', 9); stroke(race, '#5b5a74', 7.7);
  stroke(race, '#fff0d5', .37, [2.2, 2.8]);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++)
    fill(rect(105.5 + i, j, 1, 1), (i + j) % 2 ? ivory : '#222648');
  const pit = rect(84, 21, 24, 14, 2);
  fill(pit, '#86849b'); stroke(pit, '#f4c855', .28);
  for (let x = 74; x <= 94; x += 4) fill(rect(x, 17, .23, 6), ivory);
  for (const [x, z, a] of [[83, -18, PI], [109, 9, 0], [80, 30, Q], [55.75, 13.5, PI]])
    at(x, z, a, () => { for (const o of [-2, 0, 2]) at(0, o, 0, () =>
      fill(new Path2D('M-3 -1 L0 .5 L3 -1 L3 0 L0 1.5 L-3 0Z'), '#ffce56')); });

  // Plunder Port · eine begehbare Schatzkarte im Sand.
  const dunes = new Path2D('M51 48 Q65 36 94 49 L102 71 L92 87 L74 99 Q44 96 42 72 Q40 61 51 48 Z');
  fill(dunes, sand); stroke(dunes, '#ffeb9f', 2.2);
  for (let i = 0; i < 230; i++) fill(oval(48 + rng() * 49, 49 + rng() * 44, rng() * .8, .18, -.35), '#edaa5b');
  stroke(new Path2D('M93 55 C36 24 40 82 66 72 S42 52 51 77 S94 74 90 88'), '#bf7041', .5, [1.4, 1.55]);
  for (const [x, z] of [[90, 88], [58, 74]]) for (const a of [-.65, .65])
    at(x, z, a, () => fill(rect(0, 0, 1.3, 8, .5), '#db3e37'));
  for (const a of [0, PI / 4]) fill(star(67, 56, a ? 5 : 7, a, 4), a ? ivory : '#b57842');
  stroke(oval(67, 56, 4.8), '#b57842', .24);

  // Burger Bluff · Schachbrettmuster auf der Terrasse des Drive-ins.
  const patio = rect(-3, 84, 49, 43, 12);
  stroke(patio, '#ff7658', 2); fill(patio, '#f6c281');
  clip(patio, () => {
    for (let i = -10; i < 8; i++) for (let j = -8; j < 8; j++) {
      const c = (i + j) % 2 ? (j === -5 || j === 5 ? '#ed4e61' : '#79dfc7') : ivory;
      fill(rect(i * 3, 84 + j * 3, 3.04, 3.04), c);
    }
    fill(oval(-3, 78, 8), '#dd3655'); fill(oval(-3, 78, 7.3), '#ff6849');
    fill(star(-3, 78, 6, -.25), '#fff7df'); fill(star(-3, 78, 4.3, -.25), '#ffcb44');
  });

  // Pixel Pit · Raster und ein freundlicher Pixelkrake.
  const arcade = new Path2D('M-86 46 H-58 V50 H-51 V56 H-45 V83 H-50 V90 H-56 V96 H-91 V91 H-97 V55 H-86Z');
  stroke(arcade, '#38286d', 3); stroke(arcade, '#ff74d2', 1.6); fill(arcade, '#573996');
  clip(arcade, () => {
    for (let j = -26; j < 29; j += 3) {
      fill(rect(-70 + j, 70, .13, 55), '#8f63d4'); fill(rect(-70, 70 + j, 55, .13), '#8f63d4');
    }
    for (let j = 0; j < 95; j++) {
      const x = -94 + Math.floor(rng() * 16) * 3, z = 46 + Math.floor(rng() * 17) * 3;
      fill(rect(x + 1.5, z + 1.5, 2.84, 2.84), j % 3 ? '#6844ae' : '#8659c8');
    }
    for (const z of [54, 86]) for (let x = -89; x < -47; x += 3) fill(rect(x, z, 1.1, 1.1), '#ffe362');
    pixelPet.forEach((row, j) => [...row].forEach((v, i) => {
      if (v !== '.') fill(rect(-74 + (i - 4) * 2, 69 + (j - 3) * 2, 2.04, 2.04), v === 'x' ? '#45eddd' : '#2c2757');
    }));
  });
  // Rumble Ruins · teils überwachsene Stufen und Sonnenmosaik.
  for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
    if (Math.hypot(i, j) + rng() > 7.7) continue;
    const c = ['#58b87a', '#7ccd78', '#9bd486', '#86bf83'][Math.floor(rng() * 4)];
    fill(rect(-81 + i * 3.8, j * 3.8, 3.64, 3.64, .5), c);
  }
  fill(star(-80, 0, 12.6, 0, 12), '#417e66'); fill(oval(-80, 0, 9.5), '#fac257');
  fill(oval(-80, 0, 8.3), '#428878'); stroke(oval(-80, 0, 7), '#98cf8c', .8, [1.6, 1.16]);
  paw(-80, 0, 5.5, '#ffda5c', -.1);

  shadows(g);
}

function plaza(g) {
  const { fill, stroke, rect, oval, star, at, clip, paw } = brush(g), ivory = '#fff6dc';
  // Paw Plaza · rote und blaue Ecken, bedruckte Ringmatte.
  fill(oval(0, 0, 27), ivory); fill(oval(0, 0, 26.3), '#723fad');
  fill(oval(0, 0, 25.8), '#ab73d9'); stroke(oval(0, 0, 23.8), '#ffd78b', .5, [2, 1]);
  for (let i = 0; i < 24; i++) at(0, 0, i * TAU / 24, () => {
    fill(new Path2D('M-3 25 L0 10 L3 25 Z'), '#8449ba');
    fill(star(0, -21, 1.16), '#ffe9ad');
  });
  fill(oval(0, 0, 17), '#30265c'); fill(oval(0, 0, 16.4), '#ff5270');
  clip(oval(0, 0, 16.4), () => fill(rect(-9, 0, 18, 34), '#509dff'));
  stroke(oval(0, 0, 14.4), ivory, .58); fill(oval(0, 0, 13.2), '#ffcb48');
  for (let i = 0; i < 16; i++) at(0, 0, i * TAU / 16, () =>
    fill(new Path2D('M-2.25 12.9 L0 2 L2.25 12.9 Z'), '#ffac3e'));
  stroke(oval(0, 0, 12.8), '#ffe693', .57);
  fill(oval(0, 0, 8.2), '#522368'); fill(oval(0, 0, 7.6), '#f73b60');
  paw(0, .28, 6.6, '#b32750', -.14); paw(0, -.32, 6.6, ivory, -.14);
  for (let i = 0; i < 8; i++) fill(star(10.4 * Math.cos(i * PI / 4), 10.4 * Math.sin(i * PI / 4), 1.45), ivory);
}

function shadows(g, center = false) {
  const { at, fill, rect, oval } = brush(g);
  // Kontaktschatten auf den Grund backen. Keinerlei zusätzliche Schatten-Pässe.
  for (const b of [...MAP.ramps, ...MAP.boxes, ...MAP.cylinders]) {
    if (center && Math.hypot(b.x, b.z) > 36) continue;
    if (b.y > 0 && skinOf(b) !== 'bridge') continue;
    const palm = skinOf(b) === 'palm';
    for (const k of [.4, .05]) {
      at(b.x + k * b.h, b.z + k * b.h * .62, -(b.rot || 0), () => {
        const p = b.r ? oval(0, 0, b.r + k, b.r + .14) : rect(0, 0, b.w + k * 1.6, b.d + k, .32);
        fill(p, '#30185344');
        if (palm && k > .1) {
          for (let i = 0; i < 4; i++) fill(oval(0, 0, 3.7, .89, i * PI / 4), '#19435025');
        }
      });
    }
  }
}

const pixelPet = ['..x...x..','...xxx...','..xxxxx..','.xxoxoxx.','xxxxxxxxx','x.xxxxx.x','x.x...x.x','...x.x...'];

function minimap(terrain, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d'), { fill, stroke, rect, oval, at, clip } = brush(g);
  // Gleicher Maßstab wie auf der Absprungkarte, auch bei breiten Ansichten.
  const px = MAP.size * 1.02 / Math.min(w, h);
  g.setTransform(1 / px, 0, 0, 1 / px, w / 2, h / 2);
  g.imageSmoothingQuality = 'high'; g.lineJoin = 'round';
  fill(rect(0, 0, w * px, h * px), '#16b5d5');
  stroke(coast, '#56dede', 12); stroke(coast, '#e3fff2', 4.2); stroke(coast, '#406b83', 2);
  clip(coast, () => g.drawImage(terrain, -HALF, -HALF, MAP.size, MAP.size));
  for (const b of [...MAP.ramps, ...MAP.boxes, ...MAP.cylinders]) {
    const skin = skinOf(b);
    at(b.x, b.z, -(b.rot || 0), () => {
      const ramp = b.y === undefined;
      const p = b.r ? oval(0, 0, skin === 'palm' ? 2 : b.r) : rect(0, 0, b.w, b.d, .24);
      stroke(p, '#251d48', Math.max(.82, 1.5 * px)); fill(p, ramp ? '#ffe1a7' : hex(color[skin]));
      if (ramp) {
        for (const z of [-1.6, 1.5]) at(0, z, 0, () =>
          stroke(new Path2D('M-1.5 -.6 L0 .55 L1.5 -.6'), '#ae623a', Math.max(.44, px * .68)));
      } else if (b.r) {
        if (skin === 'palm') fill(oval(0, 0, .77), '#166443');
        else if (b.r > 1) fill(oval(-.18 * b.r, -.34 * b.r, .57 * b.r, .35 * b.r, -.45), '#ffffff55');
      } else {
        fill(rect(0, .5 * b.d - .44, b.w, .82), '#32174954');
        fill(rect(0, -.5 * b.d + .28, b.w, .52), '#fff5c485');
      }
    });
  }
  if (Math.min(w, h) >= 280) {
    g.font = '700 7px Fredoka, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 1.7;
    g.strokeStyle = '#221943'; g.fillStyle = '#fffced';
    for (const p of MAP.pois) {
      const z = p.z - p.r * .23;
      g.strokeText(p.name, p.x, z, 48); g.fillText(p.name, p.x, z, 48);
    }
  }
  return canvas;
}

// Flache, mit dem Farbton des Spiels reagierende Materialien wie in brawl/world.js.
function painted(texture, water = false) {
  texture.colorSpace = T.NoColorSpace;
  return new T.ShaderMaterial({
    uniforms: { atlas: { value: texture }, tick: { value: 0 }, tint: mood.tint, dim: mood.dim },
    vertexShader: `varying vec2 vUv; varying float depth;
      void main(){
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vUv = uv; depth = length(p.xyz);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `uniform sampler2D atlas; uniform vec3 tint; uniform float tick, dim;
      varying vec2 vUv; varying float depth;
      void main(){
        vec3 c;
        ${water ? `
          vec2 p = (vUv - .5) * 1200.;
          float swell = sin(p.x*.18 + p.y*.091 + tick*.49);
          float crest = sin(p.y*1.47 + swell*1.58 - tick);
          float k = crest + sin(p.x*.51 - p.y*.37 + tick*.74)
                    + sin(p.x*.63 + p.y*.81 + tick*.46) + .4*swell;
          vec2 shift = vec2(crest, sin(p.y*.63 - p.x*.39 + tick)) * .41;
          c = texture2D(atlas, .5 + (p+shift)/320.).rgb;
          float far = smoothstep(132., 322., length(p));
          c = mix(c, vec3(.31,.71,.95), far);
          float glint = smoothstep(2.62, 2.96, k) * clamp(1.-.22*fwidth(k),0.,1.);
          c += (1. - far) * (.032 * smoothstep(1.75, 2., k) + .52 * glint);
        ` : 'c = texture2D(atlas, vUv).rgb;'}
        c *= tint * (1. - dim * .97 * smoothstep(5., 13., depth));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}

function sea(g, n) {
  const { stroke, oval, fill } = brush(g), rng = makeRng(53);
  g.fillStyle = '#209edb'; g.fillRect(0, 0, n, n);
  g.setTransform(n / 320, 0, 0, n / 320, n / 2, n / 2);
  g.lineJoin = g.lineCap = 'round';
  for (const [w, c] of [[70, '#209edb'], [46, '#17bbdf'], [24, '#2ad5d9'], [12, '#68e9df'], [4, '#abfbe9']])
    for (let i = 0; i < 6; i++) stroke(coast, c + '5c', w + 2 * (3 - i));
  for (let i = 0; i < 1950; i++) {
    const x = rng() * 306 - 153, z = rng() * 306 - 153;
    if (Math.max(Math.abs(x), Math.abs(z)) > 90) fill(oval(x, z, .6 + rng() * 2, .23, .28), '#dfffff54');
  }
  stroke(coast, '#e5fffd', 6.2, [4, 4, .7, 10]); stroke(coast, '#ffffff', 3.6);
}

function terrain(root, low) {
  const n = low ? 1536 : 3072;
  const tex = canvasTex(n, n, (g, size) => park(g, size, low));
  tex.anisotropy = low ? 2 : 8;
  const face = new T.ShapeGeometry(new T.Shape(MAP.bounds.map(([x, z]) => new T.Vector2(x, -z))));
  face.rotateX(-Q);
  const { position, uv } = face.attributes;
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, .5 + position.getX(i) / MAP.size, .5 - position.getZ(i) / MAP.size);
  root.add(new T.Mesh(face, painted(tex)));
  // Ein scharfer Druck für die Nahansicht im Ring, ohne die gesamte
  // Insel in derselben Texeldichte anlegen zu müssen.
  let print;
  if (!low) {
    const radius = 26.9, n = 1536;
    print = canvasTex(n, n, g => {
      g.translate(n / 2, n / 2); g.scale(n / (radius * 2), n / (radius * 2));
      plaza(g); shadows(g, true);
    });
    print.anisotropy = 8;
    const mat = painted(print);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -1;
    root.add(new T.Mesh(new T.CircleGeometry(radius, 96).rotateX(-Q), mat));
  }
  const water = new T.Mesh(new T.PlaneGeometry(1200, 1200), painted(canvasTex(low ? 512 : 1024, low ? 512 : 1024, sea), true));
  water.rotation.x = -Q; water.position.y = -1.5; root.add(water);
  return { tex, print, water };
}

// Gemeinsame, einfache Grundformen. Die Ortsgruppen werden danach einmal
// gebündelt, sodass nicht jede Strebe und jeder Zuckerguss ein Drawcall bleibt.
function kit(low) {
  const cube = new T.BoxGeometry(), sphere = new T.SphereGeometry(1, low ? 8 : 12, low ? 5 : 8);
  const bead = new T.SphereGeometry(1, low ? 5 : 7, 4), starFace = starShape(5, 1, .52);
  const round = new Map();
  function cylinder(sides, bottom) {
    const key = sides + '/' + bottom;
    if (!round.has(key)) round.set(key, new T.CylinderGeometry(1, bottom, 1, sides));
    return round.get(key);
  }
  function box(p, c, x, y, z, w, h, d, edge = 0) {
    return add(p, cube, c, [x, y, z], [w, h, d], low ? 0 : edge);
  }
  function orb(p, c, x, y, z, w, h = w, d = w, edge = 0) {
    return add(p, w < .5 && h < .5 && d < .5 ? bead : sphere, c, [x, y, z], [w, h, d], low ? 0 : edge);
  }
  function cyl(p, c, x, y, z, r, h, base = r, edge = 0, sides) {
    return add(p, cylinder(sides || (r < .55 ? 7 : low ? 10 : 16), base / r), c, [x, y, z], [r, h, r], low ? 0 : edge);
  }
  function ring(p, c, x, y, z, r, thickness, flat = false, edge = 0) {
    const m = add(p, new T.TorusGeometry(r, thickness, low ? 5 : 8, low ? 16 : 26), c, [x, y, z], null, low ? 0 : edge);
    if (flat) m.rotation.x = -Q;
    return m;
  }
  // Abgeflachte Kuppen mit einer gerundeten Kante. Auch wer am Rand
  // landet, steht nahe der sichtbaren Oberfläche des Kollisionszylinders.
  function cushion(p, c, base, r, h, bevel) {
    const e = bevel, b = Math.min(.24 * h, bevel);
    const curve = [[0,0], [r-b,0], [r-.21*b,.34*b], [r,b], [r,h-e],
      [r-.1*e,h-.43*e], [r-.39*e,h-.11*e], [r-e,h], [0,h]];
    const shape = new T.LatheGeometry(curve.map(([a,d]) => new T.Vector2(a,d)), low ? 16 : 24);
    return add(p, shape, c, [0, base, 0], null, low ? 0 : 1);
  }
  function rod(p, c, a, b, r, edge = 0) {
    const v = V(...b).sub(V(...a)), h = v.length(), mid = v.clone().multiplyScalar(.5).add(V(...a));
    const o = cyl(p, c, mid.x, mid.y, mid.z, r, h, r, edge, low ? 5 : 7);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
    return o;
  }
  function star(p, c, x, y, z, r, angle = 0) {
    const m = add(p, starFace, c, [x, y, z], [r, r, r], 0); m.rotation.z = angle; return m;
  }
  function face(p, x, y, z, size, blush = true) {
    const f = group(p, [x, y, z]); f.scale.setScalar(size);
    for (const s of [-1, 1]) {
      orb(f, ink, s * .53, .05, 0, .16, .25, .1);
      orb(f, white, s * .53 - .035, .14, .084, .065);
      if (blush) orb(f, pink, s * .85, -.21, -.045, .19, .09, .065);
      rod(f, ink, [0, -.24, .09], [s * .17, -.13, .06], .044);
    }
  }
  function cat(p, x, y, z, r, c) {
    const f = group(p, [x, y, z]); f.scale.setScalar(r);
    for (const s of [-1, 1]) {
      orb(f, c, s * .43, .54, 0, .35, .46, .24).rotation.z = -.34 * s;
      orb(f, pink, s * .44, .61, .15, .21, .25, .13);
    }
    orb(f, c, 0, 0, 0, 1, .8, .56, .9);
    face(f, 0, -.08, .53, .68);
  }
  return { low, box, orb, cyl, ring, rod, star, face, cat, cushion };
}

function panels(p, c, faces, both = false) {
  const a = [];
  for (const f of faces) for (let i = 2; i < f.length; i++) {
    a.push(...f[0], ...f[i - 1], ...f[i]);
    if (both) a.push(...f[0], ...f[i], ...f[i - 1]);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3)); g.computeVertexNormals();
  return add(p, g, c, undefined, undefined, 0);
}

function beach(p) {
  for (const [top, base, c] of [[0, -.28, 0xffdf8d], [-.28, -.77, 0xf4a15e], [-.77, -1.6, 0xbe694c]]) {
    panels(p, c, MAP.bounds.map(([x, z], i) => {
      const [a, b] = MAP.bounds[(i + 1) % MAP.bounds.length];
      return [[x, top, z], [a, top, b], [a, base, b], [x, base, z]];
    }));
  }
}

function slope(p, b, { box, low }) {
  const w = b.w / 2, d = b.d / 2, h = b.h, len = Math.hypot(b.d, h);
  const A = [-w, 0, -d], B = [w, 0, -d], D = [-w, h, d], E = [w, h, d];
  panels(p, color[skinOf(b)], [[A, D, E, B], [A, [-w, 0, d], D], [B, E, [w, 0, d]], [D, [-w, 0, d], [w, 0, d], E]]);
  const top = group(p, [0, h / 2, 0]); top.rotation.x = -Math.atan(h / b.d);
  const boards = ['ship', 'pier'].includes(skinOf(b));
  box(top, boards ? 0xf6b269 : 0xffbb54, 0, 0, 0, b.w - .3, .046, len);
  for (const s of [-1, 1]) {
    box(top, cream, s * (w - .23), .026, 0, .31, .045, len);
    if (!low) for (let i = -2; i <= 2; i++)
      box(top, ink, s * (w - .23), .06, i * len / 5, .33, .046, .34);
  }
  if (boards && !low) for (let i = 1; i < 12; i++)
    box(top, wood, 0, .033, len * (i / 12 - .5), b.w - .8, .017, .06);
  for (const k of [-.24, 0, .24]) for (const s of [-1, 1]) {
    box(top, bark, s * .72, .05, len * k - .12, 1.82, .04, .64).rotation.y = s * .47;
    box(top, cream, s * .72, .074, len * k, 1.78, .04, .49).rotation.y = s * .47;
  }
}

// Vier Fronten im lokalen Koordinatensystem, Blick jeweils nach außen.
function sides(p, w, d, draw) {
  for (let i = 0; i < 4; i++) {
    const wall = group(p); wall.rotation.y = i * Q;
    draw(group(wall, [0, 0, (i % 2 ? w : d) / 2]), i % 2 ? d : w, i);
  }
}

function platform(p, b, kit) {
  const { low, box, cyl, orb, star } = kit;
  const { w, d } = b, h = b.h - b.y, kind = skinOf(b);
  const [base, top, band] = {
    stand: [plum, b.x > 0 ? red : blue, yellow], pool: [0x149baa, mint, white],
    cake: [berry, 0xffb2c8, cream], diner: [red, mint, cream], arcade: [plum, violet, teal],
    bridge: [ink, navy, yellow], temple: [0x3d6462, 0x8ebb96, gold],
    pier: [wood, 0xffcb74, red], ship: [0x793846, 0xe9964c, yellow],
  }[kind];
  const ship = kind === 'ship', board = ship || kind === 'pier', stripe = Math.min(.31, h * .28);
  box(p, base, 0, h / 2, 0, w, h - .05, d, 1.15);
  box(p, top, 0, h - stripe / 2, 0, w + .04, stripe, d + .04, .65);
  box(p, band, 0, h - stripe * 1.33, 0, w + .09, stripe * .67, d + .09);
  if (kind !== 'bridge') box(p, band, 0, .23, 0, w + .04, .29, d + .04);
  for (const s of [-1, 1]) {
    box(p, band, (w / 2 - .46) * s, h + .015, 0, .22, .04, d - .7);
    box(p, band, 0, h + .015, (d / 2 - .46) * s, w - .7, .04, .22);
  }
  if (board || kind === 'pool') {
    if (!low) for (let z = 1; z < d; z++)
      box(p, board ? wood : 0x43c6c0, 0, h + .012, z - d / 2, w - 1.25, .034, .073);
    for (const s of [-1, 1]) for (const t of [-1, 1])
      cyl(p, base, s * (w / 2 - .75), h + .026, t * (d / 2 - .75), .29, .063);
  } else if (kind === 'stand') {
    for (const x of [-3.5, 0, 3.5]) star(p, cream, x, h + .045, 0, 1.53).rotation.x = -Q;
  } else if (kind === 'cake') {
    for (let i = 0; i < (low ? 18 : 38); i++)
      box(p, trim[i % 5], Math.sin(81 * i) * 10.7, h + .04, Math.cos(47 * i) * 4.6, .84, .082, .26).rotation.y = 4 * i;
  } else if (kind === 'bridge') {
    for (let x = -9; x <= 9; x += 3) box(p, white, x, h + .02, 0, 1.56, .044, .33);
  } else if (kind === 'arcade') {
    for (const x of [-8, -4, 0, 4, 8]) box(p, pink, x, h + .02, 0, .12, .045, d - 1.2);
    for (const z of [-3, 0, 3]) box(p, pink, 0, h + .02, z, w - 1.2, .045, .12);
  }
  sides(p, w, d, (f, width) => {
    const repeat = (n, draw) => {
      for (let i = 0; i < n; i++) draw(width * ((i + .5) / n - .5), width / n, i);
    };
    if (board) {
      repeat(Math.round(width / 3.5), x => {
        if (ship) {
          cyl(f, gold, x, h * .5, .07, .65, .14, .65, .76).rotation.x = Q;
          cyl(f, ink, x, h * .5, .16, .49, .09).rotation.x = Q;
          if (!low) orb(f, sky, x - .13, h * .57, .22, .2, .08, .04).rotation.z = .5;
        } else {
          box(f, bark, x, 1, .046, .55, 1.87, .19);
          if (!low) orb(f, yellow, x, 1.3, .14, .17);
        }
      });
    } else if (kind === 'cake') {
      for (const y of [.94, 2.05]) box(f, y > 1 ? pink : cream, 0, y, .05, width, .66, .115);
      repeat(Math.ceil(width / (low ? 2 : 1.2)), (x, a, i) => {
        orb(f, cream, x, h - .59, .06, a * .56, .55 + .43 * (i % 3 === 0), .18);
        if (!low) orb(f, red, x, 1.16, .14, .26, .3, .11);
      });
    } else if (kind === 'temple') {
      for (let j = 0; j < 3; j++) repeat(Math.round(width / 3.3) + j % 2, (x, a, i) =>
        box(f, [0x789986, 0x699584, 0x528172][(i + j) % 3], x, .88 + j, .074, a - .08, .91, .19, .38));
    } else if (kind === 'bridge') {
      repeat(Math.floor(width / 1.45), x => box(f, yellow, x, .28, .025, .55, .36, .1).rotation.z = .52);
    } else if (kind === 'stand') {
      box(f, top, 0, 1.23, .04, width - .12, 1.45, .1);
      repeat(Math.floor(width / 2.2), x => star(f, cream, x, 1.24, .11, .64));
    } else {
      const tape = kind === 'arcade' ? 0xff49ae : kind === 'pool' ? white : yellow;
      box(f, tape, 0, 2.51, .09, width - .12, .21, .17);
      repeat(Math.round(width / 3.4), (x, a, i) => {
        box(f, ink, x, 1.39, .08, a - .18, 1.8, .18);
        box(f, kind === 'arcade' ? (i % 2 ? pink : teal) : sky, x, 1.48, .18, a - .5, 1.35, .06);
        if (!low) box(f, white, x - .45, 1.48, .22, .31, 1.35, .04).rotation.z = -.4;
      });
    }
  });
}

// Alle Schilder teilen sich einen Texturatlas und einen Drawcall. Die Fronten
// werden aus den Gebäudekanten berechnet, auch am gedrehten Pier.
function signs(root, low) {
  const motifs = [
    ['PAW PLAZA', red], ['PAW PLAZA', blue], ['SPLASH!', teal], ['SUGAR', pink],
    ['STAR PIER', berry], ['TICKETS', red], ['TURBO', blue], ['YO HO!', wood],
    ['BURGER', coral], ['1 UP', violet], ['PAW POP', red], ['PAWZZA', gold],
    ['SLUSH', teal], ['CATNIP', pink], ['K.O. COLA', blue], ['GUARD', red],
  ];
  const n = low ? 512 : 1024;
  const tex = canvasTex(n, n, g => {
    g.scale(n / 1024, n / 1024);
    const { fill, rect, oval, star, at } = brush(g);
    g.font = '76px Titan, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = hex(ink);
    motifs.forEach(([title, c], i) => at(256 + (i % 2) * 512, 64 + Math.floor(i / 2) * 128, 0, () => {
      fill(rect(0, 0, 512, 128), hex(ink)); fill(rect(0, 0, 482, 104, 20), hex(c));
      fill(rect(0, -21, 474, 55, 15), '#ffffff36');
      for (const s of [-1, 1]) {
        fill(star(s * 206, 0, 28, s * .25), '#fff3a9');
        for (const t of [-1, 1]) fill(oval(s * 226, t * 36, 5), '#fffaf6');
      }
      g.strokeText(title, 0, 4, 344); g.fillStyle = '#fff9e2'; g.fillText(title, 0, 1, 344);
    }));
  });
  const pos = [], uv = [], indices = [];
  for (const b of MAP.boxes) {
    const put = (i, id, offset, height, width) => {
      const a = b.rot + Q * i, c = Math.cos(a), s = Math.sin(a), z = (i % 2 ? b.w : b.d) * .5 + .29;
      const j = pos.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        const x = offset + (u - .5) * width;
        pos.push(b.x + x * c + z * s, height + (v - .5) * width * .25, b.z - x * s + z * c);
        uv.push((id % 2 + .01 + u * .98) / 2, 1 - (Math.floor(id / 2) + .98 - .96 * v) / 8);
      }
      indices.push(j, j+1, j+2, j, j+2, j+3);
    };
    switch (skinOf(b)) {
      case 'stand': put(2, b.x > 0 ? 0 : 1, 0, 1.26, 5.9); break;
      case 'pool': put(0, 2, -4.6, 1.56, 6); break;
      case 'cake': put(0, 3, 0, 1.79, 8.3); break;
      case 'pier': put(0, 4, 0, 1.14, 6.7); break;
      case 'ticket': put(1, 5, 0, 1.93, 5.1); put(3, 5, 0, 1.93, 5.1); break;
      case 'garage': put(2, 6, 0, 2.13, 5.16); break;
      case 'ship': put(2, 7, 0, 1.41, 7.21); put(0, 7, 0, 1.41, 7.21); break;
      case 'diner': put(2, 8, 0, 1.83, 8); break;
      case 'arcade': put(2, 9, -3.36, 1.73, 7.3); break;
      case 'lifeguard': put(1, 15, 0, 2.14, 5.2); break;
      case 'booth':
        for (const side of [1, 3]) put(side, 10 + boothType(b), 0, 1.76, 4.21);
        break;
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  root.add(new T.Mesh(g, painted(tex)));
  return tex;
}
const boothType = b => Math.abs(b.x * 3 + b.z) % 5;

function shop(p, b, kit) {
  const { low, box, orb, star, cyl, cat } = kit, { w, h, d } = b, kind = skinOf(b);
  const garage = kind === 'garage', arcade = kind === 'cabinet';
  const variant = boothType(b);
  const accent = kind === 'booth' ? trim[variant] : color[kind];
  const top = arcade ? pink : garage ? yellow : cream;
  box(p, accent, 0, h * .5, 0, w, h, d, 1.05);
  box(p, ink, 0, .17, 0, w + .09, .34, d + .09);
  box(p, top, 0, h - .44, 0, w + .19, .24, d + .19);
  if (arcade) {
    for (const x of [-1, 1]) {
      cyl(p, x === 1 ? pink : teal, .19 * w * x, h, 0, 1, .09, 1, .6);
      cyl(p, ink, .19 * w * x, h + .05, 0, .8, .09);
      star(p, cream, .19 * w * x, h + .11, 0, .63).rotation.x = -Q;
    }
  } else for (let x = .5; x < w; x += 2)
    box(p, top, x - w / 2, h, 0, Math.min(1, w - x), .08, d);
  sides(p, w, d, (f, a, i) => {
    if (garage) {
      const n = i % 2 ? 1 : 3;
      for (let j = 0; j < n; j++) {
        const x = a * ((j + .5) / n - .5);
        box(f, ink, x, 1.69, .075, a / n - .53, 3.38, .16);
        box(f, navy, x, 1.59, .14, a / n - .98, 3.18, .18);
        if (!low) for (let y = .3; y < 3.1; y += .45) box(f, 0x505a80, x, y, .24, a / n - .99, .087, .04);
        box(f, yellow, x, .67, .24, 1, .22, .14);
        if (!low) star(f, cream, x, 2.08, .28, .78);
      }
    } else if (arcade) {
      box(f, ink, 0, h * .58, .12, a - .42, h * .55, .21);
      if (i % 2) {
        star(f, yellow, 0, h * .58, .24, h * .25);
      } else {
        const s = h * .054;
        pixelPet.forEach((row, j) => [...row].forEach((v, k) => {
          if (v === 'x') box(f, j < 4 ? teal : mint, (k - 4) * s, h * .58 - (j - 3.5) * s, .23, s, s, .1);
        }));
        for (let k = 0; k < 3; k++) cyl(f, trim[k], .58 * (k - 1), h * .17, .12, .19, .25).rotation.x = Q;
      }
      box(f, teal, 0, .41, .06, a - .34, .18, .18);
    } else {
      box(f, ink, 0, h * .55, .05, a - .7, h * .5, .13);
      box(f, navy, 0, h * .55, .13, a - 1, h * .4, .1);
      box(f, yellow, 0, h * .3, .18, a - .5, .22, .29, .45);
      if (i % 2) {
        if (kind === 'lifeguard') {
          box(f, red, 0, .63, .05, .28, .68, .12);
          box(f, white, 0, .63, .12, .76, .22, .12);
        }
      } else {
        const n = Math.round(a / .78);
        for (let j = 0; j < n; j++) {
          const x = ((j + .5) / n - .5) * a, c = j % 2 ? accent : cream;
          box(f, c, x, h - .83, .1, a / n, .55, .24);
          if (!low) orb(f, c, x, h - 1.07, .11, a / n * .5, .21, .145);
        }
        if (!low) {
          cat(f, -.78, h * .454, .16, .56, [cream, yellow, mint, pink, 0xb5beff][variant]);
          for (let j = 0; j < 3; j++)
            orb(f, trim[(variant + j) % 5], .62 + .64 * j, h * .405, .18, .28, .26, .17);
        }
      }
    }
  });
}

function prop(p, b, kit) {
  const { low, box, orb, cyl, face, star } = kit, { w, d } = b, h = b.h - b.y;
  const kind = skinOf(b), c = color[kind];
  switch (kind) {
    case 'car': {
      const paint = b.x > 80 ? blue : b.x > 0 ? red : 0xff7b49;
      box(p, paint, 0, h * .54, 0, w, h * .65, d, 1.18);
      box(p, ink, 0, h * .78, -.21, w * .88, h * .38, d * .51);
      box(p, sky, 0, h * .81, -.21, w * .78, h * .35, d * .46);
      box(p, paint, 0, h - .07, -.21, w * .75, .18, d * .26);
      box(p, cream, 0, .82 * h, 0, w * .19, .21, d + .03);
      for (const s of [-1, 1]) {
        for (const t of [-1, 1]) {
          const x = (w / 2 - .16) * s, z = t * d * .3;
          cyl(p, ink, x, .4, z, .52, .42).rotation.z = Q;
          cyl(p, yellow, x + s * .22, .4, z, .27, .12).rotation.z = Q;
          box(p, t > 0 ? yellow : red, s * .31 * w, h * .55, t * d / 2, .55, .34, .095, .74);
        }
        box(p, ink, 0, .34, s * d / 2, w - .5, .17, .155);
      }
      break;
    }
    case 'fries':
      box(p, red, 0, 1.14, 0, w, 2.28, d, 1);
      box(p, gold, 0, 2.83, 0, w - .04, 1.13, d - .04);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
        const t = 1.14 + Math.cos(i * 7 + j * 3) * .18;
        box(p, (i + j) % 2 ? yellow : gold, (i - 2.5) * .76, 2.28 + t / 2, (j - 2) * .79, .69, t, .71, .34);
      }
      for (const s of [-1, 1]) {
        const f = group(p); f.rotation.y = s < 0 ? PI : 0;
        face(f, 0, 1.16, d / 2 + .07, 1.71);
      }
      break;
    case 'idol': {
      p.rotation.y = Q;
      box(p, 0xd8792b, 0, h / 2, 0, d, h, w, 1.3);
      for (const t of [-1, 1]) {
        const f = group(p); f.rotation.y = t === 1 ? 0 : PI;
        box(f, yellow, 0, h * .52, w / 2, d - .42, h - .84, .18, 1);
        box(f, jade, 0, 1.9, w / 2 + .135, 4.45, 1.33, .17, .85);
        for (const s of [-1, 1]) {
          box(f, jade, s * 1.48, 4.79, w / 2 + .13, 2.4, 1.54, .22).rotation.z = s * .25;
          orb(f, ink, s * 1.38, 4.57, w / 2 + .28, .44, .56, .2);
          box(f, cream, s * 1.52, 2.14, w / 2 + .24, .57, .82, .13);
          star(f, gold, s * 2.5, 3.27, w / 2 + .13, .57);
        }
        box(f, gold, 0, 3.38, w / 2 + .22, 1.22, 1.29, .39, .85);
        box(f, teal, 0, 6.3, w / 2 + .19, 1.06, 1.06, .27, .85).rotation.z = PI / 4;
      }
      star(p, jade, 0, h + .035, 0, 3.3).rotation.x = -Q;
      break;
    }
    case 'hedge':
      box(p, jade, 0, h * .48, 0, w, h * .91, d, .71);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
        orb(p, [0x62c84d, 0x81d448, 0x35be63][(i + s + 1) % 3], s * .57, 1.36, (i - 2) * 1.43, .855, .61, 1);
        if (!low && i % 2) orb(p, i === 1 ? pink : yellow, s * .95, 1.82, (i - 2) * 1.43, .27);
      }
      break;
    case 'crate':
    case 'cargo':
      box(p, kind === 'crate' ? wood : jade, 0, h / 2, 0, w, h, d, .9);
      for (const s of [-1, 1]) {
        box(p, c, 0, h / 2, s * (d / 2 - .15), w + .08, h + .05, .35, .45);
        box(p, c, s * (w / 2 - .12), h / 2, 0, .28, h + .075, d + .06);
        if (kind === 'crate') box(p, yellow, 0, h, 0, .32, .082, Math.hypot(w, d) - .5).rotation.y = s * Math.atan2(w, d);
      }
      if (kind === 'cargo') for (let i = -3; i <= 3; i++)
        box(p, yellow, .86 * i, h / 2, 0, .21, h + .05, d + .1);
      break;
    case 'wafer':
      box(p, c, 0, h / 2, 0, w, h, d, .95);
      for (let i = 0; i < 3; i++) box(p, i === 1 ? pink : cream, 0, .4 + i * .55, 0, w + .04, .21, d + .03);
      for (let i = -5; i <= 5; i++) box(p, 0xffbb66, i * .68, h, 0, .12, .07, d).rotation.y = .23;
      break;
    case 'stone':
      box(p, 0x465e63, 0, h / 2, 0, w, h, d, .9);
      box(p, c, 0, h * .63, 0, w + .1, h * .76, d + .1, .6);
      box(p, 0x9ac26e, 0, h - .02, 0, w - .07, .14, d - .14);
      for (let i = -1; i <= 1; i++) box(p, gold, i * w / 3, h * .62, 0, .41, .41, d + .19).rotation.z = PI / 4;
      break;
    default: {
      const base = kind === 'float' ? teal : kind === 'pixel' ? plum : c;
      box(p, base, 0, h / 2, 0, w, h, d, .92);
      const stripes = kind === 'pierPost' || kind === 'barrier';
      const along = d > w, count = stripes ? 7 : 5;
      for (let i = 0; i < count; i += 2) {
        const x = (i + .5) / count - .5, accent = kind === 'pixel' ? pink : stripes ? yellow : cream;
        box(p, accent, along ? 0 : x * w, h / 2, along ? x * d : 0, (along ? w : w / count) + .06, h + .05, (along ? d / count : d) + .06);
      }
    }
  }
}

function palm(p, r, h, { low, cyl, orb }) {
  cyl(p, 0xb16a45, 0, h * .47, 0, r * .8, h * .94, r, .7, 8);
  cyl(p, 0x90d442, 0, h - .24, 0, r, .48, r * 1.12, 0, 9);
  const count = low ? 3 : 6;
  for (let i = 0; i < count; i++) {
    const t = (i + .7) / (count + .5);
    cyl(p, i % 2 ? 0xd58546 : 0xf4ab55, 0, t * h * .93, 0, r * (1.12 - t * .2), .23, r * (1 - t * .2), 0, 8);
  }
  const leaves = low ? 6 : 9;
  for (let i = 0; i < leaves; i++) {
    const f = group(p, [0, h - .45, 0]);
    f.rotation.y = i * 2.4 + h;
    const d = i % 3 === 0 ? 2.65 : 3.65, a = i % 3 === 0 ? .65 : .28;
    for (const s of [-1, 1]) {
      const A = [0, -.27, 0], B = [0, .51, d * .42], D = [0, a - .54, d * .79], E = [0, a - 1.57, d];
      const u = [s * .92, a - .13, d * .43], v = [s * .56, a - .86, d * .78];
      const c = [0x39b95c, 0x29a96c, 0x87d849, 0x15b77c, 0x96de48][(i + (s > 0 ? 1 : 0)) % 5];
      panels(f, c, [[A, u, B], [u, B, D, v], [v, D, E]], true);
    }
  }
  if (!low) for (const a of [0, 2, 4]) orb(p, a === 0 ? gold : bark, .68 * Math.cos(a), h - .86, .68 * Math.sin(a), .4, .55, .4);
}

function plants(p, b, kit) {
  const { low, orb, cyl } = kit, { r, h } = b;
  switch (skinOf(b)) {
    case 'palm': palm(p, r, h, kit); break;
    case 'bush':
      cyl(p, 0x248153, 0, h * .33, 0, r, .62, r * .89, .65, 8);
      for (let i = 0; i < 5; i++) {
        const x = .82 * Math.sin(i * TAU / 5), z = .82 * Math.cos(i * TAU / 5);
        orb(p, [0x74c545, 0x45c556, 0x76ca54][i % 3], x, .51, z, .83, .52, .87);
        if (!low && i % 2) orb(p, pink, x * 1.25, .98, z * 1.25, .195);
      }
      cyl(p, lime, 0, .89, 0, .78, .29, .99);
      break;
    case 'rock':
      cyl(p, 0x686f8c, 0, h * .19, 0, r * 1.054, h * .38, r * .92, .65, 10);
      cyl(p, b.x > 0 ? 0xa4a0b3 : 0x9399b7, 0, h * .62, 0, r * 1.023, h * .53, r * 1.054, 0, 10);
      cyl(p, 0xc6c6cc, 0, h * .935, 0, r * .81, h * .13, r * 1.03, .55, 10);
      if (!low) for (const s of [-1, 1]) orb(p, 0xe6d3bb, s * 1.05, .24, s * 1.34, .52, .33, .53);
  }
}

function snacks(p, kind, { h, y, r, x }, { low, box, cyl, orb, rod, ring, face, cushion }) {
  h -= y;
  switch (kind) {
    case 'cone': {
      const glaze = x > 0 ? mint : pink;
      cyl(p, 0xe58b42, 0, 1.77, 0, 3.25, 3.54, 2.7, 1.1);
      for (let i = 0; i < (low ? 8 : 15); i++) {
        const a = i * TAU / (low ? 8 : 15);
        for (const s of [-1, 1]) rod(p, 0xffbd5e, [2.82 * Math.sin(a), .1, 2.82 * Math.cos(a)],
          [3.36 * Math.sin(a + s * .54), 3.29, 3.36 * Math.cos(a + s * .54)], .117);
      }
      cyl(p, gold, 0, 3, 0, r, .59, r, .81);
      cushion(p, glaze, 3.1, r, h - 3.1, .92);
      for (let i = 0; i < 11; i++) {
        const a = i * TAU / 11;
        orb(p, glaze, Math.sin(a) * 2.69, 3.92, Math.cos(a) * 2.69, .82, .81, .82);
        box(p, trim[i % trim.length], Math.sin(a) * 1.95, h, Math.cos(a) * 1.95, .85, .18, .29).rotation.y = a * 1.5;
      }
      orb(p, red, 0, h - .12, 0, .82, .46, .82);
      face(p, 0, 5.46, r - .06, 1.96);
      break;
    }
    case 'macaron':
      cyl(p, x > 0 ? purple : pink, 0, .58, 0, r, h, r, .9);
      cyl(p, cream, 0, .58, 0, r + .075, h * .29);
      ring(p, x > 0 ? pink : berry, 0, 1, 0, r - .24, .18, true);
      break;
    case 'burger':
      p.rotation.y = PI;
      cyl(p, gold, 0, .38, 0, r, .76, r * .87, .7);
      cyl(p, 0x79bf35, 0, 1, 0, r, .45);
      for (let i = 0; i < (low ? 10 : 16); i++) {
        const a = i * TAU / (low ? 10 : 16);
        orb(p, lime, 3.84 * Math.sin(a), .99, 3.84 * Math.cos(a), .87, .32, .81);
      }
      cyl(p, bark, 0, 1.56, 0, r + .04, .81, r, .8);
      for (const a of [0, .78]) box(p, yellow, 0, 2.04, 0, 6.89, .24, 6.89).rotation.y = a;
      cyl(p, red, 0, 2.41, 0, r, .52);
      cyl(p, 0xf6903e, 0, 3, 0, r, .74, r, .56);
      cushion(p, 0xffb44d, 2.97, r, h - 2.97, .94);
      for (let i = 0; i < 23; i++) {
        const d = Math.sqrt((i + .5) / 23);
        orb(p, cream, 3.75 * d * Math.sin(i * 2.4), h - .05 * d * d,
          3.75 * d * Math.cos(i * 2.4), .33, .14, .17).rotation.y = i;
      }
      face(p, 0, 3.87, r - .03, 2.04);
      break;
    case 'gum':
    case 'shake': {
      const shake = kind === 'shake';
      cyl(p, shake ? pink : red, 0, h * .42, 0, r, h * .84, r * .85, 1.05);
      for (let i = 0; i < 3; i++) cyl(p, cream, 0, h * (.21 + i * .25), 0, r * (.91 + i * .052), .26);
      cyl(p, white, 0, h * .86, 0, r * 1.06, .38, r * 1.06, .76);
      cyl(p, teal, 0, h * .95, 0, r * .85, .3, r, .66);
      if (shake) rod(p, red, [.38, 3.67, 0], [1.54, 4.38, .08], .2);
      break;
    }
  }
}

function roundProp(p, b, kit) {
  const { low, box, orb, cyl, ring, star, cushion } = kit;
  const { r, h } = b, kind = skinOf(b);
  if (['palm', 'rock', 'bush'].includes(kind)) return plants(p, b, kit);
  if (['burger', 'shake', 'cone', 'gum', 'macaron'].includes(kind)) return snacks(p, kind, b, kit);
  switch (kind) {
    case 'duck':
      p.rotation.y = Math.atan2(.68, .17);
      cyl(p, 0xff8f2e, 0, .54, 0, r, 1.08, r * .91, .85);
      cushion(p, yellow, .68, r, h - .68, .51);
      for (const s of [-1, 1]) {
        orb(p, 0xffb333, 3.46 * s, 1.63, -.14, .66, .96, 1.99, .92);
        orb(p, ink, 1.24 * s, 3.31, 3.62, .44, .6, .19);
        orb(p, white, 1.24 * s - .12, 3.48, 3.78, .16);
        orb(p, pink, 1.88 * s, 2.69, 3.31, .51, .24, .18);
      }
      orb(p, 0xe95a1b, 0, 2, 3.53, 1.56, .43, 1.15, .8);
      orb(p, coral, 0, 2.36, 3.58, 1.75, .42, 1.28, .99);
      for (const s of [-1, 1]) orb(p, bark, s * .45, 2.75, 3.98, .13, .08, .17);
      break;
    case 'duckHead':
      cushion(p, yellow, -.32, r, h - b.y + .32, .84);
      break;
    case 'cup':
    case 'glove': {
      p.rotation.y = Math.atan2(-b.x, -b.z);
      cyl(p, navy, 0, .69, 0, r, 1.38, r, 1);
      cyl(p, cream, 0, .97, 0, r + .03, .44);
      if (kind === 'cup') {
        cyl(p, gold, 0, 2.51, 0, r, 2.26, 1.1, .9);
        for (const s of [-1, 1]) ring(p, yellow, 1.37 * s, 2.91, 0, .74, .19);
        cyl(p, yellow, 0, 3.86, 0, r, .48, r, .8);
        star(p, cream, 0, 3.34, r + .08, .85);
        cyl(p, gold, 0, 4.33, 0, r, .49, r);
        star(p, cream, 0, 4.61, 0, 1.32).rotation.x = -Q;
      } else {
        cyl(p, red, 0, 1.88, 0, 1.52, 1.02, 1.31, .9);
        cushion(p, red, 1.96, r, h - 1.96, .56);
        orb(p, red, 1.14, 2.71, .65, .72, .86, .93, .91);
        orb(p, 0xff9b91, -.64, h - .06, .58, .52, .13, .31);
        star(p, cream, 0, 3.21, r + .035, .7);
      }
      break;
    }
    case 'stick':
    case 'carousel': {
      const big = kind === 'carousel';
      const base = big ? 1.33 : 1.45;
      cyl(p, plum, 0, base / 2, 0, r, base, r, .9);
      cyl(p, big ? gold : teal, 0, .46, 0, r + .04, .29);
      if (big) {
        cyl(p, red, 0, 1.63, 0, r, .67, r, .8);
        cyl(p, cream, 0, 2.05, 0, r - .12, .38, r);
        star(p, red, 0, h + .03, 0, 3.8).rotation.x = -Q;
        for (let i = 0; i < 16; i++) orb(p, i % 2 ? yellow : mint, r * Math.cos(i * PI / 8), 1.49, r * Math.sin(i * PI / 8), .24);
      } else {
        cyl(p, navy, 0, 1.61, 0, r * .92, .47, r);
        ring(p, pink, 0, 1.81, 0, r * .97, .14, true);
        cushion(p, red, 1.81, r, h - 1.81, .56);
        orb(p, 0xffb1be, -.81, h - .03, 1.2, .81, .1, .51);
      }
      break;
    }
    case 'totem':
      cyl(p, jade, 0, h * .5, 0, r, h, r, .9, 8);
      for (const t of [.1, .8, .94]) cyl(p, gold, 0, t * h, 0, r + .11, h * .095, r + .11, .71, 8);
      for (let j = 0; j < 4; j++) {
        const f = group(p); f.rotation.y = j * Q + PI / 8;
        star(f, yellow, 0, h * .46, r - .11, 1.02);
      }
      break;
    case 'barrel':
      cyl(p, wood, 0, h / 2, 0, r, h, r, .85);
      for (const t of [.2, .81]) cyl(p, ink, 0, h * t, 0, r + .05, h * .14);
      ring(p, bark, 0, h, 0, r - .12, .125, true);
      box(p, bark, 0, h + .02, 0, .08, .05, r * 1.84);
      break;
    case 'tires':
    case 'rings': {
      const tires = kind === 'tires', n = h > 1.7 ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const c = tires ? ink : i ? teal : coral;
        const y = (i + .5) * h / n;
        const o = ring(p, c, 0, y, 0, r * .66, r * .34, true, .76);
        o.scale.z = h / (n * r * .68);
        cyl(p, tires ? navy : blue, 0, y, 0, r * .43, h / n);
        if (!low) for (let j = 0; j < 8; j++) {
          const a = j * PI / 4, t = group(p, [r * Math.sin(a), y, r * Math.cos(a)]);
          t.rotation.y = a;
          box(t, tires ? navy : cream, 0, 0, -.11, tires ? .39 : .67, .47, .3);
        }
      }
      break;
    }
  }
}

// Das Segel hängt über dem Sprungbereich. Nur der Mast belegt den Boden.
function sail(p, b, { box, cyl, orb, rod, low }) {
  p.rotation.y = -1.75;
  const h = b.h - b.y;
  cyl(p, bark, 0, h / 2, 0, b.r, h, b.r, 1);
  for (const y of [.43, 2.2, h - .31]) cyl(p, gold, 0, y, 0, .82, .44);
  const bottom = 3.74, top = h - 1.3;
  for (const y of [bottom, top]) rod(p, wood, [-8.6, y, 0], [8.6, y, 0], .21, .95);
  for (const s of [-1, 1]) {
    rod(p, bark, [7.75 * s, bottom, 0], [8.39 * s, top, 0], .084);
    rod(p, bark, [0, h, 0], [7.82 * s, top, 0], .084);
  }
  const m = low ? 4 : 7;
  function point(i, j) {
    const t = j / m;
    return [(i - 4.5) * (1.6 + t * .14), bottom + t * (top - bottom), Math.sin(PI * t) * 1.87];
  }
  for (let i = 0; i < 9; i++) {
    const stripes = [];
    for (let j = 0; j < m; j++) stripes.push([point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)]);
    panels(p, i % 2 ? cream : red, stripes, true);
  }
  // Der Totenkopf ist von beiden Zufahrten aus sichtbar.
  for (const s of [-1, 1]) {
    const f = group(p, [0, (bottom + top) / 2, s === 1 ? 1.89 : .65]);
    f.rotation.y = s < 0 ? PI : 0;
    cyl(f, ink, 0, 0, 0, 3.81, .14, 3.81, 1).rotation.x = Q;
    for (const d of [-1, 1]) {
      rod(f, cream, [-2.31, -1.89 * d, .11], [2.31, 1.89 * d, .11], .26);
      for (const t of [-1, 1]) for (const j of [-1, 1]) orb(f, cream, 2.31 * t + j * .18, 1.89 * t * d - j * .21 * d, .11, .34);
    }
    orb(f, white, 0, .39, .32, 1.93, 1.68, .26);
    box(f, white, 0, -.91, .38, 2.24, 1.16, .44);
    for (const d of [-1, 1]) {
      orb(f, ink, .76 * d, .32, .59, .54, .61, .12).rotation.z = -.28 * d;
      box(f, ink, .37 * d, -1.29, .58, .18, .55, .095);
    }
    orb(f, ink, 0, -.45, .59, .18, .26, .12);
  }
}

// Das Riesenrad steht vor Star Pier, hinter der Küste. Beim Drehen
// kompensieren die Gondeln die Radbewegung, der Boden bleibt horizontal.
function wheel(root, fixed, kit, moving) {
  const { low, box, orb, ring, rod, cyl, star, cat } = kit;
  const base = group(fixed, [98, 0, -98]); base.rotation.y = -PI / 4;
  const radius = 13, y = 17, n = low ? 8 : 12;
  box(base, bark, 0, -.61, 0, 26, 2.45, 12, 1.1);
  box(base, gold, 0, .51, 0, 26.3, .38, 12.4);
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    rod(base, blue, [t * 7.4, 0, s * 4.5], [0, y, s * 2.35], .65, 1.03);
    cyl(base, red, t * 7.4, 1.28, s * 4.5, 1.11, 1.24, 1.27);
  }
  rod(base, gold, [0, y, -3.8], [0, y, 3.8], 1.13, 1.02);
  const mount = group(root, [98, y, -98]); mount.rotation.y = -PI / 4;
  const axle = group(mount), rim = group(axle), seats = [];
  for (const s of [-1, 1]) {
    ring(rim, red, 0, 0, 1.46 * s, radius, .48, false, 1.01);
    ring(rim, yellow, 0, 0, 1.46 * s, radius - 1.6, .24);
    const logo = group(base, [0, y, s * 3.81]); logo.rotation.y = s < 0 ? PI : 0;
    cyl(logo, red, 0, 0, 0, 3.85, .59, 3.85, 1.1).rotation.x = Q;
    star(logo, yellow, 0, 0, .39, 3.57);
    if (!low) cat(logo, 0, -.19, .74, 1.65, cream);
  }
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, x = Math.sin(a) * radius, z = Math.cos(a) * radius, c = trim[i % 5];
    rod(rim, cream, [0, 0, 0], [x, z, 1.51], .21, .67);
    if (!low) rod(rim, yellow, [0, 0, 0], [x, z, -1.51], .21);
    for (const s of [-1, 1]) {
      orb(rim, yellow, x, z, s * 1.88, .54);
      if (!low) for (const u of [.25, .5, .75]) {
        const t = a + u * TAU / n;
        orb(rim, u === .5 ? mint : white, Math.sin(t) * radius, Math.cos(t) * radius, s * 1.85, .23);
      }
    }
    const seat = group(axle, [x, z, 0]);
    cyl(seat, c, 0, -1.87, 0, 1.69, 1.32, 1.32, .94, 10);
    cyl(seat, white, 0, -1.29, 0, 1.73, .27, 1.73);
    cyl(seat, c, 0, .07, 0, .89, .71, 1.89, .86);
    for (const s of [-1, 1]) rod(seat, navy, [s * 1.33, -1.31, 0], [s * 1.32, -.16, 0], .092);
    if (!low) cat(seat, 0, -.89, 0, .7, i % 2 ? yellow : cream);
    bake(seat); seats.push(seat);
  }
  bake(rim);
  moving.push(t => {
    axle.rotation.z = t * .113;
    for (const seat of seats) seat.rotation.z = -axle.rotation.z;
  });
}

// Kleine Silhouetten am Horizont. Alle liegen außerhalb der begehbaren Insel.
function offshore(root, fixed, kit, moving) {
  const { low, box, orb, rod, cyl } = kit;
  const rng = makeRng(631);
  const islands = [
    [-153, -102, 16, 'cove'], [-199, 33, 23, 'volcano'], [-149, 111, 9, 'cliff'],
    [-112, 159, 13, 'cove'], [17, 184, 14, 'cliff'], [158, 113, 11, 'cove'],
    [186, -20, 14, 'beacon'], [87, -188, 18, 'cliff'], [-71, -164, 10, 'cove'],
  ];
  for (const [x, z, r, kind] of islands) {
    const p = group(fixed, [x, -1.51, z]);
    p.rotation.y = Math.atan2(-x, -z);
    // Heller Flachwassersaum, kleine vorgelagerte Felsen und versetzte Kronen.
    for (const [k, y, c] of [[1.49, .07, 0x2ad3e0], [1.16, .095, 0x7af3ee], [1, .13, 0xfff4c7]])
      cyl(p, c, 0, y, 0, r * k, .075, r * k, 0, 12).scale.z *= .8;
    cyl(p, 0xffcf81, 0, 1.08, 0, r * .74, 1.89, r * .96, .53, 9).scale.z *= .82;
    for (let j = 0; j < 4; j++) {
      const u = j % 2 ? 1 : -1, s = r * (.17 + .2 * rng());
      orb(p, j < 2 ? 0x81a9b3 : 0x4799a9, u * (.66 + rng() * .51) * r, .36, (.38 - .47 * rng()) * r, s, s * rng() + .6, s * .73);
    }
    if (kind === 'beacon') {
      cyl(p, 0x596d8e, 0, 2.2, 0, 6.38, 1.18, 7.1, 1);
      for (let j = 0; j < 5; j++) cyl(p, j % 2 ? cream : red, 0, 4.4 + j * 3.2, 0, 4.56 - .48 * j, 3.2, 5.04 - .48 * j);
      cyl(p, ink, 0, 18.8, 0, 3.24, .68);
      cyl(p, yellow, 0, 20.64, 0, 2.28, 3);
      cyl(p, red, 0, 23.15, 0, .24, 2.36, 3.4, .79);
      for (let j = 0; j < 8; j++) {
        const a = j * PI / 4;
        cyl(p, navy, 2.23 * Math.cos(a), 20.64, 2.23 * Math.sin(a), .17, 3.1);
      }
      for (let j = 0; j < 3; j++) cyl(p, navy, 0, 5 + j * 6.31, 4.82 - j, .72, .27).rotation.x = Q;
      box(p, bark, 0, 4.47, 4.96, 1.62, 3.2, .43);
      orb(p, cream, 1.04, 20.48, 1.91, .68, 1.1, .39);
    } else if (kind === 'cove') {
      palm(group(p, [-r * .32, 1.93, 0]), .8, r * .78, kit);
      if (!low) palm(group(p, [r * .23, 1.93, -r * .21]), .71, r * .61, kit);
      for (const s of [-1, 1]) orb(p, s > 0 ? 0x67c875 : 0x34a880, s * r * .24, 2.31, r * .17, r * .31, 1.41, r * .16);
    } else if (kind === 'cliff') {
      for (let i = -1; i <= 1; i++) {
        const h = r * (.3 + .91 * rng()), q = r * (.34 + rng() * .16);
        const u = i * r * .41;
        cyl(p, 0x5989a5, u, h / 2 + 1.9, 0, q * .72, h, q, .7, 7);
        cyl(p, 0x4fc181, u, h + 2, 0, q * .65, 1.55, q * .77, .46, 7);
      }
    } else {
      cyl(p, 0x736395, 0, 12, 0, 6.81, 20, 17.44, .67, 9);
      cyl(p, 0xb96979, 0, 21.81, 0, 6.7, 2.9, 7.94, .67, 9);
      cyl(p, red, 0, 23.42, 0, 6.91, 1);
      for (let i = 0; i < 5; i++) orb(p, i === 0 ? coral : 0xffc9bb, i * i * .86, 25.9 + 3.68 * i, 0, 3 + i, 2.68 + i * .53, 4.5);
      for (let i = -2; i <= 2; i++) orb(p, 0x209c79, i * 6.44, 2.77, 12, 5, 3.65 + rng() * 3, 5);
    }
  }
  if (low) return;
  for (const [x, z, c] of [[-133, -49, yellow], [135, 33, red], [-50, 129, teal], [37, -141, pink]]) {
    const boat = group(root, [x, -1.22, z]); boat.rotation.y = x * .064;
    cyl(boat, bark, 0, 0, 0, 2, 1.36, 1.51, 1).scale.z *= 2.1;
    box(boat, cream, 0, .77, 0, 3, .27, 5.41);
    rod(boat, wood, [0, .68, 0], [0, 9, 0], .165);
    panels(boat, c, [[[0, 8.84, 0], [.12, 1.34, 0], [-.21, 1.38, 3.5]]], true);
    panels(boat, white, [[[0, 7.43, -.43], [.12, 1.34, -.43], [.38, 1.38, -3.26]]], true);
    bake(boat);
    moving.push(t => {
      boat.position.y = -1.26 + Math.sin(t * 1.7 + z) * .2;
      boat.rotation.z = Math.sin(t * 1.3 + x) * .116;
    });
  }
}

// Eigene Transform-Hierarchie je Instanz. Nur die Geometrie und die Materialien
// sind pro Stufe geteilt, damit auch volle Runden wenig Speicher beanspruchen.
function chest(tier, { box, cyl, star, low }) {
  const p = new T.Group(), c = [null, teal, purple, red][tier];
  const hardware = tier === 1 ? cream : yellow;
  const body = group(p), lid = group(p, [0, .59, -.46]);
  // Scharnier hinten. Die Szene dreht den Deckel unabhängig vom Unterteil.
  lid.name = 'Lid';
  box(body, ink, 0, .29, 0, 1.37, .56, .93);
  box(body, c, 0, .32, 0, 1.39, .34, .95);
  box(body, ink, 0, .55, 0, 1.43, .08, .99);
  box(body, gold, 0, .585, 0, 1.25, .04, .84);
  box(body, ink, 0, .603, 0, 1.12, .04, .69);
  box(lid, ink, 0, .137, .46, 1.4, .29, .96);
  box(lid, c, 0, .16, .46, 1.41, .22, .98);
  box(lid, c, 0, .315, .46, 1.33, .105, .75);
  for (const s of [-1, 1]) {
    box(body, hardware, .49 * s, .32, 0, .14, .5, .97);
    box(lid, hardware, .49 * s, .18, .46, .14, .395, 1);
  }
  box(lid, ink, 0, -.012, .98, .42, .4, .089);
  box(lid, hardware, 0, 0, 1.03, .345, .32, .071);
  cyl(lid, ink, 0, .015, 1.083, .076, .04).rotation.x = Q;
  if (!low) box(lid, ink, 0, -.06, 1.08, .081, .11, .031);
  for (let i = 0; i < tier; i++)
    star(lid, cream, (i - (tier - 1) * .5) * .27, .374, .46, .15).rotation.x = -Q;
  p.name = 'Chest ' + tier;
  bake(body); bake(lid);
  return p;
}

export function buildMap({ quality = 'high' } = {}) {
  const low = quality === 'low', root = new T.Group(), shapes = kit(low), moving = [];
  root.name = MAP.name;
  const { tex, water, print } = terrain(root, low), regions = new Map();
  const fixed = group(root);
  beach(fixed);
  for (const b of [...MAP.boxes, ...MAP.ramps, ...MAP.cylinders]) {
    const key = Math.floor((b.x + HALF) / 48) + 5 * Math.floor((b.z + HALF) / 48);
    if (!regions.has(key)) regions.set(key, group(root));
    const p = group(regions.get(key), [b.x, b.y ?? 0, b.z]);
    p.rotation.y = b.rot || 0;
    const kind = skinOf(b);
    if (kind === 'mast') sail(p, b, shapes);
    else if (b.r) roundProp(p, b, shapes);
    else if (b.y === undefined) slope(p, b, shapes);
    else if (['stand', 'cake', 'pool', 'pier', 'temple', 'ship', 'diner', 'arcade', 'bridge'].includes(kind)) platform(p, b, shapes);
    else if (['ticket', 'lifeguard', 'cabinet', 'garage', 'booth'].includes(kind)) shop(p, b, shapes);
    else prop(p, b, shapes);
  }
  for (const region of regions.values()) bake(region);
  wheel(root, fixed, shapes, moving);
  offshore(root, fixed, shapes, moving);
  bake(fixed);
  const templates = [1, 2, 3].map(tier => chest(tier, shapes));
  // Nur eigene Geometrien und Texturen freigeben, niemals die in art.js
  // gemeinsam mit Kämpfern und anderen Arenen genutzten Materialien.
  const owned = new Set([tex, water.material.uniforms.atlas.value, signs(root, low)]);
  if (print) owned.add(print);
  for (const g of [root, ...templates]) g.traverse(o => {
    if (!o.isMesh) return;
    owned.add(o.geometry);
    if (!o.material.userData.paint && !o.material.userData.ink) owned.add(o.material);
  });
  let clock = 0;
  return {
    group: root,
    update(dt, time) {
      clock = time ?? (clock + dt);
      water.material.uniforms.tick.value = clock;
      for (const animate of moving) animate(clock);
    },
    chestModel(tier) {
      const model = (templates[tier - 1] ?? templates[0]).clone();
      model.userData.lid = model.getObjectByName('Lid');
      return model;
    },
    minimap(w, h) { return minimap(tex.image, w, h); },
    dispose() {
      root.removeFromParent(); root.clear();
      for (const item of owned) item.dispose();
      owned.clear(); moving.length = 0;
    },
  };
}
