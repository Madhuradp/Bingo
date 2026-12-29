import type { RoomId } from '../../shared/types.ts';
import { useSyncExternalStore } from 'react';
import { Band, Music } from './music.ts';

// Everything you hear is made in code, so there are no audio files to load.

export interface Volume { music: number; room: number; effects: number; muted: boolean }
let volume: Volume = { music: 0.55, room: 0.45, effects: 0.75, muted: false };
try {
  const old = JSON.parse(localStorage.getItem('volume') ?? 'null');
  if (old) for (const k of ['music', 'room', 'effects'] as const) if (old[k] >= 0 && old[k] <= 1) volume[k] = old[k];
  volume.muted = localStorage.getItem('muted') === '1';
} catch { /* fine */ }
const watchers = new Set<() => void>();
export const useVolume = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => volume);
export function setVolume(patch: Partial<Volume>) {
  volume = { ...volume, ...patch };
  try { localStorage.setItem('volume', JSON.stringify(volume)); localStorage.setItem('muted', volume.muted ? '1' : '0'); } catch { /* fine */ }
  mix(); start();
  watchers.forEach((w) => w());
}

interface Desk { c: AudioContext; music: GainNode; duck: GainNode; room: GainNode; effects: GainNode; band: Band }
let desk: Desk | null = null;
// Browsers allow sound only after the first touch.
function open() {
  if (!desk) {
    const c = new AudioContext(), end = c.createDynamicsCompressor(), gain = () => { const g = c.createGain(); g.gain.value = 0; g.connect(end); return g; };
    end.threshold.value = -14; end.ratio.value = 5; end.connect(c.destination);
    const music = gain(), duck = c.createGain(), warm = c.createBiquadFilter();
    warm.type = 'lowpass'; warm.frequency.value = 5200; duck.connect(warm).connect(music);
    const effects = gain();
    desk = { c, music, duck, room: gain(), effects, band: new Band(c, effects) };
    mix();
  }
  if (!document.hidden) void desk.c.resume();
  start();
}
addEventListener('pointerdown', open); addEventListener('keydown', open);
document.addEventListener('visibilitychange', () => { if (document.hidden) void desk?.c.suspend(); else void desk?.c.resume(); });
/** Sliders feel even when loudness follows their square. */
function mix() {
  if (!desk) return;
  const now = desk.c.currentTime, on = volume.muted ? 0 : 1;
  desk.music.gain.setTargetAtTime(volume.music ** 2 * 1.7 * on, now, 0.05);
  desk.room.gain.setTargetAtTime(volume.room ** 2 * 2.6 * on, now, 0.05);
  desk.effects.gain.setTargetAtTime(volume.effects ** 2 * 1.5 * on, now, 0.02);
}

/** The game's own little sounds: the same wooden and plucked instruments as the music. */
function say(fn: (b: Band, t: number) => void) { if (desk && !volume.muted && volume.effects > 0 && desk.c.state === 'running') fn(desk.band, desk.c.currentTime + 0.01); }
const paper = (b: Band, t: number, v = 1) => { b.hiss(t, 0.1 * v, 0.03, 0.12, 'bandpass', 3000, 0.7, 0.2); b.hiss(t + 0.05, 0.05 * v, 0.01, 0.08, 'highpass', 4500, 0.7, 0.2); };
export const sound = {
  pass: () => say((b, t) => { paper(b, t); b.play('pluck', 72, t + 0.09, 0.35); }),
  toss: () => say((b, t) => [0, 0.07, 0.15, 0.22, 0.3, 0.41].forEach((d, i) => { paper(b, t + d, 1.2); b.wood(t + d + 0.1, 520 + i * 60, 0.4, (i - 2.5) * 0.2); })),
  grab: () => say((b, t) => { paper(b, t, 0.8); b.play('marimba', 76, t, 0.5); }),
  move: () => say((b, t) => b.wood(t, 900, 0.5)),
  turn: () => say((b, t) => { b.play('kalimba', 76, t, 1.1); b.play('kalimba', 83, t + 0.12, 1.2); }),
  bingo: () => say((b, t) => { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { b.play('marimba', m, t + i * 0.06, 1.5); b.play('box', m, t + i * 0.06, 1.3); }); b.kick(t, 1.2); b.snap(t + 0.42, 1.6); }),
  tapped: () => say((b, t) => { b.drop(t, 240, 520, 0.3, 0.14, 0.08, 0.5); b.play('marimba', 84, t + 0.06, 0.8); }),
  wrong: () => say((b, t) => { b.play('marimba', 53, t, 1.3); b.play('marimba', 47, t + 0.16, 1.4); b.drop(t + 0.16, 130, 70, 0.2, 0.3, 0.2); }),
  win: () => say((b, t) => { [[60, 0], [64, 0.13], [67, 0.26], [72, 0.39], [67, 0.6], [72, 0.73], [76, 0.86], [79, 1.05]].forEach(([m, d]) => { b.play('kalimba', m + 12, t + d, 1.2); b.play('marimba', m, t + d, 1.1); }); [0.39, 0.86, 1.05].forEach((d) => b.snap(t + d, 1.4)); [60, 64, 67, 72].forEach((m) => b.play('keys', m, t + 1.05, 1.4)); }),
  count: (last = false) => say((b, t) => { b.wood(t, last ? 1050 : 700, 1.6); }),
  shutter: () => say((b, t) => { b.hiss(t, 0.35, 0.001, 0.03, 'bandpass', 3400, 1.2, 0.4); b.hiss(t + 0.075, 0.28, 0.001, 0.045, 'bandpass', 2200, 1.2, 0.4); b.play('box', 88, t + 0.1, 0.8); }),
  // Last Card
  card: () => say((b, t) => { b.hiss(t, 0.09, 0.004, 0.05, 'highpass', 3600, 0.7, 0.1); b.wood(t + 0.4, 430, 0.9); b.hiss(t + 0.4, 0.12, 0.002, 0.05, 'bandpass', 1500, 0.8, 0.2); }),
  draw: (n = 1) => say((b, t) => { for (let i = 0; i < n; i++) { b.hiss(t + i * 0.13, 0.08, 0.02, 0.06, 'bandpass', 3400 + i * 120, 0.8, 0.15); b.wood(t + i * 0.13 + 0.05, 620 + i * 25, 0.25); } }),
  deal: () => say((b, t) => { for (let i = 0; i < 20; i++) b.hiss(t + 0.25 + i * 0.13, 0.06, 0.004, 0.04, 'bandpass', 2700 + (i % 4) * 350, 0.9, 0.1, ((i % 5) - 2) * 0.25); }),
  skip: () => say((b, t) => { b.wood(t + 0.4, 430, 0.9); b.drop(t + 0.42, 620, 240, 0.16, 0.16, 0.1, 0.2); }),
  reverse: () => say((b, t) => { b.wood(t + 0.4, 430, 0.9); [76, 72, 69, 72, 76].forEach((m, i) => b.play('pluck', m, t + 0.42 + i * 0.07, 0.7)); }),
  wild: () => say((b, t) => { b.wood(t + 0.4, 430, 0.9); [72, 76, 79, 84].forEach((m, i) => { b.play('kalimba', m, t + 0.42 + i * 0.07, 1); b.play('box', m + 12, t + 0.44 + i * 0.07, 0.6); }); }),
  hit: (big = false) => say((b, t) => { b.wood(t + 0.4, 330, 1.2); b.kick(t + 0.42, big ? 1.4 : 0.9); (big ? [48, 55, 60, 63] : [55, 60]).forEach((m, i) => b.play('marimba', m, t + 0.42 + i * 0.05, 1.3)); if (big) b.snap(t + 0.62, 1.2); }),
  call: () => say((b, t) => { [79, 84].forEach((m, i) => { b.play('marimba', m, t + i * 0.11, 1.4); b.play('kalimba', m, t + i * 0.11, 1.1); }); b.snap(t + 0.22, 1.1); }),
  react: () => say((b, t) => b.drop(t, 420, 760, 0.1, 0.09, 0.06, 0.4)),
  dress: () => say((b, t) => { b.hiss(t, 0.05, 0.03, 0.12, 'bandpass', 900, 0.6, 0.2); b.play('box', 79, t + 0.12, 0.7); b.play('box', 86, t + 0.21, 0.7); }),
  // These two keep time with the arms in scene/people.ts. Somebody else's are only just audible.
  sip: (mine = true) => say((b, t) => { const v = mine ? 1 : 0.3; for (let i = 0; i < 5; i++) b.hiss(t + 0.68 + i * 0.075, (0.045 + i * 0.012) * v, 0.022, 0.055, 'bandpass', 1200 + i * 360, 3.4, 0.08); b.drop(t + 1.12, 210, 125, 0.1 * v, 0.1, 0.07, 0.1); b.wood(t + 1.84, 640, 0.4 * v); }),
  bite: (mine = true) => say((b, t) => { const v = mine ? 1 : 0.3; [2500, 2100, 2800].forEach((f, n) => { for (let i = 0; i < 3; i++) b.hiss(t + 0.7 + n * 0.33 + i * 0.034, 0.1 * v * (1 - i * 0.22), 0.001, 0.03, 'bandpass', f + i * 450, 1.2, 0.06); }); }),
};

// ---- what plays in each place ----

let wanted: RoomId | null = null, energy = 0;
let playing: { room: RoomId; stop: () => void; music: Music } | null = null;

export function ambience(room: RoomId | null) { wanted = room; start(); }
/** `busy`: a round is going, so the beat picks up. `hush`: someone called bingo, so the music steps back. */
export function mood(busy: boolean, hush: boolean) {
  energy = busy ? 1 : 0;
  if (playing) playing.music.energy = energy;
  desk?.duck.gain.setTargetAtTime(hush ? 0.16 : 1, desk.c.currentTime, hush ? 0.05 : 0.7);
}

function start() {
  const room = volume.muted ? null : wanted;
  if (!desk || playing?.room === room) return;
  playing?.stop(); playing = null;
  if (!room) return;
  const { c } = desk, out = c.createGain(), soft = c.createBiquadFilter(), timers: number[] = [];
  out.gain.setValueAtTime(0, c.currentTime); out.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
  soft.type = 'lowpass'; soft.frequency.value = 4600; out.connect(soft).connect(desk.room);

  const fade = c.createGain(); fade.gain.setValueAtTime(0, c.currentTime); fade.gain.linearRampToValueAtTime(1, c.currentTime + 1.5); fade.connect(desk.duck);
  const music = new Music(c, fade, room, 1 + Math.floor(Math.random() * 9999)); music.energy = energy;
  let bar = 0, next = c.currentTime + 0.4;
  // Each bar is written just before it's needed. When the slider is at zero, nothing is played at all.
  const conductor = window.setInterval(() => {
    if (c.state !== 'running') return;
    if (next < c.currentTime) next = c.currentTime + 0.1;
    while (next < c.currentTime + 1.2) { if (volume.music > 0) music.bar(bar, next); bar++; next += music.barLength; }
  }, 250);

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

  if (room === 'cabin') { hiss('lowpass', 320, 0.09, 0.3); often(70, 520, () => tone(900 + Math.random() * 2600, 0.03 + Math.random() * 0.03, 0.05 * Math.random(), 'triangle')); }
  if (room === 'balcony') { hiss('highpass', 1500, 0.05); hiss('lowpass', 700, 0.08, 0.1); often(60, 260, () => tone(1400 + Math.random() * 1800, 0.05, 0.012)); often(24000, 60000, () => { for (let i = 0; i < 6; i++) tone(38 + Math.random() * 30, 2.6, 0.12, 'sawtooth', i * 0.28); }); }
  if (room === 'attic') { hiss('lowpass', 260, 0.05, 0.08); often(900, 2300, () => { for (let i = 0; i < 4; i++) tone(4300, 0.045, 0.011, 'sine', i * 0.065); }); }
  if (room === 'baithak') { // a tanpura
    hiss('lowpass', 300, 0.02);
    const string = (f: number, at: number) => [1, 2, 3, 4, 5].forEach((h) => tone(f * h * (1 + (h - 1) * 0.0004), 3.6, 0.03 / h ** 1.1, 'sine', at));
    const round = () => [98, 130.8, 130.8, 65.4].forEach((f, i) => string(f, i * 1.05));
    round(); often(4200, 4200, round);
  }
  if (room === 'tatami') { hiss('lowpass', 420, 0.05, 0.07); often(3500, 9000, () => { const f = [1175, 1319, 1568, 1760, 2093][Math.floor(Math.random() * 5)]; tone(f, 2.6, 0.02); tone(f * 2.76, 1.4, 0.006); }); }

  if (room === 'hostel') { hiss('lowpass', 240, 0.06, 3.1); often(2500, 9000, () => { for (let i = 0; i < 3 + Math.random() * 6; i++) tone(1900 + Math.random() * 500, 0.018, 0.012, 'triangle', i * 0.11 + Math.random() * 0.05); }); }
  const chirp = (base: number) => { const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { tone(base + Math.random() * 700, 0.09, 0.014, 'sine', i * 0.13); tone(base * 1.22, 0.05, 0.008, 'sine', i * 0.13 + 0.05); } };
  if (room === 'sakura') { hiss('lowpass', 520, 0.06, 0.09); hiss('highpass', 3200, 0.007); often(1400, 5200, () => chirp(2600)); often(11000, 24000, () => { [1175, 1568, 1760].forEach((f, i) => tone(f, 2.4, 0.012, 'sine', i * 0.5)); }); }
  if (room === 'playground') { hiss('lowpass', 480, 0.05, 0.12); often(1200, 4200, () => chirp(3000)); often(3900, 4200, () => { tone(620, 0.32, 0.007, 'triangle'); tone(540, 0.3, 0.007, 'triangle', 1.9); }); often(9000, 26000, () => { tone(880, 0.12, 0.012, 'triangle'); tone(1175, 0.2, 0.012, 'triangle', 0.14); }); }
  if (room === 'beach') { hiss('lowpass', 620, 0.13, 0.11); hiss('highpass', 2400, 0.012, 0.11); often(90, 620, () => tone(900 + Math.random() * 2400, 0.03, 0.03 * Math.random(), 'triangle')); }
  if (room === 'rooftop') { hiss('lowpass', 420, 0.06, 0.1); often(2400, 8000, () => chirp(2300)); often(14000, 38000, () => { tone(392, 0.35, 0.007, 'triangle'); tone(392, 0.25, 0.007, 'triangle', 0.5); }); }
  if (room === 'grandparents') { // the wall clock, the clink of knitting needles, birds in the garden
    hiss('lowpass', 260, 0.035, 0.07); let tick = 0;
    often(1000, 1000, () => tone(tick++ % 2 ? 1250 : 1050, 0.03, 0.013, 'triangle')); often(5000, 14000, () => { for (let i = 0; i < 4; i++) tone(3300 + (i % 2) * 260, 0.03, 0.005, 'triangle', i * 0.24); }); often(4000, 12000, () => chirp(2500));
  }
  if (room === 'camp') { // fire, wind on the pass, and the first birds
    hiss('lowpass', 340, 0.08, 0.09); hiss('highpass', 2600, 0.006, 0.06); often(70, 480, () => tone(900 + Math.random() * 2600, 0.03 + Math.random() * 0.03, 0.045 * Math.random(), 'triangle')); often(9000, 24000, () => chirp(2800));
  }

  playing = { room, music, stop: () => {
    timers.forEach(clearTimeout); clearInterval(conductor);
    for (const g of [out, fade]) { g.gain.cancelScheduledValues(c.currentTime); g.gain.setTargetAtTime(0, c.currentTime, 0.4); }
    setTimeout(() => { out.disconnect(); soft.disconnect(); fade.disconnect(); }, 2500);
  } };
}
