import { test } from 'node:test';
import assert from 'node:assert/strict';
import { viewFor } from '../src/game/view.js';
import { canPlay } from '../src/game/engine.js';
import { card, makeState } from './helpers.js';

function setup(extra = {}) {
  return makeState({
    players: [
      { id: 'a', hand: [card('num', 'pink', 1, 'a1'), card('num', 'blue', 2, 'a2'), card('wd6', null, null, 'a3')] },
      { id: 'b', hand: [card('num', 'green', 3, 'b1'), card('num', 'green', 4, 'b2')] },
      { id: 'c', hand: [card('num', 'yellow', 5, 'c1')], uwu: true }
    ],
    top: card('num', 'pink', 5, 'top'), draw: [card('num', 'blue', 9, 'd1')], ...extra
  });
}

test('own hand only', () => {
  const v = viewFor(setup(), 'a');
  assert.deepEqual(v.hand.map(c => c.id), ['a1', 'a2', 'a3']);
  const json = JSON.stringify(v);
  for (const id of ['b1', 'b2', 'c1', 'd1']) assert.ok(!json.includes(`"${id}"`), id);
  assert.deepEqual(v.players, [
    { id: 'a', name: 'A', cardCount: 3, out: false, uwu: false },
    { id: 'b', name: 'B', cardCount: 2, out: false, uwu: false },
    { id: 'c', name: 'C', cardCount: 1, out: false, uwu: true }
  ]);
  assert.equal(v.drawCount, 1);
  assert.equal(v.top.id, 'top');
  assert.equal(v.turnId, 'a');
});

test('playable lists the cards that canPlay accepts on your turn', () => {
  const s = setup();
  const v = viewFor(s, 'a');
  assert.deepEqual(v.playable, s.players[0].hand.filter(c => canPlay(s, c)).map(c => c.id));
  assert.deepEqual(v.playable, ['a1', 'a3']);
  assert.deepEqual(viewFor(s, 'b').playable, []);
});

test('actions follow the turn and the pending penalty', () => {
  const v = viewFor(setup(), 'a');
  assert.deepEqual(v.actions, { draw: false, pass: false, accept: false, uwu: false });
  const stuck = setup();
  stuck.players[0].hand = [card('num', 'blue', 2), card('num', 'green', 7)];
  assert.equal(viewFor(stuck, 'a').actions.draw, true);
  assert.equal(viewFor(stuck, 'a').actions.uwu, true);
  const pend = setup({ pending: { total: 4, last: 4 } });
  assert.equal(viewFor(pend, 'a').actions.accept, true);
  assert.equal(viewFor(pend, 'a').actions.draw, false);
  const drew = setup({ drewOne: true });
  assert.equal(viewFor(drew, 'a').actions.pass, true);
  assert.equal(viewFor(setup(), 'c').actions.uwu, false);
  assert.equal(viewFor(setup(), 'b').actions.draw, false);
});

test('end of round fields', () => {
  const s = setup();
  s.phase = 'ended'; s.winnerId = 'a'; s.loserId = 'b';
  const v = viewFor(s, 'c');
  assert.equal(v.phase, 'ended');
  assert.equal(v.winnerId, 'a');
  assert.equal(v.loserId, 'b');
  assert.deepEqual(v.actions, { draw: false, pass: false, accept: false, uwu: false });
});
