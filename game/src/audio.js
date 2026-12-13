// audio.js — tiny WebAudio bleeps, synthesised live. No files, no network, mutable.
let context = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

// Browsers only unlock audio after a user gesture; main.js calls this on the
// first click or keypress so the first battle sound is not swallowed.
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume();
}

function ensureContext() {
  if (context) return context;
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  context = new AudioCtor();
  return context;
}

function tone(freq, startOffset, duration, type, volume, slideTo) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  if (ctx.state === 'suspended') ctx.resume();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const start = ctx.currentTime + startOffset;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

const RECIPES = {
  select: () => tone(660, 0, 0.07, 'sine', 0.05),
  move: () => tone(330, 0, 0.09, 'triangle', 0.05, 440),
  swing: () => tone(220, 0, 0.12, 'sawtooth', 0.04, 110),
  shot: () => { tone(980, 0, 0.08, 'square', 0.035, 520); tone(1400, 0.02, 0.06, 'sine', 0.03); },
  hit: () => { tone(160, 0, 0.16, 'triangle', 0.09, 70); tone(90, 0, 0.2, 'sine', 0.08, 50); },
  miss: () => tone(520, 0, 0.14, 'sine', 0.045, 300),
  ability: () => { tone(523, 0, 0.12, 'triangle', 0.06); tone(784, 0.09, 0.14, 'triangle', 0.06); },
  mend: () => { tone(659, 0, 0.12, 'sine', 0.06); tone(880, 0.1, 0.16, 'sine', 0.06); },
  bell: () => { tone(392, 0, 0.5, 'sine', 0.1); tone(587, 0, 0.42, 'sine', 0.05); tone(784, 0, 0.3, 'sine', 0.03); },
  down: () => tone(300, 0, 0.35, 'triangle', 0.08, 60),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.24, 'triangle', 0.07)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.16, 0.28, 'triangle', 0.07)),
  turn: () => tone(440, 0, 0.08, 'sine', 0.04, 587),
};

export function playSound(name) {
  if (muted) return;
  const recipe = RECIPES[name];
  if (recipe) {
    try { recipe(); } catch { /* audio is decoration; never break a turn for it */ }
  }
}

export function soundNames() { return Object.keys(RECIPES); }
