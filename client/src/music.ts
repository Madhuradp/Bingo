import type { RoomId } from '../../shared/types.ts';

// Soft, slightly swung background music, played note by note, so there are no audio files and it never repeats exactly.

type Voice = 'kalimba' | 'marimba' | 'box' | 'pluck' | 'keys';
type Beat = 'lofi' | 'shaker' | 'tabla' | 'soft';
interface Style { bpm: number; root: number; scale: number[]; lead: Voice; answer: Voice; comp: 'keys' | 'pluck'; beat: Beat; swing: number }
const MAJOR = [0, 2, 4, 7, 9];
const STYLES: Record<RoomId, Style> = {
  cabin: { bpm: 78, root: 53, scale: MAJOR, lead: 'kalimba', answer: 'box', comp: 'keys', beat: 'lofi', swing: 0.6 },
  baithak: { bpm: 84, root: 48, scale: MAJOR, lead: 'pluck', answer: 'kalimba', comp: 'keys', beat: 'tabla', swing: 0.56 },
  hostel: { bpm: 84, root: 50, scale: MAJOR, lead: 'marimba', answer: 'keys', comp: 'keys', beat: 'lofi', swing: 0.61 },
  attic: { bpm: 74, root: 51, scale: MAJOR, lead: 'box', answer: 'kalimba', comp: 'keys', beat: 'soft', swing: 0.6 },
  tatami: { bpm: 74, root: 55, scale: [0, 2, 5, 7, 9], lead: 'pluck', answer: 'box', comp: 'keys', beat: 'soft', swing: 0.54 },
  balcony: { bpm: 76, root: 50, scale: MAJOR, lead: 'kalimba', answer: 'marimba', comp: 'keys', beat: 'lofi', swing: 0.62 },
  sakura: { bpm: 80, root: 55, scale: MAJOR, lead: 'pluck', answer: 'kalimba', comp: 'keys', beat: 'soft', swing: 0.56 },
  playground: { bpm: 98, root: 48, scale: MAJOR, lead: 'marimba', answer: 'pluck', comp: 'pluck', beat: 'shaker', swing: 0.58 },
  beach: { bpm: 90, root: 53, scale: MAJOR, lead: 'marimba', answer: 'kalimba', comp: 'pluck', beat: 'shaker', swing: 0.57 },
  rooftop: { bpm: 88, root: 50, scale: MAJOR, lead: 'pluck', answer: 'marimba', comp: 'keys', beat: 'tabla', swing: 0.56 },
  grandparents: { bpm: 76, root: 53, scale: MAJOR, lead: 'box', answer: 'pluck', comp: 'keys', beat: 'soft', swing: 0.58 },
  camp: { bpm: 72, root: 50, scale: MAJOR, lead: 'pluck', answer: 'kalimba', comp: 'pluck', beat: 'soft', swing: 0.58 },
};
/** [root, notes above it] for each bar. */
const CHORDS: [number, number[]][][] = [
  [[0, [4, 7, 11, 14]], [9, [3, 7, 10, 14]], [2, [3, 7, 10, 14]], [7, [4, 10, 14, 21]]],
  [[5, [4, 7, 11, 14]], [4, [3, 7, 10, 12]], [2, [3, 7, 10, 14]], [0, [4, 7, 9, 14]]],
  [[0, [4, 7, 11, 14]], [5, [4, 7, 11, 14]], [9, [3, 7, 10, 14]], [7, [5, 10, 14, 21]]],
];
/** Which of the eight half-beats the tune plays on. */
const RHYTHMS = [[0, 2, 3, 5], [0, 3, 4, 6], [1, 2, 4, 5, 7], [0, 1, 3, 6], [2, 3, 5, 6], [0, 2, 4, 5, 6]];

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const seeded = (seed: number) => { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** The instruments. Also used for the game's own sounds, so everything is in the same family. */
export class Band {
  private noise: AudioBuffer;
  private strings = new Map<number, AudioBuffer>();
  readonly dry: GainNode;
  private wet: GainNode;
  constructor(readonly c: BaseAudioContext, out: AudioNode) {
    this.dry = c.createGain(); this.dry.connect(out);
    this.wet = c.createGain(); this.wet.gain.value = 0.3;
    const n = Math.floor(c.sampleRate * 2.1), echo = c.createBuffer(2, n, c.sampleRate), rnd = seeded(5);
    for (let ch = 0; ch < 2; ch++) { const d = echo.getChannelData(ch); let low = 0; for (let i = 0; i < n; i++) { const f = i / n; low += (rnd() * 2 - 1 - low) * (0.42 - 0.34 * f); d[i] = low * (1 - f) ** 3.2; } }
    const hall = c.createConvolver(); hall.buffer = echo; this.wet.connect(hall).connect(out);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
  }
  private env(t: number, peak: number, attack: number, decay: number, echo = 1, pan = 0) {
    const c = this.c, g = c.createGain(), end = t + attack + decay;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, end);
    const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.dry);
    if (echo) { const s = c.createGain(); s.gain.value = echo; p.connect(s).connect(this.wet); }
    return { g, end };
  }
  private sine(f: number, t: number, end: number, to: AudioNode, level = 1, type: OscillatorType = 'sine') {
    const o = this.c.createOscillator(), g = this.c.createGain(); o.type = type; o.frequency.value = f; g.gain.value = level;
    o.connect(g).connect(to); o.start(t); o.stop(end); return o;
  }
  hiss(t: number, peak: number, attack: number, decay: number, type: BiquadFilterType, freq: number, q = 0.8, echo = 0.3, pan = 0) {
    const { g, end } = this.env(t, peak, attack, decay, echo, pan), s = this.c.createBufferSource(), f = this.c.createBiquadFilter();
    s.buffer = this.noise; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; s.connect(f).connect(g); s.start(t, (t * 7.13) % 0.9); s.stop(end);
  }
  play(voice: Voice, midi: number, t: number, vel: number, pan = 0) {
    const f = hz(midi), c = this.c;
    if (voice === 'kalimba') { const { g, end } = this.env(t, vel * 0.34, 0.004, 1.15, 0.9, pan); this.sine(f, t, end, g); const b = this.env(t, vel * 0.055, 0.002, 0.16, 0.5, pan); this.sine(f * 2.93, t, b.end, b.g); this.sine(f * 5.4, t, b.end, b.g, 0.3); }
    else if (voice === 'marimba') { const { g, end } = this.env(t, vel * 0.34, 0.004, 0.5, 0.7, pan); this.sine(f, t, end, g); const b = this.env(t, vel * 0.07, 0.002, 0.1, 0.4, pan); this.sine(f * 3.98, t, b.end, b.g); }
    else if (voice === 'box') { const { g, end } = this.env(t, vel * 0.16, 0.003, 1.9, 1.3, pan); this.sine(f * 2, t, end, g); this.sine(f * 4.02, t, end, g, 0.16); this.sine(f, t, end, g, 0.5); }
    else if (voice === 'keys') {
      const { g, end } = this.env(t, vel * 0.15, 0.012, 2.4, 0.7, pan), soft = c.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1700; soft.connect(g);
      const o = this.sine(f, t, end, soft), m = c.createOscillator(), depth = c.createGain(); m.frequency.value = f * 2; depth.gain.setValueAtTime(f * 1.1 * vel, t); depth.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.9); m.connect(depth).connect(o.frequency); m.start(t); m.stop(end); this.sine(f * 1.003, t, end, soft, 0.35);
    } else this.pluck(midi, t, vel, pan);
  }
  /** A plucked string: a short burst that rings round a loop and softens each time. */
  private pluck(midi: number, t: number, vel: number, pan: number) {
    const c = this.c;
    let b = this.strings.get(midi);
    if (!b) {
      const n = Math.floor(c.sampleRate * 1.5), size = c.sampleRate / hz(midi), whole = Math.floor(size - 0.5), frac = size - 0.5 - whole, r = seeded(midi);
      b = c.createBuffer(1, n, c.sampleRate); const d = b.getChannelData(0); let low = 0;
      for (let i = 0; i <= whole; i++) { low += (r() * 2 - 1 - low) * 0.45; d[i] = low; }
      for (let i = whole + 2; i < n; i++) { const a = d[i - whole] * (1 - frac) + d[i - whole - 1] * frac, e = d[i - whole - 1] * (1 - frac) + d[Math.max(0, i - whole - 2)] * frac; d[i] = (a + e) * 0.4985; }
      let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, Math.abs(d[i])); for (let i = 0; i < n; i++) d[i] *= (1 / top) * Math.min(1, (n - i) / 4000);
      this.strings.set(midi, b);
    }
    const { g, end } = this.env(t, vel * 0.46, 0.002, 1.4, 0.8, pan), s = c.createBufferSource(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600;
    s.buffer = b; s.connect(f).connect(g); s.start(t); s.stop(end);
  }
  bass(midi: number, t: number, length: number, vel: number) { const { g, end } = this.env(t, vel * 0.25, 0.014, length, 0.08); this.sine(hz(midi), t, end, g); this.sine(hz(midi) * 2, t, end, g, 0.16); }
  drop(t: number, from: number, to: number, peak: number, decay: number, slide = 0.09, echo = 0.1, pan = 0) { const { g, end } = this.env(t, peak, 0.003, decay, echo, pan), o = this.sine(from, t, end, g); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + slide); }
  kick(t: number, v = 1) { this.drop(t, 118, 50, 0.32 * v, 0.24); }
  brush(t: number, v = 1) { this.hiss(t, 0.075 * v, 0.006, 0.16, 'bandpass', 1700, 0.6, 0.6); this.drop(t, 210, 160, 0.06 * v, 0.09); }
  snap(t: number, v = 1) { this.hiss(t, 0.16 * v, 0.002, 0.07, 'bandpass', 2300, 2.2, 1, 0.2); }
  hat(t: number, v = 1) { this.hiss(t, 0.02 * v, 0.002, 0.045, 'highpass', 6500, 0.7, 0.1, -0.25); }
  shake(t: number, v = 1) { this.hiss(t, 0.03 * v, 0.022, 0.07, 'highpass', 4800, 0.7, 0.2, 0.3); }
  wood(t: number, freq: number, v = 1, pan = 0) { this.drop(t, freq * 1.08, freq, 0.12 * v, 0.07, 0.02, 0.6, pan); this.drop(t, freq * 2.7, freq * 2.6, 0.03 * v, 0.03, 0.02, 0.3, pan); }
  na(t: number, v = 1) { this.drop(t, 372, 366, 0.12 * v, 0.24, 0.03, 0.5, -0.2); this.hiss(t, 0.05 * v, 0.001, 0.025, 'bandpass', 2800, 1, 0.3, -0.2); }
  ge(t: number, v = 1) { this.drop(t, 82, 116, 0.27 * v, 0.34, 0.16, 0.2, 0.15); }
}

/** Writes and plays one bar at a time. */
export class Music {
  private band: Band;
  /** 0: just sitting around. 1: a round is on, so the beat picks up. */
  energy = 0;
  constructor(c: BaseAudioContext, out: AudioNode, private room: RoomId, private seed = 1) { this.band = new Band(c, out); }
  get barLength() { return 240 / STYLES[this.room].bpm; }

  bar(n: number, t0: number) {
    const s = STYLES[this.room], b = this.band, eighth = 30 / s.bpm, part = Math.floor(n / 16), inPart = n % 16, r = seeded(this.seed * 977 + n + 1), busy = this.energy > 0;
    const at = (i: number) => t0 + Math.floor(i / 2) * eighth * 2 + (i % 2 ? eighth * 2 * s.swing : 0) + r() * 0.012;
    const chords = CHORDS[(part + this.seed) % CHORDS.length], [root, notes] = chords[n % 4], low = 36 + ((s.root + root) % 12);
    const rest = inPart >= 12 && part % 2 === 1; // the drums sit out now and then

    // chords, spread like fingers rolling onto the keys
    const voiced = notes.map((x) => { let m = s.root + root + x; while (m > 72) m -= 12; while (m < 53) m += 12; return m; }).sort((a, z) => a - z);
    if (s.comp === 'keys') { voiced.forEach((m, i) => b.play('keys', m, at(0) + i * 0.018, 0.62 + r() * 0.12, (i - 1.5) * 0.16)); if (r() < (busy ? 0.75 : 0.45)) voiced.slice(1).forEach((m, i) => b.play('keys', m, at(r() < 0.5 ? 5 : 3) + i * 0.012, 0.34, (i - 1) * 0.16)); }
    else for (const [i, v] of (busy ? [[0, 0.5], [3, 0.34], [4, 0.42], [7, 0.32]] : [[0, 0.46], [3, 0.3], [6, 0.32]]) as [number, number][]) voiced.forEach((m, j) => b.play('pluck', m + (m < 60 ? 12 : 0), at(i) + (i % 4 === 3 ? 3 - j : j) * 0.013, v, (j - 1.5) * 0.12));

    b.bass(low, at(0), eighth * 3.2, 0.95);
    if (busy) { b.bass(low, at(3), eighth * 0.9, 0.55); b.bass(low + (r() < 0.5 ? 7 : 12) - (low > 42 ? 12 : 0), at(5), eighth * 1.6, 0.7); } else b.bass(low + (low > 40 ? -5 : 7), at(4), eighth * 3, 0.55);

    if (!rest && n >= 2) {
      const v = busy ? 1 : 0.62;
      if (s.beat === 'lofi') { b.kick(at(0), v); b.kick(at(busy ? 5 : 4), v * 0.65); if (busy && r() < 0.4) b.kick(at(3), 0.4); b.brush(at(2), v); b.brush(at(6), v); for (let i = 0; i < 8; i++) if (busy || i % 2) b.hat(at(i), (i % 2 ? 1 : 0.6) * v); if (inPart % 4 === 3) b.snap(at(7), 0.5 * v); }
      if (s.beat === 'soft') { b.kick(at(0), v * 0.7); if (busy) b.kick(at(5), 0.4); b.brush(at(4), v * 0.7); for (const i of busy ? [1, 3, 5, 7] : [3, 7]) b.shake(at(i), v * 0.8); if (busy) b.wood(at(6), 720, 0.4, 0.3); }
      if (s.beat === 'shaker') { b.kick(at(0), v * 0.85); b.kick(at(4), v * 0.6); b.snap(at(2), 0.7 * v); b.snap(at(6), 0.8 * v); for (let i = 0; i < 8; i++) b.shake(at(i), (i % 2 ? 1 : 0.55) * v); if (busy) { b.wood(at(3), 880, 0.45, -0.3); if (inPart % 2) b.wood(at(7), 660, 0.4, -0.3); } }
      if (s.beat === 'tabla') { b.ge(at(0), v); b.na(at(1), v * 0.55); b.na(at(2), v * 0.8); b.na(at(3), v * 0.4); if (busy) b.ge(at(4), 0.55); b.na(at(5), v * 0.7); b.ge(at(6), v * 0.65); b.na(at(7), v * (inPart % 4 === 3 ? 0.9 : 0.45)); }
    }

    // The tune: a small idea, heard again, answered, and changed
    const line = inPart % 8;
    if (n >= 4 && line !== 3 && line !== 7 && !(rest && line > 5)) {
      const idea = [0, 1, 0, 0, 0, 1, 2, 0][line], q = seeded(this.seed * 31 + part * 7 + idea), beats = RHYTHMS[Math.floor(q() * RHYTHMS.length)], span = [...s.scale, ...s.scale.map((x) => x + 12)];
      let step = 2 + Math.floor(q() * 4);
      beats.forEach((i, j) => {
        step = Math.max(0, Math.min(span.length - 1, step + [-2, -1, -1, 1, 1, 2][Math.floor(q() * 6)]));
        const last = j === beats.length - 1, near = notes.map((x) => (root + x) % 12), pick = last ? span.reduce((a, x) => (near.includes(x % 12) && Math.abs(x - span[step]) < Math.abs(a - span[step]) ? x : a), 99) : span[step];
        const m = s.root + 12 + (pick === 99 ? span[step] : pick), high = m > 82 ? m - 12 : m;
        if (r() < 0.93) b.play(s.lead, high, at(i), 0.62 + (i % 4 === 0 ? 0.14 : 0) + r() * 0.1, 0.12);
        if (busy && r() < 0.12) b.play(s.lead, high + (r() < 0.5 ? 2 : -2), at(i) - 0.055, 0.25, 0.12);
      });
    } else if (n >= 4 && line === 3) { const q = seeded(this.seed * 53 + part); [4, 5, 7].forEach((i) => b.play(s.answer, s.root + 12 + s.scale[Math.floor(q() * 5)] + (q() < 0.4 ? 12 : 0), at(i), 0.42, -0.3)); }
  }
}
