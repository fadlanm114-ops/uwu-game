// Logika satu room tanpa Cloudflare: pemain, token, host, lobi, ronde, dan Truth or Dare.
// Durable Object (src/room.js) hanya menyimpan, menerima pesan, dan menyiarkan hasilnya.
import { createGame, applyAction, removePlayer } from './game/engine.js';
import { viewFor } from './game/view.js';
import { DEFAULT_SETTINGS, normalizeSettings } from './game/rules.js';
import { drawTod } from './game/tod.js';

const MAX_PLAYERS = 10;
const MESSAGES = {
  CODE_TAKEN: 'Kode room sudah dipakai.',
  NOT_FOUND: 'Room tidak ditemukan. Cek lagi kodenya.',
  NAME_TAKEN: 'Nama itu sudah dipakai di room ini.',
  BAD_NAME: 'Nama harus 1–12 huruf.',
  BAD_TOKEN: 'Sambungan tidak dikenal. Muat ulang halaman.',
  FULL: 'Room sudah penuh (10 pemain).',
  IN_GAME: 'Ronde sedang berjalan. Tunggu ronde berikutnya.',
  NOT_HOST: 'Hanya host yang bisa melakukan itu.',
  NOT_LOBBY: 'Hanya bisa diubah saat di lobi.',
  NOT_PLAYING: 'Ronde belum dimulai.',
  NOT_ENDED: 'Ronde belum selesai.',
  TOO_FEW: 'Butuh minimal 2 pemain.',
  NOT_LOSER: 'Hanya yang kalah yang memilih.',
  NO_TOD: 'Tidak ada hukuman yang berjalan.',
  ALREADY_REROLLED: 'Acak ulang hanya boleh sekali.',
  NOT_IN_ROOM: 'Kamu tidak ada di room ini.',
  BAD_ACTION: 'Aksi tidak dikenal.'
};

export class RoomError extends Error {
  constructor(code, message = MESSAGES[code] || code) {
    super(message);
    this.code = code;
  }
}
const fail = code => { throw new RoomError(code); };
const GAME_ACTIONS = new Set(['play', 'draw', 'pass', 'accept', 'uwu', 'catch']);

export class RoomCore {
  constructor(data, rng) {
    this.d = data;
    this.rng = rng;
  }

  static create(code, rng) {
    return new RoomCore({
      code, players: [], hostId: null, nextId: 1, settings: { ...DEFAULT_SETTINGS },
      phase: 'lobby', game: null, tod: null, wins: {}, todUsed: { truth: [], dare: [] }
    }, rng);
  }

  static from(json, rng) { return new RoomCore(structuredClone(json), rng); }
  toJSON() { return structuredClone(this.d); }
  get isEmpty() { return this.d.players.length === 0; }
  get code() { return this.d.code; }

  player(id) { return this.d.players.find(p => p.id === id); }

  join({ token, name, create }) {
    const d = this.d;
    if (typeof token !== 'string' || token.length < 1 || token.length > 100) fail('BAD_TOKEN');
    const existing = d.players.find(p => p.token === token);
    if (existing) {
      this.setOnline(existing.id, true);
      return { playerId: existing.id, events: [] };
    }
    if (d.players.length === 0 && !create) fail('NOT_FOUND');
    if (d.players.length > 0 && create) fail('CODE_TAKEN');
    if (d.phase !== 'lobby') fail('IN_GAME');
    const clean = String(name ?? '').trim();
    if (clean.length < 1 || clean.length > 12) fail('BAD_NAME');
    if (d.players.some(p => p.name.toLowerCase() === clean.toLowerCase())) fail('NAME_TAKEN');
    if (d.players.length >= MAX_PLAYERS) fail('FULL');
    const id = 'p' + d.nextId++;
    d.players.push({ id, token, name: clean, online: true });
    if (!d.hostId || !this.player(d.hostId)?.online) d.hostId = id;
    return { playerId: id, events: [{ type: 'joined', who: id }] };
  }

  // Host terputus: peran host pindah ke pemain online yang paling awal masuk.
  setOnline(playerId, online) {
    const p = this.player(playerId);
    if (!p) return;
    p.online = online;
    const host = this.player(this.d.hostId);
    if (!host || !host.online) {
      const next = this.d.players.find(x => x.online);
      if (next) this.d.hostId = next.id;
    }
  }

  handle(playerId, msg) {
    const d = this.d;
    const p = this.player(playerId) || fail('NOT_IN_ROOM');
    const isHost = d.hostId === p.id;
    const t = msg?.t;
    if (GAME_ACTIONS.has(t)) {
      if (d.phase !== 'playing') fail('NOT_PLAYING');
      const { state, events } = applyAction(d.game, p.id, { type: t, cardId: msg.cardId, color: msg.color, targetId: msg.targetId }, this.rng);
      d.game = state;
      if (state.phase === 'ended') this.endRound();
      return events;
    }
    switch (t) {
      case 'settings':
        if (!isHost) fail('NOT_HOST');
        if (d.phase !== 'lobby') fail('NOT_LOBBY');
        d.settings = normalizeSettings({ ...d.settings, ...(msg.settings || {}) });
        return [{ type: 'settings' }];
      case 'start': {
        if (!isHost) fail('NOT_HOST');
        if (d.phase !== 'lobby') fail('NOT_LOBBY');
        if (d.players.length < 2) fail('TOO_FEW');
        const { state, events } = createGame(d.players.map(x => ({ id: x.id, name: x.name })), d.settings, this.rng);
        d.game = state;
        d.phase = 'playing';
        d.tod = null;
        return events;
      }
      case 'leave': return this.remove(p.id, 'left');
      case 'kick': {
        if (!isHost) fail('NOT_HOST');
        if (!this.player(msg.targetId) || msg.targetId === p.id) fail('NOT_IN_ROOM');
        return this.remove(msg.targetId, 'kicked');
      }
      case 'lobby':
        if (!isHost) fail('NOT_HOST');
        if (d.phase !== 'ended') fail('NOT_ENDED');
        d.phase = 'lobby'; d.game = null; d.tod = null;
        return [{ type: 'lobby' }];
      case 'todPick': {
        if (!d.tod) fail('NO_TOD');
        if (p.id !== d.tod.loserId) fail('NOT_LOSER');
        if (d.tod.type) fail('BAD_ACTION');
        if (msg.type !== 'truth' && msg.type !== 'dare') fail('BAD_ACTION');
        d.tod.type = msg.type;
        return [{ type: 'todPicked', who: p.id, choice: msg.type }, this.drawTodCard()];
      }
      case 'todReroll':
        if (!d.tod || !d.tod.type) fail('NO_TOD');
        if (p.id !== d.tod.loserId) fail('NOT_LOSER');
        if (d.tod.rerolled) fail('ALREADY_REROLLED');
        d.tod.rerolled = true;
        return [this.drawTodCard()];
      case 'todDone':
        if (!d.tod) fail('NO_TOD');
        if (p.id !== d.tod.loserId && !isHost) fail('NOT_LOSER');
        d.tod = null;
        return [{ type: 'todDone' }];
      default: fail('BAD_ACTION');
    }
  }

  drawTodCard() {
    const tod = this.d.tod;
    const used = new Set(this.d.todUsed[tod.type]);
    const card = drawTod(tod.type, used, this.rng);
    this.d.todUsed[tod.type] = [...used];
    tod.category = card.category;
    tod.text = card.text;
    return { type: 'todCard', choice: tod.type, category: card.category, text: card.text };
  }

  endRound() {
    const d = this.d;
    d.phase = 'ended';
    const w = d.game.winnerId;
    if (w) d.wins[w] = (d.wins[w] || 0) + 1;
    const loser = d.game.loserId;
    d.tod = d.settings.truthOrDare && loser && this.player(loser)
      ? { loserId: loser, type: null, category: null, text: null, rerolled: false }
      : null;
  }

  // Keluar atau dikeluarkan: di tengah ronde kartunya disisihkan oleh mesin.
  remove(playerId, kind) {
    const d = this.d;
    let events = [];
    if (d.phase === 'playing') {
      const r = removePlayer(d.game, playerId, this.rng);
      d.game = r.state;
      events = r.events;
    }
    d.players = d.players.filter(x => x.id !== playerId);
    if (d.tod && d.tod.loserId === playerId) d.tod = null;
    if (d.hostId === playerId) d.hostId = (d.players.find(x => x.online) || d.players[0])?.id ?? null;
    if (d.phase === 'playing' && d.game.phase === 'ended') this.endRound();
    return [{ type: kind, who: playerId }, ...events];
  }

  view(playerId) {
    const d = this.d;
    const gp = id => d.game?.players.find(x => x.id === id);
    return {
      code: d.code,
      phase: d.phase,
      you: playerId,
      hostId: d.hostId,
      players: d.players.map(p => ({
        id: p.id, name: p.name, online: p.online, wins: d.wins[p.id] || 0,
        cardCount: gp(p.id)?.hand.length ?? 0, out: gp(p.id)?.out ?? false, uwu: gp(p.id)?.uwu ?? false
      })),
      settings: d.settings,
      game: d.game ? viewFor(d.game, playerId) : null,
      tod: d.tod
    };
  }
}
