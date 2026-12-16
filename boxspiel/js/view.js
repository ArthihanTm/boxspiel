import { T, V, C, clamp, lerp, res } from './art.js';
import { createScene } from './scene.js';
import { activeEvent } from './chaos.js';
import { missing } from './arsenal.js';
import { makeMayhem } from './mayhem.js';
import { flyingCoins } from './coins.js';
import { equipment, previews } from './props.js';
import { PUNCHES, RING } from './game.js';

const NECK = 1.36; // darunter zählt ein Schlag auf den Körper
const Z = V(0,0,1), Y = V(0,1,0), ease = x => x*x*(3-2*x);
const punchOf = (f,hand) => f.act?.type === 'punch' && (f.act.hand ?? PUNCHES[f.act.name].hand) === hand ? f.act : null;
const dodge = a => a?.type === 'dodge' ? ease(clamp(a.t/.1))*ease(clamp((a.time-a.t)/.17)) : 0;
const bezier = (a,c,b,t) => a.multiplyScalar((1-t)**2).addScaledVector(c,2*t*(1-t)).addScaledVector(b,t*t);

// Die Hand erreicht das Ziel im selben Tick wie die Trefferprüfung.
// Beim Zurückholen schwingt der Handschuh kurz über die Ausgangsposition.
function reach(a) {
  const q = a.t/a.windup;
  if (q<.49) return {pull:ease(q/.49), go:0, back:false};
  if (q<1) return {pull:1, go:((q-.49)/.51)**1.65, back:false};
  const t = clamp((a.t-a.windup)/a.recover);
  return {pull:0, go:1-ease(clamp((t-.09)/.72))-.068*Math.sin(Math.PI*clamp((t-.62)/.38)), back:true};
}

// Feder mit festen kleinen Teilschritten. Auch ein zweiter Stoß übernimmt
// die Restgeschwindigkeit der vorigen Bewegung.
function spring(stiffness,damping) {
  return {
    x:0, v:0,
    push(velocity) { this.v += velocity; },
    update(dt) {
      for (let t=dt; t>0; t-=1/120) {
        const h = Math.min(t,1/120);
        this.v -= (this.x*stiffness+this.v*damping)*h;
        this.x += this.v*h;
      }
    },
    reset() { this.x = this.v = 0; },
  };
}

function perspective() {
  const {scene,cam,arena,bag,hit,dizzy,particles,shadow,outfits} = createScene();
  const mayhem = makeMayhem(scene,cam,arena.root);
  const coins = flyingCoins(cam);
  const gear = equipment(scene,cam,particles);
  let time = 0, cheer = 0, shake = 0, hurt = 0, fx = null, jump = 0, bounce = 0;
  let actor, hands, calm = false, menu = false, menuPose = null, selection = -1;
  const roll = spring(176,12), flap = spring(185,8), pitch = spring(226,13);
  const shove = spring(132,10), twist = spring(184,10), squash = spring(315,13);
  const bagX = spring(25,1.96), bagZ = spring(26,2.1), kick = spring(180,17);
  const springs = [roll,flap,pitch,shove,twist,squash,bagX,bagZ,kick];
  const initial = { fall:0, down:0, guard:0, block:0, broken:0, win:0, look:1.47, giant:0, show:0, switch:0, taunt:0, reveal:0 };
  const s = {...initial};
  // Die Szene hängt am Duell: Der Gegner steht im Ursprung, die Kamera auf +z.
  // So bleibt der Blick immer auf ihm, und nur die Halle bewegt sich.
  let spots = null, near = 0, stride = [0,0], paces = [0,0], aim = null;
  const struck = {aim:null, act:null, t:0};
  const ray = new T.Raycaster(), chest = new T.Plane(V(0,0,1),-.4);
  function place(m,dt) {
    if (menu) spots = null;
    const now = menu ? [{x:0,z:RING.start},{x:0,z:0}] : m.fighters;
    const k = spots ? 1-Math.exp(-(m.phase==='fight'?30:7)*dt) : 1;
    spots = now.map(({x,z},i) => spots ? {x:lerp(spots[i].x,x,k),z:lerp(spots[i].z,z,k)} : {x,z});
    const [a,b] = spots, yaw = Math.atan2(a.x-b.x,a.z-b.z);
    near = Math.max(RING.min,Math.hypot(a.x-b.x,a.z-b.z))-RING.start;
    arena.root.rotation.y = -yaw;
    arena.root.position.set(-b.x,0,-b.z).applyAxisAngle(Y,-yaw);
    arena.root.updateMatrixWorld(true);
    m.fighters.forEach((f,i) => {
      const speed = menu ? 0 : Math.min(1,Math.hypot(f.vx,f.vz)/1.2);
      paces[i] += (speed-paces[i])*(1-Math.exp(-12*dt));
      stride[i] += paces[i]*dt*9;
    });
  }
  // Punkt auf dem Gegner unter dem Mauszeiger, gegen seinen Umriss begrenzt.
  function pick(x,y) {
    ray.setFromCamera({x,y},cam);
    const p = ray.ray.intersectPlane(chest,V());
    return p && {x:clamp(p.x,-.3,.3), y:clamp(p.y,.86,1.82), body:p.y<NECK};
  }
  function spot(act,k) {
    if (act!==struck.act && (!struck.act || act.t<struck.t || act.name!==struck.act.name)) struck.aim = aim;
    struck.act = act; struck.t = act.t;
    const p = struck.aim;
    if (!p) return [k*.057,act.body?1.107:act.name==='uppercut'?1.539:1.62];
    return [p.x,act.body?Math.min(p.y,1.27):Math.max(p.y,1.45)];
  }
  const damp = (k,to,rate,dt) => { s[k] += (to-s[k])*(1-Math.exp(-rate*dt)); };

  function reset() {
    hurt = shake = cheer = jump = bounce = 0;
    fx = null;
    for (const p of springs) p.reset();
    particles.clear();
    mayhem.reset();
    coins.reset();
    Object.assign(s,initial);
    spots = struck.aim = struck.act = null; paces = [0,0]; stride = [0,0];
  }
  function onEvent(e) {
    mayhem.event(e,bag.visible);
    if (!calm) gear.event(e);
    if (e.type === 'hit') {
      coins.lose(e,calm);
      const power = clamp(e.dmg/9,.28,1.65), side = (e.hand ?? PUNCHES[e.name].hand) === 'L' ? 1 : -1;
      const heavy = e.name === 'uppercut' || e.name === 'special' || e.giant;
      if (e.target === 1) {
        const force = e.blocked?.23:power;
        if (!e.blocked) {
          hurt = Math.max(hurt,.52+power*.62);
          pitch.push((e.body?10:heavy?-16:-9)*power);
          roll.push((e.name==='hook'?19:10)*side*power);
          twist.push((e.name==='hook'?12:5)*side*power);
          squash.push((e.body?-6:heavy?6:-3)*power);
          flap.push(side*22*power);
          if (heavy) jump = Math.max(jump,power);
        }
        shove.push(3.8*force);
        bagX.push(-side*1.48*force);
        bagZ.push(-2.87*force);
        const p = struck.aim;
        const pos = V(p?.x??-side*.12,e.body?Math.min(p?.y??1.1,1.27):Math.max(p?.y??1.6,1.45),.45);
        fx = {t:0,pos,size:e.blocked?.32:.48+power*.52,blocked:e.blocked};
        if (!calm) particles.launch(pos,Math.ceil(6+force*9),e.blocked?[C.white,C.blue]:[C.yellow,C.cream,C.coral],.69+force*.43);
      } else {
        shake = Math.max(shake,e.blocked?.17:.32+power*.46);
        kick.push(side*(e.blocked?.3:2.5*power));
      }
      bounce = Math.max(bounce,power);
      cheer = Math.min(1.4,cheer+power*(e.blocked?.15:.75));
    }
    if (e.type === 'tomato' && e.who === 1) {
      if (!e.saved) { roll.push(e.wave%2?-7:7); hurt = .68; }
      particles.launch(V(.01,1.56,.38),16,[C.red,C.red,C.coral,0x84dd56],1.32);
    }
    if (e.type === 'down' || e.type === 'end') { cheer = 1.7; bounce = 1.5; }
    if (e.type === 'taunt' && e.who === 1) flap.push(19);
    if (e.type === 'end' && e.winner===0 && !calm) {
      for (const k of [-1,1]) particles.launch(V(k*.57,1.81,.1),36,[C.coral,C.yellow,C.teal,C.white],1.2);
    }
  }

  function face(foe,fall,breath,duck) {
    const {pivot,head,eyes,smile,surprised,tuft,jaw,id} = actor;
    const dizzy = Math.max(hurt,s.broken,fall);
    const blink = calm ? 1 : clamp((Math.abs(((time+id*.49)%3.76)-1.03)-.035)*22,.07,1);
    const grimace = dizzy>.37 || s.taunt>.45;
    pivot.position.set(Math.sin(time*2.6)*.013,1.627+breath*.011-s.guard*.036-duck*.04,-shove.x*.24+.013);
    pivot.rotation.set(clamp(pitch.x,-.89,.64)+s.broken*.23+s.guard*.19+duck*.083,
      -.075*(1-fall)+.21*s.show+twist.x*.38+s.taunt*.24*Math.sin(time*16),
      clamp(roll.x,-1.15,1.15)+s.broken*Math.sin(time*6)*.24+breath*.038+s.taunt*.23);
    head.scale.set(1-squash.x*.31,1+squash.x*.73,1);
    tuft.rotation.z = clamp(flap.x,-.81,.81)+breath*.092+(id===3?-.22:0);
    tuft.rotation.x = -.16*breath+clamp(pitch.x*.4,-.3,.3);
    for (const {k,eye,eyeball,pupil,brow,cross} of eyes) {
      eye.visible = !missing(foe,'eye',-k);
      const shut = fall>.56 || s.broken>.61;
      eyeball.visible = !shut;
      cross.visible = shut;
      eyeball.scale.y = blink*(1+Math.min(.35,dizzy*.42));
      pupil.scale.setScalar(1-.43*clamp(dizzy));
      pupil.position.x = -k*.016 + (menu?.012:0) + Math.sin(time*5)*.003;
      brow.rotation.z = k*lerp(.31,-.37,clamp(dizzy+s.taunt));
      brow.position.y = .087+.069*clamp(dizzy+s.taunt)+breath*.004+(menu&&k===1?.017:0);
    }
    smile.visible = !grimace;
    surprised.visible = grimace;
    surprised.scale.y = .85+.26*Math.sin(time*17);
    jaw.rotation.z = .06*breath;
    jaw.position.y = (id===3?-.078:-.115)+breath*.006;
  }

  function legs(foe,fall,weight,side,dc) {
    for (const {k,boot,shin} of actor.legs) {
      boot.visible = shin.visible = !missing(foe,'leg',-k);
      const lift = Math.max(0,k*weight)*.051;
      const ankle = V(k*.237+side*dc*.094,.215+lift,k*.123);
      boot.position.set(ankle.x,lift+.22*fall,ankle.z);
      boot.rotation.set(.08*weight*k+.28*fall,k*.18,.066*weight);
      const knee = V(k*.214+weight*.019,.567,k*.108+.04);
      shin.position.copy(ankle).lerp(knee,.5);
      shin.scale.y = knee.distanceTo(ankle)/.271;
      shin.quaternion.setFromUnitVectors(Y,knee.sub(ankle).normalize());
    }
  }

  function opponent(m, foe, me, dt) {
    const {root,body,arms} = actor;
    const act = foe.act, dir = act?.type === 'dodge' ? act.dir : null;
    const side = dir==='left'?1:dir==='right'?-1:0, dc = dodge(act), back = dir==='back'?dc:0;
    const beat = time*(menu?4.35:activeEvent(m)==='rush'?6.5:4.8)+stride[1];
    const breath = Math.sin(beat)*(calm?.24:1), weight = Math.cos(beat*.5)*(calm?.25:1)*(1+paces[1]*1.5);
    damp('guard',foe.block?1:0,24,dt);
    damp('broken',act?.type==='broken'?1:0,14,dt);
    damp('win',m.phase==='end'&&m.result.winner===1?1:0,5,dt);
    damp('taunt',foe.taunt>1.42 && !foe.act && !foe.block?1:0,18,dt);
    const l = punchOf(foe,'L'), r = punchOf(foe,'R'), ql = l&&reach(l), qr = r&&reach(r);
    const go = Math.max(ql?.go??0,qr?.go??0);
    const fall = ease(clamp(s.fall)), duck = breath*.5+.5;
    const bob = Math.abs(Math.sin(beat))*.13*s.win;
    const swivel = .077+(qr?qr.go*.37-qr.pull*(1-qr.go)*.28:0)-(ql?ql.go*.42-ql.pull*(1-ql.go)*.25:0);
    const springUp = Math.max(0,Math.sin((1-clamp(jump/1.5))*Math.PI))*jump*.183;
    const recoil = clamp(shove.x,-.17,.48);
    const hop = !calm ? (springUp+.046*Math.sin(fall*Math.PI*2)+bob) : 0;
    root.position.set((menuPose?.x??0)*s.show+side*dc*.39+weight*.024*(1-fall),
      hop+fall*.296,
      go*.071-recoil-back*.39+fall*.56-s.down*.68);
    root.rotation.set(-fall*1.516-back*.14,swivel*(1-fall)-s.show*.6+s.switch*.52+(menuPose?.turn??0)*s.show,-side*dc*.244+fall*.14);
    body.position.set(.041*weight,breath*.028-(Math.abs(side)*dc*.073)-duck*.019,-.021*duck);
    body.rotation.set(-.34*recoil+.064*go,twist.x*.44,roll.x*.29+weight*.054+s.broken*Math.sin(time*9)*.095);
    body.scale.set(1-squash.x*.29,1+squash.x*.33,1);
    face(foe,fall,breath,duck);
    if (missing(foe,'leg')) {
      body.rotation.z -= .15*foe.injury.side;
      root.position.y += .092*Math.abs(breath)*(1-fall);
    }
    legs(foe,fall,weight,side,dc);
    body.updateWorldMatrix(true,false);
    for (const {k,up,fo,g} of arms) {
      up.root.visible = fo.root.visible = g.visible = !missing(foe,'arm',-k);
      if (!g.visible) continue;
      const attack = k>0?l:r, q = k>0?ql:qr;
      const high = 1.289+.029*breath+k*.028*weight-hurt*.132;
      let gl = V(k*(.305+weight*.018),high-k*.045,k<0?.354:.404);
      gl.lerp(V(k*.391,(k<0?1.321:1.276)+breath*.047,k<0?.421:.45),s.show);
      gl.lerp(V(k*.152,1.569,.372),s.guard).lerp(V(k*.419,.827,.13),s.broken)
        .lerp(V(k*.716,1.02,.117),fall).lerp(V(k*.504,1.986,.04),s.win)
        .lerp(V(k*.557,1.57+k*Math.sin(time*13)*.139,.35),s.taunt);
      let hook = 0;
      if (attack) {
        const name = attack.name, local = (x,y,z) => V(x,y,z).applyMatrix4(new T.Matrix4().copy(body.matrixWorld).invert());
        const pull = {jab:V(k*.334,1.352,.14),cross:V(k*.448,1.339,-.055),hook:V(k*.652,1.29,.045),uppercut:V(k*.35,.881,.06),special:V(k*.552,1.645,.069)}[name];
        const target = local(k*.087,attack.body?1.21:name==='uppercut'?1.436:1.534,(me.block?.824:1.09)+Math.min(near,PUNCHES[name].range-RING.start));
        const start = gl.clone().lerp(pull,q.pull);
        const ctrl = name==='hook'?local(k*.94,1.38,.88):name==='uppercut'?local(k*.14,.86,.88):start.clone().lerp(target,.5);
        gl = q.back ? gl.lerp(target,q.go) : bezier(start,ctrl,target,q.go);
        hook = name==='hook' ? (q.back?q.go:q.pull) : 0;
      }
      const shoulder = V(k*.284,1.265,.039), distance = shoulder.distanceTo(gl);
      const bend = Math.sqrt(Math.max(.0004,.142-distance*distance/4));
      const axis = gl.clone().sub(shoulder).normalize(), outward = V(k*lerp(.76,1.55,hook),lerp(-1,-.11,hook),-.14);
      outward.addScaledVector(axis,-outward.dot(axis)).normalize();
      const elbow = shoulder.clone().lerp(gl,.5).addScaledVector(outward,bend);
      const aim = gl.clone().sub(elbow).normalize();
      up(shoulder,elbow); fo(elbow,gl.clone().addScaledVector(aim,-.149));
      g.position.copy(gl);
      g.quaternion.setFromUnitVectors(Z,aim);
      g.rotateZ(-k*.183);
      const size = 1+.51*s.giant+.143*s.show+Math.max(0,q?.go??0)*.15;
      g.scale.setScalar(size);
    }
    shadow.position.x = root.position.x;
    shadow.position.z = root.position.z-.68*fall;
    shadow.scale.set(1-.27*hop,1+.87*fall,1);
    shadow.material.opacity = 1-clamp(hop*2)*.73;
  }

  function camera(me,dt,aspect) {
    const a = me.act, dc = dodge(a), dir = a?.type==='dodge'?a.dir:null;
    const side = dir==='left'?-1:dir==='right'?1:0;
    const l = punchOf(me,'L'), r = punchOf(me,'R');
    const go = Math.max(l?reach(l).go:0,r?reach(r).go:0);
    const fall = ease(clamp(s.down)), tilt = calm?0:1;
    const wave = Math.sin(time*4.8+1+stride[0])*(.01+paces[0]*.013)*tilt;
    const zoom = Math.max(1,.827/aspect);
    damp('look',s.fall>.25?.633:1.429-.335*s.reveal,6,dt);
    const curr = menuPose ?? {h:.765};
    const showZ = 2.24/(2*Math.tan(20*Math.PI/180)*curr.h);
    const sway = tilt*shake*.032;
    cam.position.set(
      Math.sin(time*1.84)*.017*tilt+side*dc*.39+Math.sin(time*68)*sway,
      lerp(1.613+wave-Math.abs(side)*dc*.098-fall*1.2+Math.cos(time*53)*sway,1.32,s.show),
      lerp(1.866*zoom+near+.73*s.reveal-go*.069+(dir==='back'?dc*.43:0)+Math.abs(kick.x)*.29+fall*.34,showZ,s.show));
    cam.aspect = aspect;
    cam.fov = lerp(52+clamp(zoom-1)*8-shake*tilt*1.48,40,s.show);
    cam.updateProjectionMatrix();
    cam.lookAt(side*dc*.123,lerp(lerp(s.look,1.253,fall),1.095-(menuPose?.y??0),s.show),0);
    const limp = missing(me,'leg') ? me.injury.side*.063+Math.sin(time*8)*.027 : 0;
    cam.rotateZ(limp*tilt-side*dc*.133*(.22+.78*tilt)+kick.x*.41*tilt+fall*(calm?.06:.44));
    cam.rotateY(kick.x*.43*tilt);
    cam.updateWorldMatrix(true,false);
  }

  function own(me,op,dt,aspect) {
    const bob = Math.sin(time*4.8+1+stride[0])*(1+paces[0]*1.6)*(calm?.2:1), low = Math.max(me.act?.type==='broken'?1:0,clamp(s.down),s.show);
    const n = clamp(aspect/1.37,.41,1.16);
    const a = me.taunt>1.42 && !me.act && !me.block;
    damp('block',me.block?1:0,26,dt);
    if (me.act?.type!=='punch') struck.act = null;
    for (const {k,f,g} of hands.arms) {
      f.root.visible = g.visible = !missing(me,'arm',k);
      if (!g.visible) continue;
      const act = punchOf(me,k<0?'L':'R'), q = act&&reach(act);
      let gl = V(k*.337*n,(k<0?-.213:-.237)-bob*.009,k<0?-.764:-.718), go = 0;
      const el = V(k*.469*n,-.588,-.287).lerp(V(k*.33,-.567,-.302),s.block);
      if (a) gl.y += .13+k*Math.sin(time*13)*.061;
      gl.lerp(V(k*.149,-.102,-.634),s.block).lerp(V(k*.415*n,-.66,-.549),low);
      if (act) {
        const name = act.name; go = q.go;
        const pull = {jab:V(k*.35*n,-.235,-.605),cross:V(k*.394*n,-.258,-.526),hook:V(k*.618*n,-.202,-.569),uppercut:V(k*.355*n,-.462,-.564),special:V(k*.436*n,.052,-.726)}[name];
        const target = cam.worldToLocal(V(...spot(act,k),(op.block?.618:.436)+Math.max(0,near+RING.start-PUNCHES[name].range)));
        const start = gl.clone().lerp(pull,q.pull);
        const ctrl = name==='hook'?V(k*.886,.057,-1.253):name==='uppercut'?V(k*.075,-.693,-1.192):start.clone().lerp(target,.5);
        gl = q.back?gl.lerp(target,go):bezier(start,ctrl,target,go);
        el.lerp(name==='hook'?V(k*.768,-.214,-.826):name==='uppercut'?V(k*.137,-.651,-.78):V(k*.29,-.379,-.75),name==='hook'&&!q.back?q.pull:go);
      }
      const aim = gl.clone().sub(el).normalize().lerp(V(-k*.195,lerp(.392,1.13,s.block),-1).normalize(),.59*(1-go*.7)).normalize();
      f(el,gl.clone().addScaledVector(aim,-.151));
      g.position.copy(gl);
      g.quaternion.setFromUnitVectors(Z,aim);
      g.rotateZ(Math.PI+k*.21);
      g.scale.setScalar((.793+.293*s.giant+.155*go)*lerp(clamp(.53+n*.48,.678,1),1,go));
    }
  }

  function effects(dt) {
    if (fx && (fx.t+=dt)>.21) fx = null;
    hit.visible = !!fx;
    if (fx) {
      const t = fx.t/.21;
      hit.position.copy(fx.pos);
      hit.scale.setScalar(fx.size*(.65+.42*clamp(t*3))*clamp((1-t)/.36));
      hit.quaternion.copy(cam.quaternion); hit.rotateZ(t*.9);
      hit.children[1].material.color.set(fx.blocked?C.steel:C.yellow);
    }
    dizzy.visible = Math.max(s.broken,s.fall*1.5-.5)>.3;
    if (dizzy.visible) {
      actor.head.getWorldPosition(dizzy.position);
      dizzy.position.y += .442;
      dizzy.children.forEach((g,i)=>{
        const a = time*3.7+i*Math.PI/2;
        g.position.set(Math.cos(a)*.375,Math.sin(a*2)*.06,Math.sin(a)*.335);
        g.quaternion.copy(cam.quaternion); g.rotateZ(a);
      });
    }
    particles.move(dt,cam);
    coins.move(dt);
  }

  function draw(renderer,m,dt,aspect,reduce,pose) {
    menu = !!pose;
    calm = reduce;
    if (pose) menuPose = pose;
    const [me,op] = m.fighters;
    const model = menu ? me.skin : op.skin;
    if (model!==selection && menu && !calm) { s.switch=1; flap.push(10); }
    selection = model;
    [actor,hands] = outfits(model,me.skin);
    actor.root.visible = !m.practice;
    hands.root.visible = !menu;
    bag.visible = m.practice;
    const down = m.phase==='down'?m.down.who:m.phase==='end'&&['ko','tko'].includes(m.result.how)?1-m.result.winner:-1;
    if (menu || calm) s.show = menu?1:0;
    damp('show',0,7,menu?0:dt);
    damp('switch',0,11,dt);
    damp('fall',down===1?1:0,down===1?4.8:5,dt);
    damp('down',down===0?1:0,5,dt);
    damp('giant',activeEvent(m)==='giant'?1:0,12,dt);
    time += dt;
    place(m,dt);
    hurt *= Math.exp(-4.62*dt); shake *= Math.exp(-8*dt); cheer *= Math.exp(-1.31*dt);
    bounce *= Math.exp(-3.8*dt); jump = Math.max(0,jump-dt*3.38);
    for (const p of springs) p.update(dt);
    const showFloor = m.fighters.some(f=>missing(f,'leg') && f.injury.remaining>5.5);
    damp('reveal',showFloor&&!calm ? 1 : m.debris.length ? .34 : 0,4.5,dt);
    camera(me,dt,aspect);
    if (!m.practice) opponent(m,op,me,dt);
    else {
      bag.rotation.x = clamp(-bagZ.x,-.38,.52);
      bag.rotation.z = clamp(bagX.x,-.34,.34);
      shadow.position.set(bag.rotation.z*1.67,.005,-bag.rotation.x*1.67);
      shadow.scale.set(.69,.8,1);
      shadow.material.opacity = .72;
    }
    if (!menu) own(me,op,dt,aspect);
    gear.effects(m,actor,hands,time,menu,near);
    mayhem.update(m,actor,dt);
    effects(dt);
    arena.animate(time,cheer,bounce,m,cam,calm);
    renderer.render(scene,cam);
  }
  return {draw,onEvent,reset,pick,aim:p=>{aim=p;},setBlood:mayhem.setBlood};
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  const views = [perspective()];
  let width = 0, height = 0, calm = false, blood = true, sharpness = 1.75;
  function resize() {
    width = canvas.clientWidth; height = canvas.clientHeight;
    const maxDpr = Math.sqrt(3600000/Math.max(1,width*height));
    renderer.setPixelRatio(Math.min(sharpness,devicePixelRatio,maxDpr));
    renderer.setSize(width,height,false);
  }

  function render(m,dt,pose=null,second=null) {
    if (width!==canvas.clientWidth || height!==canvas.clientHeight) resize();
    const split = !!second, vertical = width>=height;
    const w = split&&vertical?width/2:width, h = split&&!vertical?height/2:height;
    res.value.set(w,h);
    renderer.setScissorTest(split);
    const draw = (i,state,x,y) => {
      renderer.setViewport(x,y,w,h);
      if (split) renderer.setScissor(x,y,w,h);
      views[i].draw(renderer,state,dt,w/h,calm,pose);
    };
    draw(0,m,0,split&&!vertical?h:0);
    if (split) draw(1,second,vertical?w:0,0);
  }

  // Nur anhaltend niedrige Bildraten senken die Auflösung. Nach einer
  // stabilen Phase kann sie in kleinen Schritten wieder steigen.
  let mean=1/60, slow=0, fast=0;
  function watchSpeed(dt) {
    mean += (dt-mean)*.05;
    slow = mean>.023 ? slow+dt : 0;
    fast = mean<.0178 ? fast+dt : 0;
    const ratio = renderer.getPixelRatio();
    if (slow>1.8 && ratio>.7) { sharpness = Math.max(.7,ratio-.2); slow=0; resize(); }
    if (fast>7 && ratio<Math.min(devicePixelRatio,1.75)) { sharpness = Math.min(1.75,ratio+.15); fast=0; resize(); }
  }
  function reset(split=false) {
    if (split && !views[1]) views.push(perspective());
    for (const v of views) { v.reset(); v.setBlood(blood); }
  }
  resize();
  // Zeigerposition in Fensterkoordinaten, null ohne Maus
  function aim(x,y) {
    const p = x==null ? null : views[0].pick(x/innerWidth*2-1,1-y/innerHeight*2);
    views[0].aim(p);
    return p;
  }
  return {renderer, render, aim, reset, watchSpeed, preview:previews(renderer), onEvent:(event,i=0)=>views[i]?.onEvent(event), setShake:on=>{ calm=!on; },
    setBlood(on) { blood=on; for (const v of views) v.setBlood(on); }};
}
