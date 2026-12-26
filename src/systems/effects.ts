export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; color: string }
export interface Popup { x: number; y: number; text: string; life: number; size: number; color: string }
export interface Ring { x: number; y: number; life: number; max: number; size: number; color: string }

const MAX_PARTICLES = 180;

/** Visual-only extras. Uses Math.random so it never disturbs the seeded waves. */
export class Effects {
  particles: Particle[] = [];
  texts: Popup[] = [];
  rings: Ring[] = [];
  shake = 0;

  burst(x: number, y: number, color: string, count: number, speed: number): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
      const max = 0.25 + Math.random() * 0.35;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: max, max, size: 4 + Math.random() * 7, color });
    }
  }
  text(x: number, y: number, text: string, color: string, size = 24): void {
    if (this.texts.length > 24) this.texts.shift();
    this.texts.push({ x, y, text, color, size, life: 0.8 });
  }
  ring(x: number, y: number, size: number, color: string): void {
    this.rings.push({ x, y, size, color, life: 0.3, max: 0.3 });
  }
  kick(amount: number): void { this.shake = Math.min(20, Math.max(this.shake, amount)); }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 45);
    const drag = Math.exp(-4 * dt);
    for (const p of this.particles) {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= drag; p.vy *= drag; p.life -= dt;
    }
    for (const t of this.texts) { t.y -= 55 * dt; t.life -= dt; }
    for (const r of this.rings) r.life -= dt;
    this.particles = this.particles.filter((p) => p.life > 0);
    this.texts = this.texts.filter((t) => t.life > 0);
    this.rings = this.rings.filter((r) => r.life > 0);
  }
}
