import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, canPlay, GameError } from '../src/game/engine.js';
import { mulberry32, card, makeState } from './helpers.js';

const rng = () => mulberry32(7);
const three = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }];

test('createGame deals 7 each', () => {
  const { state, events } = createGame(three, {}, rng());
  for (const p of state.players) assert.equal(p.hand.length, 7);
  assert.equal(state.draw.length, 160 - 21 - 1);
  assert.equal(state.discard.length, 1);
  assert.equal(state.discard[0].kind, 'num');
  assert.equal(state.color, state.discard[0].color);
  assert.ok(state.turn >= 0 && state.turn < 3);
  assert.equal(state.phase, 'playing');
  assert.deepEqual(events.at(-1), { type: 'turn', who: state.players[state.turn].id });
});

test('canPlay matches colour, number, kind or wild', () => {
  const s = makeState({ players: [{ id: 'a', hand: [] }, { id: 'b', hand: [] }], top: card('num', 'pink', 5) });
  assert.equal(canPlay(s, card('num', 'pink', 2)), true);
  assert.equal(canPlay(s, card('num', 'blue', 5)), true);
  assert.equal(canPlay(s, card('wd6')), true);
  assert.equal(canPlay(s, card('num', 'blue', 2)), false);
  assert.equal(canPlay(s, card('skip', 'blue')), false);
  const s2 = makeState({ players: [{ id: 'a', hand: [] }, { id: 'b', hand: [] }], top: card('skip', 'pink') });
  assert.equal(canPlay(s2, card('skip', 'green')), true);
});

test('number card advances turn', () => {
  const play = card('num', 'pink', 2, 'x');
  const s = makeState({
    players: [{ id: 'a', hand: [play, card('num', 'blue', 9)] }, { id: 'b', hand: [card('num', 'green', 1)] }, { id: 'c', hand: [card('num', 'green', 3)] }],
    top: card('num', 'pink', 5)
  });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.players[0].hand.length, 1);
  assert.equal(state.discard.at(-1).id, 'x');
  assert.equal(state.color, 'pink');
  assert.equal(state.turn, 1);
  assert.equal(events[0].type, 'played');
  assert.equal(events[0].by, 'a');
  assert.equal(events[0].drama, 0);
  assert.deepEqual(events.at(-1), { type: 'turn', who: 'b' });
});

test('rejects card not in hand without mutating state', () => {
  const s = makeState({
    players: [{ id: 'a', hand: [card('num', 'pink', 2, 'x'), card('num', 'blue', 9, 'y')] }, { id: 'b', hand: [card('num', 'green', 1, 'z')] }],
    top: card('num', 'pink', 5)
  });
  const before = structuredClone(s);
  const code = (fn) => { try { fn(); } catch (e) { assert.ok(e instanceof GameError); return e.code; } return null; };
  assert.equal(code(() => applyAction(s, 'a', { type: 'play', cardId: 'nope' }, rng())), 'NOT_IN_HAND');
  assert.equal(code(() => applyAction(s, 'b', { type: 'play', cardId: 'z' }, rng())), 'NOT_YOUR_TURN');
  assert.equal(code(() => applyAction(s, 'a', { type: 'play', cardId: 'y' }, rng())), 'NOT_PLAYABLE');
  assert.deepEqual(s, before);
});

test('wild needs a valid colour', () => {
  const s = makeState({
    players: [{ id: 'a', hand: [card('wd6', null, null, 'w'), card('num', 'blue', 9)] }, { id: 'b', hand: [card('num', 'green', 1)] }],
    top: card('num', 'pink', 5)
  });
  assert.throws(() => applyAction(s, 'a', { type: 'play', cardId: 'w' }, rng()), e => e.code === 'BAD_COLOR');
  assert.throws(() => applyAction(s, 'a', { type: 'play', cardId: 'w', color: 'purple' }, rng()), e => e.code === 'BAD_COLOR');
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'w', color: 'green' }, rng());
  assert.equal(state.color, 'green');
});

test('direction and eliminated seats', () => {
  const s = makeState({
    players: [
      { id: 'a', hand: [card('num', 'pink', 2, 'x'), card('num', 'blue', 9)] },
      { id: 'b', hand: [card('num', 'green', 1)] },
      { id: 'c', hand: [], out: true },
      { id: 'd', hand: [card('num', 'green', 3)] }
    ],
    top: card('num', 'pink', 5), dir: -1
  });
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.players[state.turn].id, 'd');
  const s2 = { ...structuredClone(s), dir: 1, turn: 1 };
  s2.players[1].hand = [card('num', 'pink', 4, 'q'), card('num', 'blue', 1)];
  const r = applyAction(s2, 'b', { type: 'play', cardId: 'q' }, rng());
  assert.equal(r.state.players[r.state.turn].id, 'd');
});
