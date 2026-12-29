// Waffenmodelle und Vorschaubilder.
import { T, C, add, oval, rbox, band, group, bake, starShape, res, mood, press } from './art.js';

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
  add(g,band(.062,.037,.009),C.yellow,[0,-.13,0],undefined,1.8);
  add(g,band(.06,.025,.008),C.yellow,[0,.105,0],undefined,1.4);
  const out = [[-.058,0],[-.066,.49],[-.077,.59],[.042,.545],[.123,.423],[.143,.318],[.088,.066],[.048,0]];
  cartoonShape(g,out,.045,0xff9235,[0,.175,-.023]);
  for (const k of [-1,1]) {
    const side = group(g,[0,.175,k*.032]);
    side.scale.z = k;
    cartoonShape(side,[[.046,.062],[.099,.337],[.078,.427],[.056,.468],[.102,.41],[.124,.329],[.08,.104]],.005,0xffff9f,[0,0,0]);
    for (const j of [-1,1]) {
      oval(side,C.ink,[.014+j*.039,.32,.009],[.014,.025,.009],0,10);
      oval(side,C.white,[.009+j*.039,.33,.018],[.005,.008,.004],0,8);
      oval(side,0xff5239,[.014+j*.05,.284,.008],[.015,.009,.007],0,10);
    }
    oval(side,C.ink,[.016,.267,.007],[.026,.018,.008],0,10);
    oval(side,C.coral,[.02,.26,.014],[.013,.007,.005],0,10);
    oval(side,0xffdc68,[-.038,.412,.004],[.009,.064,.004],0,10);
    badge(side,[0,.107,.007],.044,C.yellow);
  }
  oval(g,0x80e650,[-.095,.21,0],[.071,.034,.043],1.5).rotation.z = -.76;
  oval(g,0xa6ea28,[.116,.217,0],[.07,.033,.043],1.5).rotation.z = .59;
}

function disco(g) {
  add(g,band(.049,.76),C.plum,[0,.158,0]);
  add(g,band(.068,.053),C.yellow,[0,-.199,0]);
  for (const j of [-1,1]) {
    const wing = group(g,[0,.45,0]);
    wing.scale.x=j;
    cartoonShape(wing,[[.021,-.061],[.189,-.154],[.194,-.201],[.267,-.144],[.311,-.015],[.281,.129],[.181,.213],[.16,.135],[.023,.059]],.069,0x92f5ff,[0,0,-.035]);
    for (const k of [-1,1]) {
      const side = group(wing,[0,0,k*.046]);
      side.scale.z=k;
      cartoonShape(side,[[.02,-.049],[.193,-.128],[.228,-.044],[.21,.064],[.157,.108],[.03,.046]],.007,0xae63f7,[0,0,0]);
      badge(side,[.148,-.005,.024],.06,C.white);
      for (const [x,y] of [[.248,.066],[.263,.006],[.25,-.058]]) {
        add(side,rbox(.027,.043,.011,.004),C.white,[x,y,.001],undefined,0).rotation.z=(y-.014)*3;
      }
    }
  }
  for (let i=0;i<5;i++) add(g,band(.056,.03,.007),i%2?C.pink:C.teal,[0,i*.091-.128,0],undefined,1.3);
  oval(g,0x592897,[0,.454,0],[.118,.12,.105],2.2,16);
  for (const k of [-1,1]) {
    const hub=group(g,[0,.454,k*.083]);
    hub.rotation.y=k<0?Math.PI:0;
    add(hub,band(.097,.045,.01),C.yellow,undefined,undefined,1.6).rotation.x=Math.PI/2;
    add(hub,new T.OctahedronGeometry(.078),0xff3c90,[0,0,.023],[1,1,.66],1.6);
    badge(hub,[.015,.026,.077],.033,C.white);
  }
  oval(g,C.yellow,[0,.596,0],[.05,.054,.05],2,14);
}

function fish(g) {
  const pink = 0xff4893;
  add(g,band(.051,.29),C.purple,[0,.034,0]);
  add(g,band(.065,.032),C.yellow,[0,-.1,0],undefined,1.4);
  add(g,band(.072,.071),C.plum,[-.2,.102,0],undefined,1.4);
  oval(g,0x41e5db,[0,.25,0],[.289,.153,.142],2.8);
  oval(g,0xfff0bc,[0,.192,0],[.224,.112,.146],1.2);
  for (const k of [-1,1]) {
    oval(g,pink,[.284,.25+k*.068,0],[.115,.066,.048],1.8,16).rotation.z=k*.58;
    oval(g,C.white,[-.127,.266,.131*k],[.061,.064,.03],1.7,16);
    oval(g,C.ink,[-.148,.266,.154*k],[.022,.032,.012],0,12);
    oval(g,C.white,[-.155,.28,.164*k],[.008,.011,.006],0,8);
    for (let i=0;i<3;i++) oval(g,0x208eae,[-.039+i*.041,.311,k*.129],[.009,.027,.01],0,10).rotation.z=.35;
    oval(g,C.yellow,[.068,.223,.135*k],[.075,.049,.027],1.7,16).rotation.z = -.39;
  }
  oval(g,pink,[.047,.39,0],[.091,.054,.035],1.6).rotation.z=.37;
  for (const [x,r,c] of [[-.24,.086,C.ink],[-.276,.075,C.yellow],[-.309,.061,pink]]) {
    add(g,band(r,.056),c,[x,.233,0],undefined,1.5).rotation.z=Math.PI/2;
  }
  oval(g,C.ink,[-.336,.233,0],[.009,.043,.043],0,12);
  oval(g,0x3dffff,[-.344,.233,0],[.012,.026,.026],0,12);
}

function pizza(g) {
  const pizza = group(g,[0,.259,0]);
  pizza.rotation.x = 1.17;
  add(g,band(.045,.24),C.plum,[0,.004,0]);
  add(pizza,band(.284,.081,.025),0xe87636);
  add(pizza,band(.251,.052,.02),C.yellow,[0,.041,0],undefined,1.3);
  for (let i=0;i<8;i++) {
    const a = i*Math.PI/4;
    oval(pizza,C.red,[Math.cos(a)*.184,.068,Math.sin(a)*.184],[.043,.014,.043],1.1,12);
    oval(pizza,0x75e8fa,[Math.sin(a)*.26,0,Math.cos(a)*.26],[.04,.04,.04],1.2,12);
    oval(pizza,i%2?0x47ba4a:C.ink,[Math.cos(a+.41)*.205,.069,Math.sin(a+.41)*.205],[.017,.01,.025],0,8).rotation.y=-a;
  }
  oval(pizza,C.teal,[0,.069,0],[.114,.119,.114],2.3);
  badge(g,[0,.314,.197],.061,C.cream);
}

function duck(g) {
  add(g,band(.044,.2),C.plum,[.02,-.035,0]);
  add(g,band(.051,.036),C.teal,[.02,-.13,0],undefined,1.4);
  oval(g,C.yellow,[.017,.206,0],[.224,.163,.169],2.6);
  oval(g,0xffeb42,[-.097,.368,0],[.151,.16,.143],2.6);
  oval(g,0xff8935,[-.229,.345,0],[.102,.044,.105],1.9,16);
  for (const k of [-1,1]) {
    oval(g,C.ink,[-.145,.389,k*.126],[.026,.039,.016],0,14);
    oval(g,C.white,[-.154,.402,k*.14],[.009,.012,.007],0,8);
    oval(g,C.coral,[-.093,.349,k*.141],[.023,.012,.007],0,12);
    oval(g,C.yellow,[.053,.206,k*.138],[.132,.082,.049],1.6,16).rotation.z=.28;
    badge(g,[.051,.189,k*.191],.061,C.purple).rotation.y=k<0?Math.PI:0;
  }
  add(g,new T.TorusGeometry(.248,.029,10,32),0xbb67ff,[0,.224,0]).rotation.set(1.24,.37,.54);
  for (const k of [-1,1]) oval(g,0x63f5fa,[k*.222,.246,-k*.082],[.054,.054,.054],2,14);
}

export function prop(parent,id) {
  const g = group(parent);
  [mango,disco,fish,pizza,duck][id](g);
  return bake(g);
}

// An der gedrehten Silhouette ausrichten. Die Kontur bekommt vor dem
// Nachbarbild ein paar freie Pixel, die Größe bleibt bei flachen Motiven stabil.
export function fitIcon(model, padding = .04) {
  const box = new T.Box3().setFromObject(model, true), size = box.getSize(new T.Vector3());
  const scale = (1 - 2 * padding) / Math.max(size.x, size.y);
  model.scale.setScalar(scale);
  model.position.copy(box.getCenter(size)).multiplyScalar(-scale);
  return model;
}

// Kleine Bildbögen statt eines synchronen GPU-Lesevorgangs je Symbol.
// Ein Bogen enthält maximal 4 × 4 Kacheln, auch auf einem Mobilgerät.
// Als Generator: Zwischen zwei Modellen darf das Menü weiterlaufen. done(i, url)
// meldet jedes fertige Bild, order legt fest, welche zuerst kommen.
export function* photos(renderer, builders, order, done, edge = 4, size = 192, dots = 0) {
  const width = edge * size;
  const cam = new T.OrthographicCamera(0, edge, edge, 0, .02, 10);
  cam.position.z = 3;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), tile = ctx.createImageData(size, size);
  const pixels = new Uint8Array(width * width * 4), color = new T.Color();
  for (let start = 0; start < order.length; start += edge * edge) {
    const page = order.slice(start, start + edge * edge), scene = new T.Scene();
    for (const [i, id] of page.entries()) {
      const cell = group(scene);
      builders[id](cell);
      cell.position.set(.5 + i % edge, .5 + Math.floor(i / edge), 0);
      yield;
    }
    shoot(scene, Math.ceil(page.length / edge) * size);
    yield;
    for (const [i, id] of page.entries()) { done(id, cut(i)); yield; }
  }

  function shoot(scene, height) {
    // Menü oder Kampf zeichnen zwischendurch mit eigenen Werten weiter.
    const old = res.value.clone(), dim = mood.dim.value, tint = mood.tint.value.clone();
    const previous = renderer.getRenderTarget(), alpha = renderer.getClearAlpha();
    const target = new T.WebGLRenderTarget(width, width, { samples: 4 });
    renderer.getClearColor(color);
    try {
      renderer.setClearColor(0, 0);
      res.value.set(width, width); mood.dim.value = 0; mood.tint.value.set(1, 1, 1);
      renderer.setRenderTarget(target);
      press.value = dots; renderer.render(scene, cam); press.value = 0;
      renderer.setRenderTarget(null);
      renderer.readRenderTargetPixels(target, 0, 0, width, height, pixels);
    } finally {
      renderer.setRenderTarget(previous);
      renderer.setClearColor(color, alpha);
      res.value.copy(old); mood.dim.value = dim; mood.tint.value.copy(tint);
      target.dispose();
      scene.traverse(o => o.geometry?.dispose()); // gibt nur den Grafikspeicher frei, geteilte Formen lädt three.js bei Bedarf wieder hoch
    }
  }
  function cut(i) {
    const x = i % edge * size, y = Math.floor(i / edge) * size;
    for (let row = 0; row < size; row++) {
      const at = ((y + row) * width + x) * 4;
      tile.data.set(pixels.subarray(at, at + size * 4), (size - row - 1) * size * 4);
    }
    // Aufgelöste MSAA-Kanten sind vormultipliziert, ImageData erwartet RGB ohne Alpha.
    for (let j = 3; j < tile.data.length; j += 4) {
      const a = tile.data[j];
      if (a && a < 255) {
        tile.data[j - 3] *= 255 / a;
        tile.data[j - 2] *= 255 / a;
        tile.data[j - 1] *= 255 / a;
      }
    }
    ctx.putImageData(tile, 0, 0);
    return canvas.toDataURL();
  }
}
