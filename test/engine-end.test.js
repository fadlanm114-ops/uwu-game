import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction, removePlayer } from '../src/game/engine.js';
import { mulberry32, card, makeState } from './helpers.js';

const rng = () => mulberry32(9);
const filler = (n, color = 'green') => Array.from({ length: n }, (_, i) => card('num', color, (i % 9) + 1));
const pile = n => Array.from({ length: n }, (_, i) => card('num', 'yellow', i % 10));
const turnOf = s => s.players[s.turn].id;

function three({ a, b = filler(3), c = filler(3), settings = {}, n = 3, outOrder = [] }) {
  const players = [{ id: 'a', hand: a }, { id: 'b', hand: b }, { id: 'c', hand: c }].slice(0, n);
  return makeState({ players, top: card('num', 'pink', 5), draw: pile(40), settings, outOrder });
}

test('uwu allowed with one card, or two on your own turn', () => {
  const s = three({ a: [card('num', 'pink', 1), card('num', 'blue', 2)], b: filler(2), c: filler(1) });
  const r = applyAction(s, 'a', { type: 'uwu' }, rng());
  assert.equal(r.state.players[0].uwu, true);
  assert.ok(r.events.some(e => e.type === 'uwu' && e.who === 'a'));
  assert.throws(() => applyAction(s, 'b', { type: 'uwu' }, rng()), e => e.code === 'UWU_NOT_ALLOWED');
  assert.equal(applyAction(s, 'c', { type: 'uwu' }, rng()).state.players[2].uwu, true);
  assert.throws(() => applyAction(r.state, 'a', { type: 'uwu' }, rng()), e => e.code === 'UWU_NOT_ALLOWED');
});

test('dropping to one card without uwu opens a catch window', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x'), card('num', 'blue', 2)] });
  const r1 = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.deepEqual(r1.state.catchable, ['a']);
  const r2 = applyAction(r1.state, 'c', { type: 'catch', targetId: 'a' }, rng());
  assert.equal(r2.state.players[0].hand.length, 3);
  assert.deepEqual(r2.state.catchable, []);
  assert.ok(r2.events.some(e => e.type === 'caught' && e.by === 'c' && e.target === 'a'));
  assert.ok(r2.events.some(e => e.type === 'drew' && e.who === 'a' && e.count === 2 && e.reason === 'catch'));
});

test('catching someone who is not catchable is rejected', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x'), card('num', 'blue', 2)] });
  assert.throws(() => applyAction(s, 'b', { type: 'catch', targetId: 'a' }, rng()), e => e.code === 'NOT_CATCHABLE');
});

test('calling uwu before playing keeps you safe', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x'), card('num', 'blue', 2)] });
  const r0 = applyAction(s, 'a', { type: 'uwu' }, rng());
  const r1 = applyAction(r0.state, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.deepEqual(r1.state.catchable, []);
});

test('the catch window closes when the next turn action starts', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x'), card('num', 'blue', 2)], b: [card('num', 'pink', 8, 'y'), ...filler(2)] });
  const r1 = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  const r2 = applyAction(r1.state, 'b', { type: 'play', cardId: 'y' }, rng());
  assert.deepEqual(r2.state.catchable, []);
  assert.throws(() => applyAction(r2.state, 'c', { type: 'catch', targetId: 'a' }, rng()), e => e.code === 'NOT_CATCHABLE');
});

test('uwu penalty off never opens a catch window', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x'), card('num', 'blue', 2)], settings: { uwuPenalty: 0 } });
  assert.deepEqual(applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng()).state.catchable, []);
});

test('receiving cards resets uwu', () => {
  const s = three({ a: [card('d2', 'pink', null, 'x'), ...filler(1, 'blue')], b: [card('num', 'blue', 3)] });
  s.players[1].uwu = true;
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.players[1].uwu, false);
});

test('mercy eliminates mid-draw and stops drawing', () => {
  const s = three({ a: [card('d4', 'pink', null, 'x'), ...filler(2, 'blue')], b: filler(23) });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  const b = state.players[1];
  assert.equal(b.out, true);
  assert.equal(b.hand.length, 0);
  assert.equal(state.aside.length, 25);
  assert.equal(state.draw.length, 38);
  assert.deepEqual(state.outOrder, ['b']);
  assert.ok(events.some(e => e.type === 'eliminated' && e.who === 'b' && e.count === 25));
  assert.equal(turnOf(state), 'c');
});

test('mercy off never eliminates', () => {
  const s = three({ a: [card('d4', 'pink', null, 'x'), ...filler(2, 'blue')], b: filler(23), settings: { mercyLimit: 0 } });
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.players[1].out, false);
  assert.equal(state.players[1].hand.length, 27);
});

test('mercy after a seven swap', () => {
  const s = three({ a: [card('num', 'pink', 7, 'x'), ...filler(2, 'blue')], b: filler(15), settings: { mercyLimit: 15 } });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x', targetId: 'b' }, rng());
  assert.equal(state.players[0].out, true);
  assert.equal(state.players[1].hand.length, 2);
  assert.ok(events.some(e => e.type === 'eliminated' && e.who === 'a'));
  assert.equal(turnOf(state), 'b');
});

test('a swap that ends the round does not eliminate twice', () => {
  // Berdua, batas 2: setelah tukar, a memegang 3 dan b memegang 2 — keduanya tembus batas.
  // a gugur lebih dulu sehingga b menang; b tidak boleh ikut digugurkan sesudahnya.
  const s = three({ n: 2, a: [card('num', 'pink', 7, 'x'), card('num', 'blue', 1), card('num', 'blue', 2)], b: filler(3), settings: { mercyLimit: 2 } });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.phase, 'ended');
  assert.equal(state.winnerId, 'b');
  assert.equal(events.filter(e => e.type === 'won').length, 1);
  assert.equal(state.players[1].out, false);
});

test('last active player wins and the round is over', () => {
  const s = three({ n: 2, a: [card('d2', 'pink', null, 'x'), ...filler(2, 'blue')], b: filler(24) });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.phase, 'ended');
  assert.equal(state.winnerId, 'a');
  assert.equal(state.loserId, 'b');
  assert.ok(events.some(e => e.type === 'won' && e.who === 'a' && e.loser === 'b'));
  assert.throws(() => applyAction(state, 'a', { type: 'draw' }, rng()), e => e.code === 'GAME_OVER');
});

test('empty hand wins and the most cards loses', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x')], b: filler(5), c: filler(2) });
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.winnerId, 'a');
  assert.equal(state.loserId, 'b');
});

test('first eliminated player is the loser', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x')], b: filler(5), c: [], outOrder: ['c'] });
  s.players[2].out = true;
  assert.equal(applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng()).state.loserId, 'c');
});

test('loser ties are broken randomly between the tied players', () => {
  const s = three({ a: [card('num', 'pink', 1, 'x')], b: filler(3), c: filler(3) });
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.ok(['b', 'c'].includes(state.loserId));
});

test('removePlayer moves the turn and sets their cards aside', () => {
  const s = three({ a: filler(4, 'blue') });
  const { state } = removePlayer(s, 'a', rng());
  assert.equal(state.players[0].out, true);
  assert.equal(state.aside.length, 4);
  assert.equal(turnOf(state), 'b');
});

test('removePlayer cancels pending on victim', () => {
  const s = three({ a: filler(2, 'blue'), settings: { autoAccept: false } });
  s.turn = 1;
  s.pending = { total: 4, last: 4 };
  const { state } = removePlayer(s, 'b', rng());
  assert.equal(state.pending, null);
  assert.equal(turnOf(state), 'c');
});

test('removePlayer leaving one player ends the round', () => {
  const s = three({ n: 2, a: filler(2, 'blue') });
  const { state, events } = removePlayer(s, 'b', rng());
  assert.equal(state.phase, 'ended');
  assert.equal(state.winnerId, 'a');
  assert.ok(events.some(e => e.type === 'won' && e.who === 'a'));
});
