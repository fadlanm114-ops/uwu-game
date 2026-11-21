import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/game/rules.js';

test('defaults match the spec', () => {
  assert.deepEqual(DEFAULT_SETTINGS, {
    stacking: true, autoAccept: true, sevenZero: true, mercyLimit: 25,
    drawUntilPlayable: true, uwuPenalty: 2, truthOrDare: true
  });
});

test('normalizeSettings fills defaults', () => {
  assert.deepEqual(normalizeSettings({}), DEFAULT_SETTINGS);
  assert.deepEqual(normalizeSettings(undefined), DEFAULT_SETTINGS);
});

test('normalizeSettings rejects bad values and drops unknown keys', () => {
  const s = normalizeSettings({ mercyLimit: 99, uwuPenalty: 3, stacking: 'ya', hack: 1 });
  assert.equal(s.mercyLimit, 25);
  assert.equal(s.uwuPenalty, 2);
  assert.equal(s.stacking, true);
  assert.equal('hack' in s, false);
});

test('normalizeSettings keeps off values', () => {
  const s = normalizeSettings({ mercyLimit: 0, uwuPenalty: 0, stacking: false, truthOrDare: false });
  assert.equal(s.mercyLimit, 0);
  assert.equal(s.uwuPenalty, 0);
  assert.equal(s.stacking, false);
  assert.equal(s.truthOrDare, false);
});
