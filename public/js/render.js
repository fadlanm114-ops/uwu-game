// Menggambar view dari server: kursi lawan, tangan, tumpukan, kontrol, lobi, layar akhir, Truth or Dare.
import { cardEl, avatarSVG, lookFor, sortHand, cardName, HEX, COLOR_NAME, CROWN } from './cards-ui.js';
import { $, RM, S, rand, rectOf, ripple, popText, heat, flames } from './fx.js';
import { sfx } from './sound.js';

// Keadaan tampilan lokal. `hidden` berisi id kartu tangan yang masih "terbang" dan belum boleh terlihat.
export const UI = {
  view: null, hidden: new Set(), handMap: new Map(), seatKey: '', warned: false,
  onCardTap: null, onCatch: null, onKick: null, onSettings: null
};
const KICK_ICON = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M3 3l10 10M13 3 3 13"/></svg>';

export const myId = () => UI.view?.you;
export const nameOf = (view, id) => {
  if (id === view.you) return 'Kamu';
  return view.players.find(p => p.id === id)?.name ?? view.game?.players.find(p => p.id === id)?.name ?? '?';
};
const roomPlayer = (view, id) => view.players.find(p => p.id === id);

export function sizeUpdate() {
  const app = $('#app'); const W = app.clientWidth, H = app.clientHeight;
  let hw = Math.max(52, Math.min(78, (W - 32) * .19)), pw = Math.max(64, Math.min(100, (W - 32) * .25));
  if (H < 700) { hw = Math.min(hw, 60); pw = Math.min(pw, 78); }
  if (H < 600) { hw = Math.min(hw, 54); pw = Math.min(pw, 66); }
  S.hw = hw; S.pw = pw;
  app.style.setProperty('--hw', hw + 'px'); app.style.setProperty('--pw', pw + 'px');
}

// Lawan diurutkan mulai dari kursi sesudahmu, jadi pemain berikutnya selalu paling kiri.
export function opponentIds(view) {
  const ids = view.game.players.map(p => p.id);
  const i = ids.indexOf(view.you);
  return i < 0 ? ids : [...ids.slice(i + 1), ...ids.slice(0, i)];
}

export const seatEl = id => $(`.seat[data-id="${id}"]`);
export function avaRect(id) {
  if (id === myId()) { const r = rectOf($('#hand')); return { left: r.left + r.width * .3, top: r.top + 10, width: r.width * .4, height: r.height - 10 }; }
  const s = seatEl(id);
  return s ? rectOf(s.querySelector('.ava')) : rectOf($('#seats'));
}

function buildSeats(view, ids) {
  const box = $('#seats'); box.innerHTML = '';
  const half = (ids.length - 1) / 2;
  ids.forEach((id, i) => {
    const s = document.createElement('div'); s.className = 'seat'; s.dataset.id = id;
    const k = half ? Math.abs(i - half) / half : 0;
    s.style.transform = `translateY(${Math.round(k * k * 20)}px)`;
    s.style.setProperty('--bd', (Math.random() * 4).toFixed(2) + 's');
    s.innerHTML = `<div class="ava">${avatarSVG(lookFor(id))}<div class="fan-mini"></div><div class="think"><i></i><i></i><i></i></div>${CROWN}</div>` +
      `<span class="off-tag">terputus</span><div class="nm"></div><div class="cnt"><b>0</b></div><div class="meter"><i></i></div>` +
      `<span class="uwu-tag">UWU</span><button class="catch" type="button">Tangkap!</button><button class="kick-btn" type="button">Keluarkan</button>`;
    s.querySelector('.nm').textContent = nameOf(view, id);
    s.querySelector('.catch').addEventListener('click', e => { e.stopPropagation(); UI.onCatch?.(id); });
    s.querySelector('.kick-btn').addEventListener('click', e => { e.stopPropagation(); UI.onKick?.(id); });
    box.appendChild(s);
  });
}

function updateSeats(view) {
  const g = view.game, ids = opponentIds(view), key = ids.join(',');
  if (key !== UI.seatKey) { buildSeats(view, ids); UI.seatKey = key; }
  const limit = view.settings.mercyLimit || 25;
  const meIsActive = !!g.players.find(p => p.id === view.you && !p.out);
  for (const p of g.players) {
    if (p.id === view.you) continue;
    const s = seatEl(p.id); if (!s) continue;
    const n = p.cardCount, rp = roomPlayer(view, p.id), playing = g.phase === 'playing';
    s.querySelector('.nm').textContent = nameOf(view, p.id);
    s.querySelector('.cnt b').textContent = n;
    s.querySelector('.meter i').style.width = Math.min(100, n / limit * 100) + '%';
    s.classList.toggle('warn', n >= limit - 10 && n < limit - 5);
    s.classList.toggle('danger', n >= limit - 5);
    s.classList.toggle('turn', playing && g.turnId === p.id && !p.out);
    s.classList.toggle('thinking', playing && g.turnId === p.id && !p.out && !!rp?.online);
    s.classList.toggle('out', p.out);
    s.classList.toggle('offline', !p.out && !rp?.online);
    s.classList.toggle('can-kick', view.hostId === view.you && !!rp && !rp.online);
    s.classList.toggle('catchable', playing && meIsActive && g.catchable.includes(p.id));
    s.classList.toggle('uwu', p.uwu && n === 1);
    s.classList.toggle('winner', g.phase === 'ended' && g.winnerId === p.id);
    const fan = s.querySelector('.fan-mini'), k = Math.min(n, 9);
    if (fan.childElementCount !== k) {
      fan.innerHTML = '';
      for (let i = 0; i < k; i++) {
        const c = document.createElement('i');
        c.style.transform = `rotate(${(k > 1 ? (i - (k - 1) / 2) * Math.min(13, 72 / k) : 0).toFixed(1)}deg)`;
        fan.appendChild(c);
      }
    }
  }
}

export function setSeatFlag(id, cls, on) { const s = seatEl(id); if (s) s.classList.toggle(cls, on); }

const myTurn = view => view.game.phase === 'playing' && view.game.turnId === view.you;

export function renderHand(view) {
  const g = view.game, hand = sortHand(g.hand);
  const box = $('#hand'), W = box.clientWidth, cw = S.hw, n = hand.length;
  const step = n > 1 ? Math.min(cw * .8, (W - cw) / (n - 1)) : 0;
  const x0 = (W - (cw + step * (n - 1))) / 2, mid = (n - 1) / 2;
  const ready = myTurn(view), playable = new Set(g.playable), keep = new Set();
  const spread = Math.min(3.2, 34 / Math.max(n, 1)), arc = Math.min(1.4, 16 / Math.max(n * n / 4, 1));
  hand.forEach((c, i) => {
    let el = UI.handMap.get(c.id); const fresh = !el;
    if (fresh) {
      el = cardEl(c); el.tabIndex = 0; el.setAttribute('role', 'button'); el.setAttribute('aria-label', cardName(c));
      el.addEventListener('click', () => UI.onCardTap?.(c.id));
      el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); UI.onCardTap?.(c.id); } });
      box.appendChild(el); UI.handMap.set(c.id, el);
    }
    keep.add(c.id);
    const can = ready && playable.has(c.id);
    el.classList.toggle('can', can);
    el.classList.toggle('dim', ready && !can);
    el.classList.toggle('must', g.mustPlay === c.id);
    el.classList.toggle('incoming', UI.hidden.has(c.id));
    const tf = `translate(${(x0 + i * step).toFixed(1)}px,${(Math.pow(i - mid, 2) * arc + (can ? -16 : 0)).toFixed(1)}px) rotate(${((i - mid) * spread).toFixed(2)}deg)`;
    if (fresh) {
      el.style.transition = 'none'; el.style.transform = tf; el.getBoundingClientRect(); el.style.transition = '';
      if (!UI.hidden.has(c.id) && !RM) el.animate([{ opacity: 0, translate: '0 20px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'ease-out' });
    } else el.style.transform = tf;
    el.style.zIndex = i + 1;
  });
  for (const [id, el] of UI.handMap) if (!keep.has(id)) { el.remove(); UI.handMap.delete(id); }
}

export function clearHand() { UI.handMap.forEach(e => e.remove()); UI.handMap.clear(); UI.hidden.clear(); }

export function handHop() {
  if (RM) return;
  let i = 0;
  for (const el of UI.handMap.values()) {
    if (!el.classList.contains('can')) continue;
    el.animate([{ translate: '0 0' }, { translate: '0 -14px' }, { translate: '0 0' }], { duration: 380, delay: i++ * 60, easing: 'ease-out' });
  }
}

export function setPending(pending, pop = false) {
  const el = $('#pending');
  if (pending) {
    const t = pending.total;
    el.hidden = false; el.textContent = '+' + t; el.style.setProperty('--hc', heat(t)); el.classList.toggle('hot', t >= 10);
    if (pop && !RM) el.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.5)', offset: .55 }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.3,1.4,.5,1)' });
  } else el.hidden = true;
  flames(!!pending && pending.total >= 10, () => UI.view?.game?.pending?.total ?? 0);
}

export function setColorVisual(c, withRipple = false) {
  if (!c) return;
  $('#colorTag').style.setProperty('--tc', HEX[c]);
  $('#colorTag').setAttribute('aria-label', 'Warna aktif: ' + COLOR_NAME[c]);
  $('#app').style.setProperty('--glow', HEX[c]);
  if (withRipple) ripple(rectOf($('#discard')), HEX[c], 4.5);
}

export function addToPile(c, under = false, rot = null) {
  const pile = $('#discard'), el = cardEl(c);
  const tf = `translate(${rand(-5, 5).toFixed(1)}px,${rand(-5, 5).toFixed(1)}px) rotate(${(rot ?? rand(-16, 16)).toFixed(1)}deg)`;
  el.style.transform = tf;
  const cards = pile.querySelectorAll('.card');
  if (under && cards.length) pile.insertBefore(el, cards[cards.length - 1]);
  else { pile.appendChild(el); if (!RM) el.animate([{ transform: tf + ' scale(1.14)' }, { transform: tf }], { duration: 240, easing: 'cubic-bezier(.3,1.6,.5,1)' }); }
  const all = pile.querySelectorAll('.card'); for (let i = 0; i < all.length - 7; i++) all[i].remove();
}
export function clearPile() { $('#discard').querySelectorAll('.card').forEach(e => e.remove()); }
const pileTopId = () => { const cs = $('#discard').querySelectorAll('.card'); return cs.length ? cs[cs.length - 1].dataset.id : null; };

export function toast(msg, kind = '') {
  const box = $('#toasts'), t = document.createElement('div');
  t.className = 'toast ' + kind; t.textContent = msg; box.prepend(t);
  while (box.children.length > 3) box.lastElementChild.remove();
  setTimeout(() => { t.style.transition = 'opacity .3s,transform .3s'; t.style.opacity = '0'; t.style.transform = 'translateY(-6px)'; setTimeout(() => t.remove(), 320); }, 2400);
}
export function setStatus(msg, mine = false) { const s = $('#status'); s.textContent = msg; s.classList.toggle('me', mine); }
export function nudge(el) { if (el && !RM) el.animate([{ translate: '0 0' }, { translate: '-7px 0' }, { translate: '7px 0' }, { translate: '-4px 0' }, { translate: '0 0' }], { duration: 260 }); }
export function stampSeat(id, text, cls = 'stamp skip') { popText(avaRect(id), text, cls); }

function statusText(view) {
  const g = view.game, me = g.players.find(p => p.id === view.you);
  if (g.phase === 'ended') return [g.winnerId === view.you ? 'Kamu menang!' : `${nameOf(view, g.winnerId)} menang`, g.winnerId === view.you];
  if (!me || me.out) return ['Kamu gugur. Tonton sampai selesai.', false];
  if (g.turnId !== view.you) {
    const rp = roomPlayer(view, g.turnId);
    if (rp && !rp.online) return [`Menunggu ${rp.name} (terputus)`, false];
    return [g.pending ? `${nameOf(view, g.turnId)} kena +${g.pending.total}. Tumpuk atau terima?` : `${nameOf(view, g.turnId)} lagi mikir…`, false];
  }
  if (g.pending) return [`Kamu kena +${g.pending.total}! Tumpuk ≥ +${g.pending.last} atau terima.`, true];
  if (g.mustPlay) return ['Dapat! Mainkan kartu yang menyala kuning.', true];
  if (g.actions.pass) return ['Mainkan kartu itu, atau tekan Lewat.', true];
  if (g.actions.draw) return ['Nggak ada yang cocok. Tekan Ambil.', true];
  return ['Giliranmu!', true];
}

export function renderGame(view) {
  UI.view = view;
  const g = view.game;
  $('#roomChip').textContent = 'Room ' + view.code;
  updateSeats(view);
  renderHand(view);
  if (g.top && pileTopId() !== g.top.id) addToPile(g.top);
  setColorVisual(g.color);
  setPending(g.pending);
  $('#drawCount').textContent = g.drawCount;
  $('#app').classList.toggle('ccw', g.dir === -1);
  $('#dirLabel').textContent = g.dir === 1 ? 'searah jarum jam' : 'berlawanan arah jarum jam';
  const [msg, mine] = statusText(view);
  setStatus(msg, mine);
  // Kontrol bawah
  const a = g.actions, bd = $('#btnDraw');
  bd.textContent = a.accept ? `Terima +${g.pending.total}` : a.pass ? 'Lewat' : 'Ambil';
  bd.classList.toggle('penalty', a.accept);
  bd.classList.toggle('off', !(a.accept || a.pass || a.draw));
  $('#drawPile').classList.toggle('can', a.draw);
  $('#btnUwu').classList.toggle('ready', a.uwu);
  $('#hand').classList.toggle('myturn', myTurn(view));
  // Meteran gugur milikmu
  const me = g.players.find(p => p.id === view.you), n = me ? me.cardCount : 0, limit = view.settings.mercyLimit;
  $('#myCount').textContent = me?.out ? 'Gugur' : limit ? `${n} / ${limit}` : `${n} kartu`;
  const bar = $('#myBar'); bar.style.width = limit ? Math.min(100, n / limit * 100) + '%' : '0%';
  const danger = !!limit && n >= limit - 5;
  bar.style.background = danger ? 'var(--danger)' : limit && n >= limit - 10 ? 'var(--yellow)' : 'var(--green)';
  $('#vignette').classList.toggle('danger', danger && !me?.out && g.phase === 'playing');
  if (danger && !UI.warned && !me?.out && g.phase === 'playing') { UI.warned = true; sfx('bahaya'); toast(`Hati-hati! ${limit - n} kartu lagi kamu gugur.`, 'bad'); }
  if (!danger) UI.warned = false;
}

/* ---------------- lobi ---------------- */
const SETTINGS_UI = [
  { key: 'stacking', label: 'Tumpuk kartu tambah', type: 'bool' },
  { key: 'autoAccept', label: 'Terima tambahan otomatis', type: 'bool' },
  { key: 'sevenZero', label: 'Aturan 7-0 (tukar dan oper)', type: 'bool' },
  { key: 'mercyLimit', label: 'Batas gugur', type: 'select', options: [[25, '25 kartu'], [30, '30 kartu'], [20, '20 kartu'], [15, '15 kartu'], [0, 'Mati']] },
  { key: 'drawUntilPlayable', label: 'Ambil sampai bisa main', type: 'bool' },
  { key: 'uwuPenalty', label: 'Hukuman lupa UWU!', type: 'select', options: [[2, '+2 kartu'], [4, '+4 kartu'], [0, 'Mati']] },
  { key: 'truthOrDare', label: 'Truth or Dare untuk yang kalah', type: 'bool' }
];

function buildSettings() {
  const box = $('#lobbySettings'); box.innerHTML = '';
  for (const s of SETTINGS_UI) {
    const row = document.createElement('label'); row.className = 'opt';
    const span = document.createElement('span'); span.textContent = s.label; row.appendChild(span);
    if (s.type === 'bool') {
      const sw = document.createElement('span'); sw.className = 'switch';
      sw.innerHTML = `<input type="checkbox" id="set-${s.key}"><i></i>`;
      row.appendChild(sw);
      sw.querySelector('input').addEventListener('change', e => UI.onSettings?.({ [s.key]: e.target.checked }));
    } else {
      const sel = document.createElement('select'); sel.id = 'set-' + s.key;
      for (const [v, t] of s.options) { const o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); }
      sel.addEventListener('change', e => UI.onSettings?.({ [s.key]: Number(e.target.value) }));
      row.appendChild(sel);
    }
    box.appendChild(row);
  }
}

export function renderLobby(view) {
  UI.view = view;
  const isHost = view.hostId === view.you;
  $('#lobbyCode').textContent = view.code;
  const list = $('#lobbyPlayers'); list.innerHTML = '';
  for (const p of view.players) {
    const li = document.createElement('li');
    li.innerHTML = `<span class="ava">${avatarSVG(lookFor(p.id))}</span><span class="pn"></span>`;
    li.querySelector('.pn').textContent = p.id === view.you ? `${p.name} (kamu)` : p.name;
    const badge = (text, cls) => { const b = document.createElement('span'); b.className = 'badge ' + cls; b.textContent = text; li.appendChild(b); };
    if (p.id === view.hostId) badge('host', 'host');
    if (!p.online) badge('terputus', 'off');
    if (p.wins) badge(`menang ${p.wins}`, '');
    if (isHost && p.id !== view.you) {
      const k = document.createElement('button'); k.type = 'button'; k.className = 'kick'; k.setAttribute('aria-label', 'Keluarkan ' + p.name);
      k.innerHTML = KICK_ICON; k.addEventListener('click', () => UI.onKick?.(p.id)); li.appendChild(k);
    }
    list.appendChild(li);
  }
  if (!$('#lobbySettings').childElementCount) buildSettings();
  for (const s of SETTINGS_UI) {
    const el = $('#set-' + s.key);
    if (s.type === 'bool') el.checked = !!view.settings[s.key]; else el.value = String(view.settings[s.key]);
    el.disabled = !isHost;
  }
  const enough = view.players.length >= 2;
  $('#btnStartGame').hidden = !isHost;
  $('#btnStartGame').disabled = !enough;
  $('#lobbyNote').textContent = !enough ? 'Bagikan kode ke teman. Butuh minimal 2 pemain.'
    : isHost ? 'Kamu host. Atur pengaturannya, lalu tekan Mulai.' : 'Menunggu host memulai…';
}

/* ---------------- layar akhir ---------------- */
export function renderEnd(view) {
  const g = view.game, ov = $('#end'), isMe = g.winnerId === view.you;
  ov.querySelector('h2').textContent = isMe ? 'MENANG!' : `${nameOf(view, g.winnerId)} menang`;
  const me = g.players.find(p => p.id === view.you);
  ov.querySelector('p').textContent = isMe ? 'Kartumu habis duluan. uwu~' : me?.out ? 'Kamu sudah gugur duluan.' : `Kartumu masih ${me?.cardCount ?? 0}.`;
  ov.classList.toggle('win', isMe);
  const tally = ov.querySelector('.tally'); tally.innerHTML = '';
  tally.style.gridTemplateColumns = `repeat(${Math.min(5, Math.max(1, view.players.length))},1fr)`;
  for (const p of view.players) {
    const d = document.createElement('div'); d.className = 'tl'; d.innerHTML = '<span></span><b></b>';
    d.querySelector('span').textContent = p.id === view.you ? 'Kamu' : p.name; d.querySelector('b').textContent = p.wins; tally.appendChild(d);
  }
  const lb = ov.querySelector('.loser');
  lb.hidden = !g.loserId;
  if (g.loserId) {
    lb.querySelector('.ava').innerHTML = avatarSVG(lookFor(g.loserId));
    lb.querySelector('b').textContent = nameOf(view, g.loserId);
    $('#btnTod').hidden = !view.tod;
  }
  const isHost = view.hostId === view.you;
  $('#btnToLobby').hidden = !isHost;
  $('#endWait').textContent = isHost ? '' : 'Menunggu host kembali ke lobi…';
}

/* ---------------- Truth or Dare ---------------- */
// Menyusun overlay sesuai view.tod. Animasi kartu berputar dijalankan anim.js saat kejadian todCard.
export function renderTod(view) {
  const ov = $('#tod'), tod = view.tod;
  if (!tod) return;
  const isLoser = tod.loserId === view.you, isHost = view.hostId === view.you;
  ov.querySelector('.tod-who .ava').innerHTML = avatarSVG(lookFor(tod.loserId));
  ov.querySelector('.tod-who b').textContent = nameOf(view, tod.loserId);
  ov.querySelector('.tod-pick').hidden = !!tod.type;
  ov.querySelectorAll('.tod-btn').forEach(b => { b.disabled = !isLoser || !!tod.type; b.classList.remove('lit'); });
  const card = ov.querySelector('.tod-card');
  card.hidden = !tod.text;
  if (tod.text) {
    card.classList.toggle('dare', tod.type === 'dare');
    card.querySelector('.tod-type').textContent = tod.type === 'truth' ? 'TRUTH' : 'DARE';
    card.querySelector('.tod-cat').textContent = tod.category;
    card.querySelector('.tod-q').textContent = tod.text;
  }
  ov.querySelector('.tod-actions').hidden = !tod.text || !(isLoser || isHost);
  $('#todAgain').hidden = !isLoser || tod.rerolled;
  $('#todDone').hidden = !(isLoser || isHost);
  const nm = nameOf(view, tod.loserId);
  ov.querySelector('.tod-hint').textContent = !tod.type
    ? (isLoser ? 'Pilih satu. Nggak boleh kabur.' : `${nm} lagi milih…`)
    : tod.type === 'truth' ? `${nm} harus jawab jujur.` : `${nm} harus melakukannya sekarang.`;
}
