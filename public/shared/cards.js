// Definisi kartu uwu. Dipakai server (mesin aturan) dan HP (tampilan), tanpa DOM.

export const COLORS = ['pink', 'green', 'blue', 'yellow'];
export const COLOR_NAME = { pink: 'Pink', green: 'Hijau', blue: 'Biru', yellow: 'Kuning' };
export const KINDS = ['num', 'd2', 'd4', 'skip', 'skipAll', 'rev', 'discard', 'wrd4', 'wd6', 'wd10'];
export const KIND_NAME = {
  d2: '+2', d4: '+4', skip: 'Lewati', skipAll: 'Lewati Semua', rev: 'Balik', discard: 'Buang Semua',
  wrd4: 'Liar Balik +4', wd6: 'Liar +6', wd10: 'Liar +10'
};
export const DRAW_VALUE = { d2: 2, d4: 4, wrd4: 4, wd6: 6, wd10: 10 };
const WILD = new Set(['wrd4', 'wd6', 'wd10']);

export const isWild = kind => WILD.has(kind);

// 160 kartu dalam urutan tetap, id c0–c159. Pengocokan dilakukan di mesin.
export function buildDeck() {
  const deck = [];
  const add = (kind, color = null, value = null) => deck.push({ id: 'c' + deck.length, kind, color, value });
  for (const color of COLORS) {
    for (let v = 0; v <= 9; v++) { add('num', color, v); add('num', color, v); }
    for (let i = 0; i < 3; i++) { add('d2', color); add('skip', color); add('rev', color); add('discard', color); }
    for (let i = 0; i < 2; i++) { add('d4', color); add('skipAll', color); }
  }
  for (let i = 0; i < 8; i++) add('wrd4');
  for (let i = 0; i < 4; i++) { add('wd6'); add('wd10'); }
  return deck;
}

export function cardName(card) {
  if (card.kind === 'num') return `${card.value} ${COLOR_NAME[card.color]}`;
  return card.color ? `${KIND_NAME[card.kind]} ${COLOR_NAME[card.color]}` : KIND_NAME[card.kind];
}
