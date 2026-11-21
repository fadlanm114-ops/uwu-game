import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOD, drawTod } from '../src/game/tod.js';
import { mulberry32 } from './helpers.js';

const ROMANCE = new Set(['Pasangan', 'Doi', 'Gebetan', 'Crush']);

test('tod bank size', () => {
  assert.equal(TOD.truth.length, 68);
  assert.equal(TOD.dare.length, 68);
  assert.equal(TOD.truth.filter(([cat]) => ROMANCE.has(cat)).length, 30);
  assert.equal(TOD.dare.filter(([cat]) => ROMANCE.has(cat)).length, 30);
  for (const [cat, text] of [...TOD.truth, ...TOD.dare]) {
    assert.ok(cat && typeof cat === 'string');
    assert.ok(text && text.length > 5);
  }
});

test('drawTod never repeats until the bank is used up', () => {
  const rng = mulberry32(1);
  const used = new Set();
  const seen = new Set();
  for (let i = 0; i < 68; i++) {
    const card = drawTod('dare', used, rng);
    assert.ok(!seen.has(card.index), `repeat at ${i}`);
    seen.add(card.index);
    assert.equal(card.text, TOD.dare[card.index][1]);
    assert.equal(card.category, TOD.dare[card.index][0]);
  }
  assert.equal(seen.size, 68);
  const again = drawTod('dare', used, rng);
  assert.equal(used.size, 1);
  assert.ok(again.index >= 0);
});
