// Sammelstücke für die Arena und Vorschaubilder aus denselben Modellen.
import { T, V, C, add, oval, rbox, tube, band, group, bake, starShape, clamp, res } from './art.js';
import { BOXERS } from './roster.js';
import { makeHead, glove } from './boxers.js';
import { ITEMS, missing } from './arsenal.js';

function badge(g,xyz,size,color) {
  return add(g,starShape(5,size),color,xyz,undefined,0);
}

function cartoonShape(g,outline,depth,color,xyz) {
  const shape = new T.Shape(outline.map(p=>new T.Vector2(...p)));
  return add(g,new T.ExtrudeGeometry(shape,{depth,bevelSize:.009,bevelThickness:.009,bevelSegments:3}),color,xyz,undefined,2.4);
}

function mango(g) {
  add(g,band(.048,.26),0x54335b);
  for (const y of [-.105,-.065,-.025,.015,.055,.095]) add(g,band(.05,.016,.004),C.teal,[0,y,0],undefined,1.1);
  add(g,rbox(.256,.068,.105,.029),0x77cd3a,[0,.141,0]);
  const out = [[-.058,0],[-.066,.49],[-.077,.59],[.042,.545],[.123,.423],[.143,.318],[.088,.066],[.048,0]];
  cartoonShape(g,out,.045,0xff9235,[0,.175,-.023]);
  for (const k of [-1,1]) {
    const side = group(g,[0,.175,k*.032]);
    side.scale.z = k;
    cartoonShape(side,[[.046,.062],[.099,.337],[.078,.427],[.056,.468],[.102,.41],[.124,.329],[.08,.104]],.005,0xffff9f,[0,0,0]);
    for (const j of [-1,1]) oval(side,C.ink,[.014+j*.039,.32,.009],[.012,.022,.009],0,10);
    oval(side,C.ink,[.016,.278,.007],[.024,.012,.008],0,10);
    badge(side,[0,.107,.007],.044,C.yellow);
  }
  oval(g,0x80e650,[-.095,.21,0],[.071,.034,.043],1.5).rotation.z = -.76;
  oval(g,0xa6ea28,[.116,.217,0],[.07,.033,.043],1.5).rotation.z = .59;
}

function disco(g) {
  add(g,band(.049,.697),C.purple,[0,.178,0]);
  for (const j of [-1,1]) {
    const wing = group(g,[0,.45,0]);
    wing.scale.x=j;
    cartoonShape(wing,[[.021,-.061],[.189,-.154],[.194,-.201],[.267,-.144],[.311,-.015],[.281,.129],[.181,.213],[.16,.135],[.023,.059]],.069,0x92f5ff,[0,0,-.035]);
    for (const k of [-1,1]) {
      const side = group(wing,[0,0,k*.046]);
      side.scale.z=k;
      cartoonShape(side,[[.02,-.049],[.193,-.128],[.228,-.044],[.21,.064],[.157,.108],[.03,.046]],.007,0xae63f7,[0,0,0]);
      badge(side,[.148,-.005,.024],.052,C.white);
    }
  }
  for (let i=0;i<5;i++) add(g,band(.056,.03,.007),i%2?C.pink:C.teal,[0,i*.091-.128,0],undefined,1.3);
  oval(g,0xff5e9d,[0,.454,0],[.121,.118,.116],2.2,16);
  badge(g,[0,.449,.119],.088,C.yellow);
  oval(g,C.yellow,[0,.596,0],[.05,.054,.05],2,14);
}

function fish(g) {
  const pink = 0xff4893;
  add(g,band(.051,.29),C.purple,[0,.034,0]);
  oval(g,0x41e5db,[0,.25,0],[.289,.153,.142],2.8);
  oval(g,0xfff0bc,[0,.192,0],[.224,.112,.146],1.2);
  for (const k of [-1,1]) {
    oval(g,pink,[.284,.25+k*.068,0],[.115,.066,.048],1.8,16).rotation.z=k*.58;
    oval(g,C.white,[-.127,.266,.131*k],[.061,.064,.03],1.7,16);
    oval(g,C.ink,[-.148,.266,.154*k],[.022,.032,.012],0,12);
    oval(g,C.yellow,[.068,.223,.135*k],[.075,.049,.027],1.7,16).rotation.z = -.39;
  }
  oval(g,pink,[.047,.39,0],[.091,.054,.035],1.6).rotation.z=.37;
  for (const [x,r,c] of [[-.24,.086,C.ink],[-.276,.075,C.yellow],[-.309,.061,pink]]) {
    add(g,band(r,.056),c,[x,.233,0],undefined,1.5).rotation.z=Math.PI/2;
  }
}

function pizza(g) {
  const pizza = group(g,[0,.259,0]);
  pizza.rotation.x = 1.17;
  add(pizza,band(.284,.081,.025),0xe87636);
  add(pizza,band(.251,.052,.02),C.yellow,[0,.041,0],undefined,1.3);
  for (let i=0;i<8;i++) {
    const a = i*Math.PI/4;
    oval(pizza,C.red,[Math.cos(a)*.184,.068,Math.sin(a)*.184],[.043,.014,.043],1.1,12);
    oval(pizza,0x75e8fa,[Math.sin(a)*.26,0,Math.cos(a)*.26],[.04,.04,.04],1.2,12);
  }
  oval(pizza,C.teal,[0,.069,0],[.114,.119,.114],2.3);
  badge(g,[0,.251,.184],.069,C.cream);
}

function duck(g) {
  oval(g,C.yellow,[.017,.206,0],[.224,.163,.169],2.6);
  oval(g,0xffeb42,[-.097,.368,0],[.151,.16,.143],2.6);
  oval(g,0xff8935,[-.229,.345,0],[.102,.044,.105],1.9,16);
  for (const k of [-1,1]) {
    oval(g,C.ink,[-.145,.389,k*.126],[.026,.039,.016],0,14);
    oval(g,C.yellow,[.053,.206,k*.138],[.132,.082,.049],1.6,16).rotation.z=.28;
  }
  add(g,new T.TorusGeometry(.248,.029,10,32),0xbb67ff,[0,.224,0]).rotation.set(1.24,.37,.54);
  for (const k of [-1,1]) oval(g,0x63f5fa,[k*.222,.246,-k*.082],[.054,.054,.054],2,14);
  badge(g,[.051,.189,.191],.061,C.purple);
}

export function prop(parent,id) {
  const g = group(parent);
  [mango,disco,fish,pizza,duck][id](g);
  return bake(g);
}

// Die Bilder werden erst beim ersten Öffnen benötigt. Es kommt kein weiterer
// WebGL-Kontext hinzu, der aktuelle Ring bleibt unberührt.
export function previews(renderer) {
  return (kind,id) => photo(renderer,kind+id,scene=>{
    let model;
    if (kind==='boxer') {
      const head = makeHead(scene,id,BOXERS[id]);
      model = head.pivot;
      model.position.set(0,-.074,0);
      model.rotation.y = -.27;
      model.scale.setScalar(1.12);
      head.surprised.visible = false;
      head.eyes.forEach(e => {e.cross.visible=false;e.brow.rotation.z=e.k*.3;});
    } else if (id===-1) {
      model = glove(scene,BOXERS[0],1);
      model.scale.setScalar(2.04);
      model.rotation.set(-1.32,.23,-.45);
    } else {
      model = prop(scene,id);
      model.position.y = id<2?-.284:-.298;
      model.position.x = id<2?-.126:0;
      model.scale.setScalar(id<2?.96:1.27);
      model.rotation.set(.15,-.27,id<2?-.49:-.2);
    }
  });
}

const cache = new Map();
export function photo(renderer,key,build) {
    if (cache.has(key)) return cache.get(key);
    const size = 192, scene = new T.Scene(), cam = new T.OrthographicCamera(-.5,.5,.5,-.5,.02,10);
    cam.position.z = 3;
    build(scene);
    const target = new T.WebGLRenderTarget(size,size,{samples:4});
    const old = res.value.clone(), oldColor = new T.Color(), alpha = renderer.getClearAlpha();
    renderer.getClearColor(oldColor);
    renderer.setClearColor(0x000000,0);
    res.value.set(size,size);
    renderer.setRenderTarget(target);
    renderer.render(scene,cam);
    const pixels = new Uint8Array(size*size*4);
    renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
    renderer.setRenderTarget(null);
    renderer.setClearColor(oldColor,alpha);
    res.value.copy(old);
    target.dispose();
    const canvas = document.createElement('canvas');
    canvas.width=canvas.height=size;
    const ctx=canvas.getContext('2d'), image=ctx.createImageData(size,size);
    for (let i=0;i<size;i++) image.data.set(pixels.subarray(i*size*4,(i+1)*size*4),(size-i-1)*size*4);
    ctx.putImageData(image,0,0);
    const url = canvas.toDataURL();
    cache.set(key,url);
    return url;
}

function beam(parent) {
  const root = group(parent);
  const core = add(root,tube(.018,1),C.white,undefined,undefined,0);
  const haze = new T.MeshBasicMaterial({ color:0xff2891, transparent:true, opacity:.61, depthWrite:false });
  add(root,tube(.045,1),haze,undefined,undefined,0);
  const axis = V(0,1,0), dir = V();
  return { root, connect(a,b) {
    root.position.copy(a).lerp(b,.5);
    dir.subVectors(b,a);
    core.scale.x=core.scale.z=.68+Math.random()*.7;
    root.scale.y = dir.length();
    root.quaternion.setFromUnitVectors(axis,dir.normalize());
    root.visible=true;
  }};
}

export function equipment(scene,cam,particles) {
  const props = [new Map(),new Map()];
  const beams = [beam(scene),beam(scene)];
  const target = V(), point = V();
  const rings = Array.from({length:5},(_,i)=>{
    const mat = new T.MeshBasicMaterial({ color:i%2?0xad5eff:0x53e9ef });
    return add(scene,new T.TorusGeometry(.17+i*.046,.014,8,30),mat,undefined,undefined,0);
  });
  function effects(m,actor,hands,time,menu,near) {
    rings.forEach(r=>r.visible=false);
    for (const who of [0,1]) {
      const own = who===0 && !menu;
      const f = m.fighters[who];
      const kit = props[who], ray = beams[who];
      for (const node of kit.values()) node.visible = false;
      ray.root.visible = false;
      if ((!m.specials&&!menu) || (menu && who===1) || (!own&&m.practice) || f.item<0) continue;
      const a = f.act?.type==='punch' && f.act.item===f.item ? f.act : null;
      const hand = a?.hand==='L'? -1:1;
      if (missing(f,'arm',hand)) continue;
      if (!kit.has(f.item)) kit.set(f.item,prop(scene,f.item));
      const obj = kit.get(f.item);
      const k = own ? hand : -hand;
      const arm = (own?hands.arms:actor.arms)[k===1?1:0];
      arm.g.getWorldPosition(point);
      const power = a?.name==='special';
      const t = a?a.t/a.windup:0, back = a && a.done ? clamp((a.t-a.windup)/a.recover) : 0;
      const attack = a ? Math.min(1,Math.pow(t,3)) * (1-back) : 0;
      obj.position.copy(point);
      obj.position.y += own?.045:.121;
      obj.position.x += k*(.063+.082*(1-attack));
      obj.position.z += own ? -.038 : -.061;
      obj.visible = true;
      const size = own?.61:menu?.78:.845;
      const slash = f.item<2;
      obj.scale.setScalar((size+attack*(power?.39:.16))*(1-.29*Number(f.block)));
      obj.rotation.set(-.092+attack*(own?-.24:.24),k*.27,-k*.22+k*attack*1.5);
      if (slash) {
        obj.rotation.z += k*(-.32*Math.sin(clamp(t)*Math.PI)+Math.sin(time*3.2)*.04);
        if (power && f.item===1) obj.rotation.z+=k*Math.PI*2*clamp(t);
      } else if (f.item===2) {
        obj.rotation.y=(own?-1:1)*(.4+.82*attack);
        obj.rotation.z = -.032+.095*Math.sin(time*4);
        if (a && t>.77 && back<.51) {
          target.set(0,1.55,own?.26:1.42+near);
          ray.connect(obj.localToWorld(point.set(-.31,.23,0)),target);
        }
      } else if (f.item===3) {
        obj.rotation.z = time*3.92+attack*9;
        obj.position.x += Math.sin(obj.rotation.z)*.19;
        obj.position.y -= Math.cos(obj.rotation.z)*.19-.205;
      } else {
        obj.rotation.y = .59*Math.sin(time*4.14);
        if (a && t>.41 && back<.58) rings.forEach((r,i)=>{
          r.visible = true;
          r.position.copy(obj.position);
          r.position.y += .13;
          r.rotation.set(time*3.2+i*.8,time*4.2+i,0);
        });
      }
      if (!menu) obj.scale.multiplyScalar(1-.35*Number(f.taunt>1.42));
    }
  }
  function event(e) {
    if (e.type!=='hit' || !ITEMS[e.item] || e.blocked) return;
    const colors = [C.yellow,C.white,new T.Color(ITEMS[e.item].color).getHex()];
    const pos = e.by===0 ? V(.01,e.body?1.1:1.61,.36) : V(0,0,-.47).applyMatrix4(cam.matrixWorld);
    particles.launch(pos,e.name==='special'?27:8,colors,1.33);
  }
  return {effects,event};
}
