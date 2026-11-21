// Alat bantu tes: RNG ber-seed dan pembuat kartu.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

import { DEFAULT_SETTINGS } from '../src/game/rules.js';

// State game lengkap dengan nilai bawaan; hanya isi yang perlu untuk tes.
export function makeState({ players, top, color, draw = [], discard, aside = [], settings = {}, turn = 0, dir = 1,
  pending = null, mustPlay = null, drewOne = false, catchable = [], outOrder = [] }) {
  return {
    players: players.map(p => ({ id: p.id, name: p.name ?? p.id.toUpperCase(), hand: p.hand ?? [], out: !!p.out, uwu: !!p.uwu })),
    draw, discard: discard ?? (top ? [top] : []), aside,
    color: color ?? top?.color ?? 'pink', dir, turn, pending, mustPlay, drewOne, catchable, outOrder,
    phase: 'playing', winnerId: null, loserId: null,
    settings: { ...DEFAULT_SETTINGS, ...settings }
  };
}

let nextId = 0;
export function card(kind, color = null, value = null, id = null) {
  return { id: id ?? 't' + (nextId++), kind, color, value };
}
