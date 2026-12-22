import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placeFrame } from '../js/brawl/turn.js';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('Hochkant gehalten liegt der Rahmen quer und füllt den Bildschirm genau', () => {
  const f = placeFrame({ width: 390, height: 664 });
  assert.deepEqual([f.width, f.height], [664, 390]);
  // rotate(90deg) um die linke obere Ecke, dann um die Breite nach rechts: (x, y) landet auf (390 - y, x)
  assert.equal(f.transform, 'translate(390px,0px) rotate(90deg)');
});

test('Quer gehalten dreht sich nichts', () => {
  const f = placeFrame({ width: 844, height: 340, inset: { left: 47, right: 47, bottom: 21 } });
  assert.deepEqual([f.width, f.height, f.transform], [844, 340, 'translate(0px,0px)']);
  assert.deepEqual(f.inset, { top: 0, right: 47, bottom: 21, left: 47 });
});

test('Die Abstände für Kamera und Leiste drehen sich mit', () => {
  // Oben am Handy ist im gedrehten Spiel links, unten ist rechts
  assert.deepEqual(placeFrame({ width: 390, height: 844, inset: { top: 47, bottom: 34 } }).inset, { left: 47, top: 0, right: 34, bottom: 0 });
});

test('Mit offener Tastatur bleibt die Lage, auch wenn der Platz breiter als hoch ist', () => {
  const f = placeFrame({ width: 390, height: 370, top: 12 }, true);
  assert.deepEqual([f.width, f.height, f.transform], [370, 390, 'translate(390px,12px) rotate(90deg)']);
});

test('Nur turn.js und style.css fragen den Browser nach den Abständen, sonst fehlen sie im Rahmen', () => {
  for (const f of ['arena.css', 'js/royale/style.js']) assert.ok(!read(f).includes('env(safe-area'), f);
  assert.equal(JSON.parse(read('manifest.webmanifest')).orientation, 'landscape');
});
