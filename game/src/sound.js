// sound.js — every noise the Bright Argument makes, synthesised on the fly.
// No audio files: a handful of oscillators and one filtered noise buffer
// cover thrust, scans, discoveries and the dockyard till.

let ctx = null;
let master = null;
let thrustGain = null;

export function wakeAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);

  // A looping breath of filtered noise stands in for the drive.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  thrustGain = ctx.createGain();
  thrustGain.gain.value = 0;
  noise.connect(filter).connect(thrustGain).connect(master);
  noise.start();
}

export function setThrust(level) {
  if (!ctx || !thrustGain) return;
  thrustGain.gain.setTargetAtTime(Math.min(0.16, level * 0.16), ctx.currentTime, 0.08);
}

function tone(freq, dur, type = 'sine', vol = 0.18, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  scan() { tone(880, 0.7, 'sine', 0.12, 1760); },
  found() { tone(660, 0.25, 'triangle', 0.16); tone(990, 0.4, 'triangle', 0.14, null, 0.12); },
  charted() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'triangle', 0.15, null, i * 0.11));
  },
  rescue() {
    [392, 523, 659].forEach((f, i) => tone(f, 0.5, 'sine', 0.16, null, i * 0.13));
  },
  salvage() { tone(220, 0.3, 'square', 0.06, 330); tone(440, 0.35, 'triangle', 0.12, null, 0.1); },
  dock() { tone(330, 0.4, 'sine', 0.14, 262); tone(196, 0.6, 'sine', 0.12, null, 0.15); },
  buy() { tone(1180, 0.18, 'triangle', 0.14); tone(1560, 0.28, 'triangle', 0.12, null, 0.09); },
  denied() { tone(180, 0.3, 'sawtooth', 0.07, 140); },
  bump() { tone(90, 0.35, 'sine', 0.22, 55); },
  alarm() { tone(740, 0.22, 'square', 0.06); tone(740, 0.22, 'square', 0.06, null, 0.3); },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.7, 'triangle', 0.15, null, i * 0.16));
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.8, 'sine', 0.14, null, i * 0.22));
  },
};
