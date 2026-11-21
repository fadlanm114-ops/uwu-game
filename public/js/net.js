// Koneksi WebSocket ke room: sambung ulang otomatis, ping, dan token rahasia per room.
const memory = new Map();
const BACKOFF = [500, 1000, 2000, 5000];

function newToken() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
}

// Token disimpan di localStorage per kode room; kalau diblokir (mode privat) cukup di memori.
export function tokenFor(code) {
  const key = 'uwu-token-' + code;
  try {
    let t = localStorage.getItem(key);
    if (!t) { t = newToken(); localStorage.setItem(key, t); }
    return t;
  } catch (e) {
    if (!memory.has(key)) memory.set(key, newToken());
    return memory.get(key);
  }
}
export function hasToken(code) {
  try { return !!localStorage.getItem('uwu-token-' + code); } catch (e) { return memory.has('uwu-token-' + code); }
}
export function forgetToken(code) {
  try { localStorage.removeItem('uwu-token-' + code); } catch (e) {}
  memory.delete('uwu-token-' + code);
}

// handlers: onWelcome(playerId), onState(view, events), onError(code, message), onRemoved(reason), onStatus(status)
export function connect(code, { name, create }, handlers) {
  const token = tokenFor(code);
  let ws = null, stopped = false, tries = 0, pingTimer = null, retryTimer = null, firstHello = true;

  function open() {
    if (stopped) return;
    clearTimeout(retryTimer);
    handlers.onStatus?.('connecting');
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}/ws?room=${code}`);
    ws.onopen = () => {
      tries = 0;
      ws.send(JSON.stringify({ t: 'hello', token, name, create: create && firstHello }));
      firstHello = false;
      clearInterval(pingTimer);
      pingTimer = setInterval(() => { try { ws.send('ping'); } catch (e) {} }, 25000);
    };
    ws.onmessage = ev => {
      if (ev.data === 'pong') return;
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg.t === 'welcome') { handlers.onStatus?.('online'); handlers.onWelcome?.(msg.playerId); }
      else if (msg.t === 'state') handlers.onState?.(msg.view, msg.events || []);
      else if (msg.t === 'error') handlers.onError?.(msg.code, msg.message);
      else if (msg.t === 'removed') { stopped = true; handlers.onRemoved?.(msg.reason); }
    };
    ws.onclose = ev => {
      clearInterval(pingTimer);
      if (stopped) return;
      // 4000: kursi ini dibuka di tab atau HP lain; jangan berebut.
      if (ev.code === 4000) { stopped = true; handlers.onRemoved?.('elsewhere'); return; }
      handlers.onStatus?.('offline');
      retryTimer = setTimeout(open, BACKOFF[Math.min(tries++, BACKOFF.length - 1)]);
    };
  }

  const onVisible = () => {
    if (document.visibilityState === 'visible' && !stopped && (!ws || ws.readyState === WebSocket.CLOSED)) { tries = 0; open(); }
  };
  document.addEventListener('visibilitychange', onVisible);
  open();

  return {
    send(msg) {
      if (ws && ws.readyState === WebSocket.OPEN) { ws.send(JSON.stringify(msg)); return true; }
      return false;
    },
    close() {
      stopped = true;
      clearInterval(pingTimer); clearTimeout(retryTimer);
      document.removeEventListener('visibilitychange', onVisible);
      try { ws && ws.close(1000); } catch (e) {}
    }
  };
}
