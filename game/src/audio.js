// Glowcap Hollow — audio.js
// All sound is synthesized with WebAudio oscillators — no audio files.
// Everything is wrapped so a headless screenshot run (no user gesture, no
// audio device) never throws: sounds simply stay silent until unlocked.

let ctx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

// Call from a real user gesture (click / keypress). Safe to call any time.
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted || !ctx) return;
  try {
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  } catch {
    // Audio is decoration; never let it break the game.
  }
}

function noiseBurst(dur, vol, lowpass) {
  if (muted || !ctx) return;
  try {
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t0);
  } catch {
    // ignore
  }
}

export const sfx = {
  chop() { noiseBurst(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.18, 70); },
  gather() { tone(660, 0.09, 'sine', 0.16, 990); },
  pickup() { tone(520, 0.07, 'sine', 0.14, 780); },
  craft() { tone(523, 0.1, 'triangle', 0.18); setTimeout(() => tone(784, 0.14, 'triangle', 0.18), 90); },
  hit() { noiseBurst(0.08, 0.3, 1400); tone(220, 0.07, 'square', 0.1, 110); },
  hurt() { tone(180, 0.18, 'sawtooth', 0.16, 70); },
  enemyDie() { tone(420, 0.22, 'triangle', 0.16, 60); noiseBurst(0.15, 0.12, 700); },
  growl() { tone(85, 0.5, 'sawtooth', 0.14, 55); tone(62, 0.5, 'sawtooth', 0.1, 45); },
  eat() { tone(440, 0.08, 'sine', 0.14, 660); setTimeout(() => tone(660, 0.1, 'sine', 0.12, 880), 80); },
  night() { tone(196, 0.6, 'sine', 0.12, 98); tone(147, 0.8, 'sine', 0.1, 73); },
  dawn() { tone(392, 0.15, 'sine', 0.12, 523); setTimeout(() => tone(523, 0.2, 'sine', 0.12, 659), 120); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.25, 'triangle', 0.16), i * 130)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.14), i * 160)); },
};
