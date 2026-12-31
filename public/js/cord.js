// The phone cord: a coiled line that can hang, stretch, carry a voice, or go flat.
// Everything the site draws with a line goes through this file.

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A canvas that keeps itself sharp and only runs while it is on screen.
 * draw can return false when nothing is moving any more; kick() starts it again.
 */
export class Stage {
  constructor(canvas, draw, pen) {
    this.canvas = canvas;
    this.pen = pen?.(canvas);
    this.ctx = this.pen || canvas.getContext('2d');
    this.draw = draw;
    this.visible = false;
    this.w = this.h = 0;
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.seen?.(this.visible);
      if (this.visible) this.kick();
    }).observe(canvas);
  }
  resize() {
    const r = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.w = w; this.h = h; this.r = r;
    this.canvas.width = Math.round(w * r);
    this.canvas.height = Math.round(h * r);
    this.paint(performance.now() / 1000, 0);
  }
  kick() {
    if (!this.raf) this.raf = requestAnimationFrame(t => this.tick(t));
  }
  tick(ms) {
    this.raf = 0;
    if (!this.visible) { this.last = 0; return; }
    const dt = this.last ? Math.min(0.05, (ms - this.last) / 1000) : 1 / 60;
    this.last = ms;
    if (!still) this.kick();          // booked first, so one bad frame can never stop the animation
    if (this.paint(ms / 1000, dt) === false) { cancelAnimationFrame(this.raf); this.raf = this.last = 0; }
  }
  paint(t, dt) {
    if (!this.w) return;
    if (still) t = 7;                  // with reduced motion every drawing is one frozen moment
    const { ctx, w, h, r } = this;
    if (this.pen) { ctx.clear(w, h, r); return this.draw(ctx, w, h, t, dt); }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.keep) ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(r, 0, 0, r, 0, 0);
    return this.draw(ctx, w, h, t, dt);
  }
}

/** A rope pinned at both ends (Verlet integration, so it swings and settles by itself). */
export class Rope {
  constructor(n = 30) {
    this.n = n;
    this.x = new Float32Array(n); this.y = new Float32Array(n);
    this.px = new Float32Array(n); this.py = new Float32Array(n);
    this.held = -1;
    this.left = 0;
  }
  lay(ax, ay, bx, by, length) {
    this.seg = length / (this.n - 1);
    for (let i = 0; i < this.n; i++) {
      const u = i / (this.n - 1);
      this.x[i] = this.px[i] = lerp(ax, bx, u);
      this.y[i] = this.py[i] = lerp(ay, by, u) + Math.sin(u * Math.PI) * length * 0.12;
    }
  }
  update(dt, ax, ay, bx, by, gravity = 1500) {
    const H = 1 / 120;
    this.left = Math.min(this.left + dt, 0.05);
    while (this.left >= H) { this.step(H, ax, ay, bx, by, gravity); this.left -= H; }
  }
  step(h, ax, ay, bx, by, g) {
    const { n, x, y, px, py, seg } = this, last = n - 1;
    for (let i = 1; i < last; i++) {
      const vx = (x[i] - px[i]) * 0.992, vy = (y[i] - py[i]) * 0.992;
      px[i] = x[i]; py[i] = y[i];
      x[i] += vx; y[i] += vy + g * h * h;
    }
    for (let k = 0; k < 14; k++) {
      x[0] = ax; y[0] = ay; x[last] = bx; y[last] = by;
      if (this.held > 0) { x[this.held] = this.hx; y[this.held] = this.hy; }
      for (let i = 0; i < last; i++) {
        const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i];
        const d = Math.hypot(dx, dy) || 1, f = (d - seg) / d / 2;
        const a = i === 0 || i === this.held ? 0 : 1, b = i + 1 === last || i + 1 === this.held ? 0 : 1;
        const s = a + b ? 2 / (a + b) : 0;
        x[i] += dx * f * a * s; y[i] += dy * f * a * s;
        x[i + 1] -= dx * f * b * s; y[i + 1] -= dy * f * b * s;
      }
    }
  }
  nearest(mx, my) {
    let best = -1, d = Infinity;
    for (let i = 1; i < this.n - 1; i++) {
      const q = Math.hypot(this.x[i] - mx, this.y[i] - my);
      if (q < d) { d = q; best = i; }
    }
    return [best, d];
  }
  /** Knock the rope: pushes every point near (mx, my) by (dx, dy). */
  push(mx, my, dx, dy, reach = 90) {
    for (let i = 1; i < this.n - 1; i++) {
      const d = Math.hypot(this.x[i] - mx, this.y[i] - my);
      if (d < reach) {
        const f = (1 - d / reach) * 0.32;
        this.px[i] -= dx * f; this.py[i] -= dy * f;
      }
    }
  }
  /** Smooth centre line through the rope's points. */
  line(per = 7) {
    const { n, x, y } = this, out = this.path ??= new Float32Array(((n - 1) * per + 1) * 2);
    let o = 0;
    for (let i = 0; i < n - 1; i++) {
      const p = Math.max(0, i - 1), q = i + 1, r = Math.min(n - 1, i + 2);
      for (let j = 0; j < per; j++) {                  // Catmull-Rom
        const t = j / per, t2 = t * t, t3 = t2 * t, a = (2 * t2 - t - t3) / 2, b = (2 - 5 * t2 + 3 * t3) / 2, c = (t + 4 * t2 - 3 * t3) / 2, d = (t3 - t2) / 2;
        out[o++] = a * x[p] + b * x[i] + c * x[q] + d * x[r];
        out[o++] = a * y[p] + b * y[i] + c * y[q] + d * y[r];
      }
    }
    out[o++] = x[n - 1]; out[o] = y[n - 1];
    return out;
  }
}

/**
 * Points along a coiled cord, four numbers each: x, y, and the cosine and sine of the angle round the loop.
 * Cosine above zero is the half of a loop nearest to you.
 * line: flat [x, y, x, y, ...]   turns: number of coils (constant, so stretching opens the loops)
 * swell(u): extra radius at u in 0..1, used for voices travelling down the line
 */
let len = new Float32Array(0), points = new Float32Array(0);         // reused, so there is no rubbish to collect 60 times a second
function coil(line, { turns, radius, phase = 0, swell, taper = 0.03 }) {
  const m = line.length / 2;
  if (len.length < m) len = new Float32Array(m);
  for (let i = 1; i < m; i++) len[i] = len[i - 1] + Math.hypot(line[2 * i] - line[2 * i - 2], line[2 * i + 1] - line[2 * i - 1]);
  const total = len[m - 1] || 1, N = Math.round(turns * 20);
  if (points.length < N * 4 + 4) points = new Float32Array(N * 4 + 4);
  const out = points.subarray(0, N * 4 + 4);
  for (let i = 0, k = 0; i <= N; i++) {
    let th = i / N * turns * TAU + phase;
    th += 0.3 * Math.sin(2 * th);                        // more points at the top and bottom, where the strand turns tightly
    const u = clamp((th - phase) / (turns * TAU)), s = u * total;
    while (k < m - 2 && len[k + 1] < s) k++;
    const f = clamp((s - len[k]) / (len[k + 1] - len[k] || 1));
    const x0 = line[2 * k], y0 = line[2 * k + 1], x1 = line[2 * k + 2], y1 = line[2 * k + 3];
    const d = Math.hypot(x1 - x0, y1 - y0) || 1, tx = (x1 - x0) / d, ty = (y1 - y0) / d;
    const c = Math.cos(th), q = Math.sin(th);
    const fade = smooth(u / taper) * smooth((1 - u) / taper);
    const r = radius * fade * (1 + (swell ? swell(u) : 0)), lean = radius * 0.6 * fade;
    out[4 * i] = lerp(x0, x1, f) - ty * r * q + tx * lean * c;
    out[4 * i + 1] = lerp(y0, y1, f) + tx * r * q + ty * lean * c;
    out[4 * i + 2] = c; out[4 * i + 3] = q;
  }
  return out;
}

/** Draw a coiled cord. ctx is a normal 2D context, or the faster pen from pen.js. */
export function drawCoil(ctx, line, o) {
  const p = coil(line, o), n = p.length / 4, { width, ink, back, shine } = o;
  if (ctx.coil) return ctx.coil(p, o);
  const front = new Path2D(), rear = new Path2D(), gloss = new Path2D();
  let was = null, glossy = false;
  for (let i = 0; i < n; i++) {
    const x = p[4 * i], y = p[4 * i + 1], q = p[4 * i + 3], near = p[4 * i + 2] >= 0, path = near ? front : rear, z = 4 * Math.max(0, i - 1);
    if (was !== near) { path.moveTo(p[z], p[z + 1]); was = near; }
    path.lineTo(x, y);
    const lit = near && shine && q > -0.75 && q < 0.35;
    if (lit) gloss[glossy ? 'lineTo' : 'moveTo'](x - width * 0.14, y - width * 0.18);
    glossy = lit;
  }
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = width; ctx.strokeStyle = back; ctx.stroke(rear);
  ctx.globalCompositeOperation = 'destination-out';      // a gap where the front of a loop passes over the back
  ctx.lineWidth = width + 3.5; ctx.strokeStyle = '#000'; ctx.stroke(front);
  ctx.globalCompositeOperation = 'source-over';
  ctx.lineWidth = width; ctx.strokeStyle = ink; ctx.stroke(front);
  if (shine) { ctx.lineWidth = width * 0.24; ctx.strokeStyle = shine; ctx.stroke(gloss); }
}

/** A plain line with round corners. pts: flat [x, y, x, y, ...] */
export function drawLine(ctx, pts, width, colour) {
  if (ctx.line) return ctx.line(pts, width, colour);
  ctx.beginPath();
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.stroke();
}

/** 0..1 loudness that rises and falls in syllables, like someone talking. */
export function speech(t, seed = 0) {
  const a = Math.sin(t * 13.1 + seed), b = Math.sin(t * 7.3 + seed * 2.1), c = Math.sin(t * 3.1 + seed * 0.7);
  return clamp(0.52 + 0.3 * a * b + 0.28 * b + 0.18 * c, 0.08, 1);
}
