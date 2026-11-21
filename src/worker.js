// Pintu masuk Worker: /ws?room=KODE diteruskan ke Durable Object room itu, lainnya file statis.
export { Room } from './room.js';

const ROOM_CODE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ]{4}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/ws') {
      const code = (url.searchParams.get('room') || '').toUpperCase();
      if (!ROOM_CODE.test(code)) return new Response('Kode room tidak valid', { status: 400 });
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Butuh WebSocket', { status: 426 });
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
    }
    return env.ASSETS.fetch(request);
  }
};
