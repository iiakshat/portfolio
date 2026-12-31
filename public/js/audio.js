// Phone sounds, made in the browser. Nothing plays until the visitor presses something.

let ac, out;
const KEY = 'tones';
export let tonesOn = localStorage.getItem(KEY) !== 'off';
export function setTones(on) { tonesOn = on; localStorage.setItem(KEY, on ? 'on' : 'off'); }

function audio() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    // Squeeze everything through a phone line: roughly 300 Hz to 3400 Hz.
    const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 300;
    lp.type = 'lowpass'; lp.frequency.value = 3400;
    out = ac.createGain(); out.gain.value = 0.5;
    out.connect(hp).connect(lp).connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function tone(freq, at, dur, gain, type = 'sine') {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(gain, at + 0.008);
  g.gain.setValueAtTime(gain, at + dur - 0.02);
  g.gain.linearRampToValueAtTime(0, at + dur);
  o.connect(g).connect(out); o.start(at); o.stop(at + dur + 0.02);
  return g;
}

const ROW = [697, 770, 852, 941], COL = [1209, 1336, 1477], KEYS = ['123', '456', '789', '*0#'];
/** The real two-tone signal each phone key sends. */
export function dtmf(key) {
  if (!tonesOn) return;
  const r = KEYS.findIndex(s => s.includes(key));
  if (r < 0) return;
  const t = audio().currentTime + 0.01;
  tone(ROW[r], t, 0.13, 0.11); tone(COL[KEYS[r].indexOf(key)], t, 0.13, 0.11);
}

/** Indian dial tone: 400 Hz, wobbling at 25 Hz. */
export function dialTone(dur = 1.1) {
  const a = audio(), t = a.currentTime + 0.01, g = tone(400, t, dur, 0.16);
  const wob = a.createOscillator(), depth = a.createGain();
  wob.frequency.value = 25; depth.gain.value = 0.07;
  wob.connect(depth).connect(g.gain); wob.start(t); wob.stop(t + dur - 0.03);
}

const VOWELS = [[730, 1090, 2440], [530, 1840, 2480], [390, 1990, 2550], [570, 840, 2410], [640, 1190, 2390]];
/** A wordless mumble: a buzzing source pushed through moving vowel formants. */
export function mumble(delay, dur, pitch) {
  const a = audio(), t0 = a.currentTime + delay;
  const src = a.createOscillator(), amp = a.createGain();
  src.type = 'sawtooth'; amp.gain.setValueAtTime(0, t0);
  const bands = [0, 1, 2].map(i => {
    const f = a.createBiquadFilter(), g = a.createGain();
    f.type = 'bandpass'; f.Q.value = 8 + i * 3; g.gain.value = [1.5, 0.9, 0.4][i];
    src.connect(f).connect(g).connect(amp);
    return f;
  });
  amp.connect(out);
  const beats = Math.max(2, Math.round(dur / 0.17)), step = dur / beats;
  for (let i = 0; i < beats; i++) {
    const t = t0 + i * step, v = VOWELS[(i * 2 + (pitch > 150 ? 1 : 0)) % VOWELS.length];
    bands.forEach((f, j) => f.frequency.setTargetAtTime(v[j], t, 0.03));
    src.frequency.setTargetAtTime(pitch * (1.12 - 0.22 * (i / beats) + 0.07 * Math.sin(i * 2.4)), t, 0.04);
    amp.gain.setTargetAtTime(0.42, t, 0.018);
    amp.gain.setTargetAtTime(0.05, t + step * 0.62, 0.03);
  }
  amp.gain.setTargetAtTime(0, t0 + dur - 0.05, 0.025);
  src.start(t0); src.stop(t0 + dur + 0.25);
}
