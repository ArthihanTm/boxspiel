import { T, V, C, band, add, starShape, group, bake, clamp } from './art.js';

function gold(parent) {
  const node = group(parent);
  const coin = add(node,band(.092,.039,.009),0xffbc23,undefined,undefined,2.6);
  coin.rotation.x = Math.PI/2;
  for (const k of [-1,1]) {
    const label = group(node,[0,0,.021*k]);
    if (k<0) label.rotation.y = Math.PI;
    add(label,new T.TorusGeometry(.077,.007,6,24),0xffef87,undefined,undefined,1.15);
    add(label,starShape(5,.063),0xc26d19,[0,-.003,.001],undefined,0);
    add(label,starShape(5,.056),0xfff597,[0,.003,.002],undefined,0);
  }
  return bake(node);
}

export function flyingCoins(cam) {
  const coins = [];
  let index = 0;
  function lose(e,calm) {
    if (!e.lost || calm) return;
    if (coins.length<5) {
      const node = gold(cam);
      coins.push({node,p:V(),v:V()});
    }
    const c = coins[index++ % coins.length];
    const k = e.hand==='L'?1:-1;
    const own = e.target===0;
    c.p.set(k*(own?.23:.165),own?-.23:e.body?-.29:.1,own?-1:-1.7);
    c.v.set(k*(own?.64:.91),own?2.42:1.79,own?-.27:.8);
    c.t = 0;
    c.node.visible = true;
  }
  function move(dt) {
    for (const c of coins) {
      if (!c.node.visible) continue;
      c.t += dt;
      c.v.y -= dt*6.6;
      c.p.addScaledVector(c.v,dt);
      c.node.position.copy(c.p);
      c.node.rotation.set(.3*Math.sin(c.t*8),c.t*15,c.t*5.4);
      c.node.scale.setScalar(.91*clamp((.84-c.t)/.14));
      if (c.t>=.84) c.node.visible = false;
    }
  }
  return {lose,move,reset() {for (const c of coins) c.node.visible=false;}};
}
