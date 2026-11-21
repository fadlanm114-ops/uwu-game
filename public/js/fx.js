// Efek visual (diport dari contoh layar): partikel, banner, kamera, sorotan, kartu terbang, lemparan dramatis.
import { HEX, cardEl } from './cards-ui.js';
import { sfx } from './sound.js';

export const $ = (s, r = document) => r.querySelector(s);
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = a => a[Math.floor(Math.random() * a.length)];
export const sleep = ms => new Promise(r => setTimeout(r, ms * FXS.speed));
export const rectOf = el => el.getBoundingClientRect();
export const center = r => [r.left + r.width / 2, r.top + r.height / 2];

// Ukuran kartu (diatur render.js) dan pengali durasi (dipercepat saat kejadian menumpuk).
export const S = { hw: 64, pw: 86 };
export const FXS = { speed: 1 };
const D = ms => (RM ? Math.min(ms, 160) : ms) * FXS.speed;

const FX = { cv: null, ctx: null, parts: [], on: false, dpr: 1 };
export function fxInit() { FX.cv = $('#fx'); FX.ctx = FX.cv.getContext('2d'); fxResize(); addEventListener('resize', fxResize); }
function fxResize() { if (!FX.cv) return; FX.dpr = Math.min(2, devicePixelRatio || 1); FX.cv.width = innerWidth * FX.dpr; FX.cv.height = innerHeight * FX.dpr; }
function emit(p) { FX.parts.push(p); if (!FX.on) { FX.on = true; requestAnimationFrame(fxLoop); } }
function fxLoop() {
  const { ctx, dpr } = FX;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
  FX.parts = FX.parts.filter(p => p.life > 0);
  for (const p of FX.parts) {
    p.life--; p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy; p.r += p.vr;
    ctx.save(); ctx.globalAlpha = Math.min(1, p.life / p.fade); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.color;
    if (p.glyph) { ctx.font = `700 ${p.s}px Nunito, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.glyph, 0, 0); }
    else if (p.shape === 'c') { ctx.beginPath(); ctx.arc(0, 0, p.s / 2, 0, Math.PI * 2); ctx.fill(); }
    else ctx.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66);
    ctx.restore();
  }
  if (FX.parts.length) requestAnimationFrame(fxLoop); else { FX.on = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
}
export function burst(x, y, { n = 36, colors = Object.values(HEX), speed = 7, g = .18, life = 70, size = 8, glyphs = null, spread = Math.PI * 2, angle = 0 } = {}) {
  if (RM) n = Math.ceil(n / 4);
  for (let i = 0; i < n; i++) {
    const a = angle - spread / 2 + Math.random() * spread, v = speed * (.4 + Math.random() * .8);
    emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, drag: .985, r: Math.random() * 6, vr: rand(-.2, .2), life: life * (.7 + Math.random() * .5), fade: 20, color: pick(colors), s: size * (.6 + Math.random() * .8), shape: Math.random() < .5 ? 'c' : 'r', glyph: glyphs ? pick(glyphs) : null });
  }
}
export function confetti() {
  const n = RM ? 40 : 200, cols = Object.values(HEX).concat(['#FFF8EF']);
  for (let i = 0; i < n; i++) emit({ x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .5, vx: rand(-1.5, 1.5), vy: rand(2, 5), g: .05, drag: .995, r: Math.random() * 6, vr: rand(-.15, .15), life: rand(150, 230), fade: 40, color: pick(cols), s: rand(7, 12), shape: 'r', glyph: null });
}
export function ambient() {
  if (RM) return;
  const cv = $('#amb'), ctx = cv.getContext('2d'); let W = 0, H = 0, dpr = 1;
  const size = () => { const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; };
  size(); addEventListener('resize', size);
  const parts = Array.from({ length: 26 }, () => ({ x: Math.random(), y: Math.random(), r: rand(.6, 1.9), v: rand(.00015, .0005), a: rand(.15, .5), t: Math.random() * 6, c: pick(['255,255,255', '255,170,205', '160,200,255', '255,225,130']) }));
  const loop = () => {
    if (!W) size();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.y -= p.v; p.t += .02; if (p.y < -.02) { p.y = 1.02; p.x = Math.random(); }
      ctx.fillStyle = `rgba(${p.c},${p.a * (.6 + .4 * Math.sin(p.t))})`;
      ctx.beginPath(); ctx.arc(p.x * W + Math.sin(p.t) * 6, p.y * H, p.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
export function shake(power = 6) {
  if (RM) return;
  const k = []; for (let i = 0; i < 9; i++) { const d = power * (1 - i / 9); k.push({ transform: `translate(${rand(-d, d)}px,${rand(-d, d)}px)` }); }
  k.push({ transform: 'translate(0,0)' });
  $('#app').animate(k, { duration: D(420), easing: 'ease-out' });
}
export function camera(keys, dur) { if (!RM) $('#app').animate(keys.map(([o, s]) => ({ offset: o, scale: String(s) })), { duration: D(dur) }); }
export function flash() { if (!RM) $('#flash').animate([{ opacity: 0 }, { opacity: .7, offset: .12 }, { opacity: 0 }], { duration: D(520), easing: 'ease-out' }); }
export function ripple(r, color, scaleTo = 3.2) {
  if (RM) return;
  const d = document.createElement('div'); d.className = 'ripple';
  const [x, y] = center(r); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.borderColor = color;
  $('#fxLayer').appendChild(d);
  d.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .9 }, { transform: `translate(-50%,-50%) scale(${scaleTo})`, opacity: 0 }], { duration: D(700), easing: 'ease-out' }).finished.then(() => d.remove());
}
export function impact(color, big = false) {
  const r = rectOf($('#discard')), [x, y] = center(r);
  ripple(r, color, big ? 4.2 : 2.6);
  burst(x, y, { n: big ? 46 : 14, speed: big ? 8 : 3.4, g: .12, life: big ? 60 : 34, size: big ? 8 : 5, colors: [color, '#FFF8EF'] });
}
export function popText(r, text, cls) {
  const d = document.createElement('div'); d.className = cls; d.textContent = text;
  const [x] = center(r); d.style.left = x + 'px'; d.style.top = (cls === 'bubble' ? r.top : r.top + r.height / 2) + 'px';
  $('#fxLayer').appendChild(d);
  const frames = cls === 'bubble'
    ? [{ transform: 'translate(-50%,-70%) scale(.2)', opacity: 0 }, { transform: 'translate(-50%,-112%) scale(1.15)', opacity: 1, offset: .18 }, { transform: 'translate(-50%,-106%) scale(1)', opacity: 1, offset: .75 }, { transform: 'translate(-50%,-140%) scale(.9)', opacity: 0 }]
    : [{ transform: 'translate(-50%,-50%) rotate(-12deg) scale(2.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1)', opacity: 1, offset: .2 }, { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) rotate(-12deg) scale(1)', opacity: 0 }];
  return d.animate(frames, { duration: D(cls === 'bubble' ? 1400 : 1100), easing: 'ease-out' }).finished.then(() => d.remove());
}
export const heat = t => (t >= 20 ? '#FF4DD8' : t >= 12 ? '#FF4D6D' : t >= 6 ? '#FF9A3D' : '#FFD84D');
// Tulisan besar di tengah layar untuk momen penting.
export function banner(text, color = '#FFD84D', sub = '', big = false) {
  const box = $('#banners'); box.querySelectorAll('.banner').forEach(e => e.remove());
  const wrap = document.createElement('div'); wrap.className = 'banner'; wrap.style.setProperty('--bc', color);
  const b = document.createElement('b'); b.textContent = text;
  const vw = Math.min(innerWidth, 540);
  b.style.fontSize = Math.round(Math.min(big ? 136 : 108, (vw * .9) / (text.length * .62))) + 'px';
  wrap.appendChild(b);
  if (sub) { const s = document.createElement('span'); s.textContent = sub; wrap.appendChild(s); }
  box.appendChild(wrap);
  const frames = RM
    ? [{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .75 }, { opacity: 0 }]
    : [{ transform: 'translateY(-6vh) scale(.2) rotate(-12deg)', opacity: 0 },
       { transform: 'translateY(-6vh) scale(1.2) rotate(4deg)', opacity: 1, offset: .18 },
       { transform: 'translateY(-6vh) scale(1) rotate(-3deg)', opacity: 1, offset: .32 },
       { transform: 'translateY(-6vh) scale(1.03) rotate(-3deg)', opacity: 1, offset: .76 },
       { transform: 'translateY(-10vh) scale(1.4) rotate(-3deg)', opacity: 0 }];
  wrap.animate(frames, { duration: D(big ? 1400 : 1050), easing: 'ease-out' }).finished.then(() => wrap.remove(), () => wrap.remove());
}
// Sorotan: layar gelap kecuali di sekitar satu pemain.
export function spotlight(r, ms = 1300) {
  if (RM) return;
  const [x, y] = center(r), rad = Math.max(r.width, r.height) * .8;
  const s = $('#spot');
  s.style.background = `radial-gradient(circle at ${x}px ${y}px, transparent 0, transparent ${rad}px, rgba(4,1,12,.72) ${rad * 1.9}px)`;
  s.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: D(ms), easing: 'ease-in-out' });
}
export function hitVignette() { if (!RM) $('#vignette').animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: D(900) }); }
let flameTimer = null;
// Api di atas angka tambahan saat totalnya 10 ke atas. `getTotal` membaca total terbaru.
export function flames(on, getTotal) {
  if (on && !flameTimer && !RM) {
    flameTimer = setInterval(() => {
      const el = $('#pending'); if (el.hidden || getTotal() < 10) { flames(false); return; }
      const r = rectOf(el);
      for (let i = 0; i < 3; i++) emit({ x: r.left + r.width * (.15 + Math.random() * .7), y: r.top + 6, vx: rand(-.5, .5), vy: rand(-2.8, -1.2), g: -.02, drag: .97, r: 0, vr: 0, life: rand(22, 38), fade: 18, color: pick(['#FFD84D', '#FF9A3D', '#FF4D6D']), s: rand(5, 11), shape: 'c', glyph: null });
    }, 90);
  } else if (!on && flameTimer) { clearInterval(flameTimer); flameTimer = null; }
}
export function flyCard({ from, to, card = null, flip = false, back = false, dur = 420, fromScale = 1, toScale = 1, spin = 0 }) {
  const w = S.pw, h = S.pw * 1.46;
  const wrap = document.createElement('div'); wrap.className = 'fly';
  wrap.style.width = w + 'px'; wrap.style.height = h + 'px'; wrap.style.setProperty('--cw', w + 'px');
  const [fx, fy] = center(from), [tx, ty] = center(to);
  wrap.style.left = (fx - w / 2) + 'px'; wrap.style.top = (fy - h / 2) + 'px';
  const inner = document.createElement('div'); inner.className = 'flip-inner';
  if (flip) { inner.appendChild(cardEl(card)); inner.appendChild(cardEl(null, true)); }
  else inner.appendChild(back || !card ? cardEl(null, true) : cardEl(card));
  wrap.appendChild(inner); $('#flyLayer').appendChild(wrap);
  const d = D(dur);
  const dx = tx - fx, dy = ty - fy, arc = Math.min(70, Math.hypot(dx, dy) * .22), mid = Math.max(fromScale, toScale) * 1.1;
  const a = wrap.animate([
    { transform: `translate(0,0) scale(${fromScale}) rotate(0deg)` },
    { transform: `translate(${dx * .55}px,${dy * .45 - arc}px) scale(${mid}) rotate(${spin * .6}deg)`, offset: .5 },
    { transform: `translate(${dx}px,${dy}px) scale(${toScale}) rotate(${spin}deg)` }
  ], { duration: d, easing: 'cubic-bezier(.3,.6,.35,1)', fill: 'forwards' });
  if (flip) inner.animate([{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(0deg)' }], { duration: d, easing: 'ease-in-out', fill: 'forwards' });
  return a.finished.then(() => wrap.remove(), () => wrap.remove());
}
// Lemparan dramatis: kartu naik ke tengah, membesar, berputar, lalu menghantam meja.
// level 1 = kartu tambah besar, level 2 = kartu terakhir (zoom out dan gerak lambat).
export async function dramaThrow(fromMe, c, from, level) {
  const big = level === 2;
  // Kartu digambar langsung di ukuran terbesarnya lalu dikecilkan, supaya tetap tajam saat membesar.
  const S0 = fromMe ? S.hw / S.pw : .45, SM = big ? 2.3 : 1.65, endRot = rand(-12, 12);
  const w = S.pw * SM, h = w * 1.46;
  const pile = rectOf($('#discard')), [px, py] = center(pile), [fx, fy] = center(from);
  const cx = innerWidth / 2, cy = Math.min(innerHeight * .42, py - 20);
  const color = HEX[c.color] || '#C9A7FF';
  const wrap = document.createElement('div'); wrap.className = 'fly drama';
  wrap.style.cssText = `width:${w}px;height:${h}px;left:${px - w / 2}px;top:${py - h / 2}px;--cw:${w}px;--gc:${color}`;
  const inner = document.createElement('div'); inner.className = 'flip-inner';
  inner.appendChild(cardEl(c)); inner.appendChild(cardEl(null, true));
  wrap.appendChild(inner); $('#flyLayer').appendChild(wrap);
  const spin1 = big ? 720 : 360, spin2 = big ? 1080 : 360;
  const d1 = D(big ? 700 : 380), d2 = D(big ? 1200 : 320), d3 = D(big ? 280 : 210);
  const T = d1 + d2 + d3 + 520 * FXS.speed;
  const at = ms => Math.min(1, ms / T);
  sfx('lempar');
  if (big) {
    if (!RM) $('#app').animate([[0, 1], [at(d1), .86], [at(d1 + d2), .84], [at(d1 + d2 + d3) + .01, 1.08], [1, 1]].map(([o, s]) => ({ offset: o, scale: String(s) })), { duration: T });
    if (!RM) $('#dim').animate([{ opacity: 0 }, { opacity: .7, offset: at(d1) }, { opacity: .7, offset: at(d1 + d2) }, { opacity: 0, offset: Math.min(1, at(d1 + d2 + d3) + .12) }, { opacity: 0 }], { duration: T });
  } else if (!RM) {
    $('#app').animate([[0, 1], [at(d1), 1.04], [at(d1 + d2), 1.05], [at(d1 + d2 + d3) + .01, .97], [1, 1]].map(([o, s]) => ({ offset: o, scale: String(s) })), { duration: T });
  }
  const P0 = `translate(${fx - px}px,${fy - py}px) scale(${S0 / SM}) rotate(0deg)`;
  const P1 = `translate(${cx - px}px,${cy - py}px) scale(1) rotate(${spin1}deg)`;
  const P2 = `translate(${cx - px}px,${cy - py - (big ? 18 : 8)}px) scale(1.08) rotate(${spin1 + spin2}deg)`;
  const P3 = `translate(0,0) scale(${1 / SM}) rotate(${spin1 + spin2 + endRot}deg)`;
  inner.animate([{ transform: `rotateY(${fromMe ? 0 : 180}deg)` }, { transform: 'rotateY(0deg)' }], { duration: d1, fill: 'forwards' });
  await wrap.animate([{ transform: P0 }, { transform: P1 }], { duration: d1, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'forwards' }).finished.catch(() => {});
  const sparkle = setInterval(() => { const [x, y] = center(wrap.getBoundingClientRect()); burst(x, y, { n: big ? 7 : 3, speed: big ? 5 : 3, g: 0, life: 30, size: 6, colors: [color, '#FFF8EF', '#FFD84D'] }); }, 70);
  inner.animate([{ transform: 'rotateY(0deg)' }, { transform: `rotateY(${big ? 1080 : 360}deg)` }], { duration: d2, easing: 'ease-in-out', fill: 'forwards' });
  await wrap.animate([{ transform: P1 }, { transform: P2 }], { duration: d2, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).finished.catch(() => {});
  clearInterval(sparkle);
  await wrap.animate([{ transform: P2 }, { transform: P3 }], { duration: d3, easing: 'cubic-bezier(.7,0,.9,.4)', fill: 'forwards' }).finished.catch(() => {});
  wrap.remove();
  sfx('hantam'); flash(); shake(big ? 18 : 11); impact(color, true);
  return endRot;
}
