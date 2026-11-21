// Titik masuk HP: layar awal → lobi → main → akhir/Truth or Dare. Semua aturan ada di server;
// di sini hanya mengirim niat pemain, memutar animasi kejadian, dan menggambar view terbaru.
import { $, RM, FXS, fxInit, ambient, popText, rectOf } from './fx.js';
import { cardEl, isWild, avatarSVG, lookFor } from './cards-ui.js';
import { ac, loadSounds, startMusic, stopMusic, setMuted, setMusic, setVolumes, soundState, onDiag, resumeAudio, sfx, vibrate, requestWake } from './sound.js';
import { connect, hasToken, forgetToken } from './net.js';
import { UI, sizeUpdate, renderGame, renderLobby, renderEnd, renderTod, renderHand, handHop, toast, nudge, clearHand, clearPile, nameOf } from './render.js';
import { playEvents } from './anim.js';

const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const App = { conn: null, code: null, name: '', view: null, queue: [], busy: false, creating: false, createTries: 0, welcomed: false, endTimer: null };
const randomCode = () => Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
const send = msg => { if (!App.conn || !App.conn.send(msg)) toast('Belum tersambung. Tunggu sebentar…', 'bad'); };

/* ---------------- layar awal ---------------- */
function homeError(msg) { $('#homeErr').textContent = msg || ''; }
function readName() {
  const n = $('#nameInput').value.trim();
  if (n.length < 1 || n.length > 12) { homeError('Isi namamu dulu (maksimal 12 huruf).'); nudge($('#nameInput')); return null; }
  try { localStorage.setItem('uwu-name', n); } catch (e) {}
  return n;
}
function wakeAudio() { ac(); loadSounds(); startMusic(); requestWake(); }

function connectTo(code, create) {
  App.conn?.close();
  App.code = code; App.welcomed = false; App.creating = create; App.view = null; App.queue = [];
  homeError(create ? 'Membuat room…' : 'Menyambung ke room…');
  App.conn = connect(code, { name: App.name, create }, {
    onWelcome() {
      App.welcomed = true; homeError('');
      history.replaceState(null, '', `?r=${App.code}`);
      $('#home').hidden = true;
    },
    onState(view, events) { App.queue.push({ view, events }); pump(); },
    onError(code, message) {
      if (!App.welcomed) {
        if (code === 'CODE_TAKEN' && App.creating && App.createTries++ < 5) { connectTo(randomCode(), true); return; }
        App.conn?.close(); App.conn = null;
        if (code === 'NOT_FOUND') forgetToken(App.code);
        homeError(message);
        return;
      }
      sfx('salah'); toast(message, 'bad');
    },
    onRemoved(reason) { backHome(reason === 'kicked' ? 'Kamu dikeluarkan dari room oleh host.' : reason === 'elsewhere' ? 'Room ini dibuka di tab atau HP lain.' : '', reason !== 'elsewhere'); },
    onStatus(s) {
      const chip = $('#connChip');
      chip.hidden = !App.welcomed || s === 'online';
      chip.textContent = s === 'offline' ? 'Terputus, menyambung…' : 'Menyambung…';
    }
  });
}

function backHome(message, forget) {
  App.conn?.close(); App.conn = null;
  if (forget && App.code) forgetToken(App.code);
  App.view = null; App.queue = []; App.welcomed = false;
  clearTimeout(App.endTimer);
  for (const id of ['#lobby', '#end', '#tod', '#menu', '#confirm', '#colorPick', '#targetPick']) $(id).hidden = true;
  clearHand(); clearPile();
  history.replaceState(null, '', location.pathname);
  $('#home').hidden = false;
  homeError(message);
}

/* ---------------- antrean state dari server ---------------- */
// State diproses berurutan; kalau menumpuk, animasi dipercepat supaya tidak ketinggalan.
async function pump() {
  if (App.busy) return;
  App.busy = true;
  try {
    while (App.queue.length) {
      const { view, events } = App.queue.shift();
      FXS.speed = App.queue.length ? .35 : 1;
      try { await apply(view, events); } catch (e) { console.error(e); renderSafe(view); }
    }
  } finally { FXS.speed = 1; App.busy = false; }
}

function renderSafe(view) {
  App.view = view;
  if (view.phase === 'lobby') renderLobby(view); else if (view.game) renderGame(view);
}

async function apply(view, events) {
  const prev = App.view;
  App.view = view;
  if (view.phase === 'lobby') {
    clearTimeout(App.endTimer);
    $('#end').hidden = true; $('#tod').hidden = true;
    if (prev && prev.phase !== 'lobby') { clearHand(); clearPile(); }
    $('#lobby').hidden = false;
    await playEvents(events.filter(e => ['joined', 'left', 'kicked'].includes(e.type)), prev, view);
    renderLobby(view);
    return;
  }
  $('#lobby').hidden = true;
  let res = { myTurn: false };
  const animate = prev && (prev.game || events.some(e => e.type === 'dealt'));
  if (animate) res = await playEvents(events, prev, view);
  renderGame(view);
  if (res.myTurn && view.game.phase === 'playing') { sfx('giliranmu'); vibrate(30); handHop(); }
  syncEnd(prev, view);
}

// Layar akhir muncul setelah animasi menang; Truth or Dare terbuka sendiri di semua HP.
function syncEnd(prev, view) {
  if (view.phase !== 'ended') { $('#end').hidden = true; $('#tod').hidden = true; return; }
  renderEnd(view);
  const justEnded = !prev || prev.phase !== 'ended';
  if (justEnded) {
    clearTimeout(App.endTimer);
    App.endTimer = setTimeout(() => {
      $('#end').hidden = false;
      if (App.view?.tod) App.endTimer = setTimeout(() => openTod(), 2200);
    }, 900);
    return;
  }
  if (view.tod) { if (!$('#tod').hidden) renderTod(view); }
  else if (!$('#tod').hidden) { $('#tod').hidden = true; $('#end').hidden = false; }
}

function openTod() {
  const v = App.view;
  if (!v?.tod) return;
  $('#end').hidden = true;
  renderTod(v);
  $('#tod').hidden = false;
  if (!RM && !v.tod.type) $('#tod').querySelectorAll('.tod-btn').forEach((b, i) => b.animate([{ transform: 'scale(.4) rotate(-8deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: i * 90, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }));
}

/* ---------------- input saat main ---------------- */
function pickColor() {
  return new Promise(res => {
    const ov = $('#colorPick'); ov.hidden = false;
    if (!RM) ov.querySelectorAll('.colors button').forEach((b, i) => b.animate([{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, delay: i * 40, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }));
    ov.onclick = e => {
      const b = e.target.closest('button');
      if (b && b.dataset.c) { ov.hidden = true; ov.onclick = null; res(b.dataset.c); }
      else if ((b && b.classList.contains('cancel')) || e.target === ov) { ov.hidden = true; ov.onclick = null; res(null); }
    };
  });
}
function pickTarget(view, others) {
  return new Promise(res => {
    const ov = $('#targetPick'), list = ov.querySelector('.targets'); list.innerHTML = '';
    for (const p of others) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'target';
      b.innerHTML = `<span class="ava">${avatarSVG(lookFor(p.id))}</span><span class="tn"></span><span class="tc">${p.cardCount} kartu</span>`;
      b.querySelector('.tn').textContent = nameOf(view, p.id);
      b.onclick = () => { ov.hidden = true; res(p.id); };
      list.appendChild(b);
    }
    ov.querySelector('.cancel').onclick = () => { ov.hidden = true; res(null); };
    ov.hidden = false;
  });
}

UI.onCardTap = async id => {
  const view = App.view, g = view?.game;
  if (!g || g.phase !== 'playing') return;
  const el = UI.handMap.get(id);
  if (g.turnId !== view.you) { nudge(el); toast(`Sekarang giliran ${nameOf(view, g.turnId)}`); return; }
  if (App.busy) { toast('Tunggu sebentar…'); return; }
  if (!g.playable.includes(id)) {
    nudge(el); sfx('salah');
    toast(g.pending ? `Harus kartu tambah ≥ +${g.pending.last}, atau tekan Terima` : g.mustPlay ? 'Mainkan kartu yang baru kamu ambil' : 'Kartu itu nggak cocok');
    return;
  }
  const card = g.hand.find(c => c.id === id), msg = { t: 'play', cardId: id };
  if (isWild(card.kind)) { msg.color = await pickColor(); if (!msg.color) return; }
  if (card.kind === 'num' && card.value === 7 && view.settings.sevenZero && g.hand.length > 1) {
    const others = g.players.filter(p => !p.out && p.id !== view.you);
    if (others.length > 1) { msg.targetId = await pickTarget(view, others); if (msg.targetId == null) return; }
  }
  send(msg);
};
UI.onCatch = id => send({ t: 'catch', targetId: id });
UI.onKick = id => { if (App.view?.hostId === App.view?.you) send({ t: 'kick', targetId: id }); };
UI.onSettings = settings => send({ t: 'settings', settings });

function onDrawButton() {
  const view = App.view, g = view?.game;
  if (!g || g.phase !== 'playing') return;
  const a = g.actions;
  if (a.accept) return send({ t: 'accept' });
  if (a.pass) return send({ t: 'pass' });
  if (a.draw) return send({ t: 'draw' });
  sfx('salah'); nudge($('#btnDraw'));
  toast(g.turnId !== view.you ? `Sekarang giliran ${nameOf(view, g.turnId)}` : 'Masih ada kartu yang cocok. Mainkan dulu.');
}
function onUwuButton() {
  const g = App.view?.game;
  if (!g || g.phase !== 'playing') { sfx('uwu'); popText(rectOf($('#btnUwu')), 'UWU!', 'bubble'); return; }
  if (g.actions.uwu) return send({ t: 'uwu' });
  sfx('salah'); nudge($('#btnUwu'));
  toast('UWU! dipanggil saat kartumu tinggal 1, atau 2 di giliranmu');
}

/* ---------------- lobi, menu, akhir ---------------- */
async function share() {
  const url = `${location.origin}/?r=${App.code}`;
  try { if (navigator.share) { await navigator.share({ title: 'uwu', text: `Main uwu bareng! Kode room: ${App.code}`, url }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Link room disalin', 'good'); } catch (e) { toast(url); }
}

function syncSoundButtons() {
  const s = soundState();
  const bm = $('#btnMusic'); bm.classList.toggle('off', !s.music); bm.setAttribute('aria-label', s.music ? 'Matikan musik' : 'Nyalakan musik');
  bm.querySelector('.x').style.display = s.music ? 'none' : '';
  const bs = $('#btnMute'); bs.setAttribute('aria-label', s.muted ? 'Nyalakan suara' : 'Matikan suara');
  bs.querySelector('.x').style.display = s.muted ? '' : 'none';
  bs.querySelectorAll('.w1,.w2').forEach(w => { w.style.display = s.muted ? 'none' : ''; });
  $('#volMusic').value = Math.round(s.musicVol * 100);
  $('#volSfx').value = Math.round(s.sfxVol * 100);
}

function buildStartFan() {
  const fan = $('#startFan');
  const cards = [{ id: 'f1', kind: 'num', color: 'blue', value: 7 }, { id: 'f2', kind: 'd2', color: 'yellow' }, { id: 'f3', kind: 'wd10', color: null }, { id: 'f4', kind: 'rev', color: 'green' }, { id: 'f5', kind: 'num', color: 'pink', value: 9 }];
  cards.forEach((c, i) => {
    const el = cardEl(c); const r = (i - 2) * 13, x = (i - 2) * 38, y = Math.abs(i - 2) * 9;
    el.style.transform = `translateX(calc(-50% + ${x}px)) translateY(${y}px) rotate(${r}deg)`;
    el.style.animation = `floaty ${2.4 + i * .3}s ease-in-out ${i * .2}s infinite`;
    fan.appendChild(el);
    if (!RM) el.animate([{ transform: 'translateX(-50%) translateY(90px) rotate(0deg) scale(.6)', opacity: 0 }, { transform: el.style.transform, opacity: 1 }], { duration: 700, delay: 150 + i * 90, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' });
  });
}

function boot() {
  fxInit(); ambient(); sizeUpdate(); buildStartFan(); syncSoundButtons();
  onDiag(t => { $('#sndDiag').textContent = t; });
  try { $('#nameInput').value = localStorage.getItem('uwu-name') || ''; } catch (e) {}
  const fromUrl = (new URLSearchParams(location.search).get('r') || '').toUpperCase();
  if (CODE_RE.test(fromUrl)) {
    $('#codeInput').value = fromUrl;
    homeError(hasToken(fromUrl) ? `Kamu masih tercatat di room ${fromUrl}. Tekan Gabung untuk masuk lagi.` : '');
  }

  $('#btnCreate').addEventListener('click', () => {
    const n = readName(); if (!n) return;
    App.name = n; App.createTries = 0; wakeAudio();
    connectTo(randomCode(), true);
  });
  $('#btnJoin').addEventListener('click', () => {
    const n = readName(); if (!n) return;
    const code = $('#codeInput').value.trim().toUpperCase();
    if (!CODE_RE.test(code)) { homeError('Kode room terdiri dari 4 huruf.'); nudge($('#codeInput')); return; }
    App.name = n; wakeAudio();
    connectTo(code, false);
  });
  $('#codeInput').addEventListener('keydown', e => { if (e.key === 'Enter') $('#btnJoin').click(); });
  $('#nameInput').addEventListener('keydown', e => { if (e.key === 'Enter') ($('#codeInput').value ? $('#btnJoin') : $('#btnCreate')).click(); });

  $('#btnShare').addEventListener('click', share);
  $('#btnStartGame').addEventListener('click', () => send({ t: 'start' }));
  $('#btnLeaveLobby').addEventListener('click', () => { $('#confirm').hidden = false; });
  $('#btnLeaveGame').addEventListener('click', () => { $('#menu').hidden = true; $('#confirm').hidden = false; });
  $('#btnConfirmLeave').addEventListener('click', () => { $('#confirm').hidden = true; send({ t: 'leave' }); });
  $('#confirm').addEventListener('click', e => { if (e.target.closest('.cancel') || e.target === $('#confirm')) $('#confirm').hidden = true; });

  $('#btnDraw').addEventListener('click', onDrawButton);
  $('#drawPile').addEventListener('click', () => { if (App.view?.game?.actions.draw) send({ t: 'draw' }); });
  $('#btnUwu').addEventListener('click', onUwuButton);

  $('#btnToLobby').addEventListener('click', () => send({ t: 'lobby' }));
  $('#btnTod').addEventListener('click', openTod);
  $('#tod').addEventListener('click', e => {
    const b = e.target.closest('.tod-btn');
    if (b && !b.disabled) send({ t: 'todPick', type: b.dataset.t });
  });
  $('#todAgain').addEventListener('click', () => send({ t: 'todReroll' }));
  $('#todDone').addEventListener('click', () => send({ t: 'todDone' }));

  $('#btnMenu').addEventListener('click', () => { syncSoundButtons(); $('#menu').hidden = false; });
  $('#menu').addEventListener('click', e => { if (e.target.closest('.cancel') || e.target === $('#menu')) $('#menu').hidden = true; });
  $('#volMusic').addEventListener('input', e => setVolumes({ music: e.target.value / 100 }));
  $('#volSfx').addEventListener('input', e => setVolumes({ sfx: e.target.value / 100 }));
  $('#volSfx').addEventListener('change', () => sfx('main-kartu'));
  $('#btnMusic').addEventListener('click', () => { ac(); setMusic(!soundState().music); syncSoundButtons(); });
  $('#btnMute').addEventListener('click', () => { ac(); setMuted(!soundState().muted); syncSoundButtons(); });

  addEventListener('resize', () => { sizeUpdate(); if (App.view?.game) renderHand(App.view); });
  document.addEventListener('pointerdown', resumeAudio, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { requestWake(); startMusic(); } else stopMusic();
  });
}

boot();
