/* Kula i hålet — klassisk kul-lek. Barn 4–7 år.
   Barnet drar kulan mot hålet och släpper: svepets längd blir kulans rull-längd
   (stoppsträcka = fart / friktion, och farten sätts ur sveplängden), riktningen
   blir rullriktningen. Kulan stannar där den stannar — inget kan förloras — och
   barnet skjuter igen. Rösten räknar kulorna som ligger i hålet. När alla är i
   tänds en stjärna; efter fyra rundor blir det fest.
   Byggt för pekskärm (iPad), svensk röst, ingen förlust. Redskapet lånat från
   sjustenar (samma skjuta-och-släpp-handgrepp), banan från kulan i backen. */
'use strict';

/* Skolappar's snippet (kotten.js from skolappar.org): rounds for a teacher's class mode.
   A round is one of the four rounds; its result is the share of its marbles that went in
   at the first shot. The free shooting at the party sends nothing. */
const report = (name, value) => window.skolappar?.event(name, value);
let forstaSkottet = 0;

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let W = 0, H = 0, LAY = {};

const COL = {
  ink: '#3f3126', dim: '#6f6455',
  cream: '#fff8ec',
  dirt1: '#cbb78f', dirt2: '#b6a078', dirt3: '#8f7c58',
  grass1: '#8ab56a', grass2: '#5f8a49', grass3: '#4b7338',
  stoneA: '#c9c2b4', stoneC: '#948c7c',
  star: '#ffcf4a', starEdge: '#d99a1f',
  play: '#7fc47c', hole: '#4a3d2c'
};
const KULFARG = ['#5aa9dd', '#7fc47c', '#f2a04a', '#e08ba8', '#9d7fe0'];
const ORD = ['Ett!', 'Två!', 'Tre!', 'Fyra!', 'Fem!', 'Sex!'];

const RUNDOR = 4;                       // fyra rundor, sedan fest
const CFG = [
  { n: 3, dist: 0.32, grad: -14, stenar: 0 },
  { n: 4, dist: 0.46, grad: -24, stenar: 0 },
  { n: 4, dist: 0.58, grad: 6,   stenar: 1 },
  { n: 5, dist: 0.70, grad: -30, stenar: 2 }
];
const FEST = { n: 6, dist: 0.56, grad: -20, stenar: 1 };
const KD = 4.0;                         // friktion: stoppsträcka = fart / KD
const SLUTFART = 26;                    // under detta stannar kulan
const HOPPFART = 900;                   // fortare än så rullar kulan över hålet
const NARA = 1.7;                       // så nära hålet (gånger radien) att kulan rullar i ändå
const MINSVEP = 12;
const VANTAT = 12;                      // så länge utan kast innan hjälplinjen tänds

const G = {
  mode: 'intro',                        // intro | spel | fest
  fas: 'klar',                          // klar | rull | inne
  runda: 0, stars: 0, cfg: CFG[0],
  kula: { x: 0, y: 0, vx: 0, vy: 0, r: 12, nx: 0, ny: 0, farg: 0 },
  inne: [],                             // kulor som ligger i hålet: {n: index}
  antal: CFG[0].n, inneh: 0,            // kulor i rundan / i hålet
  vantar: [],                           // kulor som väntar vid handen och ritas i en hög
  drag: null, miss: 0, hint: false, hoppade: false, kulaDold: false,
  msg: '', msgT: 0, vanta: 0,
  pop: [], confetti: [], t: 0, queue: [], inneT: 0
};

/* ---------- ljud ---------- */
let audioCtx = null;
function unlockAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function tone(f, dur, vol, type, slide, delay) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + (delay || 0);
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(50, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.14, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) {}
}
function say(text, nu) {
  if (window.__rost && window.__rost(text, !!nu)) return;
}
function pling() { tone(880, 0.14, 0.13, 'sine', 1240); tone(1320, 0.18, 0.09, 'sine', 1600, 0.07); }
function knuff() { tone(300, 0.14, 0.10, 'triangle', 190); }
function lyft() { tone(340, 0.08, 0.05, 'sine', 480); }
function klick() { tone(560, 0.07, 0.10, 'square', 320); }
function rullLjud() { tone(150, 0.16, 0.045, 'triangle', 120); }
function studs() { tone(520, 0.06, 0.06, 'square', 380); }
function hopp() { tone(660, 0.07, 0.05, 'sine', 900); }
function festLjud() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 0.10, 'sine', f * 1.01, i * 0.11)); }

/* ---------- layout ---------- */
function layout() {
  W = Math.max(300, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';

  const land = W > H;
  const topPad = land ? Math.max(60, H * 0.125) : Math.max(88, H * 0.115);
  const botPad = Math.max(14, H * 0.03);
  const pad = Math.max(10, Math.min(W, H) * 0.024);

  const field = { x0: pad, y0: topPad, x1: W - pad, y1: H - botPad };
  field.w = field.x1 - field.x0;
  field.h = field.y1 - field.y0;

  const ballR = Math.max(10, Math.min(22, Math.min(W, H) * 0.028));
  const hand = { x: field.x0 + ballR * 2.6, y: field.y1 - ballR * 2.6 };
  const holeR = Math.max(26, Math.min(56, Math.min(W, H) * 0.066));
  const maxD = Math.hypot(field.x1 * 0.94 - hand.x, field.y0 + holeR - hand.y);

  LAY = {
    land: land, topPad: topPad, botPad: botPad, pad: pad,
    field: field, hand: hand, ballR: ballR, holeR: holeR, maxD: maxD,
    kWidth: Math.max(58, Math.min(W, H) * 0.145)
  };
  LAY.kx = Math.max(LAY.kWidth * 0.58, field.x0 + LAY.kWidth * 0.30);
  LAY.ky = field.y1 - 2;
  LAY.speaker = { r: Math.max(24, Math.min(W, H) * 0.043), x: 0, y: topPad * 0.45 };
  LAY.speaker.x = 88 + LAY.speaker.r + 6;
  LAY.stars = { x: W - 16, y: topPad * 0.45, r: Math.max(8, Math.min(14, Math.min(W, H) * 0.019)) };
  const r = Math.max(34, Math.min(W, H) * 0.072);
  LAY.btn = { x: W * 0.5, y: H - botPad - r - 14, r: r };

  /* intro-skärmen har egen hage mitt på skärmen */
  LAY.iR = Math.max(70, Math.min(W * 0.30, (field.h * 0.62) * 0.34));
  LAY.icx = W * 0.5;
  LAY.icy = topPad + field.h * 0.36;
  LAY.ihole = { x: LAY.icx + LAY.iR * 0.55, y: LAY.icy - LAY.iR * 0.30 };
  LAY.iKx = Math.max(LAY.kWidth * 0.55, LAY.icx - LAY.iR * 1.12);
  LAY.iKy = LAY.icy + LAY.iR * 0.55;
  LAY.titleY = Math.min(H * 0.80, LAY.iKy + LAY.iR * 0.55);

  placeraOm();
  if (G.fas === 'klar' && !G.drag) kulaTillHand();
}

function placeraOm() {                  // hålet, stenarna och kulan följer den nya layouten
  const f = LAY.field;
  const cfg = G.cfg;
  const a = (cfg.grad || 0) * Math.PI / 180;
  const d = (cfg.dist || 0.5) * LAY.maxD;
  const hx = LAY.hand.x + Math.cos(a) * d;
  const hy = LAY.hand.y + Math.sin(a) * d;
  G.hole = {
    x: Math.max(f.x0 + LAY.holeR, Math.min(f.x1 - LAY.holeR, hx)),
    y: Math.max(f.y0 + LAY.holeR * 0.8, Math.min(f.y1 - LAY.holeR * 0.8, hy)),
    r: LAY.holeR
  };
  G.stenar = (G.stenar || []).map(s => ({
    nx: s.nx, ny: s.ny, r: LAY.ballR * 2.5,
    x: f.x0 + s.nx * f.w, y: f.y0 + s.ny * f.h
  }));
  G.kula.r = LAY.ballR;
  if (G.fas !== 'rull' && !G.drag) {
    G.kula.x = f.x0 + G.kula.nx * f.w;
    G.kula.y = f.y0 + G.kula.ny * f.h;
  }
  G.vantar = handHog(G.antal - G.inneh - 1);
}

function handHog(n) {                   // kulorna som väntar bredvid handen
  const ut = [];
  const b = LAY.hand;
  for (let i = 0; i < Math.max(0, Math.min(n, 6)); i++) {
    ut.push({ x: b.x - LAY.ballR * (1.5 + (i % 3) * 0.75), y: b.y + LAY.ballR * (1.1 + Math.floor(i / 3) * 1.1) });
  }
  return ut;
}

function nyKula() {                     // kulan läggs i handen, redo att skjutas
  const f = LAY.field;
  G.kula.vx = 0; G.kula.vy = 0;
  G.kula.nx = (LAY.hand.x - f.x0) / f.w;
  G.kula.ny = (LAY.hand.y - f.y0) / f.h;
  G.kula.farg = (G.inneh + G.runda) % KULFARG.length;
  kulaTillHand();
  G.miss = 0; G.hint = false; G.hoppade = false; G.kulaDold = false;
  G.vanta = 0;
  G.drag = null;
  G.vantar = handHog(G.antal - G.inneh - 1);
}
function kulaTillHand() {
  const b = LAY.hand;
  G.kula.x = b.x; G.kula.y = b.y;
  const f = LAY.field;
  G.kula.nx = (b.x - f.x0) / f.w;
  G.kula.ny = (b.y - f.y0) / f.h;
}

/* ---------- spel ---------- */
function schedule(fn, delay) { G.queue.push({ t: delay, fn: fn }); }
function meddela(text, tid) { G.msg = text; G.msgT = tid == null ? 3 : tid; }

function nyRunda(idx) {
  G.runda = idx;
  G.cfg = CFG[idx];
  G.fas = 'klar';
  G.antal = G.cfg.n;
  G.inneh = 0;
  G.inne = [];
  G.sagdRunda = false;
  G.stenar = stenPlatser(G.cfg.stenar);
  layout();
  nyKula();
  forstaSkottet = 0;
  report('round_start');
  const ms = ['Dra kulan mot hålet och släpp!', 'Nu blir det längre till hålet!',
              'En sten ligger i vägen!', 'Snart är hålet längst bort i gläntan!'][idx];
  meddela(ms, 4);
  say(ms);
}

function stenPlatser(n) {               // stenen ligger mitt emellan handen och hålet, lite vid sidan
  const f = LAY.field, ut = [];
  const a = (G.cfg.grad || 0) * Math.PI / 180;
  const d = (G.cfg.dist || 0.5) * LAY.maxD;
  for (let i = 0; i < n; i++) {
    const t = 0.46 + i * 0.22;          // andel av vägen fram till hålet
    const side = (i % 2 ? -1 : 1) * (0.20 + 0.06 * i);
    const px = LAY.hand.x + Math.cos(a) * d * t - Math.sin(a) * d * side;
    const py = LAY.hand.y + Math.sin(a) * d * t + Math.cos(a) * d * side;
    const nx = Math.max(0.06, Math.min(0.94, (px - f.x0) / f.w));
    const ny = Math.max(0.08, Math.min(0.94, (py - f.y0) / f.h));
    ut.push({ nx: nx, ny: ny, x: f.x0 + nx * f.w, y: f.y0 + ny * f.h, r: LAY.ballR * 2.5 });
  }
  return ut;
}

function startGame() {
  G.mode = 'spel';
  G.stars = 0;
  G.confetti = [];
  G.queue = [];
  nyRunda(0);
}

function skjut(len, ux, uy) {
  if (G.fas !== 'klar' || len < MINSVEP) return;
  const l = Math.min(len, LAY.maxD * 1.35);
  G.kula.vx = ux * l * KD;
  G.kula.vy = uy * l * KD;
  G.fas = 'rull';
  G.drag = null;
  G.rullT = 0;
  rullLjud();
}

function siktSlapp(p) {
  const d = G.drag;
  G.drag = null;
  if (G.fas !== 'klar' || !d) return;
  const dx = p.x - d.sx, dy = p.y - d.sy;
  const len = Math.hypot(dx, dy);
  if (len < MINSVEP) { klick(); return; }
  skjut(len, dx / len, dy / len);
}

function domStopp() {
  const k = G.kula;
  k.vx = 0; k.vy = 0;
  G.fas = 'klar';
  const f = LAY.field;
  k.nx = (k.x - f.x0) / f.w;
  k.ny = (k.y - f.y0) / f.h;
  const avst = Math.hypot(G.hole.x - k.x, G.hole.y - k.y);
  if (!G.hoppade && avst <= G.hole.r * NARA) {   // nära nog: kulan rullar i ändå
    k.x = G.hole.x; k.y = G.hole.y;
    iHalet();
    return;
  }
  G.miss++;
  if (G.miss >= 2) G.hint = true;
  if (G.mode === 'spel') report('hint');
  if (G.hoppade) {
    meddela('Oj, den rullade förbi! Prova igen.', 2.8);
    say('Oj, den rullade förbi! Prova igen.');
  } else if (avst > G.hole.r * 2.2) {
    meddela('Nästan! Svep längre.', 2.4);
    say('Nästan! Svep längre.');
  } else {
    meddela('Nästan! Prova igen.', 2.4);
    say('Nästan! Prova igen.');
  }
  if (G.miss === 2) { schedule(() => { if (G.fas === 'klar') { meddela('Sikta mot hålet!', 2.6); say('Sikta mot hålet!'); } }, 1.6); }
}

function kulaI(mt) {                     // är kulan inne i hålets mynning?
  const rx = G.hole.r * 0.86, ry = G.hole.r * 0.86 * 0.62;
  const dx = (mt.x - G.hole.x) / rx, dy = (mt.y - G.hole.y) / ry;
  return dx * dx + dy * dy < 1;
}

function iHalet() {
  const k = G.kula;
  G.fas = 'inne';
  G.kulaDold = true;
  G.inneh++;
  G.inne.push({ n: G.inneh - 1 });
  if (G.miss === 0) forstaSkottet++;
  pling();
  say(ORD[Math.min(G.inneh, ORD.length) - 1]);
  G.pop.push({ x: G.hole.x, y: G.hole.y - G.hole.r * 0.2, t: 0.5 });
  if (G.inneh >= G.antal) {
    G.fas = 'klar';
    schedule(allaInne, 0.9);
  } else {
    schedule(() => { if (G.fas === 'inne') { G.fas = 'klar'; nyKula(); } }, 0.55);
  }
}

function allaInne() {
  pling(); festLjud();
  konfetti(12);
  if (G.mode === 'fest') {
    meddela('Alla kulorna är i hålet igen! Bra!', 3);
    say('Alla kulorna är i hålet igen! Bra!');
    schedule(nyFest, 2.4);
    return;
  }
  G.stars = Math.min(RUNDOR, G.stars + 1);
  report('round_done', Math.round(100 * forstaSkottet / G.antal));
  meddela('Alla kulorna är i hålet! Bra!', 3);
  say('Alla kulorna är i hålet! Bra!');
  schedule(() => {
    if (G.runda >= RUNDOR - 1) tillFest();
    else nyRunda(G.runda + 1);
  }, 2.2);
}

function nyFest() {
  G.fas = 'klar';
  G.cfg = FEST;
  G.antal = FEST.n;
  G.inneh = 0;
  G.inne = [];
  G.stenar = stenPlatser(FEST.stenar);
  layout();
  nyKula();
  meddela('Skjut hur många kulor du vill!', 3);
}

function tillFest() {
  G.mode = 'fest';
  G.queue = [];
  G.confetti = [];
  G.stars = RUNDOR;
  G.msg = 'Bra jobbat!';
  G.msgT = 4;
  say('Nu får du skjuta hur många kulor du vill!');
  festLjud();
  konfetti(26);
  schedule(nyFest, 1.4);
}

function konfetti(n) {
  for (let i = 0; i < n; i++) {
    G.confetti.push({
      x: W * (0.15 + Math.random() * 0.7), y: -20 - Math.random() * H * 0.3,
      vx: (Math.random() - 0.5) * 40, vy: 60 + Math.random() * 90,
      r: 4 + Math.random() * 6, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6,
      col: KULFARG[i % KULFARG.length]
    });
  }
}

/* ---------- update ---------- */
function update(dt) {
  G.t += dt;
  if (G.msgT > 0) G.msgT = Math.max(0, G.msgT - dt);
  for (let i = G.queue.length - 1; i >= 0; i--) {
    G.queue[i].t -= dt;
    if (G.queue[i].t <= 0) { const f = G.queue[i].fn; G.queue.splice(i, 1); try { f(); } catch (e) {} }
  }
  G.pop.forEach(p => { p.t -= dt; });
  G.pop = G.pop.filter(p => p.t > 0);
  G.confetti.forEach(c => {
    c.vy += 60 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
    if (c.y > H + 20) { c.y = -20; c.x = W * (0.1 + Math.random() * 0.8); c.vy = 60 + Math.random() * 90; }
  });

  const k = G.kula, f = LAY.field;
  if (G.fas === 'rull') {
    k.x += k.vx * dt;
    k.y += k.vy * dt;
    const d = Math.exp(-KD * dt);
    k.vx *= d; k.vy *= d;

    /* väggarna i grusplanen */
    if (k.x < f.x0 + k.r) { k.x = f.x0 + k.r; k.vx = Math.abs(k.vx) * 0.35; studs(); }
    if (k.x > f.x1 - k.r) { k.x = f.x1 - k.r; k.vx = -Math.abs(k.vx) * 0.35; studs(); }
    if (k.y < f.y0 + k.r) { k.y = f.y0 + k.r; k.vy = Math.abs(k.vy) * 0.35; studs(); }
    if (k.y > f.y1 - k.r) { k.y = f.y1 - k.r; k.vy = -Math.abs(k.vy) * 0.35; studs(); }

    /* stenarna i vägen */
    G.stenar.forEach(s => {
      const dx = k.x - s.x, dy = k.y - s.y;
      const dd = Math.hypot(dx, dy), min = s.r + k.r;
      if (dd < min && dd > 0.001) {
        const nx = dx / dd, ny = dy / dd;
        k.x = s.x + nx * min; k.y = s.y + ny * min;
        const dot = k.vx * nx + k.vy * ny;
        if (dot < 0) { k.vx -= 2 * dot * nx; k.vy -= 2 * dot * ny; }
        k.vx *= 0.55; k.vy *= 0.55;
        knuff();
        G.pop.push({ x: s.x, y: s.y - s.r * 0.4, t: 0.30 });
      }
    });

    /* hålet */
    const fart = Math.hypot(k.vx, k.vy);
    if (kulaI(k)) {
      if (fart < HOPPFART) { iHalet(); return; }
      if (!G.hoppade) { G.hoppade = true; hopp(); }
    }
    if (fart < SLUTFART) { domStopp(); return; }

    G.rullT = (G.rullT || 0) + dt;
    if (G.rullT > 0.22) { G.rullT = 0; rullLjud(); }
  }

  /* står kulan stilla länge tänds hjälplinjen av sig själv */
  if (G.fas === 'klar' && !G.kulaDold && !G.drag) {
    G.vanta += dt;
    if (G.vanta > VANTAT && !G.hint) {
      G.hint = true;
      if (G.mode === 'spel') report('hint');
      meddela('Sikta mot hålet!', 2.6);
      say('Sikta mot hålet!');
    }
  } else {
    G.vanta = 0;
  }
}

/* ---------- ritning ---------- */
function rr(x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}
function text(str, x, y, size, col, weight) {
  ctx.font = (weight || 800) + ' ' + Math.round(size) + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
  ctx.fillStyle = col || COL.cream;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function measure(str, size, weight) {
  ctx.font = (weight || 800) + ' ' + Math.round(size) + 'px "Trebuchet MS", ui-rounded, system-ui, sans-serif';
  return ctx.measureText(str).width;
}

function drawGras() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.grass1); g.addColorStop(1, COL.grass3);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(60,100,48,0.42)';
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const gx = ((i * 271) % 983) / 983 * W;
    const gy = ((i * 419 + 53) % 977) / 977 * H;
    for (let j = -1; j <= 1; j++) {
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.quadraticCurveTo(gx + j * 5, gy - 8, gx + j * 9, gy - 15);
      ctx.stroke();
    }
  }
}

function drawGrusplan(f) {
  ctx.save();
  const g = ctx.createLinearGradient(0, f.y0, 0, f.y1);
  g.addColorStop(0, COL.dirt1); g.addColorStop(1, COL.dirt3);
  ctx.fillStyle = g;
  rr(f.x0, f.y0, f.w, f.h, Math.min(f.w, f.h) * 0.09);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,236,0.42)';
  ctx.lineWidth = Math.max(2.5, Math.min(W, H) * 0.006);
  rr(f.x0 + 5, f.y0 + 5, f.w - 10, f.h - 10, Math.min(f.w, f.h) * 0.08);
  ctx.stroke();
  /* småsten i gruset */
  ctx.fillStyle = 'rgba(120,102,72,0.42)';
  const n = 46;
  for (let i = 0; i < n; i++) {
    const px = f.x0 + (((i * 977) % 809) / 809) * f.w;
    const py = f.y0 + (((i * 613 + 41) % 883) / 883) * f.h;
    ctx.beginPath();
    ctx.ellipse(px, py, 1.5 + (i % 3) * 0.9, 1.1 + (i % 2) * 0.7, i * 0.7, 0, 6.283);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,248,236,0.30)';
  for (let i = 0; i < 26; i++) {
    const px = f.x0 + (((i * 337 + 87) % 811) / 811) * f.w;
    const py = f.y0 + (((i * 521 + 13) % 877) / 877) * f.h;
    ctx.beginPath();
    ctx.arc(px, py, 1.2 + (i % 2) * 0.6, 0, 6.283);
    ctx.fill();
  }
  ctx.restore();
}

function drawHal(hx, hy, r, medKulor) {
  const ry = r * 0.62;
  ctx.save();
  /* hålets kant: uppkastad jord runt mynningen */
  ctx.fillStyle = 'rgba(120,100,68,0.55)';
  ctx.beginPath(); ctx.ellipse(hx, hy + ry * 0.10, r * 1.20, ry * 1.28, 0, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(255,248,236,0.34)';
  ctx.beginPath(); ctx.ellipse(hx, hy + ry * 0.10, r * 1.13, ry * 1.20, 0, 0, 6.283); ctx.fill();
  /* mynningen */
  const g = ctx.createRadialGradient(hx, hy + ry * 0.25, r * 0.10, hx, hy, r);
  g.addColorStop(0, '#241c12'); g.addColorStop(0.75, COL.hole); g.addColorStop(1, '#6a5942');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(hx, hy, r, ry, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(255,248,236,0.50)';
  ctx.lineWidth = Math.max(2, r * 0.055);
  ctx.beginPath(); ctx.ellipse(hx, hy, r * 0.97, ry * 0.97, 0, 0, 6.283); ctx.stroke();
  if (medKulor && G.inne.length) {
    const n = G.inne.length;
    const kols = Math.min(n, 3);
    const rad = Math.floor((n - 1) / 3);
    const rD = Math.min(r * 0.26, ry * 0.42) * (n > 3 ? 0.86 : 1);
    const sx = r * 0.52, sy = ry * 0.46;
    G.inne.forEach((ku, i) => {
      const c = i % 3, rw = Math.floor(i / 3);
      const px = hx + (c - (kols - 1) / 2) * sx;
      const py = hy + (rw - rad / 2) * sy + ry * 0.06;
      drawKula(px, py, rD, KULFARG[(i + G.runda) % KULFARG.length], false);
    });
  }
  ctx.restore();
}

function drawKula(x, y, r, col, skugga) {
  ctx.save();
  if (skugga !== false) {
    ctx.fillStyle = 'rgba(60,45,26,0.30)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.86, r * 0.95, r * 0.34, 0, 0, 6.283); ctx.fill();
  }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.12, x, y, r * 1.12);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, col);
  g.addColorStop(1, 'rgba(30,40,50,0.85)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  /* glasvirlen inuti kulan */
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.46, r * 0.20, 0.9, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.40)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.12, y + r * 0.10, r * 0.26, r * 0.12, -0.5, 0, 6.283); ctx.stroke();
  /* glansen */
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath(); ctx.ellipse(x - r * 0.34, y - r * 0.38, r * 0.24, r * 0.17, -0.6, 0, 6.283); ctx.fill();
  ctx.restore();
}

function drawSten(s) {
  const r = s.r;
  ctx.save();
  ctx.fillStyle = 'rgba(60,45,26,0.30)';
  ctx.beginPath(); ctx.ellipse(s.x, s.y + r * 0.72, r * 0.98, r * 0.34, 0, 0, 6.283); ctx.fill();
  const g = ctx.createRadialGradient(s.x - r * 0.3, s.y - r * 0.4, r * 0.2, s.x, s.y, r * 1.1);
  g.addColorStop(0, COL.stoneA); g.addColorStop(1, COL.stoneC);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(s.x, s.y, r * 0.92, r * 0.80, 0, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(84,74,58,0.55)';
  ctx.lineWidth = Math.max(1.4, r * 0.09);
  ctx.stroke();
  ctx.fillStyle = 'rgba(120,110,92,0.45)';
  ctx.beginPath(); ctx.ellipse(s.x + r * 0.18, s.y + r * 0.14, r * 0.22, r * 0.14, 0.4, 0, 6.283); ctx.fill();
  ctx.restore();
}

function drawKotten(x, feetY, w, wave) {
  ctx.save();
  ctx.fillStyle = 'rgba(30,25,20,0.22)';
  ctx.beginPath(); ctx.ellipse(x, feetY + 1, w * 0.30, w * 0.09, 0, 0, 6.283); ctx.fill();
  ctx.restore();
  KOTTEN.drawAtFeet(ctx, x, feetY, w, { wave: wave ? 1 : 0 });
}

function drawPrickLinje(x1, y1, x2, y2, col, r) {
  const d = Math.hypot(x2 - x1, y2 - y1);
  const steg = Math.max(1, Math.floor(d / 20));
  ctx.save();
  ctx.fillStyle = col;
  for (let i = 0; i <= steg; i++) {
    const t = i / steg;
    ctx.beginPath();
    ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, r || 3.2, 0, 6.283);
    ctx.fill();
  }
  ctx.restore();
}

function starPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr2 = i % 2 ? r * 0.46 : r;
    const px = x + Math.cos(a) * rr2, py = y + Math.sin(a) * rr2;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawHud() {
  const st = LAY.stars, r = st.r, gap = r * 2.4;
  for (let i = 0; i < RUNDOR; i++) {
    const x = st.x - r - (RUNDOR - 1 - i) * gap;
    starPath(x, st.y, r);
    if (i < G.stars) { ctx.fillStyle = COL.star; ctx.fill(); ctx.strokeStyle = COL.starEdge; }
    else { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill(); ctx.strokeStyle = 'rgba(253,248,236,0.6)'; }
    ctx.lineWidth = Math.max(1.3, r * 0.18);
    ctx.stroke();
  }
  /* kul-prickar: fylld = kulan ligger i hålet */
  const pr = Math.max(3.2, r * 0.42), pgap = pr * 3.0;
  const x0 = st.x - r - (RUNDOR - 1) * gap - r - 10 - (G.antal - 1) * pgap;
  const y = st.y + r * 2.7;
  for (let i = 0; i < G.antal; i++) {
    ctx.beginPath();
    ctx.arc(x0 + i * pgap, y, pr, 0, 6.283);
    if (i < G.inneh) { ctx.fillStyle = COL.star; ctx.fill(); ctx.strokeStyle = COL.starEdge; }
    else { ctx.fillStyle = 'rgba(255,248,236,0.20)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,248,236,0.55)'; }
    ctx.lineWidth = Math.max(1.1, pr * 0.30);
    ctx.stroke();
  }

  const sp = LAY.speaker;
  ctx.save();
  ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, 6.283);
  ctx.fillStyle = 'rgba(255,248,236,0.92)'; ctx.fill();
  ctx.strokeStyle = 'rgba(63,49,38,0.18)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = COL.ink;
  const k = sp.r * 0.42;
  ctx.beginPath();
  ctx.moveTo(sp.x - k * 0.9, sp.y - k * 0.34);
  ctx.lineTo(sp.x - k * 0.42, sp.y - k * 0.34);
  ctx.lineTo(sp.x + k * 0.08, sp.y - k * 0.85);
  ctx.lineTo(sp.x + k * 0.08, sp.y + k * 0.85);
  ctx.lineTo(sp.x - k * 0.42, sp.y + k * 0.34);
  ctx.lineTo(sp.x - k * 0.9, sp.y + k * 0.34);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.ink; ctx.lineWidth = Math.max(2, sp.r * 0.09); ctx.lineCap = 'round';
  for (let i = 1; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(sp.x + k * 0.18, sp.y, k * (0.34 + i * 0.30), -0.85, 0.85);
    ctx.stroke();
  }
  ctx.restore();

  if (G.msg && G.msgT > 0) {
    const starsLeft = st.x - r - (RUNDOR - 1) * gap - r - 6;
    const left = sp.x + sp.r + 10, room = starsLeft - left;
    let size = Math.max(12, Math.min(Math.min(W, H) * 0.036, 24));
    while (size > 11 && measure(G.msg, size) + size * 1.3 > room) size -= 1;
    const w = measure(G.msg, size) + size * 1.3;
    if (room > 70) {
      const x = left + room / 2;
      ctx.fillStyle = 'rgba(255,248,236,0.93)';
      rr(x - w / 2, st.y - size * 0.95, w, size * 1.9, size);
      ctx.fill();
      text(G.msg, x, st.y, size, COL.ink, 700);
    } else {
      /* smal skärm: budskapet läggs under HUD-raden, ovanför hålet */
      const y2 = LAY.topPad * 0.45 + size * 2.6;
      ctx.fillStyle = 'rgba(255,248,236,0.93)';
      rr(W / 2 - w / 2, y2 - size * 0.95, w, size * 1.9, size);
      ctx.fill();
      text(G.msg, W / 2, y2, size, COL.ink, 700);
    }
  }
}

function aktuellFras() { return 'Dra kulan mot hålet och släpp!'; }

function drawSpel() {
  drawGras();
  drawGrusplan(LAY.field);

  /* hålet först, så att kulan rullar ovanpå kanten */
  drawHal(G.hole.x, G.hole.y, G.hole.r, true);

  G.stenar.forEach(drawSten);

  /* de väntande kulorna vid handen */
  G.vantar.forEach((v, i) => drawKula(v.x, v.y, G.kula.r * 0.82, KULFARG[(G.inneh + G.runda + 1 + i) % KULFARG.length]));

  /* förhandsvisningen: kulan stannar exakt så långt fingret drogs */
  if (G.fas === 'klar' && G.drag) {
    const dx = G.drag.x - G.drag.sx, dy = G.drag.y - G.drag.sy;
    const len = Math.hypot(dx, dy);
    if (len > MINSVEP) {
      const l = Math.min(len, LAY.maxD * 1.35);
      const ux = dx / len, uy = dy / len;
      const k = G.kula;
      const ex = k.x + ux * l, ey = k.y + uy * l;
      drawPrickLinje(k.x + ux * (k.r + 9), k.y + uy * (k.r + 9), ex, ey, 'rgba(255,248,236,0.78)');
      ctx.save();
      ctx.strokeStyle = 'rgba(255,207,74,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(ex, ey, Math.max(9, k.r * 0.78), 0, 6.283); ctx.stroke();
      ctx.restore();
    }
  }
  /* hjälplinjen: rakt mot hålet */
  if (G.fas === 'klar' && G.hint) {
    drawPrickLinje(G.kula.x, G.kula.y, G.hole.x, G.hole.y, 'rgba(255,207,74,0.62)', 3.4);
  }

  drawKotten(LAY.kx, LAY.ky, LAY.kWidth, G.mode === 'fest');
  if (!G.kulaDold) drawKula(G.kula.x, G.kula.y, G.kula.r, KULFARG[G.kula.farg]);

  G.pop.forEach(p => {
    const t = 1 - p.t / 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,248,236,' + (0.6 * (1 - t)) + ')';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(p.x, p.y - 4, 16 + t * 40, 11 + t * 26, 0, 0, 6.283); ctx.stroke();
    ctx.restore();
  });

  if (G.mode === 'fest') {
    G.confetti.forEach(c => {
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
      ctx.fillStyle = c.col;
      ctx.fillRect(-c.r, -c.r * 0.6, c.r * 2, c.r * 1.2);
      ctx.restore();
    });
    const size = Math.max(14, Math.min(W, H) * 0.040);
    const w = measure('Bra jobbat!', size) + size * 2.2;
    ctx.fillStyle = 'rgba(255,248,236,0.95)';
    rr(W / 2 - w / 2, LAY.topPad * 0.16, w, size * 2, size);
    ctx.fill();
    text('Bra jobbat!', W / 2, LAY.topPad * 0.16 + size, size, COL.ink, 800);
    drawIgenKnapp();
  }
  drawHud();
}

function drawIgenKnapp() {
  const r = Math.max(32, Math.min(W, H) * 0.058);
  const cx = Math.max(r + 18, W * 0.10), cy = H - LAY.botPad - r - 14;
  const pu = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.shadowColor = 'rgba(20,30,20,0.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r * pu, 0, 6.283);
  ctx.fillStyle = COL.play; ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.46, -0.6, 4.2);
  ctx.strokeStyle = COL.cream; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round'; ctx.stroke();
  ctx.beginPath();
  const ax = cx + Math.cos(-0.6) * r * 0.46, ay = cy + Math.sin(-0.6) * r * 0.46;
  ctx.moveTo(ax - r * 0.16, ay - r * 0.20);
  ctx.lineTo(ax + r * 0.06, ay + r * 0.10);
  ctx.lineTo(ax - r * 0.28, ay + r * 0.14);
  ctx.closePath(); ctx.fillStyle = COL.cream; ctx.fill();
  G.igenBtn = { x: cx, y: cy, r: r * 1.2 };
}

function drawIntro() {
  drawGras();
  const R = LAY.iR;
  const f = { x0: LAY.icx - R * 1.85, y0: LAY.icy - R * 1.15, x1: LAY.icx + R * 1.85, y1: LAY.icy + R * 1.05 };
  f.w = f.x1 - f.x0; f.h = f.y1 - f.y0;
  drawGrusplan(f);
  drawHal(LAY.ihole.x, LAY.ihole.y, R * 0.52, false);
  /* tre kulor på väg mot hålet */
  for (let i = 0; i < 3; i++) {
    drawKula(LAY.icx - R * 1.15 + i * R * 0.44, LAY.icy + R * (0.42 - i * 0.20), R * 0.20, KULFARG[i]);
  }
  drawKotten(LAY.iKx, LAY.iKy, LAY.kWidth * 0.92, true);

  const fs = Math.max(20, Math.min(W, H) * 0.052);
  ctx.save();
  ctx.shadowColor = 'rgba(30,40,25,0.5)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 3;
  text('Kula i hålet', W / 2, LAY.titleY, fs * 1.5, COL.cream, 800);
  text('Sikta och skjut kulan i hålet', W / 2, LAY.titleY + fs * 1.15, fs * 0.68, 'rgba(255,248,236,0.95)', 600);
  ctx.restore();

  const b = LAY.btn, pu = 1 + 0.035 * Math.sin(G.t * 6.2);
  ctx.save();
  ctx.shadowColor = 'rgba(20,30,20,0.35)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r * pu, 0, 6.283);
  ctx.fillStyle = COL.play; ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(b.x - b.r * 0.24, b.y - b.r * 0.34);
  ctx.lineTo(b.x + b.r * 0.40, b.y);
  ctx.lineTo(b.x - b.r * 0.24, b.y + b.r * 0.34);
  ctx.closePath(); ctx.fillStyle = COL.cream; ctx.fill();
  const lw = measure('Börja', fs * 0.70) + fs * 1.2;
  ctx.fillStyle = 'rgba(255,248,236,0.92)';
  rr(W / 2 - lw / 2, b.y + b.r * 1.02, lw, fs * 1.05, fs * 0.52);
  ctx.fill();
  text('Börja', W / 2, b.y + b.r * 1.02 + fs * 0.52, fs * 0.66, COL.ink, 700);
  G.startBtn = { x: b.x, y: b.y, r: b.r * 1.15 };
}

function draw() {
  try {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (G.mode === 'intro') drawIntro();
    else drawSpel();
  } catch (e) {
    (window.__errs = window.__errs || []).push(String(e && e.message));
  }
}

/* ---------- inmatning ---------- */
function pos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function near(p, b) { return b && Math.hypot(p.x - b.x, p.y - b.y) < b.r; }

function ned(p) {
  unlockAudio();
  if (G.mode === 'intro') {
    if (near(p, G.startBtn)) { G.startBtn = null; startGame(); }
    return;
  }
  if (G.mode === 'fest' && near(p, G.igenBtn)) { G.igenBtn = null; startGame(); return; }
  if (near(p, { x: LAY.speaker.x, y: LAY.speaker.y, r: LAY.speaker.r * 1.25 })) {
    meddela(aktuellFras(), 3);
    say(aktuellFras(), true);
    return;
  }
  if (G.fas !== 'klar' || G.kulaDold) return;
  const k = G.kula;
  /* fingret får börja på kulan eller var som helst i grusplanen nära den */
  const d = Math.hypot(p.x - k.x, p.y - k.y);
  if (d > k.r * 4.2) return;
  G.drag = { sx: k.x, sy: k.y, x: p.x, y: p.y };
  lyft();
}
function ror(p) {
  if (!G.drag) return;
  G.drag.x = p.x; G.drag.y = p.y;
}
function upp(p) {
  if (G.drag) { if (p) { G.drag.x = p.x; G.drag.y = p.y; } siktSlapp(G.drag); }
}

cv.addEventListener('pointerdown', (e) => { e.preventDefault(); ned(pos(e)); }, { passive: false });
cv.addEventListener('pointermove', (e) => { e.preventDefault(); ror(pos(e)); }, { passive: false });
cv.addEventListener('pointerup', (e) => { e.preventDefault(); upp(pos(e)); }, { passive: false });
cv.addEventListener('pointercancel', () => { G.drag = null; });
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 250));

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
layout();
requestAnimationFrame(frame);

/* ---------- testkrok ---------- */
window.__kh = {
  state: () => ({
    mode: G.mode, fas: G.fas, runda: G.runda, stars: G.stars,
    antal: G.antal, inneh: G.inneh, miss: G.miss, hint: G.hint, hoppade: G.hoppade,
    dold: G.kulaDold,
    msg: G.msg,
    kula: { x: Math.round(G.kula.x), y: Math.round(G.kula.y), fart: Math.round(Math.hypot(G.kula.vx, G.kula.vy)), nx: Math.round(G.kula.nx * 1000) / 1000, ny: Math.round(G.kula.ny * 1000) / 1000 },
    hole: { x: Math.round(G.hole.x), y: Math.round(G.hole.y), r: Math.round(G.hole.r) },
    stenar: G.stenar.map(s => ({ x: Math.round(s.x), y: Math.round(s.y), r: Math.round(s.r) })),
    avst: Math.round(Math.hypot(G.hole.x - G.kula.x, G.hole.y - G.kula.y)),
    errs: (window.__errs || []).slice(-3)
  }),
  layout: () => layout(),
  start: () => startGame(),
  fest: () => tillFest(),
  runda: (i) => nyRunda(i),
  ned: (x, y) => { ned({ x: x, y: y }); return G.fas; },
  ror: (x, y) => { ror({ x: x, y: y }); return G.fas; },
  upp: (x, y) => { upp({ x: x, y: y }); return G.fas; },
  /* svep: skjut kulan mot hålet med sveplängden len (0 = exakt fram till hålet) */
  svep: (len, grad) => {
    if (!isFinite(G.kula.x)) kulaTillHand();
    const dx = G.hole.x - G.kula.x, dy = G.hole.y - G.kula.y, d = Math.hypot(dx, dy);
    const a = (grad || 0) * Math.PI / 180;
    const ux = (dx / d) * Math.cos(a) - (dy / d) * Math.sin(a);
    const uy = (dx / d) * Math.sin(a) + (dy / d) * Math.cos(a);
    const l = len == null ? d : len;
    window.__kh.ned(G.kula.x, G.kula.y);
    window.__kh.ror(G.kula.x + ux * l, G.kula.y + uy * l);
    window.__kh.upp(G.kula.x + ux * l, G.kula.y + uy * l);
    return G.fas;
  },
  tick: (n) => { for (let i = 0; i < (n || 30); i++) update(0.016); return G.fas; },
  /* spela en hel runda: skjut varje kula rakt i hålet */
  auto: (varv) => {
    let v = 0;
    const max = varv || 400;
    while (v++ < max) {
      if (G.fas === 'klar' && !G.kulaDold && G.mode !== 'intro') window.__kh.svep(null, 0);
      window.__kh.tick(20);
    }
    return G.fas;
  },
  festRunda: () => { nyFest(); return G.fas; },
  rects: () => ({
    W: W, H: H, land: LAY.land,
    field: { x0: Math.round(LAY.field.x0), y0: Math.round(LAY.field.y0), x1: Math.round(LAY.field.x1), y1: Math.round(LAY.field.y1) },
    hand: { x: Math.round(LAY.hand.x), y: Math.round(LAY.hand.y) },
    hole: { x: Math.round(G.hole.x), y: Math.round(G.hole.y), r: Math.round(G.hole.r) },
    ballR: Math.round(LAY.ballR), maxD: Math.round(LAY.maxD),
    speaker: { x: Math.round(LAY.speaker.x), y: Math.round(LAY.speaker.y), r: Math.round(LAY.speaker.r) },
    stars: { x: Math.round(LAY.stars.x), y: Math.round(LAY.stars.y), r: Math.round(LAY.stars.r) },
    kotten: { x: Math.round(LAY.kx), y: Math.round(LAY.ky), w: Math.round(LAY.kWidth) },
    btn: { x: Math.round(LAY.btn.x), y: Math.round(LAY.btn.y), r: Math.round(LAY.btn.r) }
  })
};
