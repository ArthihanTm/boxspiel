import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, V } from '../js/art.js';
import { BOXERS } from '../js/roster.js';
import { gladiator } from '../js/brawl/gladiator.js';
import { makeHands } from '../js/brawl/hands.js';
import { indexOf, WEAPONS } from '../js/brawl/weapons.js';

const fighter = id => ({ skin: 0, weapon: indexOf(id), hp: 100, alive: true, yaw: 0, pitch: 0, lost: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
function visible(root, name) {
  let obj;
  root.traverseVisible(x => { if (x.name === name) obj = x; });
  assert.ok(obj, name);
  return obj;
}
const position = (root, name) => visible(root, name).getWorldPosition(V());
const attack = (f, t) => ({ ...WEAPONS[f.weapon].atk, kind: 'atk', t, n: 1 });

test('Pistol and shield keep the free paw clear in both preview animations', () => {
  const actor = gladiator(new T.Scene());
  for (const id of ['pistol', 'shield']) for (const skin of BOXERS.keys()) {
    const f = { ...fighter(id), skin, yaw: -.68 };
    for (const act of [attack(f, 0), { kind: 'taunt', time: 1.3, t: 0 }]) {
      for (let frame = 0; frame <= 40; frame++) {
        act.t = act.time * frame / 40;
        actor.update({ ...f, act }, 1 / 60, act.t, { exact: true, preview: true });
        const left = position(actor.holder, 'pawL'), right = position(actor.holder, 'pawR');
        assert.ok(left.distanceTo(right) > .47, id + ' hands overlap');
        const model = visible(actor.holder, id);
        const grip = model.worldToLocal(right.clone());
        assert.ok(grip.distanceTo(id === 'shield' ? V() : V(0, -.1, -.01)) < 1e-5, 'active hand stays on grip');
        if (id === 'shield') assert.ok(model.worldToLocal(left).z < 0, 'free hand stays behind shield');
      }
    }
  }
});

test('Axes and hammer stand upright and lead with their edge at impact, in either paw', () => {
  const actor = gladiator(new T.Scene());
  for (const id of ['wood', 'axe', 'hammer']) for (const lost of [0, 1, 2]) {
    const f = { ...fighter(id), lost };
    for (const phase of ['idle', 'impact', 'return']) {
      const { wind, time } = WEAPONS[f.weapon].atk;
      f.act = phase === 'idle' ? null : attack(f, phase === 'impact' ? wind : time);
      actor.update(f, 1 / 60, 0, { exact: true });
      const model = visible(actor.holder, id), q = model.getWorldQuaternion(new T.Quaternion());
      const shaft = V(0, 1, 0).applyQuaternion(q), edge = V(1, 0, 0).applyQuaternion(q);
      if (phase === 'impact') assert.ok(shaft.z > .98 && edge.y < -.98, id + ' strikes down');
      else assert.ok(shaft.y > .999 && edge.z > .999, id + ' ready');
      const hand = position(actor.holder, lost === 2 ? 'pawL' : 'pawR');
      assert.ok(model.worldToLocal(hand).distanceTo(V(0, .2, 0)) < 1e-5);
      if (!lost) assert.ok(model.worldToLocal(position(actor.holder, 'pawL')).y < -.1);
    }
  }
});

test('First-person hands and weapon stay finite through hand loss and mirrored grips', () => {
  const hands = makeHands();
  for (const { id } of WEAPONS) for (const lost of [0, 1, 2, 3]) {
    const f = { ...fighter(id), lost };
    for (const aspect of [16 / 9, 390 / 844]) {
      hands.update(f, 1, 0, aspect);
      hands.render({ clearDepth() {}, render(scene, cam) {
        const model = visible(scene, id);
        assert.ok(model.matrixWorld.elements.every(Number.isFinite));
        if (id === 'wood' && !lost) {
          const top = model.localToWorld(V(0, .95, 0)).project(cam);
          const bottom = model.localToWorld(V(0, .2, 0)).project(cam);
          assert.ok(Math.abs(top.x - bottom.x) < 1e-5 && top.y > bottom.y);
          assert.ok(top.x > .25 && top.x < .93 && top.y < .95);
        }
      } });
    }
  }
});
