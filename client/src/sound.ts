import type { RoomId } from '../../shared/types.ts';

// Small made-in-code sounds, so there are no audio files to load.
let ctx: AudioContext | null = null;
let on = true;
try { on = localStorage.getItem('muted') !== '1'; } catch { /* fine */ }

// Browsers allow sound only after the first touch.
addEventListener('pointerdown', () => { ctx ??= new AudioContext(); void ctx.resume(); startAmbience(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else void ctx?.resume(); });

function note(freq: number, at: number, length: number, type: OscillatorType = 'triangle', volume = 0.18) {
  if (!ctx || !on) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t); osc.stop(t + length);
}
function paper(at: number, length: number, volume = 0.12) {
  if (!ctx || !on) return;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length);
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = 3200; gain.gain.value = volume;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(ctx.currentTime + at);
}
export const sound = {
  get on() { return on; },
  toggle() { on = !on; startAmbience(); try { localStorage.setItem('muted', on ? '0' : '1'); } catch { /* fine */ } return on; },
  pass: () => paper(0, 0.16),
  toss: () => [0, 0.07, 0.15, 0.22, 0.3].forEach((t) => paper(t, 0.14, 0.16)),
  turn: () => { note(660, 0, 0.12); note(880, 0.09, 0.16); },
  bingo: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.07, 0.4, 'square', 0.1)),
  wrong: () => { note(180, 0, 0.18, 'sawtooth', 0.12); note(140, 0.14, 0.25, 'sawtooth', 0.12); },
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.12, 0.5)),
};

// ---- the sound of each room ----

let wanted: RoomId | null = null;
let playing: { room: RoomId; stop: () => void } | null = null;

export function ambience(room: RoomId | null) { wanted = room; startAmbience(); }

function startAmbience() {
  const room = on ? wanted : null;
  if (!ctx || playing?.room === room) return;
  playing?.stop(); playing = null;
  if (!room) return;
  const c = ctx, out = c.createGain(), timers: number[] = [];
  out.gain.setValueAtTime(0, c.currentTime); out.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
  out.connect(c.destination);

  const hiss = (type: BiquadFilterType, freq: number, volume: number, wave = 0) => {
    const buffer = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < d.length; i++) { low = low * 0.96 + (Math.random() * 2 - 1) * 0.04; d[i] = low * 5 + (Math.random() * 2 - 1) * 0.18; }
    for (let i = 0; i < 4000; i++) { const f = i / 4000; d[i] = d[i] * f + d[d.length - 4000 + i] * (1 - f); }
    const src = c.createBufferSource(), filter = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buffer; src.loop = true; filter.type = type; filter.frequency.value = freq; g.gain.value = volume;
    if (wave) { const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = wave; depth.gain.value = volume * 0.6; lfo.connect(depth).connect(g.gain); lfo.start(); }
    src.connect(filter).connect(g).connect(out); src.start();
  };
  const tone = (freq: number, length: number, volume: number, type: OscillatorType = 'sine', at = 0) => {
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    o.connect(g).connect(out); o.start(t); o.stop(t + length);
  };
  const often = (min: number, max: number, fn: () => void) => {
    const go = () => { timers[slot] = window.setTimeout(() => { if (c.state === 'running') fn(); go(); }, min + Math.random() * (max - min)); };
    const slot = timers.length; go();
  };

  if (room === 'cabin') { hiss('lowpass', 320, 0.09, 0.3); often(70, 520, () => tone(900 + Math.random() * 2600, 0.03 + Math.random() * 0.03, 0.05 * Math.random(), 'square')); }
  if (room === 'balcony') { hiss('highpass', 1500, 0.05); hiss('lowpass', 700, 0.08, 0.1); often(60, 260, () => tone(1400 + Math.random() * 1800, 0.05, 0.012)); often(24000, 60000, () => { for (let i = 0; i < 6; i++) tone(38 + Math.random() * 30, 2.6, 0.12, 'sawtooth', i * 0.28); }); }
  if (room === 'attic') { hiss('lowpass', 260, 0.05, 0.08); often(900, 2300, () => { for (let i = 0; i < 4; i++) tone(4300, 0.045, 0.011, 'sine', i * 0.065); }); }
  if (room === 'baithak') { // a tanpura
    hiss('lowpass', 300, 0.02);
    const string = (f: number, at: number) => [1, 2, 3, 4, 5].forEach((h) => tone(f * h * (1 + (h - 1) * 0.0004), 3.6, 0.03 / h ** 1.1, 'sine', at));
    const round = () => [98, 130.8, 130.8, 65.4].forEach((f, i) => string(f, i * 1.05));
    round(); often(4200, 4200, round);
  }
  if (room === 'tatami') { hiss('lowpass', 420, 0.05, 0.07); often(3500, 9000, () => { const f = [1175, 1319, 1568, 1760, 2093][Math.floor(Math.random() * 5)]; tone(f, 2.6, 0.02); tone(f * 2.76, 1.4, 0.006); }); }

  if (room === 'hostel') { hiss('lowpass', 240, 0.06, 3.1); often(2500, 9000, () => { for (let i = 0; i < 3 + Math.random() * 6; i++) tone(1900 + Math.random() * 500, 0.018, 0.012, 'square', i * 0.11 + Math.random() * 0.05); }); }
  const chirp = (base: number) => { const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { tone(base + Math.random() * 700, 0.09, 0.014, 'sine', i * 0.13); tone(base * 1.22, 0.05, 0.008, 'sine', i * 0.13 + 0.05); } };
  if (room === 'sakura') { hiss('lowpass', 520, 0.06, 0.09); hiss('highpass', 3200, 0.007); often(1400, 5200, () => chirp(2600)); often(11000, 24000, () => { [1175, 1568, 1760].forEach((f, i) => tone(f, 2.4, 0.012, 'sine', i * 0.5)); }); }
  if (room === 'playground') { hiss('lowpass', 480, 0.05, 0.12); often(1200, 4200, () => chirp(3000)); often(3900, 4200, () => { tone(620, 0.32, 0.007, 'triangle'); tone(540, 0.3, 0.007, 'triangle', 1.9); }); often(9000, 26000, () => { tone(880, 0.12, 0.012, 'triangle'); tone(1175, 0.2, 0.012, 'triangle', 0.14); }); }
  if (room === 'beach') { hiss('lowpass', 620, 0.13, 0.11); hiss('highpass', 2400, 0.012, 0.11); often(90, 620, () => tone(900 + Math.random() * 2400, 0.03, 0.03 * Math.random(), 'square')); }
  if (room === 'rooftop') { hiss('lowpass', 420, 0.06, 0.1); often(2400, 8000, () => chirp(2300)); often(14000, 38000, () => { tone(392, 0.35, 0.007, 'triangle'); tone(392, 0.25, 0.007, 'triangle', 0.5); }); }

  playing = { room, stop: () => {
    timers.forEach(clearTimeout);
    out.gain.cancelScheduledValues(c.currentTime); out.gain.setTargetAtTime(0, c.currentTime, 0.4);
    setTimeout(() => out.disconnect(), 2500);
  } };
}
