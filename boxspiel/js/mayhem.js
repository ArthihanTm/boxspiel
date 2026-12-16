// Überzeichnete, ablösbare Cartoon-Teile. Keine Trefferentscheidungen im Renderer.
import { T, C, V, group, oval, add, band, bake, clamp, canvasTex, plane } from './art.js';
import { makeRng } from './game.js';
import { BOXERS } from './roster.js';
import { glove, shoe } from './boxers.js';
import { RECOVERY } from './arsenal.js';

const up = V(0,1,0);
const red = [0xe30b34,0xb10d36,0xff1a31,0x990828,0xff3748];
const bright = [C.teal,C.yellow,C.coral,C.blue,C.white];
function fragment(scene,id,part) {
  const root = group(scene), spec = BOXERS[id];
  if (part === 'eye') {
    oval(root,C.white,[0,0,0],[.105,.109,.105],2.5);
    oval(root,C.ink,[0,0,.077],[.067,.079,.041],1.2);
    oval(root,C.white,[-.019,.022,.115],[.016,.016,.008],0,12);
    bake(root);
  } else if (part === 'arm') {
    oval(root,spec.fur,[0,0,-.149],[.095,.093,.256],2.35,16);
    glove(root,spec,1).position.z = .139;
  } else {
    add(root,band(.078,.32,.021),spec.fur,[0,.109,0]);
    add(root,band(.086,.136),C.white,[0,.046,0]);
    shoe(root,spec,1).position.y = -.222;
  }
  root.visible = false;
  return root;
}

function joint(scene) {
  const root = group(scene);
  oval(root,0x831237,[0,0,0],[.101,.099,.055],2.5);
  oval(root,0xe81938,[0,0,.022],[.093,.091,.051],0);
  oval(root,0x81072a,[0,0,.065],[.065,.066,.022],0);
  oval(root,C.cream,[0,.001,.079],[.025,.034,.02],0,12);
  root.visible = false;
  return root;
}

// Feste Zahl von Instanzen statt ständig neuer Meshes. Die Tropfen fallen
// ballistisch, zerplatzen auf der Matte und hinterlassen kurz Pfützen.
function drops(floor) {
  const dots = Array.from({length:340},()=>({ pos:V(), vel:V(), color:new T.Color(), life:0 }));
  const mesh = new T.InstancedMesh(new T.SphereGeometry(1,8,6),new T.MeshBasicMaterial(),dots.length);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  floor.add(mesh);
  const dummy = new T.Object3D(), dir = V();
  let idx = 0;
  const local = V(), turn = new T.Quaternion();
  function spray(origin,n,k,speed,palette,scale = 1) {
    floor.worldToLocal(local.copy(origin));
    turn.copy(floor.quaternion).invert();
    for (let i=0;i<n;i++) {
      const d = dots[idx++%dots.length];
      d.pos.copy(local);
      const u = Math.random();
      d.vel.set((k+.8*(Math.random()-.5))*speed, speed*(.22+u)-.5, speed*(Math.random()-.53)*.89).applyQuaternion(turn);
      d.radius = (.009+.023*Math.random())*scale;
      d.life = 1.2+Math.random()*.64;
      d.flat = false;
      d.color.set(palette[idx%palette.length]);
    }
  }
  function move(dt) {
    let count = 0;
    for (const d of dots) {
      if (d.life<=0) continue;
      d.life -= dt;
      if (!d.flat) {
        d.vel.y -= 8.74*dt;
        d.pos.addScaledVector(d.vel,dt);
        if (d.pos.y<.014) {
          d.flat = true;
          d.pos.y = .009+.005*Math.random();
          d.life = 3.5+5.5*Math.random();
          d.radius *= 1+Math.random()*2.15;
        }
      }
      const r = d.radius*clamp(d.life*4);
      dummy.position.copy(d.pos);
      if (d.flat) {
        dummy.scale.set(r*1.44,.005,r);
        dummy.quaternion.identity();
      } else {
        dummy.scale.set(r,r*(1+d.vel.length()*.56),r);
        dummy.quaternion.setFromUnitVectors(up,dir.copy(d.vel).normalize());
      }
      dummy.updateMatrix();
      mesh.setMatrixAt(count,dummy.matrix);
      mesh.setColorAt(count++,d.color);
    }
    mesh.count = count;
    if (count) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }
  return { move,spray,clear() { for (const d of dots) d.life = 0; mesh.count = 0; } };
}

function bloodPool() {
  const map = canvasTex(256,256,g=>{
    const rng = makeRng(123);
    function puddle(x,y,rx,ry,color) {
      g.fillStyle = color;
      g.beginPath(); g.ellipse(x,y,rx,ry,0,0,Math.PI*2); g.fill();
    }
    for (const [ox,oy,size,color] of [[0,3,1.035,'#720f39'],[0,0,1,'#d70c2d'],[-8,-8,.73,'#ed1a35']]) {
      puddle(130+ox,128+oy,78*size,67*size,color);
      for (let i=0;i<9;i++) {
        const a = (i/9)*2*Math.PI;
        puddle(128+ox+size*Math.cos(a)*61,128+oy+size*Math.sin(a)*57,(22+9*Math.sin(i*16))*size,(19+8*Math.cos(i*24))*size,color);
      }
    }
    for (let i=0;i<29;i++) {
      const a = rng()*2*Math.PI, d = 76+rng()*44;
      puddle(128+Math.cos(a)*d,128+Math.sin(a)*d,2+rng()*7,2+rng()*6,'#cc0f39');
    }
    puddle(80,102,18,5,'#ff796b');
    puddle(61,118,7,4,'#ff796b');
  });
  return new T.MeshBasicMaterial({ map, transparent:true, depthWrite:false });
}

// `floor` ist die Halle. Was auf der Matte liegt, wandert mit ihr.
export function makeMayhem(scene,cam,floor) {
  const pool = drops(floor), pos = V(), stain = bloodPool();
  const slots = [0,1].map(()=>({ joint:joint(scene), stream:0 }));
  const fallen = [], templates = new Map(), pending = new Set();
  let gore = true;

  function event(e,practice) {
    if (practice) return;
    if (e.type==='pop') pending.add(e.index);
    if (e.type==='hit' && !e.blocked && gore && e.target===1) {
      const k = e.hand==='L'?1:-1;
      const power = clamp(e.dmg/10,.25,1.5);
      pool.spray(pos.set(k*.07,e.body?1.12:1.64,.34),Math.ceil(8+power*20),k*.65,1.43+power*1.28,red,.86);
    }
  }

  function origin({who,side,part},actor) {
    const own = who===0, k = own?side:-side;
    const arm = part==='arm', eye = part==='eye';
    const j = slots[who].joint;
    if (own) {
      pos.set(k*(eye?.098:arm?.284:.123),eye?.037:arm?-.229:-.315,eye?-.48:arm?-.571:-.747);
      pos.applyMatrix4(cam.matrixWorld);
      j.quaternion.copy(cam.quaternion);
    } else if (eye) {
      const hit = actor.eyes[k===1?1:0].eye;
      hit.localToWorld(pos.set(0,0,.008));
      hit.getWorldQuaternion(j.quaternion);
    } else {
      pos.set(k*(arm?.29:.159),arm?1.255:.512,arm?.087:.071);
      actor.body.localToWorld(pos);
      actor.body.getWorldQuaternion(j.quaternion);
      j.rotateX(arm?.61:1.22);
      if (arm) j.rotateY(k*.65);
    }
    return pos;
  }

  function launch(record,index,id,actor) {
    const {part,side,who} = record;
    const key = id+part;
    if (!templates.has(key)) templates.set(key,fragment(scene,id,part));
    // Alle Kopien eines Teils nutzen dieselben Buffer. Der Index bestimmt,
    // wo es hinter dem Getroffenen landet.
    const obj = templates.get(key).clone();
    floor.add(obj); obj.visible=true;
    const from = origin(record,actor).clone(), start = floor.worldToLocal(from.clone());
    const k = who===0?side:-side;
    const rng = makeRng((index+7)*573);
    const x = k*(.39+rng()*1.24), z = -.74-rng()*1.74;
    const end = floor.worldToLocal(V(x,part==='eye'?.109:part==='leg'?.129:.161,z));
    end.x = clamp(end.x,-2.75,2.75); end.z = clamp(end.z,-2.75,2.75);
    const angle = rng()*Math.PI*2;
    const mark = plane(floor,1.19,1.02,stain,[end.x,.006,end.z],[-Math.PI/2,0,angle]);
    const fresh = pending.delete(index);
    fallen.push({obj,start,end,mark,angle,part,k,t:fresh?0:2});
    if (fresh) {
      slots[who].stream=0;
      pool.spray(from,61,k*.47,3.4,gore?red:bright,who===0?.66:1.08);
    }
  }

  function fly(item,dt) {
    const {obj,start,end,mark,angle,part,k} = item;
    const t = item.t = Math.min(2,item.t+dt);
    // Ein Wurf, zwei kleinere Abpraller, dann bis zum Kampfende Ruhe.
    const u = clamp(t/.89), v = clamp((t-.89)/.34), w = clamp((t-1.23)/.16);
    const distance = u*.84+v*.12+w*.04;
    obj.position.lerpVectors(start,end,distance);
    obj.position.y = start.y*(1-u)+end.y*u+4*(.78*u*(1-u)+.17*v*(1-v)+.036*w*(1-w));
    obj.rotation.set((part==='leg'?Math.PI/2:0)+k*2*Math.PI*(1-distance),angle*distance,(1-distance)*k*Math.PI*2);
    if (part==='leg') obj.rotateZ(angle);
    mark.visible = gore && t>.84;
    if (mark.visible) mark.scale.setScalar((part==='eye'?.68:1)*Math.sqrt(clamp((t-.84)/.74)));
  }

  function update(m,actor,dt) {
    while (fallen.length<m.debris.length) {
      const i = fallen.length, record = m.debris[i];
      launch(record,i,m.fighters[record.who].skin,actor);
    }
    for (const item of fallen) fly(item,dt);
    for (const [who,slot] of slots.entries()) {
      const loss = m.fighters[who].injury;
      const j = slot.joint;
      j.visible = false;
      if (!loss || m.practice) continue;
      const own = who===0, k = own?loss.side:-loss.side;
      j.visible = gore && (!own || loss.part==='arm');
      j.position.copy(origin({...loss,who},actor));
      j.scale.setScalar(loss.part==='eye'?.893:own?.8:1);
      j.children[3].visible = loss.part!=='eye';
      const age = RECOVERY[loss.part]-loss.remaining;
      if (gore && age>=0 && !m.result && m.phase==='fight') {
        const rate = age<1.54 ? 72 : age<3.1 ? 17 : 5;
        slot.stream += Math.min(dt,.066)*rate;
        if (slot.stream>=1) {
          const pressure = .84+Math.abs(Math.sin(age*8))*1.35;
          pool.spray(j.position,Math.floor(slot.stream),k*(own?.12:.48),pressure,red,own?.44:.82);
          slot.stream %= 1;
        }
      }
    }
    pool.move(dt);
  }

  function reset() {
    for (const slot of slots) slot.joint.visible = false;
    for (const {obj,mark} of fallen) {
      floor.remove(obj,mark);
      mark.geometry.dispose();
    }
    fallen.length = 0;
    pending.clear();
    pool.clear();
  }
  return {event,update,reset,setBlood(enabled){gore=enabled;pool.clear();}};
}
