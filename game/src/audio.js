// All sound is synthesised with WebAudio — no audio files, nothing to fetch.
// A soft pluck for pickups, a thock for chopping, a low howl at nightfall.

let ctx = null;
let muted = false;

/** Create the audio context on first user gesture (browsers demand one). */
export function ensureAudio() {
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      ctx = null;
    }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted || !ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(dur, gain, lowFreq) {
  if (muted || !ctx) return;
  const now = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowFreq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  src.connect(filter);
  filter.connect(amp);
  amp.connect(ctx.destination);
  src.start(now);
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.18, 70); },
  mine() { tone(420, 0.07, 'square', 0.1, 180); noiseBurst(0.06, 0.16, 2400); },
  pickup() { tone(660, 0.1, 'sine', 0.16, 990); },
  eat() { tone(300, 0.09, 'sine', 0.2, 180); setTimeout(() => tone(260, 0.09, 'sine', 0.16, 150), 110); },
  craft() { tone(520, 0.12, 'triangle', 0.2, 780); setTimeout(() => tone(780, 0.14, 'triangle', 0.18, 1040), 90); },
  build() { noiseBurst(0.16, 0.22, 500); tone(180, 0.14, 'triangle', 0.2, 120); },
  hurt() { tone(160, 0.22, 'sawtooth', 0.22, 60); },
  wolfHit() { tone(220, 0.12, 'sawtooth', 0.2, 90); },
  wolfDie() { tone(320, 0.4, 'sawtooth', 0.18, 50); },
  howl() { tone(420, 1.1, 'sine', 0.1, 640); setTimeout(() => tone(520, 0.9, 'sine', 0.08, 380), 350); },
  dawn() { tone(392, 0.3, 'sine', 0.12, 523); setTimeout(() => tone(523, 0.35, 'sine', 0.12, 659), 220); },
  dusk() { tone(330, 0.4, 'sine', 0.12, 220); },
  error() { tone(180, 0.12, 'square', 0.1, 140); },
  gameOver() { tone(262, 0.5, 'triangle', 0.18, 196); setTimeout(() => tone(196, 0.7, 'triangle', 0.16, 131), 420); },
};
