// audio.js — every sound is synthesised live with WebAudio; no files are loaded.

let ctx = null;
let master = null;
let thrustGain = null;
let musicGain = null;
let muted = false;

function noiseBuffer(c, seconds) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.55;
  master.connect(ctx.destination);

  // Engine rumble: looped noise through a low-pass, gated by thrustGain.
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 2);
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  thrustGain = ctx.createGain();
  thrustGain.gain.value = 0;
  src.connect(lp).connect(thrustGain).connect(master);
  src.start();

  musicGain = ctx.createGain();
  musicGain.gain.value = 0.16;
  musicGain.connect(master);
  startMusic();
}

function tone(freq, dur, type = 'sine', vol = 0.3, when = 0, slideTo = null) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + when;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

export function setThrust(on) {
  if (!ctx || !thrustGain) return;
  thrustGain.gain.setTargetAtTime(on && !muted ? 0.22 : 0, ctx.currentTime, 0.06);
}

export const sfx = {
  scan() { tone(220, 0.9, 'sine', 0.25, 0, 1400); tone(330, 0.7, 'triangle', 0.12, 0.05, 1800); },
  ping() { tone(1320, 0.18, 'sine', 0.18); },
  chart() { tone(587, 0.5, 'sine', 0.14); tone(880, 0.6, 'sine', 0.1, 0.1); },
  rover() { tone(240 + Math.random() * 40, 0.05, 'square', 0.02); },
  discover() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.2, i * 0.08)); },
  shard() { [392, 494, 587, 784, 988].forEach((f, i) => tone(f, 1.2, 'sine', 0.22, i * 0.12)); },
  land() { tone(180, 0.6, 'sawtooth', 0.12, 0, 60); },
  launch() { tone(90, 0.8, 'sawtooth', 0.14, 0, 300); },
  dock() { tone(660, 0.12, 'square', 0.1); tone(880, 0.2, 'square', 0.1, 0.12); },
  coin() { tone(988, 0.08, 'square', 0.1); tone(1318, 0.16, 'square', 0.1, 0.07); },
  deny() { tone(160, 0.25, 'square', 0.12); },
  hurt() { tone(120, 0.3, 'sawtooth', 0.25, 0, 50); },
  alarm() { tone(880, 0.15, 'square', 0.12); tone(660, 0.15, 'square', 0.12, 0.17); },
  skim() { tone(70 + Math.random() * 30, 0.2, 'sawtooth', 0.05); },
  win() { [262, 330, 392, 523, 659, 784, 1046].forEach((f, i) => tone(f, 1.6, 'sine', 0.2, i * 0.15)); },
};

// A slow generative pad: drifting notes on a pentatonic scale.
const SCALE = [0, 3, 5, 7, 10, 12, 15];
function startMusic() {
  const play = () => {
    if (!ctx) return;
    if (!muted) {
      const base = 110;
      const n = SCALE[Math.floor(Math.random() * SCALE.length)];
      const f = base * Math.pow(2, n / 12) * (Math.random() < 0.3 ? 2 : 1);
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o2.type = 'triangle';
      o.frequency.value = f;
      o2.frequency.value = f * 1.004;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 1.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 5.5);
      o.connect(g); o2.connect(g); g.connect(musicGain);
      o.start(t); o2.start(t); o.stop(t + 6); o2.stop(t + 6);
    }
    setTimeout(play, 1800 + Math.random() * 2200);
  };
  play();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.55;
  return muted;
}
