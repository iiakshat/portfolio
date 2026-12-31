import { TAU, clamp, smooth, still, Stage, Rope, drawCoil, drawLine, speech } from './cord.js';
import { pen } from './pen.js';
import { dialTone, mumble } from './audio.js';
import './keypad.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const INK = '#1b1712', BACK = '#6d6351', SHINE = 'rgba(255,255,255,.42)', RED = '#d92a1c';
const wait = ms => new Promise(r => setTimeout(r, ms));
const opened = performance.now();

/** Run fn the first time el is at least `part` on screen. */
function once(el, fn, part = 0.45) {
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { io.disconnect(); fn(); }
  }, { threshold: part });
  io.observe(el);
}

/* ---------- top bar ---------- */
{
  const bar = $('.bar'), sections = $$('section[data-ground]');
  let last = scrollY, tops = [], ground = '';
  const update = () => {
    const y = scrollY;
    bar.classList.toggle('solid', y > 24);
    if (Math.abs(y - last) > 6) { bar.classList.toggle('away', y > last && y > 260); last = y; }
    const now = sections[tops.findLastIndex(top => top <= y + 34)]?.dataset.ground;
    if (now && now !== ground) document.body.dataset.ground = ground = now;
  };
  addEventListener('scroll', update, { passive: true });
  new ResizeObserver(() => { tops = sections.map(s => s.offsetTop); update(); }).observe(document.body);
}

/* ---------- a handset with a cord you can grab ---------- */
function phone(section, { angle, slack, far, travel }) {
  const hand = $('.handset:not(.shade)', section), shade = $('.shade', section), canvas = $('.cord', section);
  const rope = new Rope(32), pose = { a: angle, va: 0, off: still ? 0 : 1, vo: 0 }, pulses = [];
  let g, laid = false, look = 0, ring = 0, over = false, placed = '';

  // the idle sway is a browser animation, off the main thread; the cord reads its clock to stay attached
  const PERIOD = 7850, sway = still ? [] : [hand, shade].map(el => el.animate(
    { rotate: Array.from({ length: 33 }, (_, i) => `${0.9 * Math.sin(i / 32 * TAU)}deg`) }, { duration: PERIOD, iterations: Infinity }));
  const swung = () => still ? 0 : 0.9 * Math.sin(sway[0].currentTime / PERIOD * TAU) * Math.PI / 180;

  const measure = () => {
    g = { x: hand.offsetLeft, y: hand.offsetTop, w: hand.offsetWidth, h: hand.offsetHeight, W: section.clientWidth, H: section.offsetHeight };
    g.r = clamp(g.W / 96, 9, 14);
    laid = false;
  };
  // where the cord plugs in, after the handset has been turned
  const plug = () => {
    const a = pose.a * Math.PI / 180, s = swung(), dx = (646 - 330) / 660 * g.w, dy = (161 - 131) / 262 * g.h;
    const x = pose.off * g.w * 1.1 + dx * Math.cos(a) - dy * Math.sin(a), y = -pose.off * g.w * 0.25 + dx * Math.sin(a) + dy * Math.cos(a);
    return [g.x + g.w / 2 + x * Math.cos(s) - y * Math.sin(s), g.y + g.h / 2 + x * Math.sin(s) + y * Math.cos(s)];
  };
  const place = () => {
    const x = pose.off * g.w * 1.1, y = -pose.off * g.w * 0.25, k = g.w / 660, turn = `rotate(${pose.a.toFixed(2)}deg)`;
    const now = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) ${turn}`;
    if (now === placed) return;                      // at rest there is nothing to restyle
    hand.style.transform = placed = now;
    shade.style.transform = `translate(${(x + 20 * k + 6).toFixed(1)}px, ${(y + 34 * k + 6).toFixed(1)}px) ${turn}`;
  };

  const stage = new Stage(canvas, (ctx, w, h, t, dt) => {
    if (!g || g.W !== section.clientWidth || g.H !== section.offsetHeight) measure();
    // springs: slide in, then lean a little towards the pointer
    pose.vo += (-pose.off * 60 - pose.vo * 11) * dt; pose.off += pose.vo * dt;
    const shake = ring > 0 ? Math.sin(t * 70) * 2.2 : 0; ring -= dt;
    const goal = angle + look * 5 + pose.off * 26;
    pose.va += ((goal - pose.a) * 46 - pose.va * 7) * dt; pose.a += pose.va * dt;
    const keep = pose.a; pose.a += shake; place();
    const [ax, ay] = plug(), [bx, by] = far(g);
    pose.a = keep;
    if (!laid) {
      const p = pose.off; pose.off = 0; const [hx, hy] = plug(); pose.off = p;
      rope.length = Math.hypot(hx - bx, hy - by) * slack(g);
      rope.lay(ax, ay, bx, by, rope.length); laid = true;
      if (still) for (let i = 0; i < 1500; i++) rope.step(1 / 120, ax, ay, bx, by, 1500);
    }
    rope.update(dt, ax, ay, bx, by);
    while (pulses.length && t - pulses[0] > 3) pulses.shift();
    if (!still && t > (stage.next || 0)) { if (stage.next) pulses.push(t); stage.next = t + 3.2 + Math.random() * 2.4; }
    const voices = pulses.map(p => travel((t - p) / 2.2)), loud = 0.6 + 0.5 * speech(t * 1.6);
    drawCoil(ctx, rope.line(), {
      turns: Math.round(rope.length / (g.r * 1.32)), radius: g.r, width: g.r * 0.56, ink: INK, back: BACK, shine: SHINE,
      taper: 0.025,
      swell: voices.length && (u => {
        let s = 0;
        for (const at of voices) { const q = (u - at) / 0.035; if (q * q < 9) s += Math.exp(-q * q) * loud; }
        return s;
      }),
    });
  }, pen);

  if (still) return stage;
  stage.seen = on => sway.forEach(a => on ? a.play() : a.pause());
  let mx = 0, my = 0;
  const local = e => { const b = section.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  section.addEventListener('pointermove', e => {
    const [x, y] = local(e);
    if (rope.held > 0) { rope.hx = x; rope.hy = y; }
    else if (over) rope.push(x, y, clamp(x - mx, -40, 40), clamp(y - my, -40, 40));
    if (e.pointerType === 'mouse' && rope.held <= 0) section.style.cursor = rope.nearest(x, y)[1] < 30 ? 'grab' : '';
    look = x / section.clientWidth - 0.5; mx = x; my = y; over = true;
  });
  section.addEventListener('pointerleave', () => { over = false; look = 0; });
  section.addEventListener('pointerdown', e => {
    const [x, y] = local(e), [i, d] = rope.nearest(x, y);
    if (e.pointerType !== 'mouse' || d > 34 || e.target.closest('a, button')) return;
    rope.held = i; rope.hx = x; rope.hy = y; section.style.cursor = 'grabbing'; e.preventDefault();
  });
  addEventListener('pointerup', () => { if (rope.held > 0) { rope.held = -1; section.style.cursor = ''; } });
  let sy = scrollY;
  addEventListener('scroll', () => {
    const d = clamp(scrollY - sy, -60, 60); sy = scrollY;
    if (stage.visible) for (let i = 1; i < rope.n - 1; i++) rope.py[i] += d * 0.035;
  }, { passive: true });
  stage.ringFor = s => { ring = s; };
  stage.pulse = () => pulses.push(performance.now() / 1000);
  return stage;
}

const hero = $('.hero');
const heroPhone = phone(hero, {
  angle: 112, slack: () => 1.07,
  far: g => g.W > 860 ? [-50, g.H - 44] : [-40, g.H + 40],
  travel: k => k,                                   // the voice leaves the handset
});
$('button.handset', hero).addEventListener('click', () => {
  dialTone(1.1);
  heroPhone.ringFor?.(1.1);
  [0, 220, 440].forEach(d => setTimeout(() => heroPhone.pulse?.(), d));
});
phone($('.contact'), {
  angle: 187, slack: g => g.W > 860 ? 1.5 : g.W > 520 ? 1.03 : 1.12,
  far: g => g.W > 860 ? [g.W * 0.5, g.H + 70] : [-40, 160],
  travel: k => 1 - k,                               // and here it comes back
});

/* ---------- headline: opens up like a voice getting louder ---------- */
if (!still) {
  document.fonts.ready.then(() => {
    $$('.hero h1 span').forEach((s, i) => {
      const wide = getComputedStyle(s).fontStretch;
      s.animate([{ fontStretch: '75%', fontWeight: 300, opacity: 0 }, { opacity: 1, offset: 0.25 }, { fontStretch: wide, fontWeight: 700, opacity: 1 }],
        { duration: 1000, delay: 60 + i * 110, easing: 'cubic-bezier(.2,.9,.2,1)', fill: 'backwards' });
    });
  });
}

/* ---------- the pause: two versions of the same moment, in real time ---------- */
{
  const LEAD = 0.95, REPLY = 1.35;
  const lanes = $$('.lane').map(el => {
    const lane = { el, gap: +el.dataset.gap, n: $('.n', el), out: $('output', el), start: null, inked: 0 };
    const perSec = w => clamp(w / 3.7, 104, 460);
    lane.stage = new Stage($('canvas', el), (ctx, w, h, t, dt) => {
      const rate = perSec(w), now = lane.start === null ? (still ? 99 : -LEAD) : t - lane.start - LEAD;
      const mid = h * 0.68, tall = Math.min(h * 0.27, 42), end = Math.min(w + 10, (now + LEAD) * rate), split = (lane.gap + LEAD) * rate;
      el.style.setProperty('--x', `${LEAD * rate}px`);
      // only the newest stretch is drawn, like the pen of a chart recorder
      if (!dt || end < lane.inked) lane.inked = 0;
      const r = lane.stage?.r || 1, edge = Math.floor(Math.max(0, lane.inked - 8) * r) / r;
      const trace = (from, to, colour) => {
        if (to <= from) return;
        ctx.beginPath();
        for (let x = from + 2 * Math.max(0, Math.floor((edge - 12 - from) / 2)); x <= to; x += 2) {
          const s = x / rate - LEAD;
          let loud = 0;
          if (s < 0) loud = speech(s * 1.3, 2) * smooth((s + LEAD) / 0.12) * smooth(-s / 0.1);
          else if (s > lane.gap) loud = speech(s - lane.gap, 5.2) * smooth((s - lane.gap) / 0.06) * smooth((lane.gap + REPLY - s) / 0.16);
          ctx.lineTo(x, mid + Math.sin(x * 0.4) * loud * tall);
        }
        ctx.lineWidth = 6; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = colour; ctx.stroke();
      };
      ctx.save(); ctx.beginPath(); ctx.rect(edge, 0, w, h); ctx.clip(); ctx.clearRect(edge, 0, w, h);
      ctx.fillStyle = '#dcd8d0'; ctx.fillRect(edge, mid - 1, w, 2);
      trace(-4, Math.min(end, split), INK);
      trace(split, end, RED);
      ctx.restore(); lane.inked = end;
      const shown = clamp(now, 0, lane.gap).toFixed(1);
      if (lane.n.textContent !== shown) lane.n.textContent = shown;
      lane.out.style.opacity = now >= 0 ? 1 : 0;
      return lane.start !== null && end < w + 10;
    });
    lane.stage.keep = true;
    return lane;
  });
  const run = (lane, delay = 0) => {
    if (still) return;                              // already drawn in full, so only the sound plays
    lane.start = performance.now() / 1000 + delay; lane.stage.kick();
  };
  if (!still) once($('.lanes'), () => lanes.forEach(l => run(l)), 0.6);
  $('.hear').addEventListener('click', () => {
    let at = 0.1;
    for (const l of lanes) {                        // one after the other, so you can hear each silence
      run(l, at);
      mumble(at + 0.04, LEAD - 0.1, 118);
      mumble(at + LEAD + l.gap, REPLY - 0.12, 196);
      at += LEAD + l.gap + REPLY + 0.55;
    }
  });
}

/* ---------- one call: live captions, and the line that carries them ---------- */
{
  const box = $('.talk'), rows = $$('li', box).map(el => ({ el, kind: el.dataset.line, level: 0, goal: 0.05 }));
  for (const row of rows) {
    const p = $('.said p + p', row.el);
    row.words = p.textContent.split(' ').map((w, i, all) => {
      const s = document.createElement('i');
      s.textContent = i < all.length - 1 ? w + ' ' : w;
      return s;
    });
    p.replaceChildren(...row.words);
  }
  const speak = async row => {
    if (row.said) return;
    row.said = true; row.el.classList.add('on'); row.goal = 1;
    for (const w of row.words) {
      w.classList.add('on');
      if (!still) await wait(/…/.test(w.textContent) ? 620 : 105 + w.textContent.length * 14);
    }
    row.goal = 0.16;
  };
  const measure = () => rows.forEach(r => { r.top = r.el.offsetTop; r.tall = r.el.offsetHeight; });
  new ResizeObserver(measure).observe(box);
  measure();
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting || e.boundingClientRect.top < 0) { io.unobserve(e.target); speak(rows.find(r => r.el === e.target)); }
  }), { rootMargin: '0px 0px -34% 0px', threshold: 0.3 });
  if (still) rows.forEach(r => { speak(r); r.level = 1; });       // the whole call is there from the start
  else rows.forEach(r => io.observe(r.el));

  new Stage($('canvas', box), (ctx, w, h, t, dt) => {
    const view = box.getBoundingClientRect().top, cx = w / 2, reach = Math.min(w * 0.36, 58), thick = w > 80 ? 7 : 5;
    for (const r of rows) {
      if (!still) {
        r.level += (r.goal - r.level) * Math.min(1, dt * 7);
        if (view + r.top + r.tall < -60 || view + r.top > innerHeight + 60) continue;
      }
      const a = r.top, b = r.top + r.tall, colour = r.kind === 'agent' || r.kind === 'work' ? RED : INK;
      if (r.kind === 'work') {                     // coils while it works, then speaks
        const rad = reach * 0.5 * smooth(r.level * 1.6);
        drawCoil(ctx, [cx, a, cx, (a + b) / 2, cx, b], { turns: r.tall / 17, radius: Math.max(rad, 0.01), width: thick, ink: RED, back: '#8c1c12', shine: 'rgba(255,255,255,.4)', phase: -t * 5 * r.level, taper: 0.14 });
        continue;
      }
      const pts = [];
      for (let y = a; y < b + 1.5; y += 1.5) {
        const edge = smooth(Math.min(y - a, b - y) / 38);
        const loud = r.kind === 'flat' ? (Math.sin(t * 2.2) > 0.1 ? 0.35 : 0) * r.level : r.level * speech(y * 0.018 - t * 1.5, a);
        pts.push(cx + Math.sin(y * 0.36 - t * 16) * reach * edge * loud, y);
      }
      drawLine(ctx, pts, thick, colour);
    }
    const last = rows[rows.length - 1];            // she has hung up: the line goes flat
    drawLine(ctx, [cx, last.top + last.tall, cx, h + 10], thick, INK);
  }, pen);
}

/* ---------- 300 bars, 1,000 calls each ---------- */
{
  const N = 300, canvas = $('.bars'), count = $('.count'), plus = $('.plus'), shape = [], live = new Float32Array(N);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bumps = Array.from({ length: 26 }, () => [rnd() * N, 3 + rnd() * 9, 0.3 + rnd() * 0.7]);
  for (let i = 0; i < N; i++) {
    let v = 0.05;
    for (const [c, s, a] of bumps) v = Math.max(v, a * Math.exp(-(((i - c) / s) ** 2)));
    shape.push(v * (0.72 + 0.28 * rnd()));
  }
  let began = still ? -99 : null, mx = -999, shown = 0;
  new Stage(canvas, (ctx, w, h, t, dt) => {
    const p = began === null ? 0 : clamp((t - began) / 2), step = w / N;
    ctx.fillStyle = INK;
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5) * step, near = Math.exp(-(((x - mx) / 70) ** 2));
      const up = smooth((p * 1.12 - i / N) * 9);
      const goal = up * clamp(shape[i] * (1 + (still ? 0 : 0.16 * Math.sin(t * 2.3 + i * 0.21))) + near * 0.4 * (0.5 + 0.5 * Math.sin(t * 9 + i * 0.8)));
      live[i] += (goal - live[i]) * (dt ? Math.min(1, dt * 11) : 1);
      const tall = Math.max(2, live[i] * h);
      ctx.fillRect(x - step * 0.31, (h - tall) / 2, step * 0.62, tall);
    }
    if (began !== null && (p === 1 || t - shown > 0.06)) {
      shown = t;
      const s = (Math.round(p * N) * 1000).toLocaleString('en-US');
      if (count.textContent !== s) { count.textContent = s; plus.style.opacity = p < 1 ? 0 : 1; }
    }
  });
  if (!still) {
    once(canvas, () => { began = performance.now() / 1000; }, 0.12);
    canvas.addEventListener('pointermove', e => { mx = e.offsetX; });
    canvas.addEventListener('pointerleave', () => { mx = -999; });
  }
  const since = $('.since');
  since.hidden = false;
  const tick = () => { $('b', since).textContent = Math.max(1, Math.round((performance.now() - opened) / 8760)); };
  tick(); setInterval(tick, 2000);
}

/* ---------- Jarvis: hears a request, reads the screen, taps ---------- */
{
  const demo = $('.demo'), screen = $('.screen', demo), ring = $('.ring', demo), say = $('.say', demo);
  const field = $('.type span', demo), sent = $('q.out', demo);
  let visible = false, wake = () => {};
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }, { threshold: 0.3 }).observe(demo);
  const ready = () => visible ? null : new Promise(r => { wake = r; });
  const show = v => $$('.view', demo).forEach(el => el.classList.toggle('on', el.dataset.v === v));
  const tell = async (text, who) => {
    say.style.opacity = 0; await wait(260);
    say.textContent = text; say.classList.toggle('jv', who === 'jarvis'); say.style.opacity = 1;
  };
  const ringTo = el => {
    const a = el.getBoundingClientRect(), b = screen.getBoundingClientRect();
    ring.style.width = `${a.width + 12}px`; ring.style.height = `${a.height + 12}px`;
    ring.style.transform = `translate(${a.left - b.left - 6}px, ${a.top - b.top - 6}px)`;
  };
  const tap = async name => {
    const el = $(`[data-t=${name}]`, demo), peers = $$('i, p, b', el.parentElement).slice(0, 7);
    ring.classList.add('on');
    for (const p of peers) { if (p === el) break; ringTo(p); await wait(190); }   // reads its way there
    ringTo(el); await wait(620);
    ring.classList.add('tap'); await wait(340); ring.classList.remove('tap', 'on');
  };
  const play = async () => {
    for (;;) {
      await ready();
      sent.classList.remove('on'); field.textContent = ''; show('home');
      await tell('“Tell Maa I’ve reached.”'); await wait(1500);
      await tap('msg'); show('list'); await wait(650);
      await tap('maa'); show('chat'); await wait(550);
      for (const ch of 'I’ve reached.') { field.textContent += ch; await wait(48); }
      await wait(250); await tap('send');
      field.textContent = ''; sent.classList.add('on'); await wait(500);
      await tell('“Done. I told her you’ve reached.”', 'jarvis'); await wait(3800);
    }
  };
  if (still) { show('chat'); sent.classList.add('on'); say.textContent = '“Tell Maa I’ve reached.”'; } else play();
  once($('.race'), () => $('.race').classList.add('go'), 0.8);
}
