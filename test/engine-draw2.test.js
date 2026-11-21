import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyAction } from '../src/game/engine.js';
import { mulberry32, card, makeState } from './helpers.js';

const rng = () => mulberry32(11);
const filler = (n, color = 'green') => Array.from({ length: n }, (_, i) => card('num', color, (i % 9) + 1));
const pile = n => Array.from({ length: n }, (_, i) => card('num', 'yellow', i % 10));
const turnOf = s => s.players[s.turn].id;

// a memainkan kartu tambah ke b; b dan c punya kartu yang ditentukan tes.
function setup({ aCard, bHand = filler(3), cHand = filler(3), settings = {}, n = 3, pending = null, top = card('num', 'pink', 5) }) {
  const players = [{ id: 'a', hand: [aCard, ...filler(2, 'blue')] }, { id: 'b', hand: bHand }, { id: 'c', hand: cHand }].slice(0, n);
  return makeState({ players, top, draw: pile(40), settings, pending });
}

test('d2 creates a pending penalty for the next player', () => {
  const s = setup({ aCard: card('d2', 'pink', null, 'x'), bHand: [card('d2', 'blue'), ...filler(2)] });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.deepEqual(state.pending, { total: 2, last: 2 });
  assert.equal(turnOf(state), 'b');
  assert.ok(events.some(e => e.type === 'stacked' && e.total === 2 && e.last === 2 && e.victim === 'b'));
});

test('stack equal or higher value in any colour', () => {
  const s = setup({ aCard: card('d2', 'pink', null, 'x'), bHand: [card('d4', 'blue', null, 'y'), ...filler(2)], cHand: [card('wd6'), ...filler(2)] });
  const r1 = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  const r2 = applyAction(r1.state, 'b', { type: 'play', cardId: 'y' }, rng());
  assert.deepEqual(r2.state.pending, { total: 6, last: 4 });
  assert.equal(r2.state.color, 'blue');
  assert.equal(turnOf(r2.state), 'c');
});

test('lower value or non-draw card is rejected while a penalty waits', () => {
  const s = setup({ aCard: card('d2', 'pink'), bHand: [card('d2', 'pink', null, 'low'), card('num', 'pink', 3, 'n'), ...filler(1)],
    pending: { total: 4, last: 4 }, settings: { autoAccept: false } });
  s.turn = 1;
  assert.throws(() => applyAction(s, 'b', { type: 'play', cardId: 'low' }, rng()), e => e.code === 'NOT_PLAYABLE');
  assert.throws(() => applyAction(s, 'b', { type: 'play', cardId: 'n' }, rng()), e => e.code === 'NOT_PLAYABLE');
});

test('accept draws the whole total', () => {
  const s = setup({ aCard: card('d2', 'pink'), bHand: filler(3), pending: { total: 6, last: 4 }, settings: { autoAccept: false } });
  s.turn = 1;
  const { state, events } = applyAction(s, 'b', { type: 'accept' }, rng());
  assert.equal(state.players[1].hand.length, 9);
  assert.equal(state.pending, null);
  assert.equal(turnOf(state), 'c');
  assert.ok(events.some(e => e.type === 'penalty' && e.who === 'b' && e.count === 6 && e.auto === false));
  assert.ok(events.some(e => e.type === 'drew' && e.who === 'b' && e.count === 6 && e.reason === 'penalty'));
});

test('auto accept when the victim has no stackable card', () => {
  const s = setup({ aCard: card('d4', 'pink', null, 'x'), bHand: filler(3) });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.players[1].hand.length, 7);
  assert.equal(state.pending, null);
  assert.equal(turnOf(state), 'c');
  assert.ok(events.some(e => e.type === 'penalty' && e.who === 'b' && e.count === 4 && e.auto === true));
  assert.deepEqual(events.at(-1), { type: 'turn', who: 'c' });
});

test('autoAccept off waits for the victim', () => {
  const s = setup({ aCard: card('d4', 'pink', null, 'x'), bHand: filler(3), settings: { autoAccept: false } });
  const { state } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(turnOf(state), 'b');
  assert.deepEqual(state.pending, { total: 4, last: 4 });
});

test('accept without a pending penalty is rejected', () => {
  const s = setup({ aCard: card('d2', 'pink') });
  assert.throws(() => applyAction(s, 'a', { type: 'accept' }, rng()), e => e.code === 'NO_PENDING');
});

test('wild reverse +4 flips direction and targets the new next player', () => {
  const s = setup({ aCard: card('wrd4', null, null, 'x'), cHand: [card('d4', 'green'), ...filler(2)] });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x', color: 'green' }, rng());
  assert.equal(state.dir, -1);
  assert.equal(turnOf(state), 'c');
  assert.ok(events.some(e => e.type === 'stacked' && e.victim === 'c'));
});

test('stacking off makes the next player draw and lose the turn', () => {
  const s = setup({ aCard: card('d2', 'pink', null, 'x'), bHand: [card('d2', 'blue'), ...filler(2)], settings: { stacking: false } });
  const { state, events } = applyAction(s, 'a', { type: 'play', cardId: 'x' }, rng());
  assert.equal(state.players[1].hand.length, 5);
  assert.equal(state.pending, null);
  assert.equal(turnOf(state), 'c');
  assert.ok(events.some(e => e.type === 'drew' && e.who === 'b' && e.count === 2));
});

test('drama levels', () => {
  const lvl = (aCard, extra) => {
    const s = setup({ aCard, bHand: [card('wd10'), ...filler(2)] });
    if (extra !== undefined) s.players[0].hand = [aCard, ...extra];
    const { events } = applyAction(s, 'a', { type: 'play', cardId: aCard.id, color: 'pink' }, rng());
    return events.find(e => e.type === 'played').drama;
  };
  assert.equal(lvl(card('num', 'pink', 1, 'n1')), 0);
  assert.equal(lvl(card('d2', 'pink', null, 'n2')), 0);
  assert.equal(lvl(card('d4', 'pink', null, 'n3')), 1);
  assert.equal(lvl(card('wd6', null, null, 'n4')), 1);
  assert.equal(lvl(card('num', 'pink', 1, 'n5'), []), 2);
});
