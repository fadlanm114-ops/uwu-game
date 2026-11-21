// Pengaturan ronde yang bisa diubah host di lobi (spec 6.9).

export const DEFAULT_SETTINGS = Object.freeze({
  stacking: true,
  autoAccept: true,
  sevenZero: true,
  mercyLimit: 25,
  drawUntilPlayable: true,
  uwuPenalty: 2,
  truthOrDare: true
});

const MERCY_OPTIONS = [0, 15, 20, 25, 30];
const UWU_OPTIONS = [0, 2, 4];
const BOOLEAN_KEYS = ['stacking', 'autoAccept', 'sevenZero', 'drawUntilPlayable', 'truthOrDare'];

const toBool = (v, fallback) => (typeof v === 'boolean' ? v : v === 'true' || v === 'ya' ? true : v === 'false' ? false : fallback);

// Nilai dari HP tidak dipercaya: kunci asing dibuang, nilai di luar pilihan kembali ke bawaan.
export function normalizeSettings(input) {
  const src = input && typeof input === 'object' ? input : {};
  const out = { ...DEFAULT_SETTINGS };
  for (const k of BOOLEAN_KEYS) if (k in src) out[k] = toBool(src[k], DEFAULT_SETTINGS[k]);
  if ('mercyLimit' in src) out.mercyLimit = MERCY_OPTIONS.includes(Number(src.mercyLimit)) ? Number(src.mercyLimit) : DEFAULT_SETTINGS.mercyLimit;
  if ('uwuPenalty' in src) out.uwuPenalty = UWU_OPTIONS.includes(Number(src.uwuPenalty)) ? Number(src.uwuPenalty) : DEFAULT_SETTINGS.uwuPenalty;
  return out;
}
