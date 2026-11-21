import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, RoomError } from '../src/room-core.js';
import { mulberry32 } from './helpers.js';

const rng = () => mulberry32(21);
const code = fn => { try { fn(); } catch (e) { return e.code; } return null; };

function roomWith(names) {
  const r = RoomCore.create('ABCD', rng());
  const ids = names.map((name, i) => r.join({ token: 'tok-' + name, name, create: i === 0 }).playerId);
  return { r, ids };
}

// Mainkan ronde sampai selesai dengan aksi sah pertama yang tersedia.
function playOut(r, ids) {
  for (let guard = 0; guard < 2000 && r.view(ids[0]).phase === 'playing'; guard++) {
    const turn = r.view(ids[0]).game.turnId;
    const g = r.view(turn).game;
    if (g.playable.length) {
      const c = g.hand.find(x => x.id === g.playable[0]);
      const others = g.players.filter(p => !p.out && p.id !== turn);
      r.handle(turn, { t: 'play', cardId: c.id, color: 'pink', targetId: others[0]?.id });
    } else if (g.actions.accept) r.handle(turn, { t: 'accept' });
    else if (g.actions.pass) r.handle(turn, { t: 'pass' });
    else r.handle(turn, { t: 'draw' });
  }
}

test('create and join', () => {
  const r = RoomCore.create('ABCD', rng());
  assert.equal(r.isEmpty, true);
  assert.equal(code(() => r.join({ token: 'tok-x', name: 'Xa', create: false })), 'NOT_FOUND');
  const { playerId: a, events } = r.join({ token: 'tok-a', name: 'Sari', create: true });
  assert.ok(events.some(e => e.type === 'joined' && e.who === a));
  assert.equal(r.view(a).hostId, a);
  assert.equal(code(() => r.join({ token: 'tok-b', name: 'Budi', create: true })), 'CODE_TAKEN');
  const { playerId: b } = r.join({ token: 'tok-b', name: 'Budi', create: false });
  assert.deepEqual(r.view(b).players.map(p => p.name), ['Sari', 'Budi']);
  assert.equal(r.view(b).you, b);
});

test('rejoin with same token returns same seat', () => {
  const { r, ids } = roomWith(['Sari', 'Budi']);
  r.handle(ids[0], { t: 'start' });
  assert.equal(r.join({ token: 'tok-Budi', name: 'Budi', create: false }).playerId, ids[1]);
  assert.equal(r.view(ids[0]).players.length, 2);
});

test('rejects bad names', () => {
  const { r } = roomWith(['Sari']);
  assert.equal(code(() => r.join({ token: 't1', name: '   ' })), 'BAD_NAME');
  assert.equal(code(() => r.join({ token: 't2', name: 'x'.repeat(13) })), 'BAD_NAME');
  assert.equal(code(() => r.join({ token: 't3', name: ' sARI ' })), 'NAME_TAKEN');
  assert.equal(code(() => r.join({ token: '', name: 'Ok' })), 'BAD_TOKEN');
  for (let i = 0; i < 9; i++) r.join({ token: 'p' + i, name: 'P' + i });
  assert.equal(code(() => r.join({ token: 'p10', name: 'P10' })), 'FULL');
  const { r: r2, ids } = roomWith(['Sari', 'Budi']);
  r2.handle(ids[0], { t: 'start' });
  assert.equal(code(() => r2.join({ token: 'new', name: 'Dina' })), 'IN_GAME');
});

test('host handover', () => {
  const { r, ids } = roomWith(['Sari', 'Budi', 'Dina']);
  r.setOnline(ids[0], false);
  assert.equal(r.view(ids[1]).hostId, ids[1]);
  assert.equal(r.view(ids[1]).players[0].online, false);
  r.setOnline(ids[0], true);
  assert.equal(r.view(ids[1]).hostId, ids[1]);
});

test('settings and start are host-only and need two players', () => {
  const { r, ids } = roomWith(['Sari']);
  assert.equal(code(() => r.handle(ids[0], { t: 'start' })), 'TOO_FEW');
  const b = r.join({ token: 'tb', name: 'Budi' }).playerId;
  assert.equal(code(() => r.handle(b, { t: 'settings', settings: { mercyLimit: 15 } })), 'NOT_HOST');
  r.handle(ids[0], { t: 'settings', settings: { mercyLimit: 15, uwuPenalty: 99 } });
  assert.equal(r.view(b).settings.mercyLimit, 15);
  assert.equal(r.view(b).settings.uwuPenalty, 2);
  assert.equal(code(() => r.handle(b, { t: 'start' })), 'NOT_HOST');
  const events = r.handle(ids[0], { t: 'start' });
  assert.ok(events.some(e => e.type === 'dealt'));
  assert.equal(r.view(b).phase, 'playing');
  assert.equal(r.view(b).game.hand.length, 7);
  assert.equal(code(() => r.handle(ids[0], { t: 'settings', settings: {} })), 'NOT_LOBBY');
});

test('host leaves mid-game', () => {
  const { r, ids } = roomWith(['Sari', 'Budi', 'Dina']);
  r.handle(ids[0], { t: 'start' });
  const events = r.handle(ids[0], { t: 'leave' });
  assert.ok(events.some(e => e.type === 'left' && e.who === ids[0]));
  const v = r.view(ids[1]);
  assert.equal(v.hostId, ids[1]);
  assert.equal(v.phase, 'playing');
  assert.equal(v.players.length, 2);
  assert.equal(v.game.players.find(p => p.id === ids[0]).out, true);
  assert.notEqual(v.game.turnId, ids[0]);
});

test('round end counts wins and opens truth or dare for the loser', () => {
  const { r, ids } = roomWith(['Sari', 'Budi']);
  r.handle(ids[0], { t: 'start' });
  playOut(r, ids);
  const v = r.view(ids[0]);
  assert.equal(v.phase, 'ended');
  const winner = v.game.winnerId;
  assert.equal(v.players.find(p => p.id === winner).wins, 1);
  assert.equal(v.tod.loserId, v.game.loserId);
  assert.equal(v.tod.type, null);
});

test('truth or dare flow', () => {
  const { r, ids } = roomWith(['Sari', 'Budi']);
  r.handle(ids[0], { t: 'start' });
  playOut(r, ids);
  const loser = r.view(ids[0]).tod.loserId;
  const other = ids.find(id => id !== loser);
  assert.equal(code(() => r.handle(other, { t: 'todPick', type: 'truth' })), 'NOT_LOSER');
  const ev = r.handle(loser, { t: 'todPick', type: 'dare' });
  const card = ev.find(e => e.type === 'todCard');
  assert.equal(card.choice, 'dare');
  assert.ok(card.text.length > 5);
  assert.equal(r.view(other).tod.text, card.text);
  r.handle(loser, { t: 'todReroll' });
  assert.equal(r.view(other).tod.rerolled, true);
  assert.equal(code(() => r.handle(loser, { t: 'todReroll' })), 'ALREADY_REROLLED');
  const host = r.view(ids[0]).hostId;
  r.handle(host, { t: 'todDone' });
  assert.equal(r.view(other).tod, null);
  assert.equal(code(() => r.handle(other === host ? loser : other, { t: 'lobby' })), 'NOT_HOST');
  r.handle(host, { t: 'lobby' });
  assert.equal(r.view(other).phase, 'lobby');
  assert.equal(r.view(other).game, null);
});

test('truth or dare off skips the punishment', () => {
  const { r, ids } = roomWith(['Sari', 'Budi']);
  r.handle(ids[0], { t: 'settings', settings: { truthOrDare: false } });
  r.handle(ids[0], { t: 'start' });
  playOut(r, ids);
  assert.equal(r.view(ids[0]).tod, null);
});

test('kick is host-only', () => {
  const { r, ids } = roomWith(['Sari', 'Budi', 'Dina']);
  assert.equal(code(() => r.handle(ids[1], { t: 'kick', targetId: ids[2] })), 'NOT_HOST');
  const events = r.handle(ids[0], { t: 'kick', targetId: ids[2] });
  assert.ok(events.some(e => e.type === 'kicked' && e.who === ids[2]));
  assert.equal(r.view(ids[0]).players.length, 2);
});

test('game actions are passed to the engine and errors keep their code', () => {
  const { r, ids } = roomWith(['Sari', 'Budi']);
  r.handle(ids[0], { t: 'start' });
  const turn = r.view(ids[0]).game.turnId;
  const other = ids.find(id => id !== turn);
  assert.equal(code(() => r.handle(other, { t: 'draw' })), 'NOT_YOUR_TURN');
  assert.equal(code(() => r.handle(turn, { t: 'nope' })), 'BAD_ACTION');
});

test('json roundtrip', () => {
  const { r, ids } = roomWith(['Sari', 'Budi']);
  r.handle(ids[0], { t: 'start' });
  const json = r.toJSON();
  assert.deepEqual(RoomCore.from(json, rng()).toJSON(), json);
  assert.ok(!JSON.stringify(r.view(ids[0])).includes('tok-'));
  assert.ok(new RoomError('FULL').message.length > 0);
});
