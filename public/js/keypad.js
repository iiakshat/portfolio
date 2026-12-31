// "For other projects, press a number."
import { Stage, still } from './cord.js';
import { dtmf, setTones, tonesOn } from './audio.js';
import { scenes } from './scenes.js';

const dial = document.querySelector('.dial'), canvas = dial.querySelector('.scene');
const keys = [...dial.querySelectorAll('.keys button')], articles = [...dial.querySelectorAll('article')];
const pointer = { x: 0, y: 0, on: false, clicks: 0 }, narrow = matchMedia('(max-width: 860px)');
const POSE = { 1: 7, 6: 3 };                       // the moment to freeze on when motion is reduced
let current = null, state = {}, began = 0;

const stage = new Stage(canvas, (ctx, w, h, t, dt) => {
  if (!current) return;
  const k = w / 800;
  ctx.scale(k, k);
  scenes[current](ctx, still ? POSE[current] ?? 3.6 : Math.max(0, t - began), dt, { x: pointer.x / k, y: pointer.y / k, on: pointer.on, clicks: pointer.clicks }, state);
});

function choose(key, quiet) {
  if (!quiet) dtmf(key);
  if (key === current) return;
  current = key; state = {}; began = performance.now() / 1000; pointer.clicks = 0;
  keys.forEach(b => b.setAttribute('aria-pressed', b.dataset.k === key));
  articles.forEach(a => a.classList.toggle('on', a.id === `p${key}`));
  canvas.style.cursor = key === '3' ? 'pointer' : '';
  stage.paint(began, 0); stage.kick();
  // on a phone the drawing sits below the keys, so bring both into view once and then stay put
  if (!quiet && narrow.matches && canvas.getBoundingClientRect().bottom > innerHeight) dial.querySelector('.pad').scrollIntoView();
}

keys.forEach(b => b.addEventListener('click', () => choose(b.dataset.k)));
dial.querySelectorAll('.keys a').forEach(a => a.addEventListener('pointerdown', () => dtmf(a.dataset.k)));

let inView = false;
new IntersectionObserver(([e]) => { inView = e.isIntersecting; }, { threshold: 0.35 }).observe(dial.querySelector('.ivr'));
addEventListener('keydown', e => {
  if (!inView || e.ctrlKey || e.metaKey || e.altKey || e.repeat || !/^[1-9]$/.test(e.key)) return;
  const b = keys.find(k => k.dataset.k === e.key);
  choose(e.key); b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 140);
});

canvas.addEventListener('pointermove', e => { pointer.x = e.offsetX; pointer.y = e.offsetY; pointer.on = true; });
canvas.addEventListener('pointerleave', () => { pointer.on = false; });
canvas.addEventListener('click', e => { pointer.x = e.offsetX; pointer.y = e.offsetY; pointer.clicks++; });

const box = document.getElementById('tones');
box.checked = tonesOn;
box.addEventListener('change', () => setTones(box.checked));

choose('1', true);
