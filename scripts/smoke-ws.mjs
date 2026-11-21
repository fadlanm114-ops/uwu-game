// Smoke test server: dua klien WebSocket sungguhan ke `wrangler dev`.
// Jalankan `npx wrangler dev` dulu, lalu `npm run smoke`. Mencetak SMOKE OK kalau lolos.
const WS_BASE = process.env.WS_BASE || 'ws://127.0.0.1:8787';
const HTTP_BASE = WS_BASE.replace(/^ws/, 'http');
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const code = Array.from({ length: 4 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
const rand = () => Math.random().toString(36).slice(2);

function fail(msg) { console.error('SMOKE GAGAL:', msg); process.exit(1); }
setTimeout(() => fail('waktu habis (20 detik)'), 20000).unref();

function client(label) {
  const ws = new WebSocket(`${WS_BASE}/ws?room=${code}`);
  const inbox = [];
  const waiters = [];
  let closed = false;
  ws.addEventListener('message', ev => {
    const msg = JSON.parse(ev.data);
    inbox.push(msg);
    for (const w of [...waiters]) if (w.pred(msg)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg); }
  });
  ws.addEventListener('close', () => { closed = true; for (const w of [...waiters]) if (w.onClose) w.resolve(null); });
  const open = new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', () => rej(new Error(label + ' tidak bisa tersambung')), { once: true }); });
  return {
    ws, inbox, open,
    get closed() { return closed; },
    send: m => ws.send(JSON.stringify(m)),
    next(pred, what, ms = 5000) {
      const hit = inbox.find(pred);
      if (hit) { inbox.splice(inbox.indexOf(hit), 1); return Promise.resolve(hit); }
      return new Promise((resolve, reject) => {
        const w = { pred, resolve };
        waiters.push(w);
        setTimeout(() => reject(new Error(`${label}: tidak menerima ${what}`)), ms);
      });
    },
    waitClose(ms = 4000) {
      if (closed) return Promise.resolve();
      return new Promise((resolve, reject) => {
        ws.addEventListener('close', resolve, { once: true });
        setTimeout(() => reject(new Error(`${label}: soket lama tidak ditutup`)), ms);
      });
    }
  };
}

const isState = pred => m => m.t === 'state' && pred(m.view);

try {
  const tokA = 'a-' + rand(), tokB = 'b-' + rand();
  const A = client('A'); await A.open;
  A.send({ t: 'hello', token: tokA, name: 'Sari', create: true });
  const wa = await A.next(m => m.t === 'welcome', 'welcome');
  await A.next(isState(v => v.phase === 'lobby' && v.players.length === 1), 'state lobi');

  const B = client('B'); await B.open;
  B.send({ t: 'hello', token: tokB, name: 'Budi' });
  const wb = await B.next(m => m.t === 'welcome', 'welcome');
  await A.next(isState(v => v.players.length === 2), 'pemain kedua');

  A.send({ t: 'start' });
  const sa = await A.next(isState(v => v.phase === 'playing'), 'mulai ronde');
  const sb = await B.next(isState(v => v.phase === 'playing'), 'mulai ronde');
  if (sa.view.game.hand.length !== 7 || sb.view.game.hand.length !== 7) fail('tangan bukan 7 kartu');
  const bJson = JSON.stringify(sb.view);
  for (const c of sa.view.game.hand) if (bJson.includes(`"${c.id}"`)) fail('kartu A bocor ke B');
  if (sa.view.you !== wa.playerId || sb.view.you !== wb.playerId) fail('id pemain tidak cocok');

  // Token B dari tab lain: soket lama B harus ditutup dan kursinya tetap satu.
  const B2 = client('B2'); await B2.open;
  B2.send({ t: 'hello', token: tokB, name: 'Budi' });
  const wb2 = await B2.next(m => m.t === 'welcome', 'welcome');
  if (wb2.playerId !== wb.playerId) fail('token sama dapat kursi berbeda');
  await B.waitClose();
  const s2 = await B2.next(isState(v => v.phase === 'playing'), 'state setelah sambung ulang');
  if (s2.view.players.length !== 2) fail('jumlah pemain berubah setelah sambung ulang');
  if (s2.view.game.hand.length !== 7) fail('kartu hilang setelah sambung ulang');

  // Pesan aksi yang tidak sah dibalas error, bukan diam.
  const notTurn = sa.view.game.turnId === wa.playerId ? B2 : A;
  notTurn.send({ t: 'draw' });
  const err = await notTurn.next(m => m.t === 'error', 'error');
  if (err.code !== 'NOT_YOUR_TURN') fail('kode error ' + err.code);

  const bad = await fetch(`${HTTP_BASE}/ws?room=XX`);
  if (bad.status !== 400) fail('kode room tidak valid dapat status ' + bad.status);

  A.ws.close(); B2.ws.close();
  console.log('SMOKE OK');
  process.exit(0);
} catch (e) {
  fail(e.message);
}
