// One small moving picture per project, drawn on an 800 x 470 board.
// Each scene gets (ctx, seconds since it was chosen, dt, pointer, its own state).
import { TAU, clamp, lerp, smooth } from './cord.js';

const YELLOW = '#ffc61a', INK = '#15130f', WHITE = '#fff', RED = '#d92a1c';
const W = 800, H = 470, touch = matchMedia('(hover: none)').matches;
const FACE = '"Anek Latin", "Segoe UI", sans-serif', MONO = 'ui-monospace, Consolas, Menlo, monospace';

const ground = (c, colour) => { c.fillStyle = colour; c.fillRect(0, 0, W, H + 2); };
const box = (c, x, y, w, h, r = 0) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };
const dot = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); };
const write = (c, s, x, y, size, colour = INK, { weight = 600, align = 'left', face = FACE } = {}) => {
  c.font = `${weight} ${size}px ${face}`; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillStyle = colour; c.fillText(s, x, y);
};
/** 0..1 between two moments, eased. */
const span = (t, from, to) => smooth((t - from) / (to - from));

/* 1. Receipts: every value is looked up on the page; what isn't there becomes null. */
function receipt(c, time) {
  const t = time % 9.5;
  ground(c, YELLOW);
  const rows = [['2 MASALA CHAI', '60.00', 128], ['1 VADA PAV', '45.00', 160], ['SUBTOTAL', '105.00', 216], ['GST 5%', '5.25', 248], ['TOTAL', '110.25', 296]];
  const sheet = () => {
    c.beginPath(); c.moveTo(0, 0); c.lineTo(296, 0); c.lineTo(296, 388);
    for (let i = 0; i <= 16; i++) c.lineTo(296 - i * 18.5, i % 2 ? 388 : 402);
    c.closePath();
  };
  c.save(); c.translate(70, 36); c.rotate(-0.045);
  c.save(); c.translate(12, 14); sheet(); c.fillStyle = '#e6a800'; c.fill(); c.restore();
  sheet(); c.fillStyle = WHITE; c.fill();
  write(c, 'CHAI CORNER', 148, 62, 25, INK, { weight: 700, align: 'center', face: MONO });
  c.fillStyle = INK; for (const y of [86, 180, 262, 314]) for (let x = 24; x < 272; x += 9) c.fillRect(x, y, 5, 1.6);
  rows.forEach(([a, b, y]) => { write(c, a, 24, y, 17, INK, { face: MONO }); write(c, b, 272, y, 17, INK, { align: 'right', face: MONO }); });
  write(c, 'THANK YOU', 148, 350, 17, INK, { align: 'center', face: MONO });
  rows.forEach(([, , y], i) => {
    const on = span(t, 0.5 + i * 0.55, 0.7 + i * 0.55) * (1 - span(t, 8.8, 9.3));
    if (on > 0) { c.globalAlpha = on; box(c, 15, y - 21, 266, 30, 6); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.globalAlpha = 1; }
  });
  const hunt = clamp((t - 4.3) / 1.3);           // looking for the invented value
  if (hunt > 0 && hunt < 1) { c.fillStyle = 'rgba(217,42,28,.22)'; c.fillRect(0, lerp(0, 372, hunt), 296, 16); c.fillStyle = RED; c.fillRect(0, lerp(0, 372, hunt) + 14, 296, 4); }
  c.restore();

  const x = 440, line = (s, y, at, colour = INK) => {
    const n = Math.floor(clamp((t - at) / 0.3) * s.length); if (n) write(c, s.slice(0, n), x + 26, y, 23, colour, { face: MONO });
  };
  write(c, '{', x, 92, 23, INK, { face: MONO });
  line('"chai": 60.00,', 128, 0.6); line('"vada_pav": 45.00,', 164, 1.15); line('"subtotal": 105.00,', 200, 1.7); line('"tax": 5.25,', 236, 2.25); line('"total": 110.25,', 272, 2.8);
  if (t < 5.9) {
    line('"cashier": "Ravi"', 308, 3.6, RED);
    const cut = span(t, 5.5, 5.75); if (cut) { c.fillStyle = RED; c.fillRect(x + 26, 299, 215 * cut, 4); }
  } else {
    line('"cashier": null', 308, 5.9);
    c.globalAlpha = span(t, 6.3, 6.6); write(c, 'Not printed on the page, so it goes.', x + 26, 392, 20); c.globalAlpha = 1;
  }
  write(c, '}', x, 344, 23, INK, { face: MONO });
}

/* 2. Football: tracked players, IDs, possession, and speeds measured from this very animation. */
function football(c, time, dt, ptr, s) {
  if (!s.men) {
    const home = [[90, 235], [220, 110], [220, 360], [330, 235], [430, 120], [430, 350], [560, 235]];
    s.men = home.flatMap(([x, y], i) => [{ team: 0, hx: x, hy: y, id: 3 + i * 2 }, { team: 1, hx: W - x, hy: H - y + (i % 2 ? 24 : -18), id: 4 + i * 2 }]);
    s.men.forEach((m, i) => Object.assign(m, { x: m.hx, y: m.hy, v: 0, k: i * 1.7 }));
    s.has = s.men[6]; s.next = 1.4; s.ball = { x: s.has.x, y: s.has.y }; s.own = [1, 0.7];
  }
  for (let y = 0; y < 8; y++) { c.fillStyle = y % 2 ? '#3b9458' : '#429d60'; c.fillRect(y * 100, 0, 100, H + 2); }
  c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 3;
  c.strokeRect(26, 24, W - 52, H - 48); c.strokeRect(26, 130, 104, 210); c.strokeRect(W - 130, 130, 104, 210);
  c.beginPath(); c.moveTo(W / 2, 24); c.lineTo(W / 2, H - 24); c.stroke(); dot(c, W / 2, H / 2, 58); c.stroke();

  if (time > s.next) {                                                        // pass, sometimes lose it
    const near = s.men.filter(m => m !== s.has).sort((a, b) => Math.hypot(a.x - s.has.x, a.y - s.has.y) - Math.hypot(b.x - s.has.x, b.y - s.has.y));
    const mates = near.filter(m => m.team === s.has.team);
    s.from = { ...s.ball }; s.has = Math.sin(time * 91) > 0.45 ? near.find(m => m.team !== s.has.team) : mates[Math.floor(Math.abs(Math.sin(time * 37)) * 3)];
    s.at = time; s.next = time + 1.5 + Math.abs(Math.sin(time * 13)) * 1.1;
  }
  const fly = s.at ? span(time, s.at, s.at + 0.6) : 1;
  s.own[s.has.team] += dt;
  for (const m of s.men) {
    const tx = m.hx + (s.ball.x - W / 2) * 0.32 + Math.sin(time * 0.6 + m.k) * 34, ty = m.hy + (s.ball.y - H / 2) * 0.22 + Math.cos(time * 0.5 + m.k * 2) * 26;
    const vx = (tx - m.x) * 0.9, vy = (ty - m.y) * 0.9;
    m.x = clamp(m.x + vx * dt, 40, W - 40); m.y = clamp(m.y + vy * dt, 46, H - 40);
    m.v = lerp(m.v, Math.hypot(vx, vy) * (105 / 748) * 3.6 * 1.4, Math.min(1, dt * 3));   // px/s to km/h on a 105 m pitch
  }
  const goal = { x: s.has.x + 11, y: s.has.y + 5 };
  s.ball = fly < 1 ? { x: lerp(s.from.x, goal.x, fly), y: lerp(s.from.y, goal.y, fly) } : goal;
  for (const m of [...s.men].sort((a, b) => a.y - b.y)) {
    const col = m.team ? INK : WHITE;
    c.beginPath(); c.ellipse(m.x, m.y + 9, 20, 9, 0, -0.2 * Math.PI, 1.2 * Math.PI); c.strokeStyle = col; c.lineWidth = 3; c.stroke();
    dot(c, m.x, m.y - 3, 9); c.fillStyle = col; c.fill();
    box(c, m.x - 15, m.y + 15, 30, 19, 4); c.fill(); write(c, m.id, m.x, m.y + 30, 16, m.team ? WHITE : INK, { align: 'center' });
  }
  c.fillStyle = RED; c.beginPath(); c.moveTo(s.has.x, s.has.y - 18); c.lineTo(s.has.x - 11, s.has.y - 37); c.lineTo(s.has.x + 11, s.has.y - 37); c.fill();
  dot(c, s.ball.x, s.ball.y, 5.5); c.fillStyle = YELLOW; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
  write(c, `${s.has.v.toFixed(1)} km/h`, s.has.x, s.has.y - 44, 19, WHITE, { align: 'center' });
  const share = s.own[0] / (s.own[0] + s.own[1]);
  box(c, 40, 36, 214, 38, 6); c.fillStyle = WHITE; c.fill(); box(c, 40 + 214 * share, 36, 214 * (1 - share), 38, [0, 6, 6, 0]); c.fillStyle = INK; c.fill();
  write(c, `${Math.round(share * 100)}%`, 52, 62, 20); write(c, `${100 - Math.round(share * 100)}%`, 243, 62, 20, WHITE, { align: 'right' });
}

/* 3. Clawd, cell for cell as the app draws him. Click to throw a ball. */
function clawd(c, time, dt, ptr, s) {
  const S = 9, floor = 292;
  s.x ??= 250; s.dir ??= 1; s.seen ??= 0; s.joy ??= -9;
  ground(c, '#9fd0ec');
  c.fillStyle = '#b9def2'; dot(c, 660, 400, 260); c.fill(); dot(c, 120, 470, 210); c.fill();
  box(c, 92, floor, 616, 300, 14); c.fillStyle = WHITE; c.fill();
  box(c, 92, floor, 616, 44, [14, 14, 0, 0]); c.fillStyle = INK; c.fill();
  [0, 1, 2].forEach(i => { dot(c, 676 - i * 26, floor + 22, 7); c.fillStyle = i ? '#6d6558' : RED; c.fill(); });
  write(c, 'Untitled', 114, floor + 29, 20, WHITE);
  write(c, `${touch ? 'Tap' : 'Click'} anywhere to throw him a ball.`, 126, floor + 100, 26);
  c.fillStyle = '#e4e0d8'; c.fillRect(126, floor + 126, 470, 12); c.fillRect(126, floor + 152, 380, 12);

  if (ptr.clicks > s.seen) { s.seen = ptr.clicks; s.toy = { x: clamp(ptr.x, 130, 670), y: Math.min(ptr.y, floor - 60), vy: -160 }; }
  if (s.toy) {
    s.toy.vy += 1300 * dt; s.toy.y += s.toy.vy * dt;
    if (s.toy.y > floor - 13) { s.toy.y = floor - 13; s.toy.vy *= -0.55; if (Math.abs(s.toy.vy) < 40) s.toy.vy = 0; }
  }
  let goal = s.toy ? s.toy.x : ptr.on ? clamp(ptr.x, 170, 630) : s.dir > 0 ? 600 : 200;
  const gap = goal - s.x, happy = time - s.joy < 1.1;
  let moving = !happy && Math.abs(gap) > (ptr.on || s.toy ? 26 : 4);
  if (moving) { s.dir = Math.sign(gap); s.x += s.dir * (s.toy ? 210 : 92) * dt; } else if (!ptr.on && !s.toy && !happy) s.dir *= -1;
  if (s.toy && Math.abs(gap) < 40 && s.toy.y > floor - 40) { s.toy = null; s.joy = time; }

  const hop = happy ? Math.abs(Math.sin((time - s.joy) * 9)) * 26 : 0, beat = Math.floor(time * (s.toy ? 12 : 7)) % 2;
  const L = s.x - 6 * S, foot = floor - hop, top = foot - 10 * S;
  const px = (col, row, cw, rh, colour) => { c.fillStyle = colour; c.fillRect(Math.round(L + col * S), Math.round(top + row * S), cw * S + 0.5, rh * S + 0.5); };
  c.fillStyle = 'rgba(21,19,15,.16)'; c.fillRect(L + 6, floor - 4, 12 * S - 12, 4);
  const lifted = moving ? (beat ? [0, 2] : [1, 3]) : [];
  [1, 3, 8, 10].forEach((col, i) => px(col, 8, 1, lifted.includes(i) ? 1 : 2, '#d97757'));
  px(0, 0, 12, 8, '#d97757');
  const arm = happy ? 1 : 4; px(-2, arm, 2, 2, '#d97757'); px(12, arm, 2, 2, '#d97757');
  const look = moving ? s.dir : 0, blink = time % 3.4 > 3.25;
  for (const col of [2, 9]) {
    if (happy) { px(col - 1, 3, 1, 1, '#1e1915'); px(col, 2, 1, 1, '#1e1915'); px(col + 1, 3, 1, 1, '#1e1915'); }
    else if (blink) px(col, 3, 1.4, 0.6, '#1e1915'); else px(col + look, 2, 1, 2, '#1e1915');
  }
  if (s.toy) { dot(c, s.toy.x, s.toy.y, 13); c.fillStyle = RED; c.fill(); c.beginPath(); c.arc(s.toy.x, s.toy.y, 8, 3.5, 4.8); c.strokeStyle = WHITE; c.lineWidth = 3; c.stroke(); }
}

/* 4. Cobra.AI: a snake that reads its way through your files. */
function cobra(c, time) {
  ground(c, '#f7b9c4');
  const hx = 545, path = x => 262 + Math.sin(x * 0.0135 + time * 1.5) * 74;
  for (let i = 0; i < 5; i++) {
    const x = ((i * 235 - time * 62) % 1175 + 1175) % 1175 - 210, y = i % 2 ? 214 : 34, name = ['report.pdf', 'scan.jpg', 'notes.txt', 'contract.pdf', 'invoice.png'][i];
    c.save(); c.translate(x + 86, y + 108); c.rotate((i % 3 - 1) * 0.05); c.translate(-86, -108);
    box(c, 10, 12, 172, 216, 6); c.fillStyle = '#e996a5'; c.fill(); box(c, 0, 0, 172, 216, 6); c.fillStyle = WHITE; c.fill();
    write(c, name, 18, 36, 20);
    for (let k = 0; k < 6; k++) {
      const read = clamp((hx + 20 - x - k * 16) / 60), wide = [136, 118, 130, 96, 126, 74][k];
      c.fillStyle = '#ded9d0'; c.fillRect(18, 60 + k * 24, wide, 10);
      if (k % 3 !== 2) { c.fillStyle = YELLOW; c.fillRect(18, 57 + k * 24, wide * read, 16); }
    }
    c.restore();
  }
  const body = (grow, colour) => {
    c.beginPath(); for (let x = -40; x <= hx; x += 8) c.lineTo(x, path(x) + 0);
    c.lineWidth = grow; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = colour; c.stroke();
  };
  body(46, INK); body(38, '#2f8a5b');
  c.setLineDash([3, 24]); body(18, '#7fd19c'); c.setLineDash([]);
  const y = path(hx), tilt = Math.cos(hx * 0.0135 + time * 1.5) * 0.55;
  c.save(); c.translate(hx, y); c.rotate(tilt);
  const flick = Math.sin(time * 9) > 0.2 ? 30 : 10;
  c.strokeStyle = RED; c.lineWidth = 5; c.beginPath(); c.moveTo(84, 0); c.lineTo(84 + flick, 0); c.lineTo(96 + flick, -8); c.moveTo(84 + flick, 0); c.lineTo(96 + flick, 8); c.stroke();
  c.beginPath(); c.moveTo(-34, 0); c.bezierCurveTo(-14, -62, 52, -58, 84, -14); c.quadraticCurveTo(96, 0, 84, 14); c.bezierCurveTo(52, 58, -14, 62, -34, 0);
  c.fillStyle = '#2f8a5b'; c.fill(); c.strokeStyle = INK; c.lineWidth = 4; c.stroke();
  for (const q of [-1, 1]) { dot(c, 60, q * 17, 8.5); c.fillStyle = WHITE; c.fill(); dot(c, 63, q * 17, 4.5); c.fillStyle = INK; c.fill(); dot(c, 14, q * 22, 7); c.fillStyle = '#7fd19c'; c.fill(); }
  c.restore();
}

/* 5. How I Met Your Mother: who shares scenes with whom, under one yellow umbrella. */
function himym(c, time) {
  ground(c, '#27375a');
  c.strokeStyle = 'rgba(190,210,245,.34)'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = (i * 97.3) % 860 - 20, y = ((i * 61.7 + time * 420) % 560) - 50;
    if (y > 96 && Math.abs(x - 400) < 268 * Math.min(1, (y - 40) / 130)) continue;
    c.moveTo(x, y); c.lineTo(x - 4, y + 22);
  }
  c.stroke();
  c.save(); c.translate(400, 172); c.rotate(Math.sin(time * 0.9) * 0.025);
  c.strokeStyle = '#e8edf8'; c.lineWidth = 7; c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 226); c.arc(20, 226, 20, Math.PI, 0, true); c.stroke();
  const dome = () => { c.beginPath(); c.moveTo(-270, 0); c.bezierCurveTo(-236, -178, 236, -178, 270, 0); for (let i = 3; i >= 0; i--) { const a = -270 + i * 135; c.quadraticCurveTo(a + 67, -34, a, 0); } };
  dome(); c.fillStyle = YELLOW; c.fill();
  c.save(); dome(); c.clip(); c.fillStyle = '#e6a800'; c.beginPath(); c.moveTo(270, 0); c.bezierCurveTo(236, -178, 60, -150, 0, -134); c.bezierCurveTo(100, -110, 130, -60, 135, 20); c.lineTo(270, 20); c.fill(); c.restore();
  c.strokeStyle = 'rgba(21,19,15,.5)'; c.lineWidth = 2.5; c.beginPath();
  for (const x of [-135, 0, 135]) { c.moveTo(0, -134); c.quadraticCurveTo(x * 0.86, -96, x, 0); } c.stroke();
  c.fillStyle = '#e8edf8'; c.fillRect(-4, -152, 8, 22); c.restore();
  const men = [['Ted', 246, 262], ['Marshall', 318, 398], ['Robin', 470, 262], ['Lily', 512, 398], ['Barney', 610, 300]].map(([n, x, y], i) => [n, x + Math.sin(time * 0.8 + i * 2) * 7, y + Math.cos(time * 0.7 + i) * 7]);
  const ties = [[0, 2, 9], [1, 3, 12], [0, 1, 8], [2, 4, 7], [0, 4, 6], [2, 3, 5], [3, 4, 3], [0, 3, 4], [1, 4, 4], [1, 2, 3]], hot = Math.floor(time / 1.1) % ties.length;
  ties.forEach(([a, b, w], i) => { c.beginPath(); c.moveTo(men[a][1], men[a][2]); c.lineTo(men[b][1], men[b][2]); c.lineWidth = w; c.strokeStyle = i === hot ? WHITE : 'rgba(160,184,230,.5)'; c.stroke(); });
  men.forEach(([n, x, y], i) => {
    const on = ties[hot].slice(0, 2).includes(i); c.font = `700 24px ${FACE}`; const w = c.measureText(n).width + 30;
    box(c, x - w / 2, y - 20, w, 40, 20); c.fillStyle = on ? YELLOW : WHITE; c.fill(); write(c, n, x, y + 9, 24, INK, { weight: 700, align: 'center' });
  });
}

/* 6. The 784-10-10 network from the repo, reading a digit. */
const DIGITS = { 3: '11110 00001 00001 01110 00001 00001 11110', 7: '11111 00001 00010 00100 01000 01000 01000', 5: '11111 10000 11110 00001 00001 10001 01110', 2: '01110 10001 00001 00110 01000 10000 11111' };
function net(c, time) {
  const order = [3, 7, 5, 2], n = Math.floor(time / 3.4) % 4, t = time % 3.4, digit = order[n], art = DIGITS[digit].split(' ');
  ground(c, YELLOW);
  const ox = 44, oy = 93, cell = 20.3;
  c.fillStyle = INK; c.fillRect(ox - 8, oy - 8, 14 * cell + 16, 14 * cell + 16);
  for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
    const on = art[y >> 1]?.[(x - 2) >> 1] === '1' && x >= 2 && x < 12, show = span(t, (x + y) * 0.022, (x + y) * 0.022 + 0.2);
    c.fillStyle = on ? WHITE : '#2f2a22'; c.globalAlpha = on ? show : 1; c.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2); c.globalAlpha = 1;
  }
  const hid = i => [500, 46 + i * 42], out = i => [690, 46 + i * 42];
  const fire = i => Math.max(0, Math.sin(i * 2.3 + digit * 1.9)), g1 = span(t, 0.7, 1.2), g2 = span(t, 1.3, 1.8), done = span(t, 1.8, 2.1);
  c.lineCap = 'butt';
  for (let i = 0; i < 10; i++) {
    const [x, y] = hid(i);
    for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo(ox + 14 * cell + 8, oy + 20 + k * 40); c.lineTo(lerp(ox + 14 * cell + 8, x, g1), lerp(oy + 20 + k * 40, y, g1)); c.lineWidth = 0.6 + fire(i) * 1.8; c.strokeStyle = `rgba(21,19,15,${0.16 + fire(i) * 0.4})`; if (g1) c.stroke(); }
    for (let k = 0; k < 10; k++) { const [a, b] = out(k), hit = k === digit; c.beginPath(); c.moveTo(x, y); c.lineTo(lerp(x, a, g2), lerp(y, b, g2)); c.lineWidth = hit ? 0.8 + fire(i) * 4 : 0.8; c.strokeStyle = `rgba(21,19,15,${hit ? 0.35 + fire(i) * 0.6 : 0.16})`; if (g2) c.stroke(); }
  }
  for (let i = 0; i < 10; i++) {
    const [x, y] = hid(i), [a, b] = out(i), hit = i === digit ? done : 0;
    dot(c, x, y, 13); c.fillStyle = YELLOW; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); dot(c, x, y, 13 * fire(i) * g1); c.fillStyle = INK; c.fill();
    dot(c, a, b, 17 + hit * 13); c.fillStyle = hit ? INK : YELLOW; c.fill(); c.stroke();
    write(c, i, a, b + 7 + hit * 5, 20 + hit * 14, hit ? WHITE : INK, { weight: 700, align: 'center' });
  }
}

/* 7. Rice leaf: finds each mark and names it. */
function rice(c, time) {
  ground(c, '#d3ecb4');
  const at = u => { const a = 1 - u; return [a * a * -40 + 2 * a * u * 330 + u * u * 860, a * a * 420 + 2 * a * u * 330 + u * u * 40]; };
  const turn = u => { const [x, y] = at(u), [p, q] = at(u + 0.01); return Math.atan2(q - y, p - x); };
  const wide = u => 92 * Math.sin(Math.PI * clamp(0.12 + u * 0.88)) ** 0.55;
  const blade = (dx, dy) => {
    c.beginPath();
    for (let i = 0; i <= 40; i++) { const u = i / 40, [x, y] = at(u), a = turn(u); c.lineTo(x + Math.sin(a) * wide(u) + dx, y - Math.cos(a) * wide(u) + dy); }
    for (let i = 40; i >= 0; i--) { const u = i / 40, [x, y] = at(u), a = turn(u); c.lineTo(x - Math.sin(a) * wide(u) + dx, y + Math.cos(a) * wide(u) + dy); }
    c.closePath();
  };
  blade(14, 20); c.fillStyle = '#b3d58f'; c.fill(); blade(0, 0); c.fillStyle = '#4c9a3d'; c.fill();
  c.save(); blade(0, 0); c.clip();
  for (let k = -5; k <= 5; k++) { c.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, [x, y] = at(u), a = turn(u); c.lineTo(x + Math.sin(a) * k * 16, y - Math.cos(a) * k * 16); } c.lineWidth = k ? 1.6 : 7; c.strokeStyle = k ? 'rgba(255,255,255,.16)' : '#7cc063'; c.stroke(); }
  const marks = [[0.24, 'Brown spot', 0], [0.4, 'Leaf blast', 1], [0.55, 'Narrow brown spot', 2], [0.7, 'Bacterial blight', 3], [0.86, 'Leaf scald', 4]];
  for (const [u, , kind] of marks) {
    const [x, y] = at(u); c.save(); c.translate(x, y); c.rotate(turn(u));
    const spots = [[-26, -34], [8, -20], [30, -44], [-10, 26], [26, 34], [-38, 14]];
    if (kind === 3) { c.fillStyle = '#e3d58c'; c.beginPath(); c.moveTo(-70, -96); c.quadraticCurveTo(0, -20, 70, -96); c.fill(); c.fillStyle = '#c4a95a'; c.beginPath(); c.moveTo(-46, -96); c.quadraticCurveTo(0, -48, 46, -96); c.fill(); }
    else if (kind === 4) { for (let i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? '#c89b58' : '#8a5a2b'; c.lineWidth = 9; c.beginPath(); c.arc(60, 0, 92 - i * 17, Math.PI * 0.72, Math.PI * 1.28); c.stroke(); } }
    else spots.forEach(([a, b], i) => {
      if (kind === 0) { dot(c, a, b, 9 + i % 3 * 2); c.fillStyle = '#d9b650'; c.fill(); dot(c, a, b, 5 + i % 3 * 2); c.fillStyle = '#7a4a22'; c.fill(); }
      if (kind === 1) { c.beginPath(); c.moveTo(a - 20, b); c.quadraticCurveTo(a, b - 13, a + 20, b); c.quadraticCurveTo(a, b + 13, a - 20, b); c.fillStyle = '#7a4a22'; c.fill(); c.beginPath(); c.ellipse(a, b, 9, 4, 0, 0, TAU); c.fillStyle = '#e6dfc8'; c.fill(); }
      if (kind === 2) { c.fillStyle = '#6e3f1c'; c.fillRect(a - 17, b - 2.5, 34, 5); }
    });
    c.restore();
  }
  c.restore();
  const n = Math.floor(time / 2) % 5, go = span(time % 2, 0, 0.55), [x0, y0] = at(marks[(n + 4) % 5][0]), [x1, y1] = at(marks[n][0]);
  const x = lerp(time < 2 ? x1 : x0, x1, go), y = lerp(time < 2 ? y1 : y0, y1, go) - 4, r = 74;
  c.strokeStyle = INK; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath();
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.moveTo(x + a * r, y + b * (r - 30)); c.lineTo(x + a * r, y + b * r); c.lineTo(x + a * (r - 30), y + b * r); } c.stroke();
  c.globalAlpha = span(time % 2, 0.5, 0.75); write(c, marks[n][1], 42, 82, 46, INK, { weight: 700 }); c.globalAlpha = 1;
}

/* 8. Films: pick one, and the ones that point the same way step forward. */
function films(c, time) {
  ground(c, '#b8261b');
  const reel = [['moon', '#27375a'], ['peak', '#2f8a5b'], ['sea', '#1e6f9f'], ['moon', '#6a3d8f'], ['peak', '#d97757'], ['moon', '#15130f'], ['sea', '#3aa6a0'], ['peak', '#27375a']];
  const n = Math.floor(time / 3) % 8, t = time % 3, pick = [0, 6, 1, 5, 2, 4, 3, 7][n], up = span(t, 0.1, 0.5) * (1 - span(t, 2.75, 3)), kin = span(t, 0.7, 1.15) * (1 - span(t, 2.75, 3));
  c.fillStyle = '#8f1a11'; c.fillRect(0, 400, W, 80);
  reel.forEach(([kind, colour], i) => {
    const same = i !== pick && kind === reel[pick][0], lift = i === pick ? up : same ? kin * 0.62 : 0;
    const w = 78, h = 118, x = 42 + i * 91, y = 284 - lift * 132, k = 1 + lift * 0.24;
    c.save(); c.translate(x + w / 2, y + h); c.scale(k, k); c.translate(-w / 2, -h);
    c.fillStyle = WHITE; c.fillRect(-5, -5, w + 10, h + 10); c.beginPath(); c.rect(0, 0, w, h); c.fillStyle = colour; c.fill(); c.save(); c.clip();
    if (kind === 'moon') { dot(c, w * 0.6, h * 0.36, 25); c.fillStyle = YELLOW; c.fill(); c.fillStyle = 'rgba(255,255,255,.9)'; for (const [a, b] of [[14, 20], [26, 62], [70, 84], [12, 96]]) { dot(c, a, b, 2.4); c.fill(); } }
    if (kind === 'peak') { c.fillStyle = WHITE; c.beginPath(); c.moveTo(-12, h); c.lineTo(38, 42); c.lineTo(88, h); c.fill(); c.fillStyle = YELLOW; c.beginPath(); c.moveTo(32, h); c.lineTo(68, 72); c.lineTo(112, h); c.fill(); }
    if (kind === 'sea') { for (let q = 0; q < 4; q++) { c.beginPath(); for (let a = -6; a <= w + 6; a += 6) c.lineTo(a, 50 + q * 24 + Math.sin(a * 0.12 + q + time * 2) * 6); c.lineWidth = 7; c.strokeStyle = q % 2 ? YELLOW : WHITE; c.stroke(); } }
    c.restore();
    if (!lift && kin) { c.globalAlpha = 0.62 * kin; c.fillStyle = '#b8261b'; c.fillRect(-6, -6, w + 12, h + 12); c.globalAlpha = 1; }
    if (i === pick && up) { c.strokeStyle = YELLOW; c.lineWidth = 7; c.strokeRect(-8, -8, w + 16, h + 16); }
    c.restore();
  });
  write(c, 'Because you picked this one', 34, 62, 32, WHITE, { weight: 700 });
}

/* 9. Mesop: the merged example, doing its one job. */
function mesop(c, time) {
  const t = time % 7, good = Math.floor(time / 7) % 2 === 0;
  ground(c, '#cfe0fb');
  ['with me.box():', '  me.button("👍",', '    on_click=thumbs_up)', '  me.button("👎",', '    on_click=thumbs_down)'].forEach((s, i) => write(c, s, 36, 128 + i * 40, 22, INK, { face: MONO, weight: 500 }));
  box(c, 412, 74, 352, 334, 18); c.fillStyle = '#a9c4ee'; c.fill(); box(c, 402, 62, 352, 334, 18); c.fillStyle = WHITE; c.fill();
  write(c, 'Provide your feedback:', 430, 120, 28, INK, { weight: 700 });
  const press = span(t, 1.6, 1.75) - span(t, 1.85, 2), hit = t > 1.75;
  [['👍', 492, true], ['👎', 612, false]].forEach(([face, x, up]) => {
    const mine = up === good; dot(c, x, 200, 46 - (mine ? press * 6 : 0)); c.fillStyle = mine && hit ? YELLOW : '#e8effc'; c.fill();
    write(c, face, x, 217, 46, INK, { align: 'center' });
  });
  if (hit) {
    c.globalAlpha = span(t, 1.8, 2.1); write(c, good ? 'Thumbs up!' : 'Thumbs down!', 430, 306, 30, INK, { weight: 700 }); c.globalAlpha = 1;
    if (!good) { c.globalAlpha = span(t, 2.2, 2.5); box(c, 430, 326, 296, 46, 6); c.strokeStyle = INK; c.lineWidth = 2.5; c.stroke(); write(c, 'Tell us why'.slice(0, Math.floor(clamp((t - 2.6) / 0.7) * 11)), 446, 357, 22, INK, { weight: 500 }); c.globalAlpha = 1; }
  }
  const go = span(t, 0.5, 1.5), away = span(t, 3.4, 4.4), x = lerp(lerp(690, good ? 498 : 618, go), 690, away), y = lerp(lerp(420, 214, go), 420, away) + press * 4;
  c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + 38); c.lineTo(x + 9, y + 30); c.lineTo(x + 16, y + 45); c.lineTo(x + 23, y + 42); c.lineTo(x + 16, y + 27); c.lineTo(x + 28, y + 27); c.closePath();
  c.fillStyle = INK; c.fill(); c.strokeStyle = WHITE; c.lineWidth = 2.5; c.stroke();
}

export const scenes = { 1: receipt, 2: football, 3: clawd, 4: cobra, 5: himym, 6: net, 7: rice, 8: films, 9: mesop };
