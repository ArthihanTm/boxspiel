// Das Kolosseum: Sand, Tore, Tribünen, Publikum, Himmel und Wetter.
import { T, V, C, add, oval, rbox, band, group, bake, starShape, canvasTex, clamp, lerp, mood } from '../art.js';
import { makeRng } from '../rng.js';
import { BLOCKS, R, gateAngle } from './sim.js';
import { fanGeometry } from './models.js';

const TAU = Math.PI * 2, WALL = R + .45, HIGH = 3.4, ROWS = 9, GATE = .112; // halber Öffnungswinkel
const SPREAD = 18; // die Blutkarte deckt -18 bis 18 Meter ab
const raw = t => { t.colorSpace = T.NoColorSpace; return t; };

// Geometrie nach innen kehren, damit man sie aus der Arena sieht
function inward(g) {
  const ix = g.index, n = g.attributes.normal;
  for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  return g;
}
const fog = `uniform vec3 uTint; uniform float uDim;
  vec3 air(vec3 c, float d){ return c * uTint * (1. - uDim * .97 * smoothstep(5., 13., d)); }`;
function surface(map, side = T.FrontSide, dim = 1) {
  return new T.ShaderMaterial({ side, uniforms: { uMap: { value: raw(map) }, uTint: mood.tint, uDim: dim ? mood.dim : { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying float vD; ${fog} void main(){ gl_FragColor=vec4(air(texture2D(uMap,vUv).rgb,vD),1.); }` });
}

function sand(g, w) {
  const rng = makeRng(77), mid = w / 2;
  g.fillStyle = '#eebf84'; g.fillRect(0, 0, w, w);
  g.translate(mid, mid);
  const m = w / (SPREAD * 2);
  for (let i = 0; i < 150; i++) {
    const a = rng() * TAU, r = Math.sqrt(rng()) * mid;
    g.save(); g.translate(Math.cos(a) * r, Math.sin(a) * r); g.rotate(rng() * TAU);
    g.fillStyle = ['#e6b274', '#f5cc95', '#e2a96b'][i % 3];
    g.beginPath(); g.ellipse(0, 0, (14 + rng() * 60) * w / 2048, (7 + rng() * 22) * w / 2048, 0, 0, TAU); g.fill(); g.restore();
  }
  const ring = (r, t, c) => { g.strokeStyle = c; g.lineWidth = t * m; g.beginPath(); g.arc(0, 0, r * m, 0, TAU); g.stroke(); };
  ring(16.7, 1.5, '#d8995c'); ring(15.7, .14, '#fff0cf'); ring(8.9, .3, '#dd9d60'); ring(8.5, .1, '#fff0cf');
  for (let i = 0; i < 16; i++) { // Strahlen im Mittelkreis
    g.rotate(TAU / 16); g.fillStyle = i % 2 ? '#e0a264' : '#f8d7a6';
    g.beginPath(); g.moveTo(-.28 * m, 4 * m); g.lineTo(0, 8.2 * m); g.lineTo(.28 * m, 4 * m); g.fill();
  }
  for (let i = 0; i < 260; i++) {
    const a = rng() * TAU, r = Math.sqrt(rng()) * mid, s = (1.5 + rng() * 4) * w / 2048;
    g.fillStyle = i % 2 ? '#b97d4a' : '#fff3dc';
    g.beginPath(); g.ellipse(Math.cos(a) * r, Math.sin(a) * r, s * 1.5, s, a, 0, TAU); g.fill();
  }
}
// Boden mit Blut (r), Brandflecken (g) und Eis. Alles in Weltkoordinaten.
function ground(decals) {
  return new T.ShaderMaterial({
    uniforms: { uMap: { value: raw(canvasTex(2048, 2048, sand)) }, uStain: { value: decals }, uFrost: { value: 0 }, uTint: mood.tint, uDim: mood.dim },
    vertexShader: 'varying vec3 vW; varying float vD; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vec4 p=viewMatrix*w; vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform sampler2D uMap,uStain; uniform float uFrost; varying vec3 vW; varying float vD; ${fog}
      float crack(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 o=fract(sin(vec2(dot(i+g,vec2(127.1,311.7)),dot(i+g,vec2(269.5,183.3))))*43758.5); float d=length(g+o-f); if(d<a){b=a;a=d;}else if(d<b)b=d; }
        return b-a; }
      void main(){
        vec2 uv=vec2(vW.x,-vW.z)/${(SPREAD * 2).toFixed(1)}+.5;
        vec3 c=texture2D(uMap,uv).rgb;
        float ice=smoothstep(.0,.12,uFrost*1.2-.14-.02*length(vW.xz)*(1.-uFrost)*3.);
        if(ice>0.){ float k=crack(vW.xz*.42); vec3 f=mix(vec3(.62,.86,.98),vec3(.80,.95,1.),smoothstep(.1,.6,k)); f=mix(vec3(.98),f,smoothstep(.02,.05,k));
          f+=.10*smoothstep(.55,.6,fract((vW.x+vW.z)*.11+.2*sin(vW.x*.4))); c=mix(c,f,ice*.93); }
        vec4 s=texture2D(uStain,uv);
        c=mix(c,vec3(.17,.1,.13),smoothstep(.3,.62,s.g)*.82);
        float b=smoothstep(.40,.47,s.r);
        float up=texture2D(uStain,uv+vec2(-.0022,.0022)).r, sl=s.r-up;
        vec3 blood=mix(vec3(.48,.02,.11),vec3(.80,.05,.15),smoothstep(.47,.60,s.r));
        blood=mix(blood,vec3(1.,.42,.42),smoothstep(.10,.2,sl)*smoothstep(.5,.6,s.r)*.75);
        c=mix(c,blood,b);
        gl_FragColor=vec4(air(c,vD),1.);
      }`,
  });
}

const SLOGANS = ['FRESH ORGANS', 'HEADS WILL ROLL', 'INSIDES OUT', 'PLEASE DO NOT DIE', 'LOST AN ARM? TOUGH!', 'TODAY: LIVER', 'DONATE TISSUE', 'HAPPILY HEADLESS'];
function boards(n) {
  return canvasTex(2048, 270, (g, w, h) => {
    g.fillStyle = '#5c3aa8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#38206f'; g.fillRect(0, h - 46, w, 46); g.fillStyle = '#a781f0'; g.fillRect(0, 0, w, 20);
    for (let i = 0; i < 26; i++) { g.fillStyle = '#4c2f92'; g.fillRect(i * 80, 20, 5, h - 66); }
    const colors = ['#ff5c74', '#ffd45e', '#35d0c8', '#ff9d52'];
    for (let i = 0; i < 2; i++) {
      const x = w * (.25 + i * .5), c = colors[(n * 2 + i) % 4];
      g.fillStyle = '#1b1f3b'; g.beginPath(); g.roundRect(x - 445, 44, 890, 154, 26); g.fill();
      g.fillStyle = c; g.beginPath(); g.roundRect(x - 433, 55, 866, 130, 18); g.fill();
      g.fillStyle = '#1b1f3b'; g.font = '74px Titan, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(SLOGANS[(n * 2 + i) % 8], x, 124, 800);
    }
  });
}
const sky = (g, w, h) => {
  const b = g.createLinearGradient(0, 0, 0, h), rng = makeRng(5);
  for (const [at, c] of [[0, '#140f3f'], [.3, '#2a1b6b'], [.47, '#6d3fae'], [.56, '#ff8f8f'], [1, '#2b1b59']]) b.addColorStop(at, c);
  g.fillStyle = b; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const y = rng() * rng() * h * .45, r = .8 + rng() * 2.3;
    g.fillStyle = ['#fff6e3', '#cdbbff', '#ffd9f2'][i % 3]; g.globalAlpha = .4 + rng() * .6;
    g.beginPath(); g.arc(rng() * w, y, r, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
};

function stands(root) {
  const g = group(root), q = Math.PI / 2;
  for (let i = 0; i < ROWS; i++) {
    const r = WALL + .55 + i * 1.35, y = HIGH + .2 + i * .86;
    add(g, new T.RingGeometry(r, r + 1.36, 72), i % 2 ? 0x6746b4 : 0x7351c4, [0, y, 0], undefined, 0).rotation.x = -q;
    add(g, inward(new T.CylinderGeometry(r, r, .9, 72, 1, true)), i % 2 ? 0x3c2578 : 0x452c88, [0, y - .43, 0], undefined, 0);
  }
  for (let i = 0; i < 4; i++) { // Brüstung je Viertel
    const from = gateAngle(i) + GATE, span = q - 2 * GATE;
    const wall = new T.Mesh(inward(new T.CylinderGeometry(WALL, WALL, HIGH, 28, 1, true, from, span)), null);
    const uv = wall.geometry.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, 1 - uv.getX(k));
    wall.material = surface(boards(i)); wall.position.y = HIGH / 2; root.add(wall);
    add(g, new T.RingGeometry(WALL - .12, WALL + .6, 28, 1, from - q, span), 0xb491ff, [0, HIGH + .02, 0], undefined, 0).rotation.x = -q;
    add(g, inward(new T.CylinderGeometry(WALL - .12, WALL - .12, .3, 28, 1, true, from, span)), 0x9a73ee, [0, HIGH - .13, 0], undefined, 0);
  }
  // Oberer Kranz aus Bögen
  const top = WALL + .55 + ROWS * 1.35, base = HIGH + ROWS * .86;
  add(g, inward(new T.CylinderGeometry(top, top, 5.4, 64, 1, true)), 0x33206a, [0, base + 2.4, 0], undefined, 0);
  for (let i = 0; i < 40; i++) {
    const a = i / 40 * TAU, x = Math.sin(a) * (top - .25), z = Math.cos(a) * (top - .25);
    const p = group(g, [x, base + 2.2, z]); p.rotation.y = a;
    add(p, rbox(.7, 4.6, .7, .15), 0x8a63dd, [0, 0, 0], undefined, 0);
    add(p, rbox(1.1, .5, .9, .15), 0xb28cff, [0, 2.4, 0], undefined, 0);
    oval(p, i % 2 ? 0xffd45e : 0xff7f9d, [0, 3.05, 0], [.36, .4, .36], 0, 10);
  }
  bake(g);
}

function gate(root, i) {
  const g = group(root), a = gateAngle(i); g.rotation.y = a; // +z zeigt nach außen
  const solid = group(g);
  for (const k of [-1, 1]) {
    add(solid, rbox(1.25, 5.6, 1.5, .18), 0x8e66e2, [k * 2.5, 2.8, WALL + .1]);
    add(solid, rbox(1.55, .55, 1.8, .16), 0xc3a2ff, [k * 2.5, 5.6, WALL + .1]);
    add(solid, rbox(1.5, .6, 1.75, .16), 0x4c2f92, [k * 2.5, .3, WALL + .1]);
    add(solid, new T.ConeGeometry(.75, 1.5, 4), C.red, [k * 2.5, 6.6, WALL + .1]).rotation.y = Math.PI / 4;
    add(solid, starShape(5, .42), C.yellow, [k * 2.5, 3.5, WALL - .67], undefined, 0).rotation.y = Math.PI;
  }
  add(solid, rbox(3.95, 1.5, 1.3, .18), 0x6f49c2, [0, 4.05, WALL + .15]);
  // Totenkopf über dem Tor
  const skull = group(solid, [0, 4.15, WALL - .55]);
  oval(skull, 0xfff3d6, [0, .12, 0], [.55, .5, .3], 3, 20); add(skull, rbox(.55, .3, .4, .08), 0xfff3d6, [0, -.36, -.03]);
  for (const k of [-1, 1]) { oval(skull, C.ink, [k * .21, .1, -.24], [.15, .17, .1], 0, 14); add(skull, rbox(.04, .2, .05, .01), C.ink, [k * .09, -.38, -.23], undefined, 0); }
  // Gang nach draußen
  const inner = inward(new T.BoxGeometry(3.75, 3.5, 11));
  inner.setIndex([...inner.index.array].slice(0, 30)); // ohne Wand zur Arena
  add(solid, inner, 0x2f1d62, [0, 1.72, WALL + 5.2], undefined, 0);
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { add(solid, rbox(.2, 3.3, .3, .06), 0x5a3da3, [s * 1.82, 1.65, WALL + 1.6 + k * 2.4], undefined, 0); oval(solid, 0xffc65c, [s * 1.7, 2.5, WALL + 1.6 + k * 2.4], [.13, .19, .13], 1.5, 10); }
  add(solid, new T.PlaneGeometry(3.7, 11), 0xb07c50, [0, .012, WALL + 5.2], undefined, 0).rotation.x = -Math.PI / 2;
  bake(solid);
  const bars = group(g, [0, 0, WALL - .05]);
  for (let k = -3; k <= 3; k++) { add(bars, band(.06, 3.4), C.steel, [k * .52, 1.75, 0], undefined, 1.8); add(bars, new T.ConeGeometry(.08, .2, 6), C.steel, [k * .52, .04, 0], undefined, 0).rotation.x = Math.PI; }
  for (const y of [.8, 1.8, 2.8]) add(bars, rbox(3.7, .1, .09, .03), 0x7f8bb8, [0, y, 0], undefined, 1.8);
  bake(bars); bars.position.y = 3.4;
  return { bars, open: 1 };
}

function obstacles(root, mat) {
  const g = group(root);
  for (const b of BLOCKS) {
    const o = group(g, [b.x, 0, b.z]);
    if (b.r > 3) {
      add(o, band(b.r, b.h, .05), 0x8a5fd8, [0, b.h / 2, 0], undefined, 3);
      add(o, band(b.r + .06, .16, .04), C.yellow, [0, b.h - .1, 0], undefined, 2);
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; oval(o, i % 2 ? C.red : C.cream, [Math.sin(a) * (b.r + .02), .28, Math.cos(a) * (b.r + .02)], [.13, .13, .13], 1.8, 10); }
    } else if (b.h > 2) {
      add(o, band(b.r, .7, .08), 0x5b3aa6, [0, .35, 0]); add(o, band(b.r * .82, b.h - .6), 0xa47ff0, [0, b.h / 2, 0]);
      for (const y of [1.2, 3, 4.8]) add(o, band(b.r * .88, .2, .04), C.yellow, [0, y, 0], undefined, 1.8);
      add(o, band(b.r, .5, .08), 0x5b3aa6, [0, b.h - .1, 0]); add(o, band(b.r * .7, .35, .05), C.ink, [0, b.h + .25, 0]);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; const s = add(o, new T.ConeGeometry(.09, .34, 6), C.steel, [Math.sin(a) * b.r * .95, 2.1, Math.cos(a) * b.r * .95], undefined, 1.6); s.rotation.set(Math.PI / 2, 0, -a, 'YXZ'); s.rotation.y = a; s.rotation.z = 0; }
    } else {
      add(o, band(b.r, b.h - .02, .08), 0xb5623c, [0, b.h / 2 - .01, 0], undefined, 3);
      for (const y of [.2, .8]) add(o, band(b.r + .03, .11, .03), C.steel, [0, y, 0], undefined, 1.8);
    }
    if (b.h < 2) { const d = new T.Mesh(new T.CircleGeometry(b.r - .09, 40), mat); d.rotation.x = -Math.PI / 2; d.position.set(b.x, b.h + .004, b.z); root.add(d); }
  }
  bake(g);
}

const shirts = [0xb67aea, 0xff7d84, 0x45cfc9, 0xffc24d, 0xf27cc0, 0x6f95f5, 0xfff1d6], furs = [0xf8c998, 0xda8967, 0xd49cfc, 0x8cdb55, 0x80d4e0, 0xffbd94, 0xca7846];
function crowd(root) {
  const uniforms = { uTime: { value: 0 }, uCheer: { value: 0 }, uTint: mood.tint, uDim: mood.dim };
  const mat = new T.ShaderMaterial({ uniforms,
    vertexShader: `attribute vec3 tint, aShirt, aSkin; attribute float aPhase; uniform float uTime,uCheer; varying vec3 vN,vEye,vTint;
      void main(){
        vTint = tint.r>.998&&tint.g>.998 ? aShirt : tint.r>.99&&tint.g>.99 ? aSkin : tint;
        vec3 q=position; float s=uTime*(2.1+fract(aPhase)*1.4)+aPhase*6.3;
        float jump=abs(sin(uTime*(5.+fract(aPhase*7.)*2.)+aPhase*9.))*uCheer;
        q.y+=.035*sin(s)+jump*.42; q.x+=q.y*.09*sin(s*.7)*(1.+uCheer);
        if(abs(position.x)>.27) q.y+=uCheer*(.28+.12*sin(uTime*13.+aPhase*8.+position.x*9.));
        vec4 p=modelViewMatrix*instanceMatrix*vec4(q,1.);
        vN=normalMatrix*mat3(instanceMatrix)*normal; vEye=-p.xyz; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec3 vN,vEye,vTint; ${fog}
      void main(){ vec3 n=normalize(vN); float l=dot(n,normalize(vec3(-.54,.82,.57)));
        vec3 c=mix(vTint*vec3(.52,.44,.72)+vec3(.03,.02,.09),vTint*vec3(.92,.86,.95),smoothstep(-.1,-.04,l));
        c=mix(vec3(.106,.122,.231),c,smoothstep(.16,.3,dot(n,normalize(vEye))));
        c = mix(c,vec3(.23,.13,.42),.25+.28*smoothstep(9.,33.,length(vEye)));
        gl_FragColor=vec4(air(c,length(vEye)*.45),1.); }` });
  const rng = makeRng(31), dummy = new T.Object3D(), geos = [0, 1, 2].map(fanGeometry);
  const color = (list, out) => { const c = new T.Color(list[Math.floor(rng() * list.length)]).convertLinearToSRGB(); out.push(c.r, c.g, c.b); };
  for (let sector = 0; sector < 8; sector++) for (let kind = 0; kind < 3; kind++) {
    const mats = [], shirt = [], skin = [], phase = [];
    for (let row = 0; row < ROWS - 1; row++) {
      const r = WALL + 1.15 + row * 1.35, n = Math.floor(TAU * r / 1.02 / 8);
      for (let i = 0; i < n; i++) {
        if ((i + row) % 3 !== kind) continue;
        const a = (sector + (i + .5 + (row % 2) * .3) / n) / 8 * TAU, off = Math.abs(((a + .785) % (Math.PI / 2)) - .785);
        if (off < (row < 2 ? .2 : .03) || rng() < .07) continue;
        dummy.position.set(Math.sin(a) * r, HIGH + .3 + row * .86, Math.cos(a) * r);
        dummy.rotation.set(0, a + Math.PI + (rng() - .5) * .3, 0); dummy.scale.setScalar(1.12 + rng() * .3); dummy.updateMatrix();
        mats.push(dummy.matrix.clone()); color(shirts, shirt); color(furs, skin); phase.push(rng() * 10);
      }
    }
    const geo = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'tint']) geo.setAttribute(k, geos[kind].attributes[k]);
    geo.setIndex(geos[kind].index);
    geo.setAttribute('aShirt', new T.InstancedBufferAttribute(new Float32Array(shirt), 3));
    geo.setAttribute('aSkin', new T.InstancedBufferAttribute(new Float32Array(skin), 3));
    geo.setAttribute('aPhase', new T.InstancedBufferAttribute(new Float32Array(phase), 1));
    const mesh = new T.InstancedMesh(geo, mat, mats.length);
    mats.forEach((m, i) => mesh.setMatrixAt(i, m));
    root.add(mesh);
  }
  return uniforms;
}

// Regen, Schnee, Glut und Blutregen aus einem einzigen Aufruf
function weather(scene) {
  const n = 620, base = new T.PlaneGeometry(1, 1), geo = new T.InstancedBufferGeometry(), seed = new Float32Array(n * 3), rng = makeRng(3);
  geo.index = base.index; geo.setAttribute('position', base.attributes.position);
  for (let i = 0; i < n * 3; i++) seed[i] = rng();
  geo.setAttribute('aSeed', new T.InstancedBufferAttribute(seed, 3)); geo.instanceCount = n;
  const u = { uMove: { value: V() }, uEye: { value: V() }, uVel: { value: V(0, -1, 0) }, uSize: { value: new T.Vector2(.02, .5) }, uColor: { value: new T.Vector4(1, 1, 1, 0) } };
  const mesh = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 aSeed; uniform vec3 uMove,uEye,uVel; uniform vec2 uSize; varying vec2 vP;
      void main(){ vec3 box=vec3(22.,13.,22.); vec3 w=mod(aSeed*box+uMove*(.8+.4*aSeed.x)-uEye,box)-box*.5+uEye;
        vec4 a=viewMatrix*vec4(w,1.); vec3 d=(viewMatrix*vec4(uVel,0.)).xyz; vec2 t=normalize(d.xy+vec2(.0001)); vP=position.xy*2.;
        float s=.6+aSeed.y*.8; a.xyz+=d*position.y*uSize.y*s; a.xy+=vec2(-t.y,t.x)*position.x*uSize.x*s; gl_Position=projectionMatrix*a; }`,
    fragmentShader: 'uniform vec4 uColor; varying vec2 vP; void main(){ if(dot(vP,vP)>1.) discard; gl_FragColor=uColor; }' }));
  mesh.frustumCulled = false; scene.add(mesh);
  const kinds = {
    storm: [V(2, -21, 0), [.03, .62], [.74, .84, 1, .75]], frost: [V(.8, -1.7, .4), [.085, .085], [1, 1, 1, .95]],
    meteor: [V(.6, 1.4, .3), [.07, .07], [1, .6, .2, .95]], frenzy: [V(0, -15, 0), [.045, .5], [.78, .03, .13, .85]],
  };
  let level = 0, now = null;
  return (kind, dir, dt, eye) => {
    if (kinds[kind]) now = kind;
    level = lerp(level, kinds[kind] ? 1 : 0, 1 - Math.exp(-3 * dt)); mesh.visible = level > .02;
    if (!now || !mesh.visible) return;
    const [v, size, color] = kinds[now], wind = now === 'storm' ? 9 : 0, vel = u.uVel.value.copy(v);
    vel.x += Math.sin(dir) * wind; vel.z += Math.cos(dir) * wind;
    u.uMove.value.addScaledVector(vel, dt); vel.normalize();
    u.uSize.value.set(...size); u.uColor.value.set(color[0], color[1], color[2], color[3] * level); u.uEye.value.copy(eye);
  };
}

const LOOK = { // Farbstimmung je Ereignis
  storm: [.6, .66, .9], frost: [.86, .97, 1.08], meteor: [1.08, .78, .66], moon: [.8, .76, 1.12], frenzy: [1.12, .62, .64], dark: [.5, .48, .7], saws: [1, .95, .92], roulette: [1.02, .94, 1.06],
};

export function makeWorld(scene, decals) {
  const root = group(scene), floorMat = ground(decals);
  const floor = new T.Mesh(new T.CircleGeometry(WALL + .25, 80), floorMat); floor.rotation.x = -Math.PI / 2; root.add(floor);
  stands(root); obstacles(root, floorMat);
  const gates = [0, 1, 2, 3].map(i => gate(root, i)), fans = crowd(root), fall = weather(scene);
  const dome = new T.Mesh(new T.SphereGeometry(70, 32, 20), surface(canvasTex(2048, 1024, sky), T.BackSide, 0)); root.add(dome);
  const glowTex = canvasTex(256, 256, g => { const l = g.createRadialGradient(128, 128, 10, 128, 128, 128); l.addColorStop(0, '#fffbe6'); l.addColorStop(.62, '#fff2c4'); l.addColorStop(.66, '#ffe9b455'); l.addColorStop(1, '#ffe9b400'); g.fillStyle = l; g.fillRect(0, 0, 256, 256); g.fillStyle = '#e6d3a6'; for (const [x, y, r] of [[100, 95, 16], [150, 140, 24], [105, 160, 12], [165, 92, 9]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } });
  const moon = new T.Sprite(new T.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false })); moon.position.set(28, 33, -40); root.add(moon);
  let cheer = 0, hype = 0, flash = 0, moonSize = 8;
  const tint = V(1, 1, 1), opened = [0, 0, 0, 0];

  return {
    root,
    cheer(x) { hype = Math.min(1, Math.max(hype, x)); },
    flash(x) { flash = Math.max(flash, x); },
    openGate(yaw) { const i = ((Math.round((yaw - Math.PI) / (Math.PI / 2)) % 4) + 4) % 4; opened[i] = 1.1; },
    update(dt, time, kind, dir, intro, eye, calm) {
      hype *= Math.exp(-.55 * dt); cheer = lerp(cheer, hype, 1 - Math.exp(-7 * dt)); flash *= Math.exp(-7 * dt);
      fans.uTime.value = time; fans.uCheer.value = cheer;
      tint.fromArray(LOOK[kind] ?? [1, 1, 1]);
      mood.tint.value.lerp(tint, 1 - Math.exp(-2.5 * dt));
      if (flash > .02 && !calm) mood.tint.value.addScalar(flash * .12);
      mood.dim.value = lerp(mood.dim.value, kind === 'dark' ? 1 : 0, 1 - Math.exp(-3 * dt));
      floorMat.uniforms.uFrost.value = clamp(floorMat.uniforms.uFrost.value + (kind === 'frost' ? .55 : -.4) * dt);
      moonSize = lerp(moonSize, kind === 'moon' ? 34 : 8, 1 - Math.exp(-1.4 * dt)); moon.scale.setScalar(moonSize);
      fall(kind, dir, dt, eye);
      gates.forEach((g, i) => {
        opened[i] -= dt; const up = intro || opened[i] > 0;
        g.open = clamp(g.open + (up ? 5 : -1.6) * dt); g.bars.position.y = 3.4 * g.open * g.open;
      });
    },
  };
}
export { SPREAD, sky, weather, LOOK, surface }; // auch für die Battle-Royale-Welt
