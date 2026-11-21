// Mesin suara Web Audio (diport dari contoh layar). Efek dan musik sama-sama lewat Web Audio,
// karena elemen <audio> tidak andal di iPhone.
import { SOUND_FILES, MUSIC_FILE, MAX_DUR } from './sounds-config.js';

const BASE = 'sounds/';
const TARGET_RMS = 0.2; // sekitar -14 dBFS, supaya semua suara terdengar sama keras
const pick = a => a[Math.floor(Math.random() * a.length)];
const AU = {
  ctx: null, master: null, muted: false, music: true, bufs: {}, loading: null, playing: {},
  musicBuf: null, musicLoading: null, musicSrc: null, musicGain: null, musicT0: 0, musicPos: 0,
  musicState: 'belum dimuat', sfxDiag: '', sfxVol: .45, musicVol: .8, onDiag: null
};
try {
  if (localStorage.getItem('uwu-music') === '0') AU.music = false;
  if (localStorage.getItem('uwu-muted') === '1') AU.muted = true;
  const sv = parseFloat(localStorage.getItem('uwu-vol-sfx')), mv = parseFloat(localStorage.getItem('uwu-vol-music'));
  if (sv >= 0 && sv <= 1) AU.sfxVol = sv;
  if (mv >= 0 && mv <= 1.5) AU.musicVol = mv;
} catch (e) {}
const store = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

// Harus pertama kali dipanggil dari sentuhan pengguna supaya browser HP mengizinkan suara.
export function ac() {
  if (!AU.ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { AU.ctx = new C(); } catch (e) { return null; }
    // Efek suara: volume efek → limiter ringan → speaker. Musik punya jalur sendiri.
    const comp = AU.ctx.createDynamicsCompressor();
    comp.threshold.value = -4; comp.knee.value = 4; comp.ratio.value = 12; comp.attack.value = .003; comp.release.value = .12;
    comp.connect(AU.ctx.destination);
    const bus = AU.ctx.createGain(); bus.gain.value = AU.sfxVol; bus.connect(comp);
    AU.master = bus;
  }
  if (AU.ctx.state === 'suspended') AU.ctx.resume().catch(() => {});
  return AU.ctx;
}

// Lewati hening di awal, potong sesuai MAX_DUR, dan hitung penguat supaya kerasnya rata.
function analyze(buf, maxDur) {
  const ch = []; for (let c = 0; c < buf.numberOfChannels; c++) ch.push(buf.getChannelData(c));
  const sr = buf.sampleRate, n = buf.length;
  let start = 0;
  outer: for (let i = 0; i < n; i++) for (const d of ch) if (Math.abs(d[i]) > .02) { start = i; break outer; }
  start = Math.max(0, start - Math.floor(sr * .01));
  const end = Math.min(n, start + Math.floor(sr * maxDur));
  let sum = 0, cnt = 0;
  for (let i = start; i < end; i += 4) { let v = 0; for (const d of ch) v += d[i] * d[i]; sum += v / ch.length; cnt++; }
  const rms = Math.sqrt(sum / Math.max(1, cnt)) || 1e-4;
  return { buf, offset: start / sr, dur: (end - start) / sr, gain: Math.min(3.2, Math.max(.25, TARGET_RMS / rms)) };
}

function decode(ctx, file) {
  return fetch(BASE + file)
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); })
    .then(b => new Promise((res, rej) => { const p = ctx.decodeAudioData(b, res, rej); if (p && p.catch) p.catch(rej); }));
}

export function loadSounds() {
  if (AU.loading) return AU.loading;
  const ctx = ac();
  if (!ctx) { AU.sfxDiag = 'Suara: browser ini tidak mendukung Web Audio'; updateDiag(); return Promise.resolve(); }
  const jobs = [], fail = []; let ok = 0;
  for (const [slot, files] of Object.entries(SOUND_FILES)) {
    AU.bufs[slot] = [];
    for (const f of files) {
      jobs.push(decode(ctx, f)
        .then(buf => { AU.bufs[slot].push(analyze(buf, MAX_DUR[slot] || 1.6)); ok++; })
        .catch(e => fail.push(`${f} (${(e && e.message) || 'gagal dibaca'})`)));
    }
  }
  AU.loading = Promise.all(jobs).then(() => {
    AU.sfxDiag = `Suara: ${ok} file siap` + (fail.length ? `, gagal: ${fail.join(', ')}` : '');
    updateDiag();
  });
  return AU.loading;
}

export function onDiag(fn) { AU.onDiag = fn; updateDiag(); }
function updateDiag() { if (AU.onDiag) AU.onDiag(`${AU.sfxDiag || 'Suara: belum dimuat'} · musik: ${AU.musicState}`); }

function loadMusic() {
  if (AU.musicLoading) return AU.musicLoading;
  const ctx = ac();
  if (!ctx) return Promise.resolve();
  AU.musicState = 'memuat…'; updateDiag();
  AU.musicLoading = decode(ctx, MUSIC_FILE)
    .then(buf => { AU.musicBuf = buf; AU.musicState = AU.music ? 'siap' : 'mati'; })
    .catch(e => { AU.musicState = 'gagal (' + ((e && e.message) || 'tidak bisa dibaca') + ')'; })
    .then(updateDiag);
  return AU.musicLoading;
}

function playFile(slot) {
  const list = AU.bufs[slot], ctx = AU.ctx;
  if (!ctx || !list || !list.length) return false;
  const it = pick(list), t0 = ctx.currentTime;
  const prev = AU.playing[slot];
  if (prev) { try { prev.g.gain.cancelScheduledValues(t0); prev.g.gain.setTargetAtTime(0, t0, .03); prev.s.stop(t0 + .15); } catch (e) {} }
  const s = ctx.createBufferSource(), g = ctx.createGain(), fade = Math.min(.25, it.dur * .3);
  s.buffer = it.buf;
  g.gain.setValueAtTime(it.gain, t0);
  g.gain.setValueAtTime(it.gain, t0 + Math.max(0, it.dur - fade));
  g.gain.linearRampToValueAtTime(.0001, t0 + it.dur);
  s.connect(g).connect(AU.master);
  s.start(t0, it.offset, it.dur + .02);
  AU.playing[slot] = { s, g };
  s.onended = () => { if (AU.playing[slot] && AU.playing[slot].s === s) delete AU.playing[slot]; };
  return true;
}

export function startMusic() {
  if (!AU.music || AU.muted || AU.musicSrc) return;
  const ctx = ac(); if (!ctx) return;
  if (!AU.musicBuf) { loadMusic().then(() => { if (AU.musicBuf) startMusic(); }); return; }
  const s = ctx.createBufferSource(), g = ctx.createGain(), t0 = ctx.currentTime;
  s.buffer = AU.musicBuf; s.loop = true;
  g.gain.setValueAtTime(.0001, t0); g.gain.linearRampToValueAtTime(Math.max(.0001, AU.musicVol), t0 + .8);
  s.connect(g).connect(ctx.destination);
  const pos = AU.musicPos % AU.musicBuf.duration;
  s.start(t0, pos);
  AU.musicSrc = s; AU.musicGain = g; AU.musicT0 = t0 - pos;
  AU.musicState = 'diputar'; updateDiag();
}

export function stopMusic() {
  if (!AU.musicSrc) return;
  try { AU.musicSrc.stop(); } catch (e) {}
  AU.musicPos = (AU.ctx.currentTime - AU.musicT0) % AU.musicBuf.duration;
  AU.musicSrc = null;
  AU.musicState = AU.music ? 'jeda' : 'mati'; updateDiag();
}

export const soundState = () => ({ muted: AU.muted, music: AU.music, sfxVol: AU.sfxVol, musicVol: AU.musicVol });

export function setMuted(m) {
  AU.muted = m; store('uwu-muted', m ? '1' : '0');
  if (m) stopMusic(); else if (AU.ctx) startMusic();
}
export function setMusic(on) {
  AU.music = on; store('uwu-music', on ? '1' : '0');
  if (on) startMusic(); else stopMusic();
}
export function setVolumes({ music, sfx: fx }) {
  if (music != null) {
    AU.musicVol = music; store('uwu-vol-music', String(music));
    if (AU.musicGain && AU.ctx) AU.musicGain.gain.setTargetAtTime(Math.max(.0001, music), AU.ctx.currentTime, .05);
  }
  if (fx != null) {
    AU.sfxVol = fx; store('uwu-vol-sfx', String(fx));
    if (AU.master && AU.ctx) AU.master.gain.setTargetAtTime(fx, AU.ctx.currentTime, .05);
  }
}
export function resumeAudio() { if (AU.ctx && AU.ctx.state !== 'running') AU.ctx.resume().catch(() => {}); }

function tone({ f = 440, f2 = null, t = .12, type = 'sine', g = .2, delay = 0 }) {
  const ctx = ac(); if (!ctx || AU.muted) return;
  const t0 = ctx.currentTime + delay, o = ctx.createOscillator(), gn = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + t);
  gn.gain.setValueAtTime(.0001, t0); gn.gain.exponentialRampToValueAtTime(g, t0 + .01); gn.gain.exponentialRampToValueAtTime(.0001, t0 + t);
  o.connect(gn).connect(AU.master || ctx.destination); o.start(t0); o.stop(t0 + t + .03);
}
let NB = null;
function noise({ t = .08, f = 2000, q = 1, g = .3, delay = 0, type = 'bandpass' }) {
  const ctx = ac(); if (!ctx || AU.muted) return;
  if (!NB) { const n = ctx.sampleRate * .6; NB = ctx.createBuffer(1, n, ctx.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  const t0 = ctx.currentTime + delay, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), gn = ctx.createGain();
  s.buffer = NB; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
  gn.gain.setValueAtTime(g, t0); gn.gain.exponentialRampToValueAtTime(.0001, t0 + t);
  s.connect(fl).connect(gn).connect(AU.master || ctx.destination); s.start(t0); s.stop(t0 + t + .03);
}
const SYNTH = {
  'main-kartu': () => { noise({ t: .06, f: 3200, q: .7, g: .35 }); tone({ f: 260, f2: 140, t: .07, type: 'triangle', g: .12 }); },
  'bagi-kartu': () => noise({ t: .045, f: 4400, q: .9, g: .14 }),
  'ambil-kartu': () => noise({ t: .09, f: 1800, q: .6, g: .2 }),
  'kocok': () => { for (let i = 0; i < 6; i++) noise({ t: .05, f: 3000, q: .8, g: .14, delay: i * .05 }); },
  'salah': () => tone({ f: 210, f2: 150, t: .14, type: 'square', g: .06 }),
  'lewati': () => tone({ f: 640, f2: 320, t: .16, type: 'triangle', g: .14 }),
  'lewati-semua': () => { [0, .08, .16].forEach(d => tone({ f: 700, f2: 300, t: .12, type: 'triangle', g: .12, delay: d })); },
  'balik': () => { tone({ f: 500, f2: 900, t: .15, type: 'triangle', g: .12 }); tone({ f: 900, f2: 500, t: .15, type: 'triangle', g: .1, delay: .12 }); },
  'buang-semua': () => { for (let i = 0; i < 4; i++) noise({ t: .05, f: 2600, q: .8, g: .2, delay: i * .06 }); },
  'ganti-warna': () => { [660, 880, 1100].forEach((f, i) => tone({ f, t: .1, type: 'sine', g: .09, delay: i * .05 })); },
  'tambah-2': () => { tone({ f: 150, f2: 70, t: .28, g: .45 }); noise({ t: .15, f: 500, q: .6, g: .25, type: 'lowpass' }); },
  'tambah-4': () => { tone({ f: 130, f2: 55, t: .38, g: .55 }); noise({ t: .22, f: 450, q: .6, g: .3, type: 'lowpass' }); },
  'tambah-6': () => { tone({ f: 110, f2: 45, t: .5, g: .65 }); noise({ t: .3, f: 400, q: .5, g: .4, type: 'lowpass' }); },
  'tambah-10': () => { tone({ f: 90, f2: 28, t: .8, g: .85 }); noise({ t: .55, f: 300, q: .4, g: .6, type: 'lowpass' }); },
  'terima-tambahan': () => tone({ f: 300, f2: 120, t: .4, type: 'triangle', g: .18 }),
  'lempar': () => { noise({ t: .55, f: 650, q: .5, g: .22 }); tone({ f: 280, f2: 900, t: .5, type: 'triangle', g: .05 }); },
  'hantam': () => { tone({ f: 120, f2: 38, t: .55, g: .75 }); noise({ t: .3, f: 350, q: .5, g: .45, type: 'lowpass' }); },
  'tukar-7': () => noise({ t: .3, f: 900, q: .4, g: .2 }),
  'oper-0': () => { noise({ t: .25, f: 800, q: .4, g: .18 }); noise({ t: .25, f: 1300, q: .4, g: .14, delay: .12 }); },
  'uwu': () => { tone({ f: 660, f2: 990, t: .18, type: 'triangle', g: .2 }); tone({ f: 990, f2: 660, t: .22, type: 'triangle', g: .2, delay: .16 }); },
  'tangkap': () => tone({ f: 760, f2: 300, t: .28, type: 'sawtooth', g: .1 }),
  'giliranmu': () => { tone({ f: 880, t: .1, g: .12 }); tone({ f: 1320, t: .14, g: .1, delay: .09 }); },
  'bahaya': () => { tone({ f: 880, t: .09, type: 'square', g: .06 }); tone({ f: 660, t: .12, type: 'square', g: .06, delay: .12 }); },
  'gugur': () => { tone({ f: 420, f2: 70, t: .8, type: 'sawtooth', g: .1 }); tone({ f: 300, f2: 60, t: .8, type: 'square', g: .05, delay: .05 }); },
  'menang': () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ f, t: .22, type: 'triangle', g: .2, delay: i * .1 })); },
  'kalah': () => { [392, 330, 262].forEach((f, i) => tone({ f, t: .3, type: 'triangle', g: .15, delay: i * .18 })); },
  'masuk-room': () => { tone({ f: 660, t: .08, g: .1 }); tone({ f: 990, t: .1, g: .1, delay: .08 }); },
  'tod-tik': () => tone({ f: 1200, t: .04, type: 'square', g: .05 }),
  'tod-putar': () => { for (let i = 0; i < 14; i++) noise({ t: .05, f: 200 + i * 12, q: .7, g: .2 + i * .015, delay: i * .07, type: 'lowpass' }); },
  'tod-buka': () => { [523, 784, 1047].forEach((f, i) => tone({ f, t: .25, type: 'triangle', g: .18, delay: i * .07 })); }
};
export function sfx(slot) {
  if (AU.muted) return;
  if (playFile(slot)) return;
  const fn = SYNTH[slot]; if (fn) fn();
}

export function vibrate(p) {
  try { const ua = navigator.userActivation; if (navigator.vibrate && (!ua || ua.hasBeenActive)) navigator.vibrate(p); } catch (e) {}
}
export async function requestWake() { try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (e) {} }
