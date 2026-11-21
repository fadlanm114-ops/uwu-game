// Mesin aturan uwu. Murni: tidak menyentuh jaringan, waktu, atau Math.random.
// applyAction selalu bekerja pada salinan state, jadi state yang ditolak tidak pernah berubah.
import { buildDeck, isWild, DRAW_VALUE, COLORS } from '../../public/shared/cards.js';
import { normalizeSettings } from './rules.js';

const MESSAGES = {
  NOT_YOUR_TURN: 'Belum giliranmu.',
  NOT_IN_HAND: 'Kartu itu tidak ada di tanganmu.',
  NOT_PLAYABLE: 'Kartu itu tidak bisa dimainkan sekarang.',
  BAD_COLOR: 'Pilih warna dulu.',
  NOT_IN_GAME: 'Kamu tidak ikut ronde ini.',
  GAME_OVER: 'Ronde sudah selesai.',
  BAD_ACTION: 'Aksi tidak dikenal.'
};

export class GameError extends Error {
  constructor(code, message = MESSAGES[code] || code) {
    super(message);
    this.code = code;
  }
}
const fail = code => { throw new GameError(code); };

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const current = state => state.players[state.turn];
const topCard = state => state.discard[state.discard.length - 1];

// Indeks kursi `steps` langkah dari `from` sesuai arah, melewati pemain yang sudah keluar.
function nextIndex(state, from, steps = 1) {
  const n = state.players.length;
  let i = from;
  for (let left = Math.max(1, steps), guard = 0; left > 0 && guard < n * 4; guard++) {
    i = (i + state.dir + n) % n;
    if (!state.players[i].out) left--;
  }
  return i;
}

function advance(state, steps) {
  if (steps === 0 && !current(state).out) return;
  state.turn = nextIndex(state, state.turn, steps || 1);
}

export function createGame(players, settings, rng) {
  const state = {
    players: players.map(p => ({ id: p.id, name: p.name, hand: [], out: false, uwu: false })),
    draw: shuffle(buildDeck(), rng), discard: [], aside: [],
    color: null, dir: 1, turn: 0, pending: null, mustPlay: null, drewOne: false,
    catchable: [], outOrder: [], phase: 'playing', winnerId: null, loserId: null,
    settings: normalizeSettings(settings)
  };
  for (let r = 0; r < 7; r++) for (const p of state.players) p.hand.push(state.draw.pop());
  // Kartu pertama harus kartu angka; kartu lain diselipkan kembali ke posisi acak.
  let first = state.draw.pop();
  while (first.kind !== 'num') {
    state.draw.splice(Math.floor(rng() * (state.draw.length + 1)), 0, first);
    first = state.draw.pop();
  }
  state.discard.push(first);
  state.color = first.color;
  state.turn = Math.floor(rng() * state.players.length);
  return { state, events: [{ type: 'dealt' }, { type: 'turn', who: current(state).id }] };
}

export function canPlay(state, card) {
  if (isWild(card.kind)) return true;
  if (card.color === state.color) return true;
  const top = topCard(state);
  if (card.kind === 'num') return top.kind === 'num' && top.value === card.value;
  return card.kind === top.kind;
}

function play(state, p, action, events) {
  const idx = p.hand.findIndex(c => c.id === action.cardId);
  if (idx < 0) fail('NOT_IN_HAND');
  const c = p.hand[idx];
  if (!canPlay(state, c)) fail('NOT_PLAYABLE');
  if (isWild(c.kind) && !COLORS.includes(action.color)) fail('BAD_COLOR');

  p.hand.splice(idx, 1);
  state.discard.push(c);
  state.color = c.color ?? action.color;
  const drama = p.hand.length === 0 ? 2 : (isWild(c.kind) || c.kind === 'd4') ? 1 : 0;
  events.push({ type: 'played', by: p.id, card: c, color: state.color, drama });
  advance(state, 1);
}

export function applyAction(state0, playerId, action, rng) {
  const state = structuredClone(state0);
  const events = [];
  if (state.phase !== 'playing') fail('GAME_OVER');
  const p = state.players.find(x => x.id === playerId);
  if (!p || p.out) fail('NOT_IN_GAME');
  if (current(state) !== p) fail('NOT_YOUR_TURN');
  switch (action?.type) {
    case 'play': play(state, p, action, events); break;
    default: fail('BAD_ACTION');
  }
  events.push({ type: 'turn', who: current(state).id });
  return { state, events };
}
