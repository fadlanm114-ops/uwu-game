import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction } from '../src/game/engine.js';
import { mulberry32, card, makeState } from './helpers.js';

const rng = () => mulberry32(5);
const turnOf = s => s.players[s.turn].id;
// Tangan a tidak punya kartu yang cocok dengan pink 5.
const stuck = () => [card('num', 'blue', 1, 'h1'), card('num', 'green', 2, 'h2')];

function setup({ draw = [], discard, aside = [], settings = {}, aHand = stuck() } = {}) {
  return makeState({
    players: [{ id: 'a', hand: aHand }, { id: 'b', hand: [card('num', 'green', 3)] }, { id: 'c', hand: [card('num', 'green', 4)] }],
    top: card('num', 'pink', 5, 'top'), discard, draw, aside, settings
  });
}

test('draw until playable sets mustPlay and keeps the turn', () => {
  // pop() mengambil dari belakang: n2, n1, lalu pink 9 yang bisa dimainkan.
  const draw = [card('num', 'yellow', 1, 'deep'), card('num', 'pink', 9, 'ok'), card('num', 'blue', 7, 'n1'), card('num', 'green', 8, 'n2')];
  const { state, events } = applyAction(setup({ draw }), 'a', { type: 'draw' }, rng());
  assert.equal(state.players[0].hand.length, 5);
  assert.equal(state.mustPlay, 'ok');
  assert.equal(turnOf(state), 'a');
  assert.ok(events.some(e => e.type === 'drew' && e.who === 'a' && e.count === 3 && e.reason === 'draw'));
  const r = applyAction(state, 'a', { type: 'play', cardId: 'ok' }, rng());
  assert.equal(turnOf(r.state), 'b');
  assert.equal(r.state.mustPlay, null);
});

test('draw again while a drawn card must be played is rejected', () => {
  const draw = [card('num', 'pink', 9, 'ok')];
  const { state } = applyAction(setup({ draw }), 'a', { type: 'draw' }, rng());
  assert.throws(() => applyAction(state, 'a', { type: 'draw' }, rng()), e => e.code === 'HAS_PLAYABLE');
});

test('draw with a playable card in hand is rejected', () => {
  const s = setup({ aHand: [card('num', 'pink', 1)], draw: [card('num', 'blue', 2)] });
  assert.throws(() => applyAction(s, 'a', { type: 'draw' }, rng()), e => e.code === 'HAS_PLAYABLE');
});

test('draw-one mode lets the player pass after a playable draw', () => {
  const s = setup({ draw: [card('num', 'pink', 9, 'ok')], settings: { drawUntilPlayable: false } });
  const { state } = applyAction(s, 'a', { type: 'draw' }, rng());
  assert.equal(state.players[0].hand.length, 3);
  assert.equal(state.drewOne, true);
  assert.equal(turnOf(state), 'a');
  const r = applyAction(state, 'a', { type: 'pass' }, rng());
  assert.equal(turnOf(r.state), 'b');
  assert.equal(r.state.drewOne, false);
});

test('draw-one mode passes automatically when the drawn card does not fit', () => {
  const s = setup({ draw: [card('num', 'blue', 9)], settings: { drawUntilPlayable: false } });
  const { state } = applyAction(s, 'a', { type: 'draw' }, rng());
  assert.equal(state.players[0].hand.length, 3);
  assert.equal(turnOf(state), 'b');
});

test('pass without drawing is rejected', () => {
  assert.throws(() => applyAction(setup({ draw: [card('num', 'blue', 9)] }), 'a', { type: 'pass' }, rng()), e => e.code === 'CANNOT_PASS');
});

test('reshuffle uses the discard pile and the aside cards', () => {
  const discard = [card('num', 'blue', 4, 'd1'), card('num', 'green', 6, 'd2'), card('num', 'pink', 5, 'top')];
  const aside = [card('num', 'pink', 8, 'x1')];
  const { state, events } = applyAction(setup({ discard, aside, draw: [] }), 'a', { type: 'draw' }, rng());
  assert.ok(events.some(e => e.type === 'reshuffled'));
  assert.deepEqual(state.discard.map(c => c.id), ['top']);
  assert.equal(state.aside.length, 0);
  const all = [...state.draw, ...state.players[0].hand].map(c => c.id);
  for (const id of ['d1', 'd2', 'x1']) assert.ok(all.includes(id), id);
});

test('draw stops when no cards are left anywhere', () => {
  const { state, events } = applyAction(setup({ draw: [] }), 'a', { type: 'draw' }, rng());
  assert.equal(state.players[0].hand.length, 2);
  assert.equal(turnOf(state), 'b');
  assert.ok(!events.some(e => e.type === 'drew'));
});

test('draw while a penalty waits acts like accept', () => {
  const s = setup({ draw: Array.from({ length: 6 }, () => card('num', 'yellow', 1)), settings: { autoAccept: false } });
  s.pending = { total: 4, last: 4 };
  const { state, events } = applyAction(s, 'a', { type: 'draw' }, rng());
  assert.equal(state.players[0].hand.length, 6);
  assert.equal(state.pending, null);
  assert.equal(turnOf(state), 'b');
  assert.ok(events.some(e => e.type === 'penalty' && e.auto === false));
});
