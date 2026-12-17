import { T, C, V, group, oval, add, band, rbox, profile, starShape, line, bake } from './art.js';
import { BOXERS } from './roster.js';

const sides = [-1, 1], up = V(0, 1, 0);
const capsule = (p, c, xyz, size, rot, line = 0) => {
  const o = oval(p, c, xyz, size, line, 16);
  o.rotation.set(...rot);
  return o;
};

function patch(p, xyz, rot, color = C.cream) {
  const wrap = group(p, xyz);
  wrap.rotation.set(...rot);
  add(wrap, rbox(.134, .049, .015, .007), color, undefined, undefined, 1.45);
  for (const k of sides) for (const y of [-.009, .009]) oval(wrap, 0xb46a51, [.043*k, y, .009], [.004, .004, .003], 0, 8);
  add(wrap, rbox(.043, .042, .012, .005), 0xffce97, [0, 0, .005], undefined, 0);
}

function makeComb(parent) {
  const crest = group(parent, [0, .245, -.02]);
  for (const [x,y,z,r,s,a] of [[.045,.06,-.087,.091,.11,-.58],[.03,.108,-.01,.086,.159,-.19],[-.042,.075,.1,.081,.126,.38]]) {
    const feather = oval(crest, C.red, [x,y,z], [r,s,r*.94], 2.8);
    feather.rotation.set(-.35,0,a);
    capsule(crest, 0xffad85, [x-.038,y+s*.56,z+.033], [.017,.034,.02], [0,0,a]);
  }
  return bake(crest);
}

function crown(parent) {
  const g = group(parent, [0,.29,0]);
  add(g, band(.1,.075), C.yellow);
  for (let i = 0; i < 5; i++) {
    const a = i/5 * Math.PI*2, x = Math.sin(a), z = Math.cos(a);
    add(g, new T.ConeGeometry(.06,.12,6), C.yellow, [.075*x,.07,.075*z], undefined, 1.6);
    oval(g,C.red,[.075*x,.13,.075*z],[.024,.024,.024],1.3,12);
  }
  return bake(g);
}

function hair(parent, id, spec) {
  if (id === 0) return makeComb(parent);
  if (id === 3) return crown(parent);
  const tuft = group(parent, [0,.235,-.06]);
  if (id === 1) {
    for (const k of [-1,0,1]) capsule(tuft, 0x9a492e, [k*.063,.043-Math.abs(k)*.025,0],[.055,.106,.058],[-.14,0,.45],2.4);
  } else {
    const fin = new T.Shape();
    fin.moveTo(-.2,0);
    fin.quadraticCurveTo(-.16,.18,.14,.25);
    fin.quadraticCurveTo(.066,.12,.18,-.02);
    fin.lineTo(-.2,0);
    const part = add(tuft, new T.ExtrudeGeometry(fin,{depth:.046,bevelThickness:.017,bevelSize:.018,bevelSegments:3}),spec.fur,[-.023,0,0]);
    part.rotation.y = Math.PI/2;
  }
  return bake(tuft);
}

function faceBase(parent, id, spec) {
  const g = group(parent);
  const {fur} = spec;
  const wide = id === 3;
  oval(g,fur,[0,0,0],wide ? [.38,.255,.29] : [.327,.314,.292],3.6,38);
  for (const k of sides) {
    if (id === 0) {
      // Abstehende Wangenfedern
      for (const j of [0,1]) capsule(g,fur,[k*(.276-j*.036),-.073-j*.065,-.005],[.105,.047,.109],[0,-k*.33,k*(.1-j*.5)],2.25);
      capsule(g,0xff9878,[k*.215,-.061,.213],[.062,.026,.011],[0,k*.64,k*.09]);
    }
    if (id === 1) {
      oval(g,fur,[k*.264,.206,-.071],[.127,.124,.083],3.1);
      oval(g,0x75334a,[k*.279,.208,-.02],[.074,.069,.04],1.35);
    }
    if (id === 2) {
      capsule(g,fur,[k*.29,-.03,-.083],[.14,.066,.10],[0,k*.38,k*.29],2.5);
      for (const j of [0,1,2]) capsule(g,0x244c88,[k*(.288+j*.013),-.038,.134-j*.039],[.008,.04,.012],[.2,k*1.1,-k*.18]);
    }
    if (wide) {
      oval(g,fur,[k*.158,.165,.145],[.138,.142,.117],2.8);
      capsule(g,0xff9971,[k*.233,-.009,.23],[.066,.029,.012],[0,k*.6,0]);
    }
  }
  if (id === 0) {
    const scarf = add(g, band(.267,.075),0x22cdc4,[0,.185,0],[1,1,.914],2.2);
    scarf.rotation.z = -.07;
    add(scarf,band(.27,.015,.004),C.white,[0,.011,0],undefined,0);
    for (const k of sides) capsule(g, C.teal, [.306,.141+k*.053,-.124],[.138,.043,.037],[0,.25,k*.38],2);
  } else if (id === 1) {
    oval(g,0xffd099,[0,-.108,.214],[.208,.151,.118],1.9);
    patch(g,[.237,-.039,.201],[0,.82,.34]);
    for (const k of sides) for (const j of [0,1,2]) oval(g,0x80452f,[k*(.092+.023*j),-.085-(j%2)*.023,.32-j*.012],[.007,.006,.006],0,8);
  } else if (id === 2) {
    oval(g,C.cream,[0,-.128,.117],[.3,.18,.19],0);
    patch(g,[-.195,.148,.194],[-.42,-.75,-.42]);
  }
  if (id === 0) patch(g,[-.193,-.132,.202],[.43,-.69,-.38]);
  bake(g);
}

function eyes(parent, id) {
  const frog = id === 3;
  return sides.map(k => {
    const eye = group(parent,[k*(frog?.153:.108),frog?.154:.025,frog?.234:.258]);
    eye.rotation.y = k*.26;
    const eyeball = group(eye);
    oval(eyeball,C.white,[0,0,0],[.094,.107,.052],2.35);
    const pupil = group(eyeball,[-k*.017,-.005,.045]);
    oval(pupil,C.ink,[0,0,0],[.044,.067,.022],0,20);
    oval(pupil,0xffffff,[-.01,.027,.019],[.014,.019,.008],0,12);
    oval(pupil,0x979bdb,[.012,-.035,.016],[.009,.008,.006],0,8);
    bake(pupil);
    const brow = group(eye,[0,.086,.038]);
    add(brow,rbox(.20,.051,.054,.024),C.ink,undefined,undefined,0);
    const cross = group(eye,[0,0,.055]);
    for (const s of sides) add(cross,rbox(.14,.032,.025,.012),C.ink,undefined,undefined,0).rotation.z = s*.8;
    bake(cross);
    return { k, eye, eyeball, pupil, brow, cross };
  });
}

function mouth(parent, id) {
  const upper = group(parent);
  const jaw = group(parent,[0,id === 3 ? -.078 : -.115,id === 1 ? .321 : .277]);
  const smile = group(jaw);
  const surprised = group(jaw);
  if (id === 0) {
    oval(upper,0xffb32a,[0,-.066,.303],[.127,.058,.111],2.5,32);
    for (const k of sides) oval(upper,0xba521d,[k*.043,-.048,.399],[.012,.007,.009],0,12);
    capsule(upper,0xffed90,[-.061,-.028,.365],[.025,.009,.01],[0,-.5,.32]);
    oval(smile,0xff8e25,[0,-.028,.038],[.094,.058,.077],2.4);
    oval(smile,0x631e35,[0,-.008,.057],[.089,.034,.071],1.6);
    oval(smile,0xff7783,[0,-.027,.102],[.05,.016,.022],0);
  } else if (id === 1) {
    oval(upper,C.ink,[0,-.065,.334],[.073,.05,.046],1);
    oval(upper,0x80799d,[-.021,-.041,.37],[.025,.009,.007],0,12);
    line(smile, [[-.075,-.029,-.005],[-.026,-.043,.015],[.037,-.037,.012],[.08,-.01,-.006]],.009);
    add(smile,rbox(.036,.035,.02,.008),C.white,[.028,-.052,.009],undefined,1.3);
  } else {
    for (const k of sides) capsule(upper,id===3 ? 0x366439 : 0x28529a,[k*.037,id===3?.007:-.043,.29],[.009,.015,.007],[0,0,k*.32]);
    line(smile,[[-.211,.021,-.067],[-.135,-.027,-.011],[0,-.047,.02],[.133,-.026,-.01],[.21,.035,-.068]],.009);
    if (id === 2) {
      oval(smile,0x611d43,[0,-.039,-.008],[.17,.068,.042],1.2);
      for (let i = -3; i <= 3; i++) add(smile,new T.ConeGeometry(.025,.05,8),C.white,[i*.043,-.026+i*i*.002,.035-i*i*.0028],undefined,1.1).rotation.z = Math.PI+i*.08;
    } else oval(smile,0xff8493,[.093,-.064,.003],[.043,.044,.018],1.8);
  }
  const z = id === 0 ? .067 : .016;
  oval(surprised,C.ink,[0,-.038,z],[.065,.079,.035],1);
  oval(surprised,0xf0646c,[0,-.072,z+.025],[.044,.03,.012],0);
  bake(smile); bake(surprised); bake(upper);
  return { smile, surprised, jaw };
}

export function makeHead(parent,id,spec) {
  const pivot = group(parent,[0,1.63,0]);
  const head = group(pivot);
  faceBase(head,id,spec);
  const tuft = hair(head,id,spec);
  return { pivot, head, tuft, eyes: eyes(head,id), ...mouth(head,id) };
}

// Der Handschuh zeigt in lokaler +Z-Richtung, der Daumen liegt innen.
export function glove(parent, spec, side) {
  const g = group(parent);
  const { glove: color, trim } = spec;
  const form = profile([[0,-.121],[.099,-.12],[.148,-.052],[.166,.044],[.165,.11],[.136,.17],[.068,.198],[0,.2]]);
  add(g,form,color,[0,.01,0],[1,1,.91],3.65).rotation.x = Math.PI/2;
  const thumb = oval(g,color,[-side*.125,-.057,.022],[.074,.079,.119],2.55);
  thumb.rotation.y = side*.34;
  capsule(g,0xfff3da,[-.057,.136,.114],[.047,.014,.024],[-.46,-.13,.34]);
  capsule(g,0xfff3da,[-.111,.108,.095],[.014,.012,.014],[-.42,0,.34]);
  capsule(g,0xfff2d2,[-.071,-.078,.147],[.04,.014,.02],[.46,-.18,-.34]);
  capsule(g,0xfff2d2,[-.116,-.049,.14],[.012,.01,.015],[.33,0,-.32]);
  line(g,[[-side*.132,-.087,.067],[-side*.077,-.112,.11],[0,-.128,.129],[side*.086,-.106,.116],[side*.135,-.066,.102]],.005);
  const cuff = group(g,[0,0,-.147]);
  cuff.rotation.x = Math.PI/2;
  add(cuff,band(.121,.131,.016),C.cream,undefined,undefined,2.9);
  add(cuff,band(.128,.026,.009),trim,[0,-.044,0],undefined,1.5);
  add(cuff,band(.128,.024,.009),color,[0,.044,0],undefined,1.5);
  for (const k of sides) {
    const label = group(cuff,[k*.118,0,0]);
    label.rotation.y = k*Math.PI/2;
    add(label,rbox(.083,.066,.013,.006),C.ink,undefined,undefined,0);
    add(label,starShape(5,.03),C.yellow,[0,0,.008],undefined,0);
  }
  return bake(g);
}

function limb(p, r1, r2, color) {
  const root = group(p);
  const cylinder = add(root, new T.CylinderGeometry(r2,r1,1,18,1,true), color,undefined,undefined,2.6);
  const a = oval(root,color,[0,0,0],[r1,r1,r1],2.3,18);
  const b = oval(root,color,[0,0,0],[r2,r2,r2],2.3,18);
  const delta = V();
  function draw(start,end) {
    delta.subVectors(end,start);
    cylinder.position.copy(start).lerp(end,.5);
    cylinder.scale.y = Math.max(.0001,delta.length());
    cylinder.quaternion.setFromUnitVectors(up,delta.normalize());
    a.position.copy(start); b.position.copy(end);
  }
  draw.root = root;
  return draw;
}

export function makeOwnArms(parent,id) {
  const spec = BOXERS[id];
  const root = group(parent);
  return {root, arms:sides.map(k => ({k, f:limb(root,.094,.078,spec.fur), g:glove(root,spec,-k)}))};
}

export function shorts(p, spec) {
  const belt = group(p);
  for (const k of sides) {
    const leg = add(belt,band(.174,.308,.044),spec.suit,[k*.136,.666,0],[1,1,1.08]);
    leg.rotation.z = k*.15;
    add(leg,band(.176,.035),C.cream,[0,-.113,0],undefined,1.35);
    add(leg,band(.177,.012,.005),spec.trim,[0,-.085,0],undefined,0);
    add(leg,rbox(.038,.23,.152,.018),C.cream,[k*.155,.018,0],undefined,0);
    add(leg,starShape(5,.061),C.cream,[0,-.004,.19],undefined,0).rotation.z = k*.16;
  }
  add(belt,band(.286,.147,.026),spec.suit,[0,.773,0],[1,1,.785]);
  add(belt,band(.283,.112,.015),C.cream,[0,.853,0],[1,1,.788]);
  for (const s of sides) add(belt,band(.284,.013,.004),spec.glove,[0,.853+.032*s,0],[1,1,.788],0);
  add(belt,rbox(.162,.106,.041,.02),C.yellow,[0,.855,.225]);
  add(belt,starShape(5,.048),C.ink,[0,.855,.247],undefined,0);
  return bake(belt);
}

export function shoe(parent, spec, k) {
  const g = group(parent);
  add(g,band(.108,.195,.025),spec.glove,[0,.165,-.035]);
  add(g,band(.113,.041),C.cream,[0,.244,-.035]);
  add(g,rbox(.241,.163,.271,.068),spec.glove,[0,.109,-.006]);
  add(g,rbox(.25,.063,.38,.03),C.cream,[0,.039,.033],undefined,2.5);
  add(g,rbox(.244,.129,.16,.06),C.cream,[0,.101,.14],undefined,2.05);
  for (const j of [0,1]) add(g,rbox(.126,.024,.03,.011),C.cream,[0,.177+j*.021,.099-j*.042],undefined,1.25);
  add(g,starShape(5,.047),spec.trim,[.11*k,.162,-.04],undefined,0).rotation.y = k*Math.PI/2;
  return bake(g);
}

export function makeBoxer(parent,id,hand = glove) {
  const spec = BOXERS[id], {fur} = spec;
  const root = group(parent);
  const body = group(root);
  const top = group(body);
  const torso = profile([[0,.762],[.215,.787],[.247,.904],[.271,1.022],[.318,1.174],[.307,1.274],[.218,1.37],[0,1.409]]);
  add(top,torso,fur,undefined,[1,1,.773],3.3);
  if (id !== 0) oval(top,id===1?0xffcf87:C.cream,[0,1.098,.129],[.214,.274,.122],0);
  else {
    for (const k of sides) line(top,[[k*.009,1.233,.249],[k*.071,1.192,.24],[k*.139,1.205,.219],[k*.179,1.236,.197]],.0063,0xba7353);
    line(top,[[-.074,1.078,.206],[-.04,1.054,.218],[0,1.078,.222],[.049,1.062,.217],[.076,1.09,.208]],.006,0xc68a6b);
  }
  bake(top);
  shorts(body,spec);
  const head = makeHead(body,id,spec);
  const arms = sides.map(k => ({
    k, up:limb(body,.113,.092,fur), fo:limb(body,.094,.082,fur), g:hand(body,spec,k),
  }));
  const legs = sides.map(k => {
    const boot = shoe(root,spec,k);
    const shin = group(root);
    add(shin,band(.078,.271,.041),id===0?0xffae25:fur);
    add(shin,band(.083,.13,.01),C.cream,[0,-.052,0]);
    add(shin,band(.085,.025,.008),spec.suit,[0,-.018,0],undefined,1);
    bake(shin);
    return {k, boot, shin};
  });
  return { id, root, body, ...head, arms, legs };
}

export function makeBag(parent) {
  const root = group(parent,[0,2.7,0]);
  const g = group(root);
  // Aufhängung liegt am Drehpunkt, der Sack pendelt darunter aus.
  for (const k of sides) line(g,[[0,.08,0],[.15*k,-.23,0],[.23*k,-.43,0]],.026,C.steel,1.7);
  add(g,band(.316,1.68,.081),C.red,[0,-1.26,0],undefined,4);
  for (const s of sides) {
    add(g,band(.324,.164,.027),C.ink,[0,-1.26+s*.707,0]);
    add(g,band(.326,.031,.009),C.yellow,[0,-1.26+s*.592,0],undefined,1.7);
    oval(g,C.white,[.108*s,-.992,.288],[.079,.102,.04],2.2);
    oval(g,C.ink,[.079*s,-1,.326],[.033,.049,.015],0);
    add(g,rbox(.184,.041,.04,.018),C.ink,[.118*s,-.918,.317],undefined,0).rotation.z = .24*s;
  }
  line(g,[[-.09,-1.223,.303],[0,-1.198,.328],[.09,-1.223,.303]],.014);
  patch(g, [.202,-1.114,.247],[0,.71,.44]);
  add(g,starShape(5,.15),C.yellow,[0,-1.57,.32],undefined,0);
  bake(g);
  return root;
}
