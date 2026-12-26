import type { Vec3 } from '../core/math.ts';
import { ENEMY } from '../data/tuning.ts';
import type { BossId } from '../data/worlds.ts';

export type EnemyKind = 'badge' | 'popup' | 'spinner' | 'thief' | 'bomber' | 'boss';

/** `y` is the height of the feet, or of the lowest point for flying enemies. */
export interface Enemy extends Vec3 {
  id: number; kind: EnemyKind;
  vx: number; vy: number; vz: number;
  r: number; hp: number; maxHp: number; speed: number;
  mode: 'spawn' | 'walk' | 'windup' | 'charge' | 'tired' | 'leap' | 'batted' | 'dying';
  timer: number;
  dirX: number; dirZ: number;
  yaw: number; flash: number; bumpCd: number; grounded: boolean; variant: number;
  /** Score a thief is carrying. */
  loot: number;
  boss?: BossId;
  /** Boss counters: attacks made, and the loading bar's angle. */
  count: number; spin: number;
}

export function makeEnemy(id: number, kind: EnemyKind, x: number, z: number, wave: number, variant: number): Enemy {
  const d = ENEMY[kind];
  return {
    id, kind, x, y: 14 + variant * 4, z, vx: 0, vy: 0, vz: 0, r: d.r, hp: d.hp, maxHp: d.hp,
    speed: d.speed * (1 + wave * 0.07) * (0.85 + variant * 0.3),
    mode: 'spawn', timer: 1 + variant, dirX: 0, dirZ: 0, yaw: 0, flash: 0, bumpCd: 0, grounded: false, variant, loot: 0, count: 0, spin: 0,
  };
}
export const centre = (e: Enemy): Vec3 => ({ x: e.x, y: e.y + e.r, z: e.z });
