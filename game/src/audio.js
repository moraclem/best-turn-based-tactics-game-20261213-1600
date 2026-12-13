// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// Muted until the first user gesture creates the context (browser policy).

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.14, delay = 0) {
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 900;
  const amp = ac.createGain(); amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { tone(220, 0.12, 'sine', 0.05, 330); },
  shoot() { tone(1180, 0.16, 'sawtooth', 0.05, 320); },
  hit() { noiseBurst(0.14, 0.16); tone(140, 0.16, 'square', 0.08, 70); },
  crit() { noiseBurst(0.22, 0.18); tone(880, 0.24, 'square', 0.08, 220); tone(1320, 0.18, 'triangle', 0.05, 660, 0.04); },
  miss() { tone(520, 0.2, 'sine', 0.06, 240); },
  heal() { tone(523, 0.18, 'sine', 0.08); tone(784, 0.26, 'sine', 0.08, null, 0.1); },
  ward() { tone(392, 0.3, 'triangle', 0.09, 587); },
  mark() { tone(1046, 0.14, 'triangle', 0.08); tone(1046, 0.14, 'triangle', 0.06, null, 0.16); },
  bomb() { noiseBurst(0.45, 0.26); tone(90, 0.45, 'sine', 0.2, 40); },
  shove() { noiseBurst(0.1, 0.12); tone(180, 0.14, 'square', 0.07, 90); },
  death() { tone(330, 0.5, 'sawtooth', 0.07, 55); noiseBurst(0.35, 0.1, 0.05); },
  turn() { tone(440, 0.12, 'triangle', 0.07); tone(587, 0.16, 'triangle', 0.07, null, 0.1); },
  enemyTurn() { tone(196, 0.22, 'sawtooth', 0.06, 147); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.17)); },
};
