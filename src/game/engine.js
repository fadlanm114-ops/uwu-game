// Mesin aturan uwu. Murni: tidak menyentuh jaringan, waktu, atau Math.random.
// applyAction selalu bekerja pada salinan state, jadi state yang ditolak tidak pernah berubah.
import { buildDeck, isWild, DRAW_VALUE, COLORS } from '../../public/shared/cards.js';
import { normalizeSettings } from './rules.js';

const MESSAGES = {
  NOT_YOUR_TURN: 'Belum giliranmu.',
  NOT_IN_HAND: 'Kartu itu tidak ada di tanganmu.',
  NOT_PLAYABLE: 'Kartu itu tidak bisa dimainkan sekarang.',
  BAD_COLOR: 'Pilih warna dulu.',
  NO_PENDING: 'Tidak ada tambahan yang harus diterima.',
  HAS_PLAYABLE: 'Masih ada kartu yang bisa kamu mainkan.',
  CANNOT_PASS: 'Ambil kartu dulu sebelum lewat.',
  UWU_NOT_ALLOWED: 'UWU! dipanggil saat kartumu tinggal 1, atau 2 di giliranmu.',
  NOT_CATCHABLE: 'Pemain itu aman.',
  NEED_TARGET: 'Pilih lawan untuk tukar kartu.',
  BAD_TARGET: 'Lawan itu tidak bisa dipilih.',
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

const active = state => state.players.filter(p => !p.out);

// Yang kalah: pemain yang gugur paling awal; kalau tidak ada, kartu terbanyak (seri diundi).
function pickLoser(state, winner, rng) {
  if (state.outOrder.length) return state.outOrder[0];
  const rest = state.players.filter(p => p !== winner && !p.out);
  if (!rest.length) return null;
  const max = Math.max(...rest.map(p => p.hand.length));
  const tied = rest.filter(p => p.hand.length === max);
  return tied[Math.floor(rng() * tied.length)].id;
}

function finish(state, winner, events, rng) {
  state.phase = 'ended';
  state.winnerId = winner.id;
  state.loserId = pickLoser(state, winner, rng);
  state.catchable = [];
  state.pending = null;
  events.push({ type: 'won', who: winner.id, loser: state.loserId });
}

function eliminate(state, p, events, rng) {
  const count = p.hand.length;
  p.out = true;
  p.uwu = false;
  state.aside.push(...p.hand);
  p.hand = [];
  state.outOrder.push(p.id);
  state.catchable = state.catchable.filter(id => id !== p.id);
  events.push({ type: 'eliminated', who: p.id, count });
  const left = active(state);
  if (left.length === 1) finish(state, left[0], events, rng);
}

// Batas gugur: pemain yang memegang kartu sebanyak batas atau lebih langsung keluar.
function checkMercy(state, p, events, rng) {
  const limit = state.settings.mercyLimit;
  if (state.phase !== 'playing' || p.out || limit <= 0 || p.hand.length < limit) return false;
  eliminate(state, p, events, rng);
  return true;
}

// Pemain yang kartunya berubah jadi 1 tanpa UWU! bisa ditangkap sampai aksi giliran berikutnya.
function markCatchable(state, p) {
  if (state.settings.uwuPenalty > 0 && !p.out && !p.uwu && p.hand.length === 1 && !state.catchable.includes(p.id)) {
    state.catchable.push(p.id);
  }
}

function swapHands(state, a, b, events, rng) {
  [a.hand, b.hand] = [b.hand, a.hand];
  a.uwu = false; b.uwu = false;
  events.push({ type: 'swapped', a: a.id, b: b.id });
  for (const x of [a, b]) { markCatchable(state, x); checkMercy(state, x, events, rng); }
}

// Kartu 0: setiap pemain aktif mengoper seluruh kartunya ke kursi berikutnya sesuai arah.
function passHands(state, events, rng) {
  const received = new Map();
  state.players.forEach((p, i) => { if (!p.out) received.set(nextIndex(state, i, 1), p.hand); });
  const movers = active(state);
  for (const p of movers) { p.hand = received.get(state.players.indexOf(p)); p.uwu = false; }
  events.push({ type: 'passed', dir: state.dir });
  for (const p of movers) { markCatchable(state, p); checkMercy(state, p, events, rng); }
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
  if (state.pending) return (DRAW_VALUE[card.kind] || 0) >= state.pending.last;
  if (state.mustPlay) return card.id === state.mustPlay;
  if (isWild(card.kind)) return true;
  if (card.color === state.color) return true;
  const top = topCard(state);
  if (card.kind === 'num') return top.kind === 'num' && top.value === card.value;
  return card.kind === top.kind;
}

function play(state, p, action, events, rng) {
  const idx = p.hand.findIndex(c => c.id === action.cardId);
  if (idx < 0) fail('NOT_IN_HAND');
  const c = p.hand[idx];
  if (!canPlay(state, c)) fail('NOT_PLAYABLE');
  if (isWild(c.kind) && !COLORS.includes(action.color)) fail('BAD_COLOR');
  const sz = state.settings.sevenZero && c.kind === 'num';
  let target = null;
  if (sz && c.value === 7 && p.hand.length > 1) {
    const others = active(state).filter(x => x !== p);
    if (action.targetId == null) {
      if (others.length !== 1) fail('NEED_TARGET');
      target = others[0];
    } else {
      target = others.find(x => x.id === action.targetId) || fail('BAD_TARGET');
    }
  }

  p.hand.splice(idx, 1);
  state.mustPlay = null;
  state.drewOne = false;
  state.discard.push(c);
  state.color = c.color ?? action.color;
  const drama = p.hand.length === 0 ? 2 : (isWild(c.kind) || c.kind === 'd4') ? 1 : 0;
  events.push({ type: 'played', by: p.id, card: c, color: state.color, drama });

  if (c.kind === 'discard') {
    const same = p.hand.filter(x => x.color === c.color);
    if (same.length) {
      p.hand = p.hand.filter(x => x.color !== c.color);
      state.discard.splice(state.discard.length - 1, 0, ...same);
      events.push({ type: 'discardAll', by: p.id, cards: same });
    }
  }
  if (p.hand.length === 0) { finish(state, p, events, rng); return; }

  let step = 1;
  if (target) swapHands(state, p, target, events, rng);
  else if (sz && c.value === 0) passHands(state, events, rng);
  else if (c.kind === 'skip') {
    events.push({ type: 'skipped', who: state.players[nextIndex(state, state.turn, 1)].id });
    step = 2;
  } else if (c.kind === 'skipAll') {
    events.push({ type: 'skippedAll', by: p.id });
    step = 0;
  } else if (c.kind === 'rev') {
    state.dir *= -1;
    events.push({ type: 'reversed', dir: state.dir });
    if (active(state).length === 2) step = 0;
  } else if (DRAW_VALUE[c.kind]) {
    if (c.kind === 'wrd4') {
      state.dir *= -1;
      events.push({ type: 'reversed', dir: state.dir });
    }
    const value = DRAW_VALUE[c.kind];
    const victim = state.players[nextIndex(state, state.turn, 1)];
    if (state.settings.stacking) {
      state.pending = { total: (state.pending ? state.pending.total : 0) + value, last: value };
      events.push({ type: 'stacked', total: state.pending.total, last: value, victim: victim.id });
    } else {
      // Tanpa tumpuk: korban langsung mengambil dan kehilangan giliran.
      events.push({ type: 'penalty', who: victim.id, count: value, auto: true });
      drawCards(state, victim, value, 'penalty', events, rng);
      step = victim.out ? 1 : 2;
    }
  }
  markCatchable(state, p);
  if (state.phase !== 'playing') return;
  advance(state, step);
}

// Kartu buangan (kecuali teratas) dan kartu pemain gugur dikocok jadi tumpukan baru.
function reshuffle(state, events, rng) {
  const top = state.discard.pop();
  const pool = state.discard.concat(state.aside);
  state.discard = top ? [top] : [];
  state.aside = [];
  if (!pool.length) return;
  state.draw = shuffle(pool, rng);
  events.push({ type: 'reshuffled' });
}

// Ambil `n` kartu (atau sampai dapat kartu yang bisa dimainkan) untuk pemain `p`.
// Mengembalikan kartu terakhir yang diambil, atau null kalau tidak ada kartu sama sekali.
function drawCards(state, p, n, reason, events, rng, untilPlayable = false) {
  const limit = state.settings.mercyLimit;
  let drawn = 0, last = null, mercy = false;
  while (untilPlayable || drawn < n) {
    if (!state.draw.length) reshuffle(state, events, rng);
    if (!state.draw.length) break;
    last = state.draw.pop();
    p.hand.push(last);
    p.uwu = false;
    drawn++;
    // Batas gugur dicek per kartu: begitu tembus, pengambilan berhenti.
    if (limit > 0 && p.hand.length >= limit) { mercy = true; break; }
    if (untilPlayable && canPlay(state, last)) break;
  }
  if (drawn) events.push({ type: 'drew', who: p.id, count: drawn, reason });
  if (mercy) eliminate(state, p, events, rng);
  return last;
}

function drawTurn(state, p, events, rng) {
  if (state.pending) { acceptPenalty(state, p, events, false, rng); return; }
  if (state.mustPlay || state.drewOne || p.hand.some(c => canPlay(state, c))) fail('HAS_PLAYABLE');
  const untilPlayable = state.settings.drawUntilPlayable;
  const last = drawCards(state, p, 1, 'draw', events, rng, untilPlayable);
  if (state.phase !== 'playing') return;
  if (p.out || !last || !canPlay(state, last)) { advance(state, 1); return; }
  if (untilPlayable) state.mustPlay = last.id;
  else state.drewOne = true;
}

function acceptPenalty(state, p, events, auto, rng) {
  const count = state.pending.total;
  state.pending = null;
  events.push({ type: 'penalty', who: p.id, count, auto });
  drawCards(state, p, count, 'penalty', events, rng);
  if (state.phase !== 'playing') return;
  advance(state, 1);
}

function callUwu(state, p, events) {
  const n = p.hand.length;
  if (p.uwu || !(n === 1 || (n === 2 && current(state) === p))) fail('UWU_NOT_ALLOWED');
  p.uwu = true;
  state.catchable = state.catchable.filter(id => id !== p.id);
  events.push({ type: 'uwu', who: p.id });
}

function catchPlayer(state, by, targetId, events, rng) {
  const target = state.players.find(x => x.id === targetId);
  if (!target || target === by || !state.catchable.includes(target.id)) fail('NOT_CATCHABLE');
  state.catchable = state.catchable.filter(id => id !== target.id);
  events.push({ type: 'caught', by: by.id, target: target.id });
  drawCards(state, target, state.settings.uwuPenalty, 'catch', events, rng);
}

// Pemain keluar atau dikeluarkan host di tengah ronde (spec 6.10).
export function removePlayer(state0, playerId, rng) {
  const state = structuredClone(state0);
  const events = [];
  const p = state.players.find(x => x.id === playerId);
  if (!p || p.out || state.phase !== 'playing') return { state, events };
  const wasTurn = current(state) === p;
  if (wasTurn) { state.pending = null; state.mustPlay = null; state.drewOne = false; }
  p.out = true;
  p.uwu = false;
  state.aside.push(...p.hand);
  p.hand = [];
  state.catchable = state.catchable.filter(id => id !== p.id);
  const left = active(state);
  if (left.length === 1) { finish(state, left[0], events, rng); return { state, events }; }
  if (wasTurn) { advance(state, 1); resolveTurnStart(state, events, rng); }
  return { state, events };
}

// Dijalankan setiap kali giliran berpindah: menerima tambahan otomatis kalau
// pemain tidak punya kartu tambah untuk membalas, lalu mengumumkan giliran.
function resolveTurnStart(state, events, rng) {
  while (state.phase === 'playing') {
    const p = current(state);
    if (state.pending && state.settings.autoAccept && !p.hand.some(c => canPlay(state, c))) {
      acceptPenalty(state, p, events, true, rng);
      continue;
    }
    events.push({ type: 'turn', who: p.id });
    return;
  }
}

export function applyAction(state0, playerId, action, rng) {
  const state = structuredClone(state0);
  const events = [];
  if (state.phase !== 'playing') fail('GAME_OVER');
  const p = state.players.find(x => x.id === playerId);
  if (!p || p.out) fail('NOT_IN_GAME');
  // UWU! dan tangkap boleh kapan saja, bukan aksi giliran.
  if (action?.type === 'uwu') { callUwu(state, p, events); return { state, events }; }
  if (action?.type === 'catch') {
    catchPlayer(state, p, action.targetId, events, rng);
    if (state.phase === 'playing' && current(state).out) { advance(state, 1); resolveTurnStart(state, events, rng); }
    return { state, events };
  }
  if (current(state) !== p) fail('NOT_YOUR_TURN');
  state.catchable = [];
  switch (action?.type) {
    case 'play': play(state, p, action, events, rng); break;
    case 'draw': drawTurn(state, p, events, rng); break;
    case 'pass':
      if (!state.drewOne) fail('CANNOT_PASS');
      state.drewOne = false;
      advance(state, 1);
      break;
    case 'accept':
      if (!state.pending) fail('NO_PENDING');
      acceptPenalty(state, p, events, false, rng);
      break;
    default: fail('BAD_ACTION');
  }
  if (state.phase === 'playing' && current(state).out) advance(state, 1);
  resolveTurnStart(state, events, rng);
  return { state, events };
}
