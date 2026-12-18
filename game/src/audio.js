// Tiny WebAudio synth: no audio files, every sound is generated. Starts only
// after a user gesture (browser policy); ?shot= staging never touches it.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, { type = 'sine', dur = 0.16, gain = 0.12, delay = 0, slide = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise({ dur = 0.12, gain = 0.06, delay = 0, freq = 1400 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { noise({ dur: 0.09, freq: 2200, gain: 0.05 }); },
  play(rank = 5) { noise({ dur: 0.14, freq: 900, gain: 0.09 }); tone(220 + rank * 28, { type: 'triangle', dur: 0.18, gain: 0.08 }); },
  clash() { tone(140, { type: 'square', dur: 0.14, gain: 0.07, slide: -60 }); noise({ dur: 0.18, freq: 600, gain: 0.1 }); },
  win() { [523, 659, 784].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.22, delay: i * 0.07, gain: 0.1 })); },
  lose() { [392, 330, 262].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.24, delay: i * 0.08, gain: 0.1 })); },
  heal() { tone(660, { dur: 0.25, gain: 0.07, slide: 240 }); },
  shield() { tone(440, { type: 'triangle', dur: 0.2, gain: 0.08 }); tone(880, { dur: 0.16, delay: 0.05, gain: 0.05 }); },
  gather() { [330, 440, 550].forEach((f, i) => tone(f, { dur: 0.14, delay: i * 0.05, gain: 0.06 })); },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', dur: 0.3, delay: i * 0.11, gain: 0.11 })); },
  dirge() { [330, 294, 262, 196].forEach((f, i) => tone(f, { type: 'sine', dur: 0.42, delay: i * 0.18, gain: 0.11 })); },
  click() { tone(740, { type: 'triangle', dur: 0.06, gain: 0.05 }); },
};
