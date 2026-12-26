import type { EventName } from '../systems/game.ts';

const STEP = 60 / 132 / 4;
const BASS = [40, 0, 40, 40, 0, 43, 0, 45, 40, 0, 40, 40, 0, 38, 35, 38];
const LEAD = [76, 0, 0, 79, 0, 0, 83, 0, 81, 0, 79, 0, 74, 0, 0, 0, 76, 0, 0, 79, 0, 0, 86, 0, 83, 0, 0, 81, 0, 79, 0, 0];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Music and effects, all synthesised: nothing to download. */
export class Sound {
  muted = false;
  /** 0 calm, 1 fighting, 2 boss. */
  energy = 0;
  /** Each world plays in its own key. */
  key = 0;
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private last = new Map<EventName, number>();
  private step = 0;
  private nextAt = 0;

  /** Browsers only allow sound after a key press or click. */
  unlock(): void {
    if (this.ctx) { if (this.ctx.state === 'suspended') void this.ctx.resume(); return; }
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain(); this.out.gain.value = 0.32; this.out.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  toggleMute(): void { this.muted = !this.muted; if (this.ctx) this.out.gain.value = this.muted ? 0 : 0.32; }

  /** Call often: queues the next few notes. */
  music(playing: boolean, frozen: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (!playing || frozen) { this.nextAt = 0; return; }
    if (this.nextAt < now) this.nextAt = now + 0.03;
    while (this.nextAt < now + 0.12) {
      const i = this.step++, at = this.nextAt - now, beat = i % 16;
      const shift = this.key + (this.energy === 2 ? 3 : 0);
      if (beat % 4 === 0) this.tone('sine', 140, 42, 0.14, 0.75, at);
      if (this.energy > 0 && beat % 8 === 4) this.hiss(0.12, 1700, 0.35, at);
      if (beat % 2 === 0) this.hiss(0.03, 7500, 0.12, at);
      const b = BASS[beat]!; if (b) this.tone('sawtooth', hz(b + shift), hz(b + shift), 0.13, 0.2, at);
      const l = LEAD[i % 32]!; if (l && this.energy > 0 && i % 128 >= 32) this.tone('square', hz(l + shift), hz(l + shift), 0.14, 0.07, at);
      this.nextAt += STEP;
    }
  }

  play(s: EventName): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - (this.last.get(s) ?? -1) < 0.045) return;
    this.last.set(s, now);
    const notes = (list: number[], gap: number, v = 0.25) => list.forEach((f, i) => this.tone('square', f, f, gap * 1.6, v, i * gap));
    switch (s) {
      case 'rip': this.hiss(0.4, 900, 1); this.tone('sawtooth', 120, 800, 0.28, 0.5); break;
      case 'dock': notes([440, 660, 880], 0.07); break;
      case 'swing': this.hiss(0.16, 1100, 0.5); break;
      case 'hit': this.tone('square', 210, 50, 0.14, 0.6); this.hiss(0.09, 2200, 0.6); break;
      case 'slam': this.tone('triangle', 300, 90, 0.1, 0.6); break;
      case 'kill': this.tone('square', 480, 1200, 0.12, 0.25); this.hiss(0.18, 1000, 0.5); break;
      case 'recycled': notes([880, 660, 440, 990], 0.06); break;
      case 'throw': this.tone('sawtooth', 700, 160, 0.25, 0.3); this.hiss(0.25, 1600, 0.4); break;
      case 'catch': notes([660, 880, 1320], 0.05); break;
      case 'reflect': notes([990, 1480], 0.05, 0.35); this.tone('square', 260, 60, 0.12, 0.6); break;
      case 'shoot': this.tone('square', 1250, 420, 0.07, 0.2); break;
      case 'empty': this.tone('square', 130, 110, 0.12, 0.3); break;
      case 'freeze': this.tone('sawtooth', 900, 60, 0.5, 0.45); break;
      case 'unfreeze': this.tone('sawtooth', 80, 700, 0.25, 0.35); break;
      case 'hurt': this.tone('sawtooth', 320, 55, 0.32, 0.65); this.hiss(0.2, 600, 0.7); break;
      case 'fall': this.tone('sine', 900, 90, 0.6, 0.4); break;
      case 'dash': this.hiss(0.18, 2800, 0.4); break;
      case 'jump': this.tone('triangle', 260, 520, 0.1, 0.35); break;
      case 'pad': this.tone('triangle', 200, 1300, 0.3, 0.5); break;
      case 'charge': this.tone('sawtooth', 160, 460, 0.25, 0.3); break;
      case 'enemyshot': this.tone('sine', 900, 300, 0.18, 0.3); break;
      case 'stomp': this.tone('sine', 120, 28, 0.45, 1); this.hiss(0.3, 300, 0.9); break;
      case 'ready': notes([523, 784, 1047, 1568], 0.07, 0.3); break;
      case 'super': this.tone('sawtooth', 90, 1100, 0.5, 0.5); this.hiss(0.5, 1400, 0.7); break;
      case 'blast': this.tone('sine', 150, 24, 0.7, 1); this.hiss(0.6, 500, 1); break;
      case 'bolt': this.hiss(0.15, 4200, 0.7); this.tone('sawtooth', 1500, 90, 0.12, 0.35); break;
      case 'steal': notes([700, 520, 390], 0.06, 0.3); break;
      case 'fuse': this.tone('square', 1500, 1500, 0.05, 0.25); this.tone('square', 1500, 1500, 0.05, 0.25, 0.12); break;
      case 'wave': notes([330, 440, 554, 660], 0.08); break;
      case 'boss': notes([220, 208, 196, 110], 0.18, 0.4); break;
      case 'win': notes([523, 659, 784, 1047, 784, 1047], 0.12, 0.3); break;
      case 'over': notes([440, 370, 294, 196], 0.18, 0.35); break;
    }
  }

  private envelope(volume: number, at: number, length: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(volume, at); g.gain.exponentialRampToValueAtTime(0.001, at + length);
    g.connect(this.out); return g;
  }
  private tone(type: OscillatorType, from: number, to: number, length: number, volume: number, delay = 0): void {
    const at = this.ctx!.currentTime + delay, o = this.ctx!.createOscillator();
    o.type = type; o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + length);
    o.connect(this.envelope(volume, at, length)); o.start(at); o.stop(at + length);
  }
  private hiss(length: number, freq: number, volume: number, delay = 0): void {
    const at = this.ctx!.currentTime + delay, n = this.ctx!.createBufferSource(), f = this.ctx!.createBiquadFilter();
    n.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq;
    n.connect(f); f.connect(this.envelope(volume, at, length)); n.start(at); n.stop(at + length);
  }
}
