// Durable Object satu room. Hanya urusan Cloudflare: soket, penyimpanan, dan siaran.
// Semua aturan ada di RoomCore dan mesin game.
import { DurableObject } from 'cloudflare:workers';
import { RoomCore, RoomError } from './room-core.js';
import { GameError } from './game/engine.js';
import { makeRng } from './rng.js';

const IDLE_MS = 12 * 60 * 60 * 1000; // room dihapus 12 jam setelah aktivitas terakhir

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rng = makeRng();
    this.core = null;
    // Saat bangun dari hibernasi, state room dimuat ulang dari penyimpanan.
    ctx.blockConcurrencyWhile(async () => {
      const data = await ctx.storage.get('room');
      if (data) this.core = RoomCore.from(data, this.rng);
    });
    // Ping dari HP dijawab tanpa membangunkan Durable Object.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(request) {
    const code = new URL(request.url).searchParams.get('room').toUpperCase();
    if (!this.core) this.core = RoomCore.create(code, this.rng);
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code });
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws, raw) {
    let msg;
    try { msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw)); } catch { return; }
    const att = ws.deserializeAttachment() || {};
    if (!this.core) this.core = RoomCore.create(att.code, this.rng);
    try {
      let events;
      if (msg.t === 'hello') {
        const r = this.core.join({ token: msg.token, name: msg.name, create: !!msg.create });
        // Pemain yang sama membuka tab atau HP lain: soket lamanya ditutup.
        for (const other of this.ctx.getWebSockets()) {
          if (other !== ws && other.deserializeAttachment()?.playerId === r.playerId) {
            other.serializeAttachment({ code: att.code });
            try { other.close(4000, 'Dibuka di tempat lain'); } catch {}
          }
        }
        ws.serializeAttachment({ code: att.code, playerId: r.playerId });
        this.send(ws, { t: 'welcome', playerId: r.playerId });
        events = r.events;
      } else {
        if (!att.playerId) { this.send(ws, { t: 'error', code: 'BAD_TOKEN', message: 'Sambungan belum dikenal. Muat ulang halaman.' }); return; }
        events = this.core.handle(att.playerId, msg);
      }
      await this.save();
      this.broadcast(events);
      this.dropRemoved(events);
    } catch (e) {
      if (e instanceof RoomError || e instanceof GameError) this.send(ws, { t: 'error', code: e.code, message: e.message });
      else {
        console.error(e);
        this.send(ws, { t: 'error', code: 'SERVER', message: 'Ada yang error di server. Coba lagi.' });
      }
    }
  }

  async webSocketClose(ws) { await this.disconnected(ws); }
  async webSocketError(ws) { await this.disconnected(ws); }

  async disconnected(ws) {
    const pid = ws.deserializeAttachment()?.playerId;
    if (!pid || !this.core || !this.core.player(pid)) return;
    if (this.ctx.getWebSockets().some(o => o !== ws && o.deserializeAttachment()?.playerId === pid)) return;
    this.core.setOnline(pid, false);
    await this.save();
    this.broadcast([]);
  }

  async alarm() {
    for (const ws of this.ctx.getWebSockets()) { try { ws.close(4002, 'Room ditutup'); } catch {} }
    await this.ctx.storage.deleteAll();
    this.core = null;
  }

  async save() {
    await this.ctx.storage.put('room', this.core.toJSON());
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
  }

  broadcast(events) {
    for (const ws of this.ctx.getWebSockets()) {
      const pid = ws.deserializeAttachment()?.playerId;
      if (pid && this.core.player(pid)) this.send(ws, { t: 'state', view: this.core.view(pid), events });
    }
  }

  // Pemain yang keluar atau dikeluarkan diberi tahu lalu soketnya ditutup.
  dropRemoved(events) {
    for (const e of events) {
      if (e.type !== 'left' && e.type !== 'kicked') continue;
      for (const ws of this.ctx.getWebSockets()) {
        if (ws.deserializeAttachment()?.playerId !== e.who) continue;
        this.send(ws, { t: 'removed', reason: e.type });
        ws.serializeAttachment({});
        try { ws.close(4001, e.type); } catch {}
      }
    }
  }

  send(ws, obj) { try { ws.send(JSON.stringify(obj)); } catch {} }
}
