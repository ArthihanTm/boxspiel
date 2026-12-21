// Truhen in drei Stufen. Deckel mit Scharnier hinten, die Szene klappt ihn auf.
import { T, C } from '../art.js';
import { Batch, Pen } from './pen.js';

const built = new Map();
export function chestModel(tier) {
  if (!built.has(tier)) {
    const c = [0, C.teal, C.purple, C.red][tier], metal = tier === 1 ? C.cream : C.yellow, gold = 0xffb53c, body = new Batch(), lid = new Batch(), b = new Pen(body), l = new Pen(lid);
    b.box(c, 0, .3, 0, 1.38, .58, .94, 2.4).box(C.ink, 0, .585, 0, 1.2, .03, .76).box(gold, 0, .59, 0, 1, .06, .56);
    l.box(c, 0, .12, .46, 1.42, .24, .98, 2.4).box(c, 0, .29, .46, 1.3, .13, .74, 2.2).box(metal, 0, -.01, .97, .36, .36, .09, 1.6).cyl(C.ink, 0, .02, 1.02, .07, .04, 0, { rx: Math.PI / 2 });
    for (const s of [-1, 1]) { b.box(metal, .5 * s, .3, 0, .14, .56, .98, 0); l.box(metal, .5 * s, .17, .46, .14, .37, 1.02, 0); }
    for (let i = 0; i < tier; i++) l.gem(C.cream, (i - (tier - 1) / 2) * .28, .4, .46, .1, .1, .1, 1.2);
    built.set(tier, [body.build(), lid.build()]);
  }
  const root = new T.Group(), hinge = new T.Group(); hinge.name = 'Lid'; hinge.position.set(0, .59, -.46); root.add(hinge); root.userData.lid = hinge;
  built.get(tier).forEach((p, i) => { for (const m of [p.fill, p.ink]) (i ? hinge : root).add(new T.Mesh(m.geometry, m.material)); });
  return root;
}
