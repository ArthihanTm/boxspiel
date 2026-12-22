// Licht der Insel: zwei Schattenkarten, das Rauschen für Boden und Wolken, und die Frage, ob man selbst im Schatten steht.
// Häuser und Bäume kommen in eine ruhende Karte, die nur neu entsteht, wenn man ein Stück gegangen ist.
// Kämpfer, Truhen und Beute kommen in eine zweite, die jedes Bild neu entsteht.
import { T, V, clamp, lerp, outdoor } from '../art.js';
import { solid, base } from './map.js';

// Genau die Richtung der gemalten Schatten in ground.js, sonst sähe man den Übergang
export const FALL = [.48, -.44];
const TO_SUN = V(-FALL[0], 1, -FALL[1]).normalize();
export const STILL = 1, MOVING = 2; // Ebenen: was in welche Karte gehört
const HALF = 53, STEP = 5, DEEP = 150;

// Augen, Knöpfe und Krallen wirft niemand als Schatten, das spart viele Aufrufe
const big = g => { if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius > .085; };
export const casts = (o, layer) => { o.traverse(m => { if (m.isMesh && m.material.userData.paint && big(m.geometry)) m.layers.enable(layer); }); return o; };

const N = 256, data = new Uint8Array(N * N);
{ let h = 9; for (let i = 0; i < data.length; i++) { h = Math.imul(h ^ h >>> 15, 2246822519) + 1013904223 | 0; data[i] = h >>> 24; } }
// Dasselbe Rauschen wie vn() in den Shadern
export function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), s = v => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j), at = (a, b) => data[(j + b & 255) * N + (i + a & 255)] / 255; return lerp(lerp(at(0, 0), at(1, 0), u), lerp(at(0, 1), at(1, 1), u), v); }
function noise() {
  const n = N, t = new T.DataTexture(data, n, n, T.RedFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
function depthMap(size) {
  const t = new T.WebGLRenderTarget(size, size, { generateMipmaps: false }), d = t.depthTexture = new T.DepthTexture(size, size, T.UnsignedIntType);
  d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; return t;
}

export function makeLight() {
  outdoor.uNoise.value ??= noise();
  const cam = new T.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, DEEP * 2), at = V(1e6), right = V(), up = V(), old = new T.Color();
  const depth = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor=vec4(1.); }' });
  let still = depthMap(2048); const moving = depthMap(1024); outdoor.uStill.value = still.depthTexture; outdoor.uMoving.value = moving.depthTexture;
  cam.up.set(0, 0, 1); cam.position.copy(TO_SUN); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1);
  let filled = false, stale = true, dusk = 0, odd = false;
  function pass(renderer, scene, target, layer) { cam.layers.set(layer); renderer.setRenderTarget(target); renderer.clear(); if (layer) renderer.render(scene, cam); }
  return {
    // Leere Karten anlegen, bevor das erste Mal mit diesen Farben gezeichnet wird
    prime(renderer) { for (const t of [still, moving]) { renderer.setRenderTarget(t); renderer.clear(); } renderer.setRenderTarget(null); },
    // Neue Runde oder andere Stufe: alles noch einmal zeichnen
    refresh() { stale = true; },
    size(n) { if (still.width === n) return; still.depthTexture.dispose(); still.dispose(); still = depthMap(n); outdoor.uStill.value = still.depthTexture; filled = false; },
    // Direkt vor dem Bild. movers: Figuren, die sich bewegen
    render(renderer, scene, eye, on, movers) {
      // Eigene Waffe: steht man im Schatten? Ein Tastgang Richtung Sonne genügt.
      let dark = 0; for (let d = .5; d < 34 && !dark; d *= 1.18) { const x = eye.x + TO_SUN.x * d, y = eye.y + TO_SUN.y * d, z = eye.z + TO_SUN.z * d; if (solid(x, y, z) || y < base(x, z)) dark = 1; }
      dusk += (dark - dusk) * .16; outdoor.uHand.value.y = clamp(dusk * 1.3 - .15);
      outdoor.uShade.value.x = on || !filled ? Number(on) : 0; if (!on && filled) return;
      odd = !odd; const fresh = filled && !stale && at.distanceTo(eye) <= STEP; if (fresh && odd) return; // bewegte Schatten nur jedes zweite Bild
      const auto = renderer.autoClear, alpha = renderer.getClearAlpha(); renderer.getClearColor(old);
      scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; scene.overrideMaterial = depth; renderer.autoClear = false;
      if (!fresh) { // auf ganze Bildpunkte rücken, damit die Kanten nicht flimmern
        at.copy(eye); stale = false; const u = HALF * 2 / still.width, a = at.dot(right), b = at.dot(up), p = at.clone().addScaledVector(right, Math.round(a / u) * u - a).addScaledVector(up, Math.round(b / u) * u - b);
        cam.position.copy(p).addScaledVector(TO_SUN, DEEP); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
        outdoor.uShadeMat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
        pass(renderer, scene, still, on ? STILL : 0);
      }
      if (on) { const seen = movers.map(o => o.visible); for (const o of movers) { o.visible = true; casts(o, MOVING); } pass(renderer, scene, moving, MOVING); movers.forEach((o, i) => { o.visible = seen[i]; }); } else pass(renderer, scene, moving, 0);
      filled = true; renderer.setRenderTarget(null); renderer.setClearColor(old, alpha); renderer.autoClear = auto; scene.overrideMaterial = null; // die Matrizen gelten gleich noch für das Bild, view.js schaltet sie danach wieder frei
    },
  };
}
