// Boden, Wasser, Himmel und Minimap der Insel
import { T, mood, AIR, canvasTex } from '../art.js';
import { SIZE, HALF, CELL, N, WATER, BIOMES, LAKE, VOLCANO, RIVER, ROADS, biomes, heights, heightAt, normalAt, bounds } from './land.js';
import { MAP, VIEW } from './map-data.js';

const TAU = Math.PI * 2, SUN = new T.Vector3(-.5, .74, .46).normalize();
export { SUN };
const vec = c => { const k = new T.Color(c).convertLinearToSRGB(); return new T.Vector3(k.r, k.g, k.b); };
// Je Biom: Grund, dunklere Flecken, helle Sprenkel
export const SOIL = { meadow: [0x92da58, 0x79c94c, 0xb4ef74], city: [0xcbc3da, 0xa3d26a, 0xded7ea], snow: [0xf3f8ff, 0xdbe7fb, 0xffffff], ash: [0x75606f, 0x5f4c5f, 0x8f7785], desert: [0xf5c97c, 0xe9b566, 0xffdf9f], swamp: [0x5fa593, 0x4a8a86, 0x86d0ac], meat: [0xf28a94, 0xdd6a7c, 0xffc6c2], beach: [0xffe5a8, 0xf8d792, 0xfff3cb] };

// Karte aus drei Farbkanälen: Asphalt (rot), Erde (grün), Schatten (blau)
function mask(g, size) {
  const k = size / SIZE; g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.setTransform(k, 0, 0, k, size / 2, size / 2);
  g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
  const path = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
  for (const r of ROADS) path(r.pts, r.w, r.dirt ? '#0f0' : '#f00');
  for (const s of VIEW.streets) { g.save(); g.globalCompositeOperation = s.dust || s.field ? 'source-over' : 'lighter'; g.translate(s.x, s.z); g.rotate(-(s.rot ?? 0)); g.fillStyle = s.dust || s.field ? '#0f0' : '#f00'; g.beginPath(); g.roundRect(-s.w / 2, -s.d / 2, s.w, s.d, s.w > 100 || s.d > 100 ? 0 : 3); g.fill(); g.restore(); }
  // Schatten fallen immer in dieselbe Richtung, kürzer als in echt, damit es hell bleibt
  g.fillStyle = '#00f'; const sx = .48, sz = -.44;
  const cast = (x, z, w, d, rot, h) => {
    const c = Math.cos(rot), s = Math.sin(rot), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2 * c + b * d / 2 * s, z - a * w / 2 * s + b * d / 2 * c]), X = sx * h, Z = sz * h;
    g.beginPath(); for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], list = [a, b, [b[0] + X, b[1] + Z], [a[0] + X, a[1] + Z]], area = (b[0] - a[0]) * Z - (b[1] - a[1]) * X; (area < 0 ? list.reverse() : list).forEach((p, n) => (n ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); }
    g.fill();
  };
  for (const b of VIEW.buildings) cast(b.x, b.z, b.w, b.d, b.rot, Math.min(24, b.top || b.floors * b.stock + (b.roof === 'gable' ? b.pitch * .5 : .8)));
  for (const p of VIEW.props) if (p.y < heightAt(p.x, p.z) + .3 && !['mast', 'lamp', 'pole', 'watch', 'umbrella', 'coaster', 'wheel', 'rib', 'tent'].includes(p.kind)) { const round = p.w === p.d && p.kind !== 'crate'; cast(p.x, p.z, p.w * (round ? 1.7 : 1), p.d * (round ? 1.7 : 1), p.rot, Math.min(12, p.h)); }
  for (const p of VIEW.plants) if (p.kind !== 'tuft') { const r = { rock: p.size * .95, cactus: .5, dead: .5, palm: 1.7, pine: 1.7 }[p.kind] ?? 2.2 * p.size, h = p.kind === 'rock' ? p.h * .4 : 2.6; g.beginPath(); g.ellipse(p.x + sx * h, p.z + sz * h, r * 1.25, r, -.75, 0, TAU); g.fill(); }
}

const NOISE = `float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.3); }
  float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

export function terrain(quality) {
  const n = (N + 1) ** 2, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), a = new Float32Array(n * 4), b = new Float32Array(n * 4), index = [];
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
    const k = j * (N + 1) + i, x = i * CELL - HALF, z = j * CELL - HALF, w = biomes(x, z);
    pos.set([x, heights[k], z], k * 3); nor.set(normalAt(x, z), k * 3); a.set(w.subarray(0, 4), k * 4); b.set(w.subarray(4, 8), k * 4);
    if (i < N && j < N) index.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); // dieselbe Teilung wie heightAt
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('ba', new T.BufferAttribute(a, 4)); g.setAttribute('bb', new T.BufferAttribute(b, 4)); g.setIndex(index);
  const size = quality === 'low' ? 1024 : 2048, tex = canvasTex(size, size, c => mask(c, size)); tex.colorSpace = T.NoColorSpace; tex.flipY = false; tex.anisotropy = 8;
  const soil = i => BIOMES.map(k => vec(SOIL[k][i]));
  const material = new T.ShaderMaterial({
    uniforms: { uMask: { value: tex }, uA: { value: soil(0) }, uB: { value: soil(1) }, uC: { value: soil(2) }, uSunW: { value: SUN }, uTint: mood.tint, uDim: mood.dim, uHaze: mood.haze, uAir: mood.air, uTime: { value: 0 } },
    vertexShader: 'attribute vec4 ba,bb; varying vec4 vA,vB; varying vec3 vW,vN; varying float vD; void main(){ vA=ba; vB=bb; vW=position; vN=normal; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform sampler2D uMask; uniform vec3 uA[8],uB[8],uC[8],uSunW,uTint; uniform float uDim,uTime; ${AIR} ${NOISE}
      varying vec4 vA,vB; varying vec3 vW,vN; varying float vD;
      float cut(float v,float e){ float w=max(fwidth(v),.004); return smoothstep(e-w,e+w,v); }
      void main(){
        vec2 p=vW.xz; vec3 n=normalize(vN); float n1=vn(p*.085),n2=vn(p*.42+7.),n3=vn(p*1.9),near=1.-smoothstep(35.,90.,vD);
        float w[8]; w[0]=vA.x;w[1]=vA.y;w[2]=vA.z;w[3]=vA.w;w[4]=vB.x;w[5]=vB.y;w[6]=vB.z;w[7]=vB.w;
        vec3 c=vec3(0.); float sum=0., most=1e-4, patchy=cut(n1*.65+n2*.35,.56), fleck=cut(n3*.7+n2*.3,.72)*near;
        // Am stärksten Gewicht gemessen, sonst wird der Boden schwarz, wo drei Gegenden gleich stark sind
        for(int i=0;i<8;i++){ w[i]=clamp(w[i]+(vn(p*.21+float(i)*17.)-.5)*.42*step(.01,w[i]),0.,1.); most=max(most,w[i]); }
        for(int i=0;i<8;i++){ float k=pow(w[i]/most,14.); c+=k*mix(mix(uA[i],uB[i],patchy),uC[i],fleck); sum+=k; }
        c/=max(sum,1e-5);
        float ash=vA.w, snow=vA.z, sand=vB.x+vB.w;
        // Wellen im Wüstensand
        c*=1.-.07*vB.x*near*cut(sin(p.x*.9+p.y*1.7+n1*9.+n2*2.),.72);
        // Fettadern im Fleischland, Leuchtpunkte im Pilzwald
        c=mix(c,vec3(1.,.86,.83),vB.z*(1.-smoothstep(.02,.045,abs(vn(p*.16+30.)-.5)))*.85); c=mix(c,vec3(.55,.95,.80),vB.y*cut(vn(p*1.1+60.),.86)*near*.8);
        // nasser Sand am Ufer
        c=mix(c,c*vec3(.80,.76,.80),(1.-cut(vW.y+n2*.25,2.5)));
        vec3 m=texture2D(uMask,p/${SIZE.toFixed(1)}+.5).rgb;
        // Felsen, wo es steil wird
        float rock=cut(-n.y+(n2-.5)*.05,-.875);
        vec3 stone=mix(mix(vec3(.62,.60,.72),vec3(.72,.79,.95),snow),mix(vec3(.36,.28,.36),mix(vec3(.72,.27,.36),vec3(.86,.56,.38),step(vB.z,vB.x)),max(vB.x,vB.z)),max(ash,max(vB.x,vB.z)));
        stone*=1.-.13*cut(sin(vW.y*1.9+n1*5.),.1)-.09*cut(sin(vW.y*4.3+n2*4.),.55);
        c=mix(c,stone,rock);
        // Lava in den Rissen des Vulkans
        float v=length(p-vec2(${VOLCANO.x}.,${VOLCANO.z}.)), vein=abs(vn(p*.13+3.)-.5+.35*(n2-.5)*.6), hot=ash*(1.-smoothstep(24.,74.,v))*(1.-smoothstep(.012,.03,vein)), glow=ash*(1.-smoothstep(24.,80.,v))*(1.-smoothstep(.03,.075,vein));
        c=mix(c,vec3(.36,.16,.22),glow*.8);
        // Eis auf dem See
        float lake=length(p-vec2(${LAKE.x}.,${LAKE.z}.)), ice=1.-cut(lake+n2*2.,${LAKE.r}.);
        vec3 frozen=mix(vec3(.70,.90,1.),vec3(.86,.97,1.),cut(n1*.5+n2*.5,.52)); frozen=mix(frozen,vec3(1.),1.-smoothstep(.0,.02,abs(vn(p*.33+20.)-.5)));
        c=mix(c,frozen,ice);
        // Wege und Straßen, mit ausgefranstem Rand
        float dirt=cut(m.g+(n3-.5)*.5+(n2-.5)*.3,.5), way=cut(m.r,.5);
        vec3 earth=mix(vec3(.80,.60,.42),vec3(.72,.52,.37),patchy); earth=mix(earth,vec3(.92,.90,.96),snow*.6); earth=mix(earth,vec3(.88,.66,.42),vB.x);
        c=mix(c,earth*(1.-.06*fleck),dirt);
        vec3 tar=mix(vec3(.42,.42,.52),vec3(.38,.38,.48),patchy); tar=mix(tar,vec3(.47,.47,.57),fleck*.5); tar=mix(tar,vec3(.66,.68,.80),snow*.45);
        c=mix(c,tar,way); c=mix(c,c*.78,cut(m.r,.12)*(1.-way)*(1.-dirt));
        // Licht in Stufen
        float l=dot(n,uSunW), lit=cut(l,.43), low=cut(l,.2); vec3 shade=c*vec3(.66,.63,.84)+vec3(.02,.01,.06);
        float dusk=cut(m.b,.5); c=mix(mix(shade*.82,shade,low),c,lit*(1.-dusk)); c+=vec3(.05,.05,.02)*cut(l,.86)*(1.-dusk);
        c=mix(c,mix(vec3(1.,.42,.12),vec3(1.,.86,.35),.5+.5*sin(uTime*2.+n1*20.)),hot*(1.-way)*(1.-dirt));
        c*=uTint*(1.-uDim*.97*smoothstep(5.,13.,vD)); gl_FragColor=vec4(hazy(c,vD),1.);
      }` });
  return { mesh: new T.Mesh(g, material), material, tex };
}

export function water() {
  const pos = [], deep = [], index = [], id = new Map(), at = (i, j) => { const k = j * (N + 1) + i; if (!id.has(k)) { id.set(k, pos.length / 3); pos.push(i * CELL - HALF, WATER, j * CELL - HALF); deep.push(WATER - heights[k]); } return id.get(k); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; if (Math.min(heights[k], heights[k + 1], heights[k + N + 1], heights[k + N + 2]) < WATER + .1) { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); index.push(a, c, b, b, c, d); } }
  const F = 1500, H = HALF, ring = pos.length / 3; for (const [x, z] of [[-H, -H], [H, -H], [H, H], [-H, H], [-F, -F], [F, -F], [F, F], [-F, F]]) { pos.push(x, WATER, z); deep.push(5); }
  for (let i = 0; i < 4; i++) { const a = ring + i, b = ring + (i + 1) % 4, c = a + 4, d = ring + 4 + (i + 1) % 4; index.push(a, b, c, b, d, c); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('deep', new T.Float32BufferAttribute(deep, 1)); g.setIndex(index);
  const material = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uTime: { value: 0 }, uTint: mood.tint, uDim: mood.dim, uAir: mood.air, uHaze: mood.haze },
    vertexShader: 'attribute float deep; varying float vDeep,vD; varying vec2 vP; void main(){ vDeep=deep; vP=position.xz; vec4 p=modelViewMatrix*vec4(position,1.); vD=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: `uniform float uTime,uDim,uHaze; uniform vec3 uTint,uAir; ${NOISE} varying float vDeep,vD; varying vec2 vP;
      float cut(float v,float e){ float w=max(fwidth(v),.004); return smoothstep(e-w,e+w,v); }
      void main(){
        float a=vn(vP*.16+uTime*.12),b=vn(vP*.42-uTime*.2),near=1.-smoothstep(60.,220.,vD);
        vec3 c=mix(vec3(.45,.93,.90),vec3(.23,.72,.91),cut(vDeep+(a-.5)*.4,.75)); c=mix(c,vec3(.17,.56,.86),cut(vDeep+(a-.5)*.8,2.6));
        float line=1.-smoothstep(.02,.05,abs(a*.6+b*.4-.5)); c=mix(c,vec3(.80,.98,1.),line*near*.55);
        float edge=vDeep+(b-.5)*.18+.07*sin(uTime*1.3+vP.x*.09+vP.y*.07); if(edge<.075) discard; float foam=1.-cut(edge,.115), lace=(1.-cut(edge,.2))*cut(vn(vP*1.5+uTime*.25)*.7+b*.3,.52); c=mix(c,vec3(.95,1.,1.),max(foam,lace*.8)); c=mix(c,vec3(.9,1.,1.),(1.-cut(abs(edge-.42),.03))*.7*near);
        c*=uTint*(1.-uDim*.97*smoothstep(5.,13.,vD)); c=mix(c,uAir,uHaze*smoothstep(50.,520.,vD)); gl_FragColor=vec4(mix(c,uAir,smoothstep(420.,820.,vD)),1.);
      }` });
  return { mesh: new T.Mesh(g, material), material };
}

export function skyDome() {
  const material = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { uTime: { value: 0 }, uTint: { value: new T.Vector3(1, 1, 1) }, uDim: mood.dim, uAir: mood.air, uSunW: { value: SUN }, uTop: { value: new T.Vector3(.22, .52, .95) }, uMid: { value: new T.Vector3(.40, .74, 1) }, uNight: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,uDim; uniform vec3 uTint,uAir,uSunW,uTop,uMid; uniform float uNight; varying vec3 vP; ${NOISE}
      void main(){ vec3 d=normalize(vP); float h=max(d.y,0.);
        vec3 c=mix(uAir,uMid,smoothstep(.02,.28,h)); c=mix(c,uTop,smoothstep(.25,.95,h)); c=mix(c,vec3(1.,.98,.85),uNight*step(.88,vn(d.xz/(d.y+.3)*46.))*smoothstep(.05,.3,h));
        float s=dot(d,uSunW); c=mix(c,vec3(1.,.95,.70),smoothstep(.93,.985,s)*.35); c=mix(c,vec3(1.,.97,.78),smoothstep(.9925,.9935,s));
        vec2 p=d.xz/(d.y+.16)*1.7+uTime*.006; float n=vn(p*1.3)*.55+vn(p*2.9+4.)*.3+vn(p*6.1)*.15, k=smoothstep(.02,.12,d.y);
        float puff=smoothstep(.565,.58,n)*k, top=smoothstep(.62,.64,n+.03); c=mix(c,mix(mix(uMid,vec3(1.),.62),mix(uAir,vec3(1.),.8),top)*(1.-.45*uNight),puff*.95);
        gl_FragColor=vec4(c*uTint*(1.-uDim*.9),1.); }` });
  const mesh = new T.Mesh(new T.SphereGeometry(850, 32, 20), material); mesh.renderOrder = -10; mesh.frustumCulled = false; return { mesh, material };
}

// Übersichtskarte als Comic: flache Farben, Tuschelinien, helle Wege. Maßstab wie in client.js.
export function minimap(w, h) {
  const canvas = document.createElement('canvas'), k = Math.min(w, h) / (SIZE * 1.02), g = canvas.getContext('2d'); canvas.width = w; canvas.height = h;
  const n = 420, step = SIZE / n, small = document.createElement('canvas'), s = small.getContext('2d'), img = s.createImageData(n, n), kind = new Int8Array(n * n).fill(-1), INK = '#1b1f3b';
  const FLAT = { meadow: 0x9be05c, city: 0xcfc6de, snow: 0xf1f6ff, ash: 0x857082, desert: 0xffd07f, swamp: 0x63b39c, meat: 0xff9db0, beach: 0xffe6a6 }, rgb = BIOMES.map(b => [FLAT[b] >> 16, FLAT[b] >> 8 & 255, FLAT[b] & 255]);
  small.width = small.height = n;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) * step - HALF, z = (j + .5) * step - HALF; if (heightAt(x, z) < WATER) continue; const b = biomes(x, z); let q = 0; for (let e = 1; e < b.length; e++) if (b[e] > b[q]) q = e; kind[j * n + i] = q; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const at = j * n + i, q = kind[at]; if (q < 0) continue;
    const x = (i + .5) * step - HALF, z = (j + .5) * step - HALF, nn = normalAt(x, z), lean = nn[0] * -.6 + nn[2] * .6; let f = lean > .1 ? 1.07 : lean < -.16 ? .84 : lean < -.07 ? .93 : 1, c = rgb[q];
    if (Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 9) c = [255, 122, 40]; else if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r) { c = [168, 226, 255]; f = 1; }
    else if ([1, n].some(d => kind[at + d] >= 0 && kind[at + d] !== q)) f *= .72; // Grenze zwischen zwei Gegenden
    img.data.set([Math.min(255, c[0] * f), Math.min(255, c[1] * f), Math.min(255, c[2] * f), 255], at * 4);
  }
  s.putImageData(img, 0, 0);
  g.fillStyle = '#2f9fe0'; g.fillRect(0, 0, w, h); g.setTransform(k, 0, 0, k, w / 2, h / 2); g.lineJoin = g.lineCap = 'round'; g.imageSmoothingQuality = 'high';
  const shore = () => { g.beginPath(); bounds.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.closePath(); };
  // Meer in Stufen mit kleinen Wellen
  g.strokeStyle = '#ffffff55'; g.lineWidth = 1.6; for (let i = 0; i < 150; i++) { const a = i * 2.399, r = 215 + i % 11 * 11, x = Math.cos(a) * r * 1.05, z = Math.sin(a) * r * 1.05; g.beginPath(); g.arc(x - 3, z, 3, Math.PI, 0); g.arc(x + 3, z, 3, Math.PI, 0); g.stroke(); }
  for (const [width, c] of [[34, '#55bdf0'], [20, '#8fe4f6'], [6.5, INK]]) { shore(); g.lineWidth = width; g.strokeStyle = c; g.stroke(); }
  g.save(); g.clip(); g.drawImage(small, -HALF, -HALF, SIZE, SIZE);
  const line = (pts, width, c) => { g.lineWidth = width; g.strokeStyle = c; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); };
  line(RIVER, 12, INK); line(RIVER, 9, '#55bdf0');
  for (const r of ROADS) line(r.pts, r.w + 2.6, r.dirt ? '#1b1f3b55' : INK); for (const r of ROADS) line(r.pts, r.w * .92, r.dirt ? '#e9b87f' : '#fff6e3');
  const at = (o, use) => { g.save(); g.translate(o.x, o.z); g.rotate(-(o.rot ?? 0)); use(); g.restore(); };
  const tile = (o, e, r, c) => { g.beginPath(); g.roundRect(-o.w / 2 - e, -o.d / 2 - e, o.w + 2 * e, o.d + 2 * e, r); g.fillStyle = c; g.fill(); };
  for (const o of VIEW.streets) at(o, () => { if (o.field) tile(o, 1.1, 3, INK); tile(o, 0, 2.5, o.field ? '#d9a55f' : o.dust ? '#e9b87f' : o.yard ? '#bcb9d0' : '#fff6e3'); if (o.field) { g.fillStyle = '#7ccb4e'; for (let q = -2; q <= 2; q++) g.fillRect(-o.w / 2 + 2, q * o.d / 5.4 - 1, o.w - 4, 2); } });
  // Bäume als kleine Tupfer
  const LEAF = { oak: '#5fb545', pine: '#3f8f78', palm: '#6fc257', mushroom: '#9364dc', drumstick: '#c9304a', cactus: '#4f9f55', dead: '#5a4658' };
  for (const [r, off] of [[2.7, null], [2, 1]]) for (const o of VIEW.plants) if (LEAF[o.kind]) { g.beginPath(); g.arc(o.x, o.z, r, 0, TAU); g.fillStyle = off ? LEAF[o.kind] : INK; g.fill(); }
  for (const o of VIEW.props) if (['mesa', 'temple', 'tank', 'cooling'].includes(o.kind) && o.y < heightAt(o.x, o.z) + 1) { g.beginPath(); g.arc(o.x, o.z, o.kind === 'temple' ? o.w / 2 : o.w, 0, TAU); g.fillStyle = { mesa: '#e08a55', temple: '#b9bda4', tank: '#f4efe4', cooling: '#d6d2e6' }[o.kind]; g.fill(); g.lineWidth = 1.6; g.strokeStyle = INK; g.stroke(); }
  for (const o of MAP.pads) { g.beginPath(); g.arc(o.x, o.z, 3, 0, TAU); g.fillStyle = '#ff84ad'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.arc(o.x, o.z, 1, 0, TAU); g.fillStyle = '#fff'; g.fill(); }
  g.restore();
  for (const o of VIEW.bridges) at(o, () => { tile(o, 1.1, 1.5, INK); tile(o, 0, 1, '#c98d58'); });
  const ROOF = { tower: '#8fa2dc', shop: '#ff9d7a', hut: '#d99a5c', cabin: '#b5713f', barn: '#f0483e', factory: '#9a8fc0', warehouse: '#6fa6ea', chalet: '#c07a4c', western: '#e59a5c', hotel: '#ff84ad' };
  for (const o of VIEW.buildings) at(o, () => { tile(o, 1.3, 2.6, INK); tile(o, 0, 1.6, o.top ? '#ffd45e' : ROOF[o.style] ?? '#ff7a59'); g.fillStyle = '#ffffff4d'; g.beginPath(); g.roundRect(-o.w / 2 + 1, -o.d / 2 + 1, o.w - 2, o.d * .3, 1); g.fill(); });
  return canvas;
}
