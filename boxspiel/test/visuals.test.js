import { test } from 'node:test';
import assert from 'node:assert/strict';
import { T, V } from '../js/art.js';
import { BOXERS } from '../js/roster.js';
import { gladiator } from '../js/brawl/gladiator.js';
import { makeHands } from '../js/brawl/hands.js';
import { restingAngle } from '../js/brawl/grip.js';
import { iconModel } from '../js/brawl/models.js';
import { PERKS } from '../js/brawl/perks.js';
import { perkModel } from '../js/brawl/perk-icons.js';
import { indexOf, WEAPONS } from '../js/brawl/weapons.js';
import { SHOT } from '../js/brawl/stage.js';

const fighter = id => ({ skin: 0, weapon: indexOf(id), hp: 100, alive: true, yaw: 0, pitch: 0, lost: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
function visible(root, name) {
  let obj;
  root.traverseVisible(x => { if (x.name === name) obj = x; });
  assert.ok(obj, name);
  return obj;
}
const position = (root, name) => visible(root, name).getWorldPosition(V());
const attack = (f, t) => ({ ...WEAPONS[f.weapon].atk, kind: 'atk', t, n: 1 });

test('Weapon and perk thumbnails share a centered, padded frame', () => {
  function check(id, build) {
    const cell = new T.Group();
    build(cell);
    const box = new T.Box3().setFromObject(cell, true), size = box.getSize(V());
    assert.ok(!box.isEmpty() && box.getCenter(V()).length() < 1e-5, id + ' center');
    assert.ok(Math.abs(Math.max(size.x, size.y) - .92) < 1e-4, id + ' margins');
  }
  WEAPONS.forEach(({ id }, i) => check(id, cell => iconModel(cell, i)));
  for (const { id } of PERKS) check(id, cell => perkModel(cell, id));
});

test('Lobby grips stay attached, apart on screen and continuous through each preview', () => {
  const actor = gladiator(new T.Scene()), view = V(0, .162, 1).normalize();
  for (const { id, atk } of WEAPONS) {
    const f = fighter(id);
    let grip;
    for (const act of [{ kind: 'equip', time: .32 }, { kind: 'taunt', time: 1.3 }, { kind: 'atk', time: Math.max(.55, atk.time), wind: Math.max(.18, atk.wind), n: 1 }]) {
      let prev;
      for (let frame = 0; frame <= 40; frame++) {
        const t = act.t = act.time * frame / 40;
        actor.update({ ...f, act, yaw: restingAngle(id) + .043 * Math.sin(t * .83) }, 1 / 60, t, { exact: true, preview: true });
        const l = position(actor.holder, 'pawL'), r = position(actor.holder, 'pawR');
        const at = visible(actor.holder, id).worldToLocal(r.clone());
        const tag = `${id} ${act.kind} frame ${frame}`, gap = V().subVectors(l, r);
        grip ??= at;
        assert.ok(grip.distanceTo(at) < 1e-5, tag + ' grip');
        assert.ok(gap.length() > .22 && gap.addScaledVector(view, -gap.dot(view)).length() > .14, tag + ' paws overlap');
        if (prev) assert.ok(Math.max(prev.l.distanceTo(l), prev.r.distanceTo(r)) < .24, tag + ' sudden jump');
        prev = { l, r };
      }
    }
  }
});

test('First-person idle weapons leave the crosshair clear on portrait and landscape screens', () => {
  const hands = makeHands(), p = V();
  for (const [w, h] of [[1366, 768], [568, 320], [390, 844], [360, 800], [320, 568], [768, 1024]]) {
    for (const { id } of WEAPONS) {
      hands.update(fighter(id), 1, 0, w / h);
      hands.render({ clearDepth() {}, render(scene, cam) {
        scene.updateMatrixWorld(true); cam.updateMatrixWorld(true);
        let distance = Infinity;
        visible(scene, id).traverseVisible(mesh => {
          if (!mesh.isMesh) return;
          const points = mesh.geometry.attributes.position;
          for (let i = 0; i < points.count; i++) {
            p.fromBufferAttribute(points, i).applyMatrix4(mesh.matrixWorld).project(cam);
            distance = Math.min(distance, Math.hypot(p.x * w, p.y * h) / 2);
          }
        });
        assert.ok(Number.isFinite(distance) && distance > 18, `${id} at ${w} × ${h}`);
      } });
    }
  }
});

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

const NEW = ['plunger', 'stapler', 'goose', 'mower', 'bowling', 'shark', 'trident', 'voodoo', 'scythe', 'moon', 'baguette', 'cactus', 'blowgun', 'jack', 'snow', 'roo', 'magnet', 'icecream', 'zombie', 'mirror', 'giraffe', 'pogo', 'piggy', 'cement', 'washer', 'bungee', 'paint', 'plane', 'remote', 'cuckoo'];
const PHASES = [null, .3, .7, 1, 1.5];
test('New weapons keep their paw on the grip through every swing, in either paw', () => {
  const actor = gladiator(new T.Scene());
  for (const id of NEW) for (const lost of [0, 1, 2]) {
    const f = { ...fighter(id), lost };
    let grip = null;
    for (const p of PHASES) for (const n of [0, 1]) {
      f.act = p === null ? null : { ...attack(f, Math.min(WEAPONS[f.weapon].atk.wind * p, WEAPONS[f.weapon].atk.time)), n };
      actor.update(f, 1 / 60, .2, { exact: true });
      const at = visible(actor.holder, id).worldToLocal(position(actor.holder, lost === 2 ? 'pawL' : 'pawR'));
      grip ??= at;
      assert.ok(at.distanceTo(grip) < 1e-5, `${id} slips out of the paw`);
    }
  }
});

test('Two-handed new weapons carry both paws, one-handed ones leave the other free', () => {
  const actor = gladiator(new T.Scene());
  for (const id of NEW) {
    const both = ['mower', 'bowling', 'shark', 'voodoo', 'scythe', 'moon', 'blowgun', 'jack', 'snow', 'roo', 'icecream', 'giraffe', 'cement', 'washer'].includes(id), gaps = [];
    for (const p of [null, 1]) {
      const f = fighter(id); f.act = p === null ? null : attack(f, WEAPONS[f.weapon].atk.wind * p);
      actor.update(f, 1 / 60, .2, { exact: true });
      const model = visible(actor.holder, id);
      gaps.push(model.worldToLocal(position(actor.holder, 'pawL')).distanceTo(model.worldToLocal(position(actor.holder, 'pawR'))));
    }
    if (both) assert.ok(Math.max(...gaps) < .7 && Math.abs(gaps[0] - gaps[1]) < .16, `${id} held by both paws`);
    else assert.ok(gaps[0] > .5, `${id} leaves the other paw free`);
  }
});

test('The lawnmower keeps its wheels on the ground while its owner leans', () => {
  const actor = gladiator(new T.Scene());
  for (const vz of [0, 4, 8, -5]) {
    const f = { ...fighter('mower'), vz };
    for (let i = 0; i < 80; i++) actor.update(f, 1 / 60, i / 60, { exact: true });
    const wheel = visible(actor.holder, 'mower').localToWorld(V(0, -.74, .98));
    assert.ok(Math.abs(wheel.y) < .04, `wheels at ${wheel.y} with speed ${vz}`);
  }
});

test('The scythe leads with its blade, level with the ground, whichever paw holds it', () => {
  const actor = gladiator(new T.Scene());
  for (const lost of [0, 1, 2]) for (const n of [0, 1]) {
    const f = { ...fighter('scythe'), lost }, { wind } = WEAPONS[f.weapon].atk;
    const tip = t => { f.act = { ...attack(f, t), n }; actor.update(f, 1 / 60, 0, { exact: true }); const m = visible(actor.holder, 'scythe'); return { at: m.localToWorld(V(0, 1, 0)), blade: V(1, 0, 0).applyQuaternion(m.getWorldQuaternion(new T.Quaternion())) }; };
    const a = tip(wind * .82), b = tip(wind * .86);
    assert.ok(Math.abs(b.blade.y) < .2, 'blade lies flat');
    assert.ok(b.at.clone().sub(a.at).normalize().dot(b.blade) > .8, 'edge leads');
  }
});

test('Both paws swing the scythe in front of the body without crossing arms', () => {
  const actor = gladiator(new T.Scene()), f = fighter('scythe'), poses = [];
  for (let i = 0; i <= 60; i++) { const a = { ...attack(f, 0), time: .72 }; a.t = a.time * i / 60; poses.push({ act: a }, { ch: { kind: 'harvest', t: i / 40 } }); }
  for (const pose of poses) {
    actor.update({ ...f, ...pose }, 1 / 60, 0, { exact: true });
    const body = visible(actor.holder, 'pawL').parent, [l, r] = ['pawL', 'pawR'].map(n => body.worldToLocal(position(actor.holder, n)));
    const at = JSON.stringify(pose);
    assert.ok(l.x - r.x > .02, 'arms cross ' + at);
    for (const p of [l, r]) assert.ok(Math.hypot(p.x / .42, p.z / .35) > 1, 'paw inside the body ' + at);
  }
  const hands = makeHands();
  for (const pose of poses.filter(p => p.act)) {
    hands.update({ ...f, ...pose }, 1, 0, 16 / 9);
    assert.ok(position(hands.scene, 'pawR').distanceTo(position(hands.scene, 'pawL')) > .19, 'paws overlap in first person');
  }
});

test('A weapon in the mouth is held by the own snout, without loose teeth', () => {
  for (const skin of BOXERS.keys()) {
    const hands = makeHands(), f = { ...fighter('pistol'), skin, lost: 3 };
    for (let i = 0; i < 60; i++) hands.update(f, 1 / 60, i / 60, 1.5);
    const snout = visible(hands.scene, 'snout'), grip = visible(hands.scene, 'pistol').localToWorld(V(0, -.1, -.01));
    assert.ok(new T.Box3().setFromObject(snout).containsPoint(grip), 'snout holds the grip');
    hands.update({ ...f, lost: 1 }, 1 / 60, 1, 1.5); assert.throws(() => visible(hands.scene, 'snout'));
  }
});

test('Every weapon that shoots has a projectile for the menu show', () => {
  for (const w of WEAPONS.filter(w => w.atk.kind === 'shot')) assert.ok(SHOT[w.atk.shot]?.(new T.Scene())?.isObject3D, w.id);
});
