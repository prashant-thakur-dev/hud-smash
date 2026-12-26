import { clamp, type Vec3 } from '../core/math.ts';
import { ARENA_HALF } from '../data/tuning.ts';

/** Giant keyboard keys are the cover and platforms. */
export interface Key { x: number; z: number; w: number; d: number; h: number; label: string }

export const KEYS: readonly Key[] = [
  { x: 0, z: -14, w: 3.6, d: 3.6, h: 2.4, label: 'W' },
  { x: -4, z: -10, w: 3.6, d: 3.6, h: 1.3, label: 'A' },
  { x: 0, z: -10, w: 3.6, d: 3.6, h: 1.5, label: 'S' },
  { x: 4, z: -10, w: 3.6, d: 3.6, h: 1.3, label: 'D' },
  { x: -14, z: -14, w: 4, d: 4, h: 1.6, label: 'ESC' },
  { x: 14, z: -13, w: 4, d: 4, h: 2.8, label: 'DEL' },
  { x: 15, z: 4, w: 3.6, d: 7, h: 1.8, label: 'ENTER' },
  { x: -15, z: 6, w: 4, d: 3.6, h: 2.2, label: 'CTRL' },
  { x: 0, z: 14, w: 13, d: 3, h: 1.2, label: 'SPACE' },
];
export const PADS: readonly { x: number; z: number; r: number }[] = [{ x: -10, z: -2, r: 1.5 }, { x: 10, z: 11, r: 1.5 }];

const STEP_UP = 0.45;

export class Arena {
  /** 0 = keys up, 1 = keys pushed flat (for the boss fight). */
  sink = 0;

  height(k: Key): number { return k.h * (1 - this.sink); }
  onFloor(x: number, z: number, margin = 0): boolean {
    return Math.abs(x) <= ARENA_HALF - margin && Math.abs(z) <= ARENA_HALF - margin;
  }
  /** Ground height below a body, or -Infinity over the void. */
  ground(x: number, y: number, z: number): number {
    let g = this.onFloor(x, z) && y > -STEP_UP ? 0 : -Infinity;
    for (const k of KEYS) {
      const h = this.height(k);
      if (h > g && y >= h - STEP_UP && Math.abs(x - k.x) < k.w / 2 + 0.15 && Math.abs(z - k.z) < k.d / 2 + 0.15) g = h;
    }
    return g;
  }
  /** Pushes a round body out of the keys. Returns true if it touched one. */
  collide(b: Vec3, r: number): boolean {
    let touched = false;
    for (const k of KEYS) {
      if (b.y >= this.height(k) - STEP_UP) continue;
      const nx = clamp(b.x, k.x - k.w / 2, k.x + k.w / 2), nz = clamp(b.z, k.z - k.d / 2, k.z + k.d / 2);
      const dx = b.x - nx, dz = b.z - nz, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      touched = true;
      if (d > 0.0001) { b.x = nx + (dx / d) * r; b.z = nz + (dz / d) * r; continue; }
      // The centre is inside: leave by the closest side.
      const px = k.w / 2 + r - Math.abs(b.x - k.x), pz = k.d / 2 + r - Math.abs(b.z - k.z);
      if (px < pz) b.x += Math.sign(b.x - k.x || 1) * px; else b.z += Math.sign(b.z - k.z || 1) * pz;
    }
    return touched;
  }
  /** True if a point is inside a key or under the floor. */
  solid(p: Vec3): boolean {
    if (p.y < 0 && p.y > -1.5 && this.onFloor(p.x, p.z)) return true;
    return p.y >= 0 && KEYS.some((k) => p.y < this.height(k) && Math.abs(p.x - k.x) < k.w / 2 && Math.abs(p.z - k.z) < k.d / 2);
  }
}
