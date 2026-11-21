// View per pemain: hanya kartu milik sendiri yang dikirim; lawan cukup jumlah kartunya.
import { canPlay } from './engine.js';

export function viewFor(state, playerId) {
  const me = state.players.find(p => p.id === playerId);
  const cur = state.players[state.turn];
  const playing = state.phase === 'playing';
  const myTurn = playing && !!me && !me.out && cur === me;
  const hand = me ? me.hand : [];
  const playable = myTurn ? hand.filter(c => canPlay(state, c)).map(c => c.id) : [];
  const n = hand.length;
  return {
    hand,
    top: state.discard[state.discard.length - 1] ?? null,
    color: state.color,
    dir: state.dir,
    turnId: cur ? cur.id : null,
    pending: state.pending,
    drawCount: state.draw.length,
    playable,
    mustPlay: state.mustPlay,
    actions: {
      draw: myTurn && !state.pending && !state.mustPlay && !state.drewOne && playable.length === 0,
      pass: myTurn && state.drewOne,
      accept: myTurn && !!state.pending,
      uwu: playing && !!me && !me.out && !me.uwu && (n === 1 || (n === 2 && myTurn))
    },
    catchable: state.catchable,
    players: state.players.map(p => ({ id: p.id, name: p.name, cardCount: p.hand.length, out: p.out, uwu: p.uwu })),
    phase: state.phase,
    winnerId: state.winnerId,
    loserId: state.loserId
  };
}
