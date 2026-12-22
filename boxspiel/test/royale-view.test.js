import test from 'node:test';
import assert from 'node:assert/strict';
import { MATERIALS, materialAt, soilAt, wet } from '../js/royale/surface.js';
import { VIEW, solid } from '../js/royale/map-data.js';
import { WATER, LAKE, biomes, BIOMES, heightAt, roadGap } from '../js/royale/land.js';
import { MAP } from '../js/royale/map.js';
import { FALL, vn } from '../js/royale/light.js';

const spots = [...MAP.nav.nodes].filter((_, i) => i % 5 === 0);

test('Jede begehbare Stelle hat ein bekanntes Bodenmaterial', () => {
  for (const [x, z] of spots) assert(MATERIALS.includes(soilAt(x, z)), `${x}/${z}`);
});

test('Wasser, Straße und Gegend bestimmen den Boden', () => {
  const pure = name => spots.find(([x, z]) => biomes(x, z)[BIOMES.indexOf(name)] > .98 && roadGap(x, z) > 1 && !wet(x, z));
  for (const [name, want] of [['snow', 'snow'], ['desert', 'sand'], ['beach', 'sand'], ['meadow', 'grass'], ['city', 'stone']]) { const p = pure(name); assert(p, name); assert.equal(soilAt(p[0], p[1]), want, name); }
  const road = spots.find(([x, z]) => roadGap(x, z) < -.5 && !wet(x, z)); assert.equal(soilAt(road[0], road[1]), 'stone');
  assert.equal(soilAt(LAKE.x - 9, LAKE.z + 9), 'snow', 'Eis auf dem See');
  let sea = 0; for (let a = 0; a < 6.28; a += .4) { const x = Math.sin(a) * 296, z = Math.cos(a) * 296; if (wet(x, z)) { sea++; assert.equal(materialAt(x, WATER, z), 'water'); } } assert(sea > 5);
});

test('Getroffene Wände und Dinge nennen ihr Material, freie Luft nennt keines', () => {
  const wall = style => { const b = VIEW.buildings.find(b => b.style === style), c = Math.cos(b.rot), s = Math.sin(b.rot); // eine Wand rundherum abtasten
    for (let i = -20; i <= 20; i++) { const a = b.w / 2 - .1, e = i / 20 * (b.d / 2 - .5), x = b.x + a * c + e * s, z = b.z - a * s + e * c; if (solid(x, b.base + 1, z)) return materialAt(x, b.base + 1, z); } return null; };
  assert.equal(wall('cabin'), 'wood'); assert.equal(wall('brick'), 'stone'); assert.equal(wall('warehouse'), 'metal');
  const thing = kind => { const p = VIEW.props.find(p => p.kind === kind && solid(p.x, p.y + .4, p.z)); return materialAt(p.x, p.y + .4, p.z); };
  assert.equal(thing('container'), 'metal'); assert.equal(thing('crate'), 'wood');
  const [x, z] = spots[3]; assert.equal(materialAt(x, heightAt(x, z) + 60, z), null);
});

test('Teppiche und Deckenlampen lassen in jedem Stock Platz zum Stehen', () => {
  for (const b of VIEW.buildings) for (const s of b.slabs) if (s.top > b.base + .5) assert(b.stock - s.thick - .3 > 1.85, `${b.style} ${b.x}/${b.z}`);
});

test('Das Rauschen für Gras und Wolken ist fest und bleibt zwischen 0 und 1', () => {
  let low = 1, high = 0; for (let i = 0; i < 4000; i++) { const v = vn(i * .37, i * -.71); assert.equal(v, vn(i * .37, i * -.71)); low = Math.min(low, v); high = Math.max(high, v); }
  assert(low >= 0 && low < .1 && high <= 1 && high > .9); assert.equal(FALL.length, 2);
});
