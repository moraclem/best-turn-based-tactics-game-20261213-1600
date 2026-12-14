// Tiny WebAudio synth: every sound is generated, nothing is loaded.
// A soft pentatonic pluck palette fits the terrace-at-dusk mood.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (typeof window === 'undefined') return null; // headless logic tests
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// One plucked note with a quick decay envelope.
function pluck(freq, delay = 0, dur = 0.22, gain = 0.12, type = 'triangle') {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

// Filtered noise burst for splashes, shoves and thunder.
function noiseBurst(delay = 0, dur = 0.3, gain = 0.1, cutoff = 900) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t = ac.currentTime + delay;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];

export const sfx = {
  select() { pluck(SCALE[4], 0, 0.12, 0.06); },
  move() { pluck(SCALE[2], 0, 0.14, 0.05); pluck(SCALE[3], 0.07, 0.14, 0.05); },
  hit() { noiseBurst(0, 0.16, 0.14, 1400); pluck(147, 0, 0.18, 0.1, 'square'); },
  miss() { noiseBurst(0, 0.22, 0.05, 2600); },
  fall() { pluck(392, 0, 0.3, 0.09); pluck(262, 0.1, 0.34, 0.09); noiseBurst(0.16, 0.2, 0.1, 700); },
  splash() { noiseBurst(0, 0.4, 0.09, 800); },
  gate() { pluck(196, 0, 0.4, 0.1, 'sawtooth'); noiseBurst(0.05, 0.6, 0.08, 600); },
  thunder() { noiseBurst(0, 0.5, 0.16, 3200); pluck(98, 0, 0.4, 0.1, 'sawtooth'); },
  heal() { pluck(SCALE[5], 0, 0.3, 0.08); pluck(SCALE[7], 0.12, 0.36, 0.08); },
  death() { pluck(220, 0, 0.4, 0.1); pluck(165, 0.16, 0.5, 0.1); },
  turn() { pluck(SCALE[0], 0, 0.2, 0.07); pluck(SCALE[2], 0.1, 0.24, 0.07); },
  victory() { [0, 2, 4, 5, 7].forEach((n, i) => pluck(SCALE[n], i * 0.13, 0.5, 0.1)); },
  defeat() { [4, 3, 2, 0].forEach((n, i) => pluck(SCALE[n], i * 0.18, 0.5, 0.09)); },
};
