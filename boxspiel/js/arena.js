import { T, C, V, group, oval, add, band, tube, rbox, plane, canvasTex, starShape, bake, clamp } from './art.js';
import { makeRng } from './game.js';
import { FLIGHT, throws } from './chaos.js';

const sides = [-1, 1], TAU = Math.PI * 2;
const fill = (g, color, x, y, w, h, r = 0) => {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x,y,w,h,r);
  g.fill();
};
function circle(g,color,x,y,r) {
  g.fillStyle = color;
  g.beginPath(); g.arc(x,y,r,0,TAU); g.fill();
}
function star(g,c,x,y,r,n = 5,s = .47) {
  g.fillStyle = c;
  g.beginPath();
  for (let i = 0; i < 2*n; i++) {
    const a = Math.PI*i/n, d = i%2 ? r*s : r;
    g.lineTo(x+Math.sin(a)*d,y-Math.cos(a)*d);
  }
  g.fill();
}
function glow(g,x,y,r,color) {
  const l = g.createRadialGradient(x,y,0,x,y,r);
  l.addColorStop(0,color); l.addColorStop(1,color.slice(0,7)+'00');
  circle(g,l,x,y,r);
}

// Gemalte obere Ränge. Die vorderste Reihe, der Ring und das Licht
// bewegen sich unabhängig davon im dreidimensionalen Raum.
function grandstand(g,w,h) {
  const rnd = makeRng(397);
  const bg = g.createLinearGradient(0,0,0,h);
  for (const [at,col] of [[0,'#181547'],[.21,'#34217a'],[.48,'#8557d8'],[.7,'#52359a'],[1,'#211951']]) bg.addColorStop(at,col);
  fill(g,bg,0,0,w,h);
  g.translate(w/2,0);
  for (let i = -16; i <= 16; i++) {
    g.save(); g.translate(i*151,405); g.rotate(.07*i);
    fill(g,i%2 ? '#341e73' : '#281d63',-5,-540,10,620);
    fill(g,'#8a5cec',4,-320,3,430);
    g.restore();
  }
  // Elliptische Dachträger und LED-Bänder
  const arc = (y, thick, color, dash = []) => {
    g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = thick;
    g.beginPath(); g.moveTo(-w/2,y-285); g.quadraticCurveTo(0,y+285,w/2,y-285); g.stroke();
    g.setLineDash([]);
  };
  for (const y of [157,272,448]) {
    arc(y,46,'#201951'); arc(y+4,28,'#51359a');
    arc(y+5,19,'#392773',[22,9]);
    arc(y+21,4,'#af78ec');
  }
  arc(283,7,'#a794ff',[74,13]); arc(447,9,'#ff8dcf',[83,13]); arc(469,4,'#965bd5');
  for (const s of sides) {
    for (const x of [480,1320]) {
      g.save();
      g.translate(x*s,283-x*x/12600); g.rotate(.15*s);
      glow(g,0,0,412,'#b588ff88');
      fill(g,'#191850',-226,-68,452,137,24);
      fill(g,'#635692',-220,-62,440,126,20);
      fill(g,'#252060',-214,-56,428,114,15);
      for (let k = 0; k < 8; k++) {
        const X = (k-3.5)*52;
        for (const Y of [-26,26]) {
          circle(g,'#8e76de',X,Y,23);
          circle(g,(k+Y)%5===0?'#ffc7f7':'#fffadb',X,Y,19);
          glow(g,X,Y,48,'#fffcdeae');
        }
      }
      glow(g,0,0,225,'#f5deff60');
      g.restore();
    }
    g.save(); g.translate(s*936,355); g.rotate(-s*.13);
    for (let i = -1; i <= 1; i++) {
      const x = i*104;
      fill(g,'#221b52',x-47,-22,94,169,5);
      fill(g,['#fe648a','#faad43','#42c8d6'][i+1],x-41,-16,82,157,2);
      fill(g,'#ffe5de',x-41,113,82,5);
      star(g,'#fff5da',x,52,34);
    }
    g.restore();
  }
  for (let i = -11; i <= 11; i++) {
    const x = i*160, y = 433-x*x/11400;
    glow(g,x,y,76,'#ffaff288');
    fill(g,'#181648',x-12,y-12,24,42,6);
    circle(g,i%3?'#fbb4f5':'#ffe08c',x,y+21,10);
    glow(g,x,y+21,58,'#ffb4f6b0');
  }
  // In den oberen Rängen nur Silhouetten mit leuchtenden Fanartikeln.
  for (let j = 0; j < 6; j++) {
    const Y = 518+69*j;
    arc(Y+28,82,j%2?'#54318d':'#734ac3');
    for (let i=-46;i<=46;i++) {
      const x = i*41 + rnd()*25, y = Y-x*x/11300 + rnd()*22;
      const c = ['#392671','#472979','#50328a','#362267'][Math.floor(rnd()*4)];
      fill(g,c,x-21,y+5,42,54,20);
      circle(g,c,x,y,16+rnd()*7);
      if (rnd() < .51) {
        g.save(); g.translate(x,y+24); g.rotate(rnd()*1.4-.7);
        fill(g,c,-4,-58,10,62,4); circle(g,c,1,-56,8);
        if (rnd()<.37) fill(g,['#ff83c1','#fece74','#81f9ec'][i%3+1]||'#9d72fc',-2,-79,6,25,3);
        g.restore();
      }
      if (rnd()<.055) { glow(g,x,y,41,'#fff6ff9a'); star(g,'#fffbe8',x,y,12,4,.2); }
    }
    if (j===1 || j===4) {
      arc(Y+33,29,'#271a65');
      arc(Y+30,9,j===1?'#9774ff':'#ee66af',[74,12]);
    }
  }
  for (let i=0;i<180;i++) {
    const x = (rnd()-.5)*w, y = 36+rnd()*592;
    g.save(); g.translate(x,y); g.rotate(rnd()*6.3);
    if (i%7===0) star(g,'#ffedb4',0,0,4+rnd()*11,4,.28);
    else fill(g,['#ff7999','#a686ef','#4de1df','#ffcc72'][i%4],0,0,3+rnd()*3,6+rnd()*12,1);
    g.restore();
  }
}

function mat(g,w) {
  const radius = w/2;
  g.translate(radius,radius);
  const floor = g.createRadialGradient(0,0,0,0,0,radius*1.44);
  floor.addColorStop(0,'#baa9fb'); floor.addColorStop(.67,'#886cdb'); floor.addColorStop(1,'#5744b8');
  fill(g,floor,-radius,-radius,w,w);
  for (let i=0;i<48;i++) {
    g.rotate(TAU/48);
    if (i%2) continue;
    g.fillStyle = '#e2d2ff19';
    g.beginPath(); g.moveTo(0,0); g.lineTo(-70,1100); g.lineTo(70,1100);g.fill();
  }
  for (const [r,w,c] of [[455,9,'#c5abff'],[422,35,'#9986e5'],[396,6,'#d6c1ff'],[310,2,'#d6c1ff']]) {
    g.lineWidth=w; g.strokeStyle=c; g.beginPath();g.arc(0,0,r,0,TAU);g.stroke();
  }
  for (let i=0;i<18;i++) {
    g.rotate(TAU/18); star(g,'#dfcdff',0,353,26);
  }
  star(g,'#a38ce2',0,0,301);
  star(g,'#d5c5ff',0,0,259);
  star(g,'#b2a1e9',0,0,200);
  g.lineWidth=7; g.strokeStyle='#d6c3ff';
  g.strokeRect(-radius+34,-radius+34,w-68,w-68);
}

function platform(scene) {
  add(scene,rbox(6.8,.64,6.8,.11),C.plum,[0,-.33,0]);
  const floor = new T.MeshBasicMaterial({ map:canvasTex(1536,1536,mat) });
  plane(scene,6.68,6.68,floor,[0,0,0],[-Math.PI/2,0,0]);
}

// Eine Seilseite mit Eckpfosten. Vier davon ergeben den Ring.
function ropeSide(scene,color) {
  const ring = group(scene);
  const ropes = [];
  for (const [j,c] of [C.teal,C.cream,C.red].entries()) {
    const y = .46+.37*j;
    // Die hinteren Seile können nach einem schweren Treffer nachfedern.
    const path = new T.CatmullRomCurve3([V(-3.08,.025,0),V(0,-.05,0),V(3.08,.025,0)]);
    const r = add(scene,new T.TubeGeometry(path,32,.042,12),c,[0,y,-3.03],undefined,1.85);
    ropes.push({r,y});
    for (const k of sides) {
      add(ring,band(.054,.131),C.ink,[k*1.69,y-.022,-3.03],undefined,1.1).rotation.z = Math.PI/2;
    }
  }
  for (const k of sides) add(ring,band(.025,.81),C.ink,[k*1.69,.81,-3.03],undefined,1.1);
  {
    const k = 1, post = group(ring,[k*3.09,.83,-3.05]);
    post.rotation.y = -k*.57;
    add(post,band(.119,1.69,.04),C.ink);
    add(post,band(.123,.155,.028),C.steel,[0,.783,0]);
    oval(post,C.yellow,[0,.923,0],[.112,.106,.112],2,16);
    for (const y of [-.38,0,.38]) {
      add(post,rbox(.43,.344,.312,.093), color,[0,y,.094]);
      add(post,starShape(5,.124),C.cream,[0,y,.253],undefined,0);
    }
  }
  bake(ring);
  return ropes;
}

const shirts = [0xb67aea,0xe88282,0x55c7c7,0xf1b951,0xe478b5,0x718ced];
const skins = [0xf8c998,0xda8967,0xd49cfc,0x945569,0x80d49b,0xffbd94];
function makeFan(scene,i,x,y,z) {
  const root = group(scene,[x,y,z]), body = group(root);
  const skin = skins[(i*7+3)%6], shirt = shirts[(i*11)%6];
  oval(body,shirt,[0,-.245,0],[.255,.302,.199],1.7,12);
  oval(body,skin,[0,.086,0],[.222,.233,.208],1.65,14);
  for (const k of sides) {
    if (i%4===0) oval(body,skin,[k*.165,.254,-.033],[.093,.083,.066],1.4,10);
    if (i%4===1) oval(body,C.ink,[k*.092,.104,.18],[.092,.05,.036],1,10);
    else oval(body,C.ink,[k*.073,.107,.19],[.024,.047,.016],0,8);
    oval(body,0xf67680,[k*.122,.033,.17],[.043,.022,.014],0,8);
  }
  oval(body,C.ink,[0,.008,.193],[.047,.048,.023],0,9);
  if (i%4===2 || i%4===1) {
    oval(body,shirt,[0,.26,0],[.228,.116,.206],1.5,14);
    oval(body,shirt,[.049,.223,.128],[.22,.032,.166],1.5,12);
  }
  if (i%4===3) {
    for (const k of [-1,0,1]) oval(body,0x432e61,[k*.129,.268,0],[.118,.125,.142],1.3,10);
    oval(body,shirt,[0,.217,0],[.219,.05,.209],1.4,12);
  }
  bake(body);
  const hands = sides.map(k => oval(root,skin,[k*.254,.12,.12],[.081,.097,.083],1.45,10));
  root.rotation.y = Math.atan2(-x,-z);
  return { root, hands, y, i };
}
function placard(parent, word, color) {
  const board = group(parent);
  board.scale.set(1/parent.scale.x,1/parent.scale.y,1/parent.scale.z);
  const t = canvasTex(384,202,(g,w,h) => {
    fill(g,'#20194a',0,0,w,h,27); fill(g,color,12,12,w-24,h-24,18);
    fill(g,'#fff6e37a',28,24,w-56,9,5);
    g.fillStyle = '#231b4a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '90px Titan, sans-serif'; g.fillText(word,w/2,h*.57,w-49);
  });
  add(board,tube(.016,.52,undefined,8),C.ink,[0,.25,.03],undefined,0);
  plane(board,.81,.427,new T.MeshBasicMaterial({ map:t,transparent:true,alphaTest:.4 }),[0,.54,.063]);
}

export function makeTomato(parent) {
  const g = group(parent);
  oval(g,0xf83648,[0,0,0],[.11,.104,.107],2.6,18);
  for (let i=0;i<5;i++) {
    const a = TAU*i/5;
    oval(g,0x76cd44,[Math.sin(a)*.036,.094,Math.cos(a)*.036],[.017,.015,.044],1,9).rotation.y=a;
  }
  add(g,tube(.01,.035,.016,9),0x60b943,[0,.111,0],undefined,1);
  oval(g,C.cream,[-.058,.041,.079],[.016,.011,.014],0,10);
  return bake(g);
}

function makeSide(scene,n,standMat,flash,beamTex) {
  plane(scene,28,11,standMat,[0,1.62,-8.9]);
  const ropes = ropeSide(scene,n%2 ? C.teal:C.red);
  const rail = group(scene);
  add(rail,rbox(7.8,1.16,.19,.075),C.plum,[0,.218,-3.83]);
  add(rail,rbox(7.8,.135,.21,.06),0xb690ff,[0,.798,-3.83]);
  for (let i=-7;i<=7;i++) add(rail,starShape(5,.127),0xc096fe,[i*.49,.554,-3.728],undefined,0);
  bake(rail);
  const fans = [];
  const signs = n%2 ? {4:['JA!','#59d9d0'],13:['LOS!','#f3c1ff']} : {4:['BÄM!','#ffbd54'],13:['K.O.!','#ff89a1']};
  for (let i=3;i<15;i++) {
    const fan = makeFan(scene,i+n*5,(i-8.5)*.68,1.12+(i*7%5)*.088,-4.46-(i%3)*.17);
    if (signs[i]) placard(fan.hands[i<9?0:1],...signs[i]);
    fans.push(fan);
  }
  const bulbs = Array.from({length:12},(_,i) => plane(scene,.5,.5,new T.MeshBasicMaterial({map:flash,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),[(i-5.5)*1.05,1.73+(i*11%7)*.14,-6.4]));
  const beams = [];
  for (const k of sides) for (let j=0;j<3;j++) {
    const pivot = group(scene,[k*(2.44+j*.69),4.42+j*.1,-6.18]);
    const mat = new T.MeshBasicMaterial({map:beamTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
    plane(pivot,1.68,4.75,mat,[0,-2.375,0]);
    beams.push({pivot,k,j});
  }
  return {ropes,fans,bulbs,beams};
}

export function makeArena(scene) {
  scene.background = new T.Color(0x271d5a);
  // Die Boxer bestimmen das Koordinatensystem der Szene (siehe view.js).
  // Wenn sie sich bewegen, verschiebt und dreht sich deshalb die Halle.
  const root = group(scene);
  platform(root);
  const standMat = new T.MeshBasicMaterial({map:canvasTex(3584,1408,grandstand)});
  const flash = canvasTex(128,128,g => { glow(g,64,64,64,'#f4eaffed'); star(g,'#fff7ed',64,64,52,4,.16); });
  const beamTex = canvasTex(192,512,(g,w,h) => {
    const grad = g.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#fff6e375'); grad.addColorStop(.44,'#f6dbff28'); grad.addColorStop(1,'#c6b2ff00');
    g.fillStyle = grad; g.beginPath();
    g.moveTo(.39*w,0);g.lineTo(.61*w,0);g.lineTo(w,h);g.lineTo(0,h);g.fill();
  });
  const tribunes = [0,1,2,3].map(n => {
    const node = group(root);
    node.rotation.y = n*Math.PI/2;
    return {node, ...makeSide(node,n,standMat,flash,beamTex)};
  });
  const tomatoes = [makeTomato(scene), makeTomato(scene)];
  const start = V(), end = V();
  const eye = V();
  let thrower = null;
  // Wie weit eine Tribüne hinter dem Gegner liegt. Der steht im Ursprung, die Kamera auf +z.
  const facing = t => Math.cos(root.rotation.y+t.node.rotation.y);
  function liven({fans,ropes,beams,bulbs},n,time,cheer,bounce,calm) {
    for (const {root,hands,y,i} of fans) {
      const f = time*(2.15+i%3*.4)+i*1.721;
      root.position.y = y+(calm?.026:.05+cheer*.13)*Math.sin(f);
      root.rotation.z = .064*Math.sin(f*1.33);
      for (const [j,h] of hands.entries()) {
        h.position.y = .04+.157*Math.sin(j*3+f*1.62)+cheer*.077;
        h.rotation.z = .17*Math.sin(f*1.32+j*2);
      }
    }
    for (const {r,y} of ropes) r.position.y = y + .041*bounce*Math.sin(time*36+y*12);
    for (const {pivot,k,j} of beams) pivot.rotation.z = k*(-.45+(j-1)*.425+.126*Math.sin(time*.61+j));
    for (const [i,lamp] of bulbs.entries()) {
      const t = (time*.72+i*.791+n*1.7)%3.3;
      lamp.visible = !calm && t<.15;
      lamp.material.opacity = (.58+cheer*.25)*clamp(1-t/.15);
    }
  }
  function animate(time, cheer, bounce, m, cam, calm) {
    const c = m.chaos, active = c?.kind === 'tomato', wave = active ? Math.min(c.wave,throws.length-1) : 0;
    const flight = active ? (c.t - throws[wave])/FLIGHT : -10;
    const side = wave%2 ? 1 : -1;
    // Seiten hinter der Kamera sind nie zu sehen und würden im Hochformat stören.
    for (const t of tribunes) t.node.visible = t.node.worldToLocal(eye.copy(cam.position)).z > -2.9;
    if (!thrower || flight < -.62 || flight >= 1) thrower = tribunes.reduce((a,b) => facing(a)>facing(b)?a:b);
    tribunes.forEach((t,n) => { if (t.node.visible) liven(t,n,time,cheer,bounce,calm); });
    for (const [i,fruit] of tomatoes.entries()) {
      fruit.visible = flight>-.62 && flight<1;
      if (!fruit.visible) continue;
      const k = i===0 ? side:-side, hand = thrower.fans[k>0?9:2].hands[k>0?0:1];
      const u = clamp(flight);
      hand.position.y = .16+.25*clamp(1-Math.abs(flight)*3);
      hand.getWorldPosition(start);
      start.y += .145;
      start.z += .08;
      end.set(k*.13,1.56,.16);
      if (i===0) end.set(k*.062,-.065,-.31).applyMatrix4(cam.matrixWorld);
      fruit.position.lerpVectors(start,end,u);
      fruit.position.y += 4*u*(1-u)*(i===0 ? .79 : .69);
      fruit.position.x += k*.54*Math.sin(Math.PI*u);
      fruit.rotation.set(2*u,6*u,k*u*8);
    }
  }
  return {animate,root};
}
