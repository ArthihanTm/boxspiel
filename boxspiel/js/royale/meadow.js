// Gras, Blumen und Kleinkram am Boden rund um die Kamera. Reiner Schmuck: niemand bleibt daran hängen, nichts versteckt sich darin.
// Alles steht fest in Kacheln, die beim Näherkommen entstehen. Wind, Biegen und Ausblenden macht die Grafikkarte.
import { T, C, mood, AIR, SHADE, outdoor } from '../art.js';
import { BIOMES, WATER, biomes, heightAt, roadGap } from './land.js';
import { growth, SOIL } from './ground.js';
import { vn } from './light.js';

const TILE = 6, FEET = 8;
// Je Gegend: Halme je Quadratmeter, Höhe, Farbe der Spitze, dazu Blumen und feste Teile (Kiesel, Muscheln, Pilzknöpfe)
const KIND = {
  meadow: { blades: 2.7, high: .36, tip: 0xc4f783, flowers: .13, bits: 0 },
  city: { blades: 1.5, high: .24, tip: 0xbce886, flowers: .02, bits: 0, patch: true },
  snow: { blades: .22, high: .26, tip: 0xffffff, flowers: 0, bits: .1, solid: [0xffffff, 0xdbe7fb] },
  ash: { blades: .3, high: .3, tip: 0x3d2f3c, flowers: 0, bits: .16, solid: [0x4a3d4e, 0xff7a2e] },
  desert: { blades: .42, high: .34, tip: 0xd9a24a, flowers: .008, bits: .09, solid: [0xd9935f, 0xc97f4d] },
  swamp: { blades: 1.7, high: .52, tip: 0x9fe8c4, flowers: .02, bits: .08, solid: [0x9364dc, 0x7af0d0] },
  meat: { blades: .7, high: .3, tip: 0xb3264a, flowers: 0, bits: .1, solid: [0xfff0d2, 0xffc6c2] },
  beach: { blades: .1, high: .32, tip: 0xb9d67c, flowers: 0, bits: .09, solid: [0xff9db0, 0xfff6e3] },
};
const KINDS = BIOMES.map(b => KIND[b]), PETALS = [C.white, C.yellow, C.pink, 0xb98bff];
const vec = c => { const k = new T.Color(c).convertLinearToSRGB(); return new T.Vector3(k.r, k.g, k.b); };

// Fünf breite Halme, jeder leicht nach außen geneigt. up läuft von 0 am Boden bis 1 an der Spitze.
function blades() {
  const p = [], index = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + .4, r = i ? .13 : 0, h = [1, .74, .9, .66, .82][i], w = .045, x = Math.sin(a) * r, z = Math.cos(a) * r, c = Math.cos(a * 1.7), s = Math.sin(a * 1.7), n = p.length / 3;
    const at = (side, y, lean) => p.push(x + c * side + Math.sin(a) * lean, y, z + s * side + Math.cos(a) * lean);
    at(-w, 0, 0); at(w, 0, 0); at(-w * .8, h * .5, .05); at(w * .8, h * .5, .05); at(0, h, .16);
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  return [p, index];
}
function flower() { // Stiel, fünf Blütenblätter, Mitte. part steht in der vierten Zahl.
  const p = [], index = [], part = [], tip = (x, y, z) => [x, .9 + (y - .9) * .64 + z * .77, z * .64 - (y - .9) * .77]; // Blüte schaut schräg nach vorn
  const tri = (id, ...v) => { const n = part.length; for (const q of v) { p.push(...q); part.push(id); } for (let i = 2; i < v.length; i++) index.push(n, n + i - 1, n + i); };
  tri(0, [-.014, 0, 0], [.014, 0, 0], [0, .9, 0]); tri(0, [0, .3, 0], [.13, .5, .04], [.02, .42, 0]);
  for (let i = 0; i < 5; i++) { const a = i * 1.257, d = (r, t, y) => tip(Math.sin(a + t) * r, y, Math.cos(a + t) * r); tri(1, d(.02, 0, .9), d(.1, -.5, .95), d(.17, 0, .97), d(.1, .5, .95)); }
  tri(2, ...Array.from({ length: 6 }, (_, i) => tip(Math.sin(i * 1.047) * .055, .975, Math.cos(i * 1.047) * .055))); return [p, index, part];
}
function lump() { const g = new T.IcosahedronGeometry(1, 0), p = Array.from(g.attributes.position.array).map((v, i) => i % 3 === 1 ? Math.max(-.2, v * .7) : v); return [p, p.map((_, i) => i).slice(0, p.length / 3)]; }

const VERTEX = `attribute vec4 at,look; attribute float part; varying vec3 vC; varying float vD;
  uniform vec3 uA[8],uB[8],uTip[8],uOne[8],uTwo[8],uPetal[4],uTint; uniform vec4 uFeet[${FEET}]; uniform float uReach,uWind,uDim; ${AIR} ${SHADE}
  void main(){
    vec3 base=at.xyz; int k=int(look.x+.5); float far=distance(base.xz,cameraPosition.xz), size=look.y*clamp((uReach*(.55+.45*look.w)-far)/3.,0.,1.);
    float c=cos(at.w),s=sin(at.w),up=position.y; vec3 q=vec3(position.x*c+position.z*s,up,position.z*c-position.x*s);
    #ifdef LUMP
      q*=size;
    #else
      q*=vec3(size*1.5,size,size*1.5); if(part<.5&&up<.01) q.y-=.05;
      // Wind in Böen, und zur Seite, wo jemand steht
      float gust=vn(base.xz*.09-uClock*vec2(.55,.32)), bend=up*up*size; vec2 push=vec2(.9,.55)*(gust-.32)*bend*.75*uWind+vec2(sin(uClock*3.1+at.w*5.),cos(uClock*2.7+at.w*3.))*bend*.05*uWind;
      for(int i=0;i<${FEET};i++){ vec2 d=base.xz-uFeet[i].xy; float l=length(d), f=(1.-smoothstep(.25,.95,l))*step(abs(base.y-uFeet[i].z),.7)*uFeet[i].w; push+=d/max(l,.05)*f*up*size*1.2; q.y*=1.-.55*f; }
      q.xz+=push; q.y-=dot(push,push)*.35;
    #endif
    vec3 w=base+q; vec4 e=viewMatrix*vec4(w,1.); vD=length(e.xyz);
    // Unten dieselbe Farbe wie der Boden darunter, sonst sähe man jeden Büschel einzeln
    float patchy=smoothstep(.55,.57,vn(base.xz*.085)*.65+vn(base.xz*.42+7.)*.35); vec3 soil=mix(uA[k],uB[k],patchy), col;
    #ifdef LUMP
      col=mix(uOne[k],uTwo[k],step(.72,look.z)); col*=.8+.25*clamp(dot(normalize(position),vec3(-.5,.74,.46)),0.,1.);
    #else
      if(part<.5) col=mix(soil*.93,mix(soil,uTip[k],.55+.4*look.z),up); else col=part<1.5?uPetal[int(look.z*3.99)]:vec3(1.,.72,.18);
    #endif
    vec2 sh=shaded(base+vec3(0.,.12,0.),vec3(0.),far); col=mix(col,col*vec3(.66,.63,.84)+vec3(.02,.01,.06),sh.x*sh.y); col*=1.-.13*clouds(base.xz);
    vC=hazy(col*uTint*(1.-uDim*.97*smoothstep(5.,13.,vD)),vD); gl_Position=projectionMatrix*e;
  }`;

export function meadow() {
  const group = new T.Group(), list = f => ({ value: KINDS.map(f).map(vec) });
  const uniforms = { ...outdoor, uTint: mood.tint, uDim: mood.dim, uHaze: mood.haze, uAir: mood.air, uReach: { value: 30 }, uWind: { value: 1 }, uFeet: { value: Array.from({ length: FEET }, () => new T.Vector4(0, 0, -99, 0)) },
    uA: { value: BIOMES.map(b => vec(b === 'city' ? SOIL.city[1] : SOIL[b][0])) }, uB: { value: BIOMES.map(b => vec(SOIL[b][1])) }, uTip: list(k => k.tip), uOne: list(k => k.solid?.[0] ?? 0xffffff), uTwo: list(k => k.solid?.[1] ?? 0xffffff), uPetal: { value: PETALS.map(vec) } };
  const layers = [blades(), flower(), lump()].map(([p, index, part], i) => {
    const g = new T.InstancedBufferGeometry(), n = [34000, 2400, 2400][i]; g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(index); g.setAttribute('part', new T.Float32BufferAttribute(part ?? new Float32Array(p.length / 3), 1));
    for (const name of ['at', 'look']) g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0;
    const m = new T.Mesh(g, new T.ShaderMaterial({ side: T.DoubleSide, defines: i === 2 ? { LUMP: 1 } : {}, uniforms, vertexShader: VERTEX, fragmentShader: 'varying vec3 vC; varying float vD; void main(){ gl_FragColor=vec4(vC,1.); }' })); m.frustumCulled = false; m.matrixAutoUpdate = false; group.add(m); return { g, n };
  });

  const tiles = new Map(), hash = (i, j, n) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(n, 1442695041); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function tile(i, j) {
    const out = [[], [], []], mid = biomes((i + .5) * TILE, (j + .5) * TILE), most = Math.max(...KINDS.map((k, b) => mid[b] > .02 ? k.blades + k.flowers + k.bits : 0), .3), tries = Math.ceil(most * TILE * TILE * thick);
    for (let n = 0; n < tries; n++) {
      const x = (i + hash(i, j, n * 5)) * TILE, z = (j + hash(i, j, n * 5 + 1)) * TILE, a = hash(i, j, n * 5 + 2), b = hash(i, j, n * 5 + 3), c = hash(i, j, n * 5 + 4), free = growth(x, z); if (free < .55) continue;
      const y = heightAt(x, z); if (y < WATER + .35) continue; const ex = heightAt(x + .5, z) - y, ez = heightAt(x, z + .5) - y; if (Math.hypot(ex, ez) > .27) continue; // an Felsen wächst nichts
      const w = biomes(x, z); let k = 0, r = c * .999; for (; k < 7 && (r -= w[k]) > 0; k++); const q = KINDS[k]; if (q.patch && (roadGap(x, z) < 2.1 || vn(x * .085, z * .085) * .65 + vn(x * .42 + 7, z * .42 + 7) * .35 < .57)) continue; const pick = a * most; // an Grenzen mischt sich beides
      const kind = pick < q.blades ? 0 : pick < q.blades + q.flowers ? 1 : pick < q.blades + q.flowers + q.bits ? 2 : -1; if (kind < 0) continue;
      const size = kind === 0 ? q.high * (.7 + .6 * b) : kind === 1 ? .42 + .2 * b : .07 + .1 * b * b;
      out[kind].push(x, y - (kind === 2 ? .01 : 0), z, b * 6.28, k, size, a / most * 97 % 1, hash(i, j, n * 5 + 9));
    }
    return out;
  }
  let shown = '', reach = 30, thick = 1;
  return {
    group,
    // reach 0 schaltet alles ab. dense: wie dicht es wächst
    set(r, dense = 1) { if (dense !== thick) tiles.clear(); reach = r; thick = dense; uniforms.uReach.value = r; group.visible = r > 0; shown = ''; },
    wind(calm) { uniforms.uWind.value = calm ? .3 : 1; },
    update(eye, fighters, spread = Infinity) {
      if (!reach) return; group.visible = eye.y - heightAt(eye.x, eye.z) < 22; if (!group.visible) return;
      const feet = uniforms.uFeet.value, near = fighters.filter(f => f.alive && Math.hypot(f.x - eye.x, f.z - eye.z) < reach).slice(0, FEET); feet.forEach((v, i) => { const f = near[i]; if (f) v.set(f.x, f.z, f.y, 1); else v.w = 0; });
      const ci = Math.floor(eye.x / TILE), cj = Math.floor(eye.z / TILE), R = Math.ceil(reach / TILE), want = []; let build = Math.min(2, spread), missing = 0;
      for (let q = -R; q <= R; q++) for (let p = -R; p <= R; p++) { const d = Math.hypot(Math.max(0, Math.abs((ci + p + .5) * TILE - eye.x) - TILE / 2), Math.max(0, Math.abs((cj + q + .5) * TILE - eye.z) - TILE / 2)); if (d < reach) want.push([d, ci + p, cj + q]); }
      want.sort((a, b) => a[0] - b[0]);
      for (const [, i, j] of want) { const id = i + '/' + j; if (tiles.has(id)) continue; if (build-- <= 0) { missing++; continue; } tiles.set(id, tile(i, j)); }
      const key = [ci, cj, missing, reach].join(); if (key === shown) return; shown = key;
      layers.forEach(({ g, n }, kind) => {
        const at = g.attributes.at, look = g.attributes.look; let c = 0;
        for (const [, i, j] of want) { const t = tiles.get(i + '/' + j)?.[kind]; if (!t) continue; for (let e = 0; e < t.length && c < n; e += 8, c++) { for (let v = 0; v < 4; v++) { at.array[c * 4 + v] = t[e + v]; look.array[c * 4 + v] = t[e + 4 + v]; } } }
        g.instanceCount = c; for (const a of [at, look]) { a.clearUpdateRanges?.(); a.needsUpdate = true; }
      });
      if (tiles.size > 900) for (const id of tiles.keys()) { if (tiles.size < 600) break; const [i, j] = id.split('/').map(Number); if (Math.abs(i - ci) > R || Math.abs(j - cj) > R) tiles.delete(id); }
    },
  };
}
