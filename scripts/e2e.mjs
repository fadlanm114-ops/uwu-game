// Uji ujung-ke-ujung dua "HP" lewat Edge tanpa layar (Chrome DevTools Protocol).
// Jalankan `npx wrangler dev` dulu (atau set BASE_URL ke alamat yang sudah diunggah), lalu `npm run e2e`.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '');
const EDGE = process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const PORT = 9400 + Math.floor(Math.random() * 400);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const profile = mkdtempSync(join(tmpdir(), 'uwu-e2e-'));
let browser;

function done(code, msg) {
  console[code ? 'error' : 'log'](msg);
  try { browser?.kill(); } catch {}
  setTimeout(() => { try { rmSync(profile, { recursive: true, force: true }); } catch {} process.exit(code); }, 300);
}
setTimeout(() => done(1, 'E2E GAGAL: waktu habis (120 detik)'), 120000).unref();

async function json(path, method = 'GET') {
  for (let i = 0; i < 60; i++) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}${path}`, { method }); if (r.ok) return r.json(); } catch {}
    await sleep(250);
  }
  throw new Error('DevTools tidak menjawab ' + path);
}

// Koneksi ke browser untuk membuat konteks terpisah: tiap "HP" punya localStorage sendiri,
// sama seperti dua HP sungguhan (token room disimpan per browser).
let browserWs, bId = 0;
const bPending = new Map();
async function browserCmd(method, params = {}) {
  if (!browserWs) {
    const v = await json('/json/version');
    browserWs = new WebSocket(v.webSocketDebuggerUrl);
    await new Promise(r => browserWs.addEventListener('open', r, { once: true }));
    browserWs.addEventListener('message', ev => { const m = JSON.parse(ev.data); if (m.id && bPending.has(m.id)) { bPending.get(m.id)(m); bPending.delete(m.id); } });
  }
  return new Promise(r => { const i = ++bId; bPending.set(i, r); browserWs.send(JSON.stringify({ id: i, method, params })); });
}

async function page(label) {
  const ctx = await browserCmd('Target.createBrowserContext');
  const t = await browserCmd('Target.createTarget', { url: 'about:blank', browserContextId: ctx.result.browserContextId });
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/devtools/page/${t.result.targetId}`);
  await new Promise(r => ws.addEventListener('open', r, { once: true }));
  let id = 0; const pending = new Map(), errors = [];
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  });
  const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await cmd('Runtime.enable');
  await cmd('Page.enable');
  await cmd('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  const p = {
    label, errors,
    async go(url) { await cmd('Page.navigate', { url }); await p.wait('document.readyState === "complete" && !!document.querySelector("#btnCreate")', 'halaman termuat'); },
    async eval(expr) {
      const r = await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.result?.exceptionDetails) throw new Error(`${label}: ${r.result.exceptionDetails.exception?.description || 'eval gagal'}`);
      return r.result?.result?.value;
    },
    async wait(expr, what, ms = 15000) {
      const end = Date.now() + ms;
      while (Date.now() < end) { if (await p.eval(`(() => { try { return !!(${expr}); } catch (e) { return false; } })()`)) return; await sleep(200); }
      throw new Error(`${label}: menunggu ${what}`);
    },
    click: sel => p.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error('tidak ada ${sel}'); el.click(); return true; })()`),
    type: (sel, text) => p.eval(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); el.value = ${JSON.stringify(text)}; el.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`)
  };
  return p;
}

const handCount = 'document.querySelectorAll("#hand .card").length';
const pages = [];
const visible = sel => `!document.querySelector(${JSON.stringify(sel)}).hidden`;

try {
  browser = spawn(EDGE, ['--headless=new', '--disable-gpu', '--no-first-run', `--user-data-dir=${profile}`, '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${PORT}`, 'about:blank'], { stdio: 'ignore' });
  await json('/json/version');
  const A = await page('A'), B = await page('B');
  pages.push(A, B);

  // A membuat room.
  await A.go(BASE + '/');
  await A.type('#nameInput', 'Sari');
  await A.click('#btnCreate');
  await A.wait(`${visible('#lobby')} && /^[A-Z]{4}$/.test(document.querySelector('#lobbyCode').textContent)`, 'lobi dan kode room');
  const code = await A.eval('document.querySelector("#lobbyCode").textContent');

  // B bergabung lewat link.
  await B.go(`${BASE}/?r=${code}`);
  if (await B.eval('document.querySelector("#codeInput").value') !== code) throw new Error('kode dari link tidak terisi');
  await B.type('#nameInput', 'Budi');
  await B.click('#btnJoin');
  await A.wait('document.querySelectorAll("#lobbyPlayers li").length === 2', 'dua pemain di lobi');
  await B.wait(`${visible('#lobby')} && document.querySelector('#btnStartGame').hidden`, 'B melihat lobi tanpa tombol Mulai');

  // A memulai ronde: kedua HP harus memegang 7 kartu.
  await A.click('#btnStartGame');
  for (const P of [A, B]) await P.wait(`${handCount} === 7 && document.querySelector('#lobby').hidden && !document.querySelector('#hand .card.incoming') && !/Membagikan|Menunggu…/.test(document.querySelector('#status').textContent)`, '7 kartu di tangan');
  await sleep(800);

  // Pemain yang sedang giliran memainkan kartu yang menyala atau menekan Ambil.
  const aTurn = await A.eval('document.querySelector("#status").classList.contains("me")');
  const [actor, watcher] = aTurn ? [A, B] : [B, A];
  const actorName = aTurn ? 'Sari' : 'Budi';
  const seatCount = `[...document.querySelectorAll('.seat')].find(s => s.querySelector('.nm').textContent === ${JSON.stringify(actorName)})?.querySelector('.cnt b').textContent`;
  if (await watcher.eval(seatCount) !== '7') throw new Error('kursi lawan tidak menunjukkan 7 kartu');
  const played = await actor.eval('!!document.querySelector("#hand .card.can")');
  if (played) {
    await actor.click('#hand .card.can');
    await sleep(300);
    if (await actor.eval(visible('#colorPick'))) await actor.click('#colorPick [data-c="blue"]');
    if (await actor.eval(visible('#targetPick'))) await actor.click('#targetPick .target');
  } else await actor.click('#btnDraw');
  await watcher.wait(`${seatCount} !== '7'`, 'jumlah kartu lawan berubah setelah aksi');

  // B dimuat ulang lalu masuk lagi: kursi dan kartunya harus sama.
  await sleep(1500);
  const before = await B.eval(handCount);
  await B.go(`${BASE}/?r=${code}`);
  await B.wait('/masih tercatat/.test(document.querySelector("#homeErr").textContent)', 'pesan masuk lagi');
  await B.click('#btnJoin');
  await B.wait(`document.querySelector('#home').hidden && ${handCount} === ${before}`, `kembali dengan ${before} kartu`);
  await A.wait('document.querySelectorAll(".seat").length === 1', 'A tetap melihat satu lawan');

  const errs = [...A.errors.map(e => 'A: ' + e), ...B.errors.map(e => 'B: ' + e)];
  if (errs.length) throw new Error('error di konsol:\n' + errs.join('\n'));
  done(0, `E2E OK (room ${code}, ${played ? 'main kartu' : 'ambil kartu'}, sambung ulang ${before} kartu)`);
} catch (e) {
  // Laporan kondisi kedua halaman supaya penyebab gagal kelihatan.
  let report = '';
  for (const P of pages) {
    try {
      const s = await P.eval(`JSON.stringify({ url: location.href, homeErr: document.querySelector('#homeErr')?.textContent, home: !document.querySelector('#home').hidden, lobby: !document.querySelector('#lobby').hidden, players: document.querySelectorAll('#lobbyPlayers li').length, status: document.querySelector('#status').textContent, hand: ${handCount}, can: document.querySelectorAll('#hand .card.can').length, toasts: [...document.querySelectorAll('.toast')].map(t => t.textContent), overlays: [...document.querySelectorAll('.overlay')].filter(o => !o.hidden).map(o => o.id), conn: document.querySelector('#connChip').hidden ? '' : document.querySelector('#connChip').textContent })`);
      report += `\n  ${P.label}: ${s}${P.errors.length ? '\n    error: ' + P.errors.join(' | ') : ''}`;
    } catch (x) { report += `\n  ${P.label}: (tidak bisa dibaca)`; }
  }
  done(1, 'E2E GAGAL: ' + e.message + report);
}
