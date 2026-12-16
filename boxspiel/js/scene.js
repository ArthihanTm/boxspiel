// Aufbau und kurzlebige 3D-Effekte. Jede Perspektive hat ihre eigene Kamera.
import { T, C, V, group, plane, starShape, canvasTex, clamp } from './art.js';
import { makeArena } from './arena.js';
import { makeBoxer, makeOwnArms, makeBag } from './boxers.js';

function sticker(parent, n, layers, cut) {
  const root = group(parent);
  for (const [i,[r,color]] of layers.entries()) {
    const star = new T.Mesh(starShape(n,r,cut),new T.MeshBasicMaterial({ color, side:T.DoubleSide }));
    root.add(star);
    star.position.z = i*.003;
  }
  return root;
}

function sparks(scene) {
  const geometry = starShape(5,1);
  const mesh = new T.InstancedMesh(geometry,new T.MeshBasicMaterial({ side:T.DoubleSide }),80);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const pieces = Array.from({length:80},()=>({ p:V(), v:V(), t:0, color:new T.Color() }));
  const dummy = new T.Object3D();
  let idx = 0;
  function launch(pos, n, colors, energy = 1) {
    for (let i=0;i<n;i++) {
      const a = i/n*Math.PI*2, speed = energy*(.84+Math.random()*1.35);
      const piece = pieces[idx++%pieces.length];
      piece.p.copy(pos);
      piece.v.set(Math.cos(a)*speed,.94+Math.sin(a)*speed,Math.random()*.83-.53);
      piece.color.set(colors[i%colors.length]);
      piece.size = .013+Math.random()*.023;
      piece.t = piece.life = .28+Math.random()*.44;
      piece.angle = a*.8;
    }
  }
  function move(dt,cam) {
    let count = 0;
    for (const s of pieces) {
      if (s.t<=0) continue;
      s.t -= dt;
      s.v.y -= 5.2*dt;
      s.p.addScaledVector(s.v,dt);
      dummy.position.copy(s.p);
      dummy.quaternion.copy(cam.quaternion);
      dummy.rotateZ(s.angle+s.t*9);
      dummy.scale.setScalar(s.size*clamp(s.t/s.life*2.4));
      dummy.updateMatrix();
      mesh.setMatrixAt(count,dummy.matrix);
      mesh.setColorAt(count++,s.color);
    }
    mesh.count = count;
    if (count) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }
  return {launch, move, clear() { for (const p of pieces) p.t = 0; }};
}

export function createScene() {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(51,1.5,.045,55);
  scene.add(cam);
  const arena = makeArena(scene);
  const actors = new Map(), gloves = new Map();
  const bag = makeBag(scene);
  bag.visible = false;
  const hit = sticker(scene,10,[[.216,C.ink],[.193,C.yellow],[.119,C.cream]],.57);
  const dizzy = group(scene);
  for (let i=0;i<4;i++) sticker(dizzy,5,[[.061,C.ink],[.047,C.yellow]],.53);
  const particles = sparks(scene);
  const map = canvasTex(256,256,(g,w,h)=>{
    const grad = g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    grad.addColorStop(0,'#24134293'); grad.addColorStop(.71,'#38215a6a'); grad.addColorStop(.8,'#46255745'); grad.addColorStop(1,'#48244c00');
    g.fillStyle=grad; g.fillRect(0,0,w,h);
  });
  const shadow = plane(scene,1.74,1.13,new T.MeshBasicMaterial({ map,transparent:true,depthWrite:false }),[0,.005,0],[-Math.PI/2,0,0]);

  let actor, hands;
  function outfits(foe,me) {
    if (actor) actor.root.visible = false;
    if (hands) hands.root.visible = false;
    if (!actors.has(foe)) actors.set(foe,makeBoxer(scene,foe));
    if (!gloves.has(me)) gloves.set(me,makeOwnArms(cam,me));
    actor = actors.get(foe);
    hands = gloves.get(me);
    return [actor,hands];
  }
  return { scene, cam, arena, bag, hit, dizzy, particles, shadow, outfits };
}
