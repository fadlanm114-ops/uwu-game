import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, cardName, COLORS, isWild } from '../public/shared/cards.js';

const count = (deck, pred) => deck.filter(pred).length;

test('deck has 160 unique cards', () => {
  const deck = buildDeck();
  assert.equal(deck.length, 160);
  assert.equal(new Set(deck.map(c => c.id)).size, 160);
});

test('per colour composition', () => {
  const deck = buildDeck();
  for (const color of COLORS) {
    for (let v = 0; v <= 9; v++) {
      assert.equal(count(deck, c => c.color === color && c.kind === 'num' && c.value === v), 2, `${color} ${v}`);
    }
    const kinds = { d2: 3, d4: 2, skip: 3, skipAll: 2, rev: 3, discard: 3 };
    for (const [kind, n] of Object.entries(kinds)) {
      assert.equal(count(deck, c => c.color === color && c.kind === kind), n, `${color} ${kind}`);
    }
  }
});

test('wild composition', () => {
  const deck = buildDeck();
  assert.equal(count(deck, c => c.kind === 'wrd4'), 8);
  assert.equal(count(deck, c => c.kind === 'wd6'), 4);
  assert.equal(count(deck, c => c.kind === 'wd10'), 4);
  for (const c of deck.filter(c => isWild(c.kind))) assert.equal(c.color, null);
  const known = new Set(['num', 'd2', 'd4', 'skip', 'skipAll', 'rev', 'discard', 'wrd4', 'wd6', 'wd10']);
  for (const c of deck) assert.ok(known.has(c.kind), c.kind);
});

test('cardName', () => {
  assert.equal(cardName({ kind: 'num', color: 'green', value: 7 }), '7 Hijau');
  assert.equal(cardName({ kind: 'skipAll', color: 'pink' }), 'Lewati Semua Pink');
  assert.equal(cardName({ kind: 'wd10', color: null }), 'Liar +10');
});
