import type { Sound } from '../systems/game.ts';

/** Small synthesised effects: no audio files to download. */
export class Sfx {
  muted = false;
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<Sound, number>();

  /** Browsers only allow sound after a key press or click. */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain();
    this.out.gain.value = 0.35;
    this.out.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  play(s: Sound): void {
    if (!this.ctx || this.muted) return;
    // Many hits can land together; one copy is enough.
    const now = this.ctx.currentTime;
    if (now - (this.last.get(s) ?? -1) < 0.04) return;
    this.last.set(s, now);
    switch (s) {
      case 'rip': this.hiss(0.35, 900, 0.9); this.tone('sawtooth', 120, 700, 0.25, 0.5); break;
      case 'dock': this.tone('square', 440, 440, 0.06, 0.25); this.tone('square', 660, 660, 0.1, 0.25, 0.07); break;
      case 'swing': this.hiss(0.12, 1400, 0.35); break;
      case 'punch': this.hiss(0.07, 800, 0.3); break;
      case 'hit': this.tone('square', 230, 70, 0.1, 0.5); this.hiss(0.06, 2500, 0.4); break;
      case 'slam': this.tone('triangle', 330, 120, 0.08, 0.6); break;
      case 'kill': this.tone('square', 500, 1100, 0.1, 0.25); this.hiss(0.14, 1200, 0.4); break;
      case 'throw': this.tone('sawtooth', 700, 180, 0.2, 0.3); this.hiss(0.2, 1800, 0.35); break;
      case 'bounce': this.tone('triangle', 620, 420, 0.09, 0.5); break;
      case 'catch': [660, 880, 1320].forEach((f, i) => this.tone('square', f, f, 0.08, 0.28, i * 0.05)); break;
      case 'pickup': this.tone('square', 520, 780, 0.08, 0.25); break;
      case 'hurt': this.tone('sawtooth', 320, 60, 0.3, 0.6); this.hiss(0.18, 600, 0.6); break;
      case 'dash': this.hiss(0.14, 2600, 0.3); break;
      case 'charge': this.tone('sawtooth', 180, 420, 0.2, 0.25); break;
      case 'wave': [330, 440, 554].forEach((f, i) => this.tone('square', f, f, 0.12, 0.25, i * 0.09)); break;
      case 'over': [440, 370, 294, 196].forEach((f, i) => this.tone('square', f, f * 0.97, 0.22, 0.35, i * 0.18)); break;
    }
  }

  private envelope(volume: number, at: number, length: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(volume, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + length);
    g.connect(this.out!);
    return g;
  }
  private tone(type: OscillatorType, from: number, to: number, length: number, volume: number, delay = 0): void {
    const at = this.ctx!.currentTime + delay, o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, at);
    o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(this.envelope(volume, at, length));
    o.start(at); o.stop(at + length);
  }
  private hiss(length: number, freq: number, volume: number): void {
    const at = this.ctx!.currentTime, n = this.ctx!.createBufferSource(), f = this.ctx!.createBiquadFilter();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq;
    n.connect(f); f.connect(this.envelope(volume, at, length));
    n.start(at); n.stop(at + length);
  }
}
