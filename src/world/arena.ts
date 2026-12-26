import { clamp, type Vec3 } from '../core/math.ts';
import { ARENA_HALF } from '../data/tuning.ts';
import { WORLDS, type Block, type World } from '../data/worlds.ts';

const STEP_UP = 0.45;

export class Arena {
  readonly world: World;
  constructor(world: World = WORLDS[0]!) { this.world = world; }
  /** 0 = blocks up, 1 = blocks pushed flat (for the boss fight). */
  sink = 0;

  height(k: Block): number { return k.h * (1 - this.sink); }
  onFloor(x: number, z: number, margin = 0): boolean {
    return Math.abs(x) <= ARENA_HALF - margin && Math.abs(z) <= ARENA_HALF - margin;
  }
  /** Ground height below a body, or -Infinity over the void. */
  ground(x: number, y: number, z: number): number {
    let g = this.onFloor(x, z) && y > -STEP_UP ? 0 : -Infinity;
    for (const k of this.world.blocks) {
      const h = this.height(k);
      if (h > g && y >= h - STEP_UP && Math.abs(x - k.x) < k.w / 2 + 0.15 && Math.abs(z - k.z) < k.d / 2 + 0.15) g = h;
    }
    return g;
  }
  /** Pushes a round body out of the blocks. Returns true if it touched one. */
  collide(b: Vec3, r: number): boolean {
    let touched = false;
    for (const k of this.world.blocks) {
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
  /** True if a point is inside a block or under the floor. */
  solid(p: Vec3): boolean {
    if (p.y < 0 && p.y > -1.5 && this.onFloor(p.x, p.z)) return true;
    return p.y >= 0 && this.world.blocks.some((k) => p.y < this.height(k) && Math.abs(p.x - k.x) < k.w / 2 && Math.abs(p.z - k.z) < k.d / 2);
  }
}
