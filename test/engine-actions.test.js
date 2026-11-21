import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction } from '../src/game/engine.js';
import { mulberry32, card, makeState } from './helpers.js';

const rng = () => mulberry32(3);
const filler = (n, color = 'green') => Array.from({ length: n }, (_, i) => card('num', color, (i % 9) + 1));
const turnOf = s => s.players[s.turn].id;

function setup(kind, { n = 3, color = 'pink', value = null, extra = filler(2, 'blue'), settings = {} } = {}) {
  const ids = ['a', 'b', 'c', 'd'].slice(0, n);
  const players = ids.map(id => ({ id, hand: id === 'a' ? [card(kind, color, value, 'x'), ...extra] : filler(3) }));
  return makeState({ players, top: card('num', 'pink', 5), settings });
}

test('skip passes over the next player', () => {
  const { state, events } = applyAction(setup('skip'), 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(turnOf(state), 'c');
  assert.ok(events.some(e => e.type === 'skipped' && e.who === 'b'));
});

test('skip with two players returns the turn', () => {
  const { state } = applyAction(setup('skip', { n: 2 }), 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(turnOf(state), 'a');
});

test('skipAll keeps the turn', () => {
  const { state, events } = applyAction(setup('skipAll'), 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(turnOf(state), 'a');
  assert.ok(events.some(e => e.type === 'skippedAll' && e.by === 'a'));
});

test('reverse with three players flips direction', () => {
  const { state, events } = applyAction(setup('rev'), 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.dir, -1);
  assert.equal(turnOf(state), 'c');
  assert.ok(events.some(e => e.type === 'reversed' && e.dir === -1));
});

test('reverse with two players acts as skip', () => {
  const { state } = applyAction(setup('rev', { n: 2 }), 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(turnOf(state), 'a');
});

test('discardAll throws away the same colour under the played card', () => {
  const extra = [card('num', 'pink', 3, 'p3'), card('num', 'pink', 5, 'p5'), card('num', 'blue', 2, 'b2')];
  const { state, events } = applyAction(setup('discard', { extra }), 'a', { type: 'play', cardId: 'x' }, rng());
  assert.deepEqual(state.players[0].hand.map(c => c.id), ['b2']);
  assert.equal(state.discard.at(-1).id, 'x');
  assert.deepEqual(state.discard.slice(-3, -1).map(c => c.id).sort(), ['p3', 'p5']);
  const ev = events.find(e => e.type === 'discardAll');
  assert.equal(ev.cards.length, 2);
});

test('discardAll that empties the hand wins', () => {
  const extra = [card('num', 'pink', 3)];
  const { state, events } = applyAction(setup('discard', { extra }), 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.phase, 'ended');
  assert.equal(state.winnerId, 'a');
  assert.ok(events.some(e => e.type === 'won' && e.who === 'a'));
});

test('seven swaps hands with the chosen target', () => {
  const s = setup('num', { value: 7 });
  const cHand = s.players[2].hand.map(c => c.id);
  const aRest = s.players[0].hand.filter(c => c.id !== 'x').map(c => c.id);
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x', targetId: 'c' }, rng());
  assert.deepEqual(state.players[0].hand.map(c => c.id), cHand);
  assert.deepEqual(state.players[2].hand.map(c => c.id), aRest);
  assert.ok(events.some(e => e.type === 'swapped' && e.a === 'a' && e.b === 'c'));
});

test('seven needs a valid target', () => {
  const s = setup('num', { value: 7 });
  assert.throws(() => applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng()), e => e.code === 'NEED_TARGET');
  assert.throws(() => applyAction(s, 'a', { type: 'play', cardId: 'x', targetId: 'a' }, rng()), e => e.code === 'BAD_TARGET');
  s.players[2].out = true;
  assert.throws(() => applyAction(s, 'a', { type: 'play', cardId: 'x', targetId: 'c' }, rng()), e => e.code === 'BAD_TARGET');
});

test('seven with two players picks the only opponent', () => {
  const s = setup('num', { n: 2, value: 7 });
  const bHand = s.players[1].hand.map(c => c.id);
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.deepEqual(state.players[0].hand.map(c => c.id), bHand);
});

test('zero passes every hand along the direction', () => {
  const s = setup('num', { value: 0 });
  const before = s.players.map(p => p.hand.filter(c => c.id !== 'x').map(c => c.id));
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  // arah 1: a → b → c → a
  assert.deepEqual(state.players[1].hand.map(c => c.id), before[0]);
  assert.deepEqual(state.players[2].hand.map(c => c.id), before[1]);
  assert.deepEqual(state.players[0].hand.map(c => c.id), before[2]);
  assert.ok(events.some(e => e.type === 'passed'));
});

test('sevenZero off makes 7 and 0 plain numbers', () => {
  const s = setup('num', { value: 7, settings: { sevenZero: false } });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.players[0].hand.length, 2);
  assert.ok(!events.some(e => e.type === 'swapped'));
  assert.equal(turnOf(state), 'b');
});

test('last card seven wins without swapping', () => {
  const s = setup('num', { value: 7, extra: [] });
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.phase, 'ended');
  assert.equal(state.winnerId, 'a');
  assert.equal(state.players[2].hand.length, 3);
});
