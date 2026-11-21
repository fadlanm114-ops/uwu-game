// Tampilan kartu, ikon kucing, dan avatar kucing (diport dari contoh layar).
import { COLORS, COLOR_NAME, KIND_NAME, DRAW_VALUE, isWild, cardName } from '../shared/cards.js';

export { COLORS, COLOR_NAME, KIND_NAME, isWild, cardName };
export const DRAW_VALUE_UI = DRAW_VALUE;
export const HEX = { pink: '#FF3E8A', green: '#1FBF6A', blue: '#2D7DFF', yellow: '#FFC21A' };
export const KIND_ORDER = ['num', 'd2', 'd4', 'skip', 'skipAll', 'rev', 'discard', 'wrd4', 'wd6', 'wd10'];

// Ikon bertema kucing: tapak kaki untuk Lewati, kepala kucing di tengah panah Balik, tapak di bawah kartu Buang Semua.
const PAW = '<path d="M12 20.5c-2.9 0-5-1.5-5-3.6 0-2.3 2.3-4.3 5-4.3s5 2 5 4.3c0 2.1-2.1 3.6-5 3.6z"/><circle cx="6.6" cy="11.2" r="1.8"/><circle cx="9.4" cy="7.8" r="1.9"/><circle cx="14.6" cy="7.8" r="1.9"/><circle cx="17.4" cy="11.2" r="1.8"/>';
export const CAT_HEAD = 'M5.2 9.8 5.8 3.8l4 3.2a8 8 0 0 1 4.4 0l4-3.2.6 6c.8 1 1.2 2.2 1.2 3.4 0 3.6-3.6 6.3-8 6.3s-8-2.7-8-6.3c0-1.2.4-2.4 1.2-3.4z';
const pawAt = (x, y, s) => `<g fill="currentColor" stroke="none" transform="translate(${x} ${y}) scale(${s}) translate(-12 -13.5)">${PAW}</g>`;
const slashAt = (x1, y1, x2, y2, w) => `<path d="M${x1} ${y1} ${x2} ${y2}" style="stroke:var(--c)" stroke-width="${w + 1.6}"/><path d="M${x1} ${y1} ${x2} ${y2}" stroke-width="${w}"/>`;
const ICONS = {
  skip: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="12" cy="12" r="10"/>${pawAt(12, 12.2, .7)}${slashAt(5.6, 18.4, 18.4, 5.6, 2)}</svg>`,
  skipAll: `<svg viewBox="0 0 32 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="9.5" cy="12" r="7.4"/>${pawAt(9.5, 12.2, .5)}${slashAt(4.9, 16.6, 14.1, 7.4, 1.8)}<circle cx="22.5" cy="12" r="7.4"/>${pawAt(22.5, 12.2, .5)}${slashAt(17.9, 16.6, 27.1, 7.4, 1.8)}</svg>`,
  rev: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.4 9.2A8.4 8.4 0 0 1 18.6 6.4"/><path d="M19.4 2.8 18.8 6.6 15 6"/><path d="M19.6 14.8A8.4 8.4 0 0 1 5.4 17.6"/><path d="M4.6 21.2 5.2 17.4 9 18"/><path transform="translate(12 12.4) scale(.42) translate(-12 -11.7)" d="${CAT_HEAD}" fill="currentColor" stroke="none"/></svg>`,
  discard: `<svg viewBox="0 0 24 24" fill="rgba(255,255,255,.28)" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="3.6" y="3.4" width="8.6" height="12" rx="2" transform="rotate(-16 7.9 9.4)"/><rect x="7.7" y="2.4" width="8.6" height="12" rx="2"/><rect x="11.8" y="3.4" width="8.6" height="12" rx="2" transform="rotate(16 16.1 9.4)"/>${pawAt(12, 19, .36)}</svg>`
};
const icon = (k, cls = 'ic') => ICONS[k].replace('<svg ', `<svg class="${cls}" aria-hidden="true" `);

function faceHTML(c) {
  let mid = '', cor = '';
  switch (c.kind) {
    case 'num': mid = `<span class="big${c.value === 6 || c.value === 9 ? ' ul' : ''}">${c.value}</span>`; cor = c.value; break;
    case 'd2': mid = '<span class="big plus">+2</span>'; cor = '+2'; break;
    case 'd4': mid = '<span class="big plus">+4</span>'; cor = '+4'; break;
    case 'skip': mid = icon('skip'); cor = icon('skip', 'ci'); break;
    case 'skipAll': mid = icon('skipAll') + '<span class="tag">SEMUA</span>'; cor = icon('skip', 'ci'); break;
    case 'rev': mid = icon('rev'); cor = icon('rev', 'ci'); break;
    case 'discard': mid = icon('discard') + '<span class="tag">BUANG</span>'; cor = icon('discard', 'ci'); break;
    case 'wrd4': mid = icon('rev', 'ic sm') + '<span class="big plus">+4</span>'; cor = '+4'; break;
    case 'wd6': mid = '<span class="big plus">+6</span>'; cor = '+6'; break;
    case 'wd10': mid = '<span class="big plus ten">+10</span>'; cor = '+10'; break;
  }
  if (isWild(c.kind)) {
    const dots = COLORS.map(k => `<i style="--x:${HEX[k]}"></i>`).join('');
    return `<div class="panel"><div class="holo"></div></div><div class="mid">${mid}<span class="dots">${dots}</span></div>` +
      `<span class="cor tl">${cor}</span><span class="cor br">${cor}</span>`;
  }
  return `<div class="panel"></div><div class="mid">${mid}</div><span class="cor tl">${cor}</span><span class="cor br">${cor}</span>`;
}
const BACK_HTML = '<div class="panel"></div><span class="logo">u<b>w</b>u</span>';

export function cardEl(c, back = false) {
  const el = document.createElement('div');
  el.className = 'card';
  if (back || !c) { el.classList.add('back'); el.innerHTML = BACK_HTML; return el; }
  el.dataset.id = c.id;
  el.classList.add(isWild(c.kind) ? 'wild' : 'c-' + c.color, 'k-' + c.kind);
  el.innerHTML = faceHTML(c);
  return el;
}

export function sortHand(hand) {
  return [...hand].sort((a, b) => {
    const ca = a.color ? COLORS.indexOf(a.color) : 9, cb = b.color ? COLORS.indexOf(b.color) : 9;
    if (ca !== cb) return ca - cb;
    const ka = KIND_ORDER.indexOf(a.kind), kb = KIND_ORDER.indexOf(b.kind);
    if (ka !== kb) return ka - kb;
    return (a.value ?? 0) - (b.value ?? 0);
  });
}

// Sepuluh kucing dengan warna dan corak berbeda; tiap pemain dapat satu sesuai nomor id-nya.
const LOOKS = [
  { body: '#E2D0FF', inner: '#FF9DBB', pattern: 'tabby', stripe: '#A887E0' },
  { body: '#FFC9DA', inner: '#FF8FB1' },
  { body: '#FFD39A', inner: '#FFA977', pattern: 'tabby', stripe: '#E28E2E' },
  { body: '#D5E3FF', inner: '#FF9DBB', pattern: 'patch', patch: '#8FAEEA' },
  { body: '#C9F2DD', inner: '#FF9DBB', pattern: 'muzzle' },
  { body: '#FFF0C9', inner: '#FFAE9A', pattern: 'patch', patch: '#E8B86B' },
  { body: '#E3E1EA', inner: '#FF9DBB', pattern: 'tabby', stripe: '#9C97AE' },
  { body: '#FFD9C7', inner: '#FF8FB1', pattern: 'muzzle' },
  { body: '#EBD3FF', inner: '#FF9DBB', pattern: 'patch', patch: '#B98BEA' },
  { body: '#FFF3A6', inner: '#FFA977', pattern: 'tabby', stripe: '#D9B12E' }
];
export const lookFor = playerId => LOOKS[(parseInt(String(playerId).replace(/\D/g, ''), 10) || 0) % LOOKS.length];

export function avatarSVG(look) {
  const L = '#3A1C57', b = look.body, inn = look.inner || '#FF9DBB';
  const ears = `<path d="M-31-10-27-44-6-29Z" fill="${b}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/><path d="M31-10 27-44 6-29Z" fill="${b}" stroke="${L}" stroke-width="4" stroke-linejoin="round"/><path d="M-24-19-23-34-14-27Z" fill="${inn}"/><path d="M24-19 23-34 14-27Z" fill="${inn}"/>`;
  let pat = '';
  if (look.pattern === 'tabby') pat = `<path d="M-8-20v7M0-23v8M8-20v7" stroke="${look.stripe}" stroke-width="3.6" stroke-linecap="round"/>`;
  if (look.pattern === 'patch') pat = `<ellipse cx="15" cy="0" rx="12" ry="10" fill="${look.patch}"/>`;
  if (look.pattern === 'muzzle') pat = `<ellipse cx="0" cy="18" rx="15" ry="10" fill="#FFFFFF" opacity=".8"/>`;
  const whiskers = `<g stroke="${L}" stroke-width="2.2" stroke-linecap="round" opacity=".5"><path d="M-29 11h-13M-29 17l-12 4M29 11h13M29 17l12 4"/></g>`;
  return `<svg class="face" viewBox="-50 -60 100 108" aria-hidden="true">${ears}<circle cy="6" r="34" fill="${b}" stroke="${L}" stroke-width="4"/>${pat}${whiskers}` +
    `<g fill="none" stroke="${L}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">` +
    `<g class="e e-n"><path d="M-20 2q5 8 10 0"/><path d="M10 2q5 8 10 0"/></g>` +
    `<g class="e e-j"><path d="M-20 6l5-7 5 7"/><path d="M10 6l5-7 5 7"/></g>` +
    `<g class="e e-h"><path d="M-20-3l9 5-9 5"/><path d="M20-3l-9 5 9 5"/></g>` +
    `<g class="e e-x"><path d="M-20-3l8 9M-12-3l-8 9"/><path d="M12-3l8 9M20-3l-8 9"/></g>` +
    `<path d="M-8 15q4 6 8 0q4 6 8 0"/></g>` +
    `<ellipse cx="-23" cy="15" rx="6" ry="3.6" fill="#FF8FB1" opacity=".75"/><ellipse cx="23" cy="15" rx="6" ry="3.6" fill="#FF8FB1" opacity=".75"/></svg>`;
}
export const CROWN = '<svg class="crown" viewBox="0 0 32 24" aria-hidden="true"><path d="M2 21 4 6l7 7 5-11 5 11 7-7 2 15z" fill="#FFC21A" stroke="#7A4A00" stroke-width="1.8" stroke-linejoin="round"/><circle cx="16" cy="15" r="2.4" fill="#FF3E8A"/></svg>';
