// Pemutar kejadian: setiap kejadian dari server jadi animasi berurutan, lalu app menggambar view akhir.
import { $, RM, S, sleep, rand, rectOf, center, flyCard, dramaThrow, banner, burst, confetti, shake, flash, spotlight, hitVignette, impact, popText, heat } from './fx.js';
import { HEX, isWild, DRAW_VALUE_UI } from './cards-ui.js';
import { sfx, vibrate } from './sound.js';
import {
  UI, avaRect, nameOf, addToPile, clearPile, clearHand, setColorVisual, setPending, setStatus, toast,
  stampSeat, setSeatFlag, renderHand, renderGame, renderTod
} from './render.js';

const SOUND_BY_KIND = { skip: 'lewati', skipAll: 'lewati-semua', rev: 'balik', discard: 'buang-semua' };
const playSound = c => sfx(DRAW_VALUE_UI[c.kind] ? `tambah-${DRAW_VALUE_UI[c.kind]}` : SOUND_BY_KIND[c.kind] || 'main-kartu');
const pileRect = () => rectOf($('#discard'));
const drawRect = () => rectOf($('#drawPile'));

// Mengembalikan { myTurn } supaya app bisa memberi efek "giliranmu" setelah view digambar.
export async function playEvents(events, prev, next) {
  const me = next.you;
  const who = id => nameOf(next, id) !== '?' ? nameOf(next, id) : prev ? nameOf(prev, id) : '?';
  const swappedMine = events.some(e => (e.type === 'swapped' && (e.a === me || e.b === me)) || e.type === 'passed');
  // Kartu baru di tanganku (dari ambil) disembunyikan dulu, lalu "terbang" masuk satu per satu.
  const prevHand = new Set((prev?.game?.hand || []).map(c => c.id));
  const incoming = !swappedMine && next.game && prev?.game ? next.game.hand.filter(c => !prevHand.has(c.id)) : [];
  let handPlaced = false;
  const placeHand = () => { if (handPlaced || !next.game) return; for (const c of incoming) UI.hidden.add(c.id); renderHand(next); handPlaced = true; };
  let myTurn = false;

  for (const e of events) {
    switch (e.type) {
      case 'dealt': await animDeal(next); break;
      case 'played': await animPlayed(e, me, who); break;
      case 'discardAll': await animDiscardAll(e, me, who); break;
      case 'skipped':
        stampSeat(e.who, 'LEWAT');
        banner('LEWAT!', '#5FA8FF', `${who(e.who)} dilewati`);
        await sleep(450); break;
      case 'skippedAll':
        for (const p of next.game.players) if (p.id !== e.by && !p.out) stampSeat(p.id, 'LEWAT');
        banner('LEWAT SEMUA!', '#5FA8FF', `${who(e.by)} main lagi`);
        await sleep(450); break;
      case 'reversed':
        sfx('balik');
        $('#app').classList.toggle('ccw', e.dir === -1);
        banner('BALIK!', '#3FE0A0', e.dir === 1 ? 'searah jarum jam' : 'berlawanan arah');
        if (!RM) $('#ringWrap').animate([{ transform: 'rotate(0) scale(1)' }, { transform: `rotate(${e.dir * 270}deg) scale(1.12)`, offset: .5 }, { transform: `rotate(${e.dir * 540}deg) scale(1)` }], { duration: 800, easing: 'cubic-bezier(.2,.8,.2,1)' });
        await sleep(350); break;
      case 'stacked': {
        setPending({ total: e.total, last: e.last }, true);
        const [px, py] = center(rectOf($('#pending')));
        burst(px, py, { n: e.total >= 10 ? 50 : 18, speed: e.total >= 10 ? 9 : 5, colors: [heat(e.total), '#FFF8EF', '#FFD84D'] });
        banner(`+${e.total}!`, heat(e.total), `${who(e.victim)} kena`, e.total >= 10);
        if (e.victim === me) { hitVignette(); vibrate([60, 40, 60]); } else setSeatFlag(e.victim, 'hit', true);
        await sleep(550); break;
      }
      case 'penalty':
        setPending(null);
        if (e.auto && e.who === me) { setStatus(`Nggak punya kartu tambah. Otomatis terima +${e.count}…`, true); await sleep(1000); }
        sfx('terima-tambahan');
        toast(`${who(e.who)} terima +${e.count}`, 'bad');
        if (e.count >= 10) { shake(10); spotlight(avaRect(e.who), 1400); }
        if (e.who !== me) setSeatFlag(e.who, 'hit', true);
        break;
      case 'drew':
        if (e.who === me) placeHand();
        await animDraw(e, me);
        break;
      case 'swapped': await animSwap(e, me, who); break;
      case 'passed': await animPass(next); break;
      case 'uwu': animUwu(e, me, who); await sleep(500); break;
      case 'caught':
        sfx('tangkap'); popText(avaRect(e.target), 'KETANGKEP!', 'stamp'); shake(8);
        banner('KETANGKEP!', '#FF4D6D', `${who(e.by)} nangkep ${e.target === me ? 'kamu' : who(e.target)} · +${next.settings.uwuPenalty}`);
        if (e.target === me) vibrate([80, 40, 80]);
        await sleep(500); break;
      case 'eliminated': animEliminated(e, me, who); await sleep(800); break;
      case 'reshuffled':
        sfx('kocok'); toast('Tumpukan dikocok ulang');
        if (!RM) await $('#drawPile').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg) scale(1.06)' }, { transform: 'rotate(9deg) scale(1.06)' }, { transform: 'rotate(0)' }], { duration: 420 }).finished.catch(() => {});
        break;
      case 'won': await animWon(e, me, who); break;
      case 'turn': if (e.who === me) myTurn = true; break;
      case 'joined': if (e.who !== me) { sfx('masuk-room'); toast(`${who(e.who)} masuk room`); } break;
      case 'left': toast(`${who(e.who)} keluar room`); break;
      case 'kicked': toast(`${who(e.who)} dikeluarkan host`); break;
      case 'todPicked':
        $('#tod').querySelectorAll('.tod-btn').forEach(b => b.classList.toggle('lit', b.dataset.t === e.choice));
        banner(e.choice === 'truth' ? 'TRUTH!' : 'DARE!', e.choice === 'truth' ? '#5FA8FF' : '#FF6FA8');
        await sleep(550); break;
      case 'todCard': await animTodCard(next); break;
    }
  }
  // Wajah kesakitan kembali normal setelah semua kejadian selesai.
  document.querySelectorAll('.seat.hit').forEach(s => s.classList.remove('hit'));
  return { myTurn };
}

async function animDeal(next) {
  clearPile(); clearHand();
  UI.hidden = new Set(next.game.hand.map(c => c.id));
  renderGame({ ...next, game: { ...next.game, top: null } });
  setStatus('Membagikan kartu…');
  sfx('mulai');
  const order = next.game.players.map(p => p.id);
  for (let r = 0; r < 7; r++) {
    for (const id of order) {
      if (id === next.you) {
        const c = next.game.hand[r]; const el = c && UI.handMap.get(c.id);
        if (el) flyCard({ from: drawRect(), to: rectOf(el), card: c, flip: true, dur: 440, fromScale: 1, toScale: S.hw / S.pw })
          .then(() => { UI.hidden.delete(c.id); el.classList.remove('incoming'); });
      } else flyCard({ from: drawRect(), to: avaRect(id), back: true, dur: 380, fromScale: 1, toScale: .4 });
      sfx('bagi-kartu');
      await sleep(RM ? 10 : 55);
    }
  }
  await sleep(560);
  UI.hidden.clear();
  for (const el of UI.handMap.values()) el.classList.remove('incoming');
  const top = next.game.top, rot = rand(-10, 10);
  await flyCard({ from: drawRect(), to: pileRect(), card: top, flip: true, dur: 480, spin: rot });
  addToPile(top, false, rot); sfx('main-kartu'); setColorVisual(top.color, true); impact(HEX[top.color]);
}

async function animPlayed(e, me, who) {
  const fromMe = e.by === me;
  let from;
  if (fromMe) {
    const el = UI.handMap.get(e.card.id);
    from = el ? rectOf(el) : avaRect(me);
    if (el) { el.remove(); UI.handMap.delete(e.card.id); }
  } else from = avaRect(e.by);
  let rot;
  if (e.drama) {
    if (e.drama === 2) setStatus(fromMe ? 'Kartu terakhir!' : `Kartu terakhir ${who(e.by)}!`, fromMe);
    rot = await dramaThrow(fromMe, e.card, from, e.drama);
  } else {
    rot = rand(-14, 14);
    await flyCard({ from, to: pileRect(), card: e.card, flip: !fromMe, dur: fromMe ? 340 : 460, fromScale: fromMe ? S.hw / S.pw : .45, toScale: 1, spin: rot });
  }
  addToPile(e.card, false, rot);
  vibrate(e.drama ? [30, 30, 60] : 10);
  playSound(e.card);
  if (!e.drama) impact(HEX[e.color] || '#C9A7FF', !!DRAW_VALUE_UI[e.card.kind]);
  if (!fromMe) {
    setSeatFlag(e.by, 'hit', false); setSeatFlag(e.by, 'happy', true);
    setTimeout(() => setSeatFlag(e.by, 'happy', false), 1100);
  }
  setColorVisual(e.color, true);
  if (isWild(e.card.kind)) sfx('ganti-warna');
}

async function animDiscardAll(e, me, who) {
  const fromMe = e.by === me, to = pileRect();
  const jobs = e.cards.map((c, i) => sleep(i * 80).then(() => {
    let from = avaRect(e.by);
    if (fromMe) { const el = UI.handMap.get(c.id); if (el) { from = rectOf(el); el.remove(); UI.handMap.delete(c.id); } }
    return flyCard({ from, to, card: c, flip: !fromMe, dur: 380, fromScale: fromMe ? S.hw / S.pw : .45, toScale: .96, spin: rand(-22, 22) })
      .then(() => { addToPile(c, true); sfx('bagi-kartu'); });
  }));
  await Promise.all(jobs);
  banner('BUANG SEMUA!', HEX[e.cards[0]?.color] || '#FFD84D', `${who(e.by)} buang ${e.cards.length + 1} kartu`);
  shake(6);
}

async function animDraw(e, me) {
  const n = e.count, gap = n > 8 ? 70 : 120, flights = [];
  if (e.who === me) {
    const hiddenIds = [...UI.hidden];
    for (let i = 0; i < n; i++) {
      const id = hiddenIds[i], el = id && UI.handMap.get(id);
      sfx('ambil-kartu');
      if (el) {
        const c = UI.view?.game?.hand.find(x => x.id === id) || null;
        flights.push(flyCard({ from: drawRect(), to: rectOf(el), card: c, flip: !!c, back: !c, dur: 340, fromScale: 1, toScale: S.hw / S.pw })
          .then(() => { UI.hidden.delete(id); el.classList.remove('incoming'); }));
      }
      await sleep(gap);
    }
  } else {
    for (let i = 0; i < n; i++) {
      sfx('ambil-kartu');
      flights.push(flyCard({ from: drawRect(), to: avaRect(e.who), back: true, dur: 340, fromScale: 1, toScale: .4 }));
      await sleep(gap);
    }
  }
  await Promise.all(flights);
}

async function animSwap(e, me, who) {
  banner('TUKAR!', '#FFD84D', `${who(e.a)} ⇄ ${e.b === me ? 'kamu' : who(e.b)}`); sfx('tukar-7');
  const ra = avaRect(e.a), rb = avaRect(e.b), jobs = [];
  for (let i = 0; i < 5; i++) jobs.push(sleep(i * 60).then(() => Promise.all([
    flyCard({ from: ra, to: rb, back: true, dur: 560, fromScale: .45, toScale: .45, spin: rand(-40, 40) }),
    flyCard({ from: rb, to: ra, back: true, dur: 560, fromScale: .45, toScale: .45, spin: rand(-40, 40) })])));
  await Promise.all(jobs);
  if (e.a === me || e.b === me) clearHand();
}

async function animPass(next) {
  banner('OPER!', '#FFD84D', 'semua kartu pindah tangan'); sfx('oper-0');
  const act = next.game.players.filter(p => !p.out).map(p => p.id), jobs = [];
  const step = next.game.dir;
  act.forEach((id, i) => {
    const to = act[(i + step + act.length) % act.length];
    for (let k = 0; k < 3; k++) jobs.push(sleep(k * 70).then(() => flyCard({ from: avaRect(id), to: avaRect(to), back: true, dur: 600, fromScale: .45, toScale: .45, spin: rand(-30, 30) })));
  });
  await Promise.all(jobs);
  clearHand();
}

function animUwu(e, me, who) {
  sfx('uwu'); vibrate(20);
  const r = e.who === me ? rectOf($('#btnUwu')) : avaRect(e.who);
  spotlight(avaRect(e.who), 1300);
  banner('UWU!', '#FF7FB2', e.who === me ? 'kamu tinggal 1' : `${who(e.who)} tinggal 1`);
  popText(r, 'UWU!', 'bubble');
  const [x, y] = center(r);
  burst(x, y, { n: 30, speed: 6, g: -.02, colors: ['#FF3E8A', '#FF8DB9', '#FFF8EF'], glyphs: ['♥'], size: 18, life: 60 });
}

function animEliminated(e, me, who) {
  sfx('gugur'); shake(14); vibrate([100, 50, 100]); flash();
  const [x, y] = center(avaRect(e.who));
  burst(x, y, { n: 90, speed: 10, colors: ['#A48FC9', '#5E2F98', '#FF4D6D', '#FFF8EF'], size: 10 });
  banner('GUGUR!', '#FF4D6D', `${who(e.who)} · ${e.count} kartu`, true);
  if (!RM) $('#app').animate([{ filter: 'none' }, { filter: 'grayscale(.85) brightness(.75)', offset: .2 }, { filter: 'grayscale(.85) brightness(.75)', offset: .6 }, { filter: 'none' }], { duration: 1200 });
  if (e.who === me) clearHand();
}

async function animWon(e, me, who) {
  if (e.who === me) {
    sfx('menang'); confetti(); vibrate([40, 60, 40, 60, 120]);
    banner('MENANG!', '#FFD84D', 'kartumu habis duluan', true);
  } else {
    sfx('kalah'); setSeatFlag(e.who, 'winner', true);
    const [x, y] = center(avaRect(e.who)); burst(x, y, { n: 50, speed: 7, colors: ['#FFC21A', '#FFF8EF'] });
    banner('MENANG!', '#FFD84D', who(e.who), true);
  }
  await sleep(1300);
}

async function animTodCard(next) {
  const ov = $('#tod');
  $('#end').hidden = true;
  ov.hidden = false;
  renderTod(next);
  const card = ov.querySelector('.tod-card'), inner = card.querySelector('.tod-inner');
  ov.querySelector('.tod-actions').hidden = true;
  sfx('tod-putar');
  if (!RM) await inner.animate([{ transform: 'rotateY(180deg) scale(.55)' }, { transform: 'rotateY(900deg) scale(1.06)', offset: .8 }, { transform: 'rotateY(1080deg) scale(1)' }], { duration: 1300, easing: 'cubic-bezier(.3,.7,.3,1)' }).finished.catch(() => {});
  sfx('tod-buka');
  const [x, y] = center(rectOf(card));
  burst(x, y, { n: 44, speed: 7, colors: next.tod?.type === 'truth' ? ['#2D7DFF', '#86B9FF', '#FFF8EF'] : ['#FF3E8A', '#FF8DB9', '#FFF8EF'] });
}
