import { clamp, lerp, type Vec3 } from '../core/math.ts';
import { BAR, PLAYER } from '../data/tuning.ts';

/** `y` is the height of the feet. */
export interface Player extends Vec3 {
  vx: number; vy: number; vz: number;
  yaw: number; pitch: number;
  /** `size` is the hero's full health. */
  hp: number; size: number; jumps: number; grounded: boolean;
  dash: number; dashCd: number; dashX: number; dashZ: number;
  safe: number; sinceHurt: number; walk: number;
}
export const makePlayer = (size = PLAYER.maxHp): Player => ({
  x: 0, y: 0, z: 5, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: size, size, jumps: 0, grounded: true,
  dash: 0, dashCd: 0, dashX: 0, dashZ: 0, safe: 1, sinceHurt: 9, walk: 0,
});

/** The health bar: on the HUD, in your hands, or flying like a boomerang. */
export interface Bar extends Vec3 {
  state: 'docked' | 'held' | 'thrown';
  vx: number; vy: number; vz: number;
  /** Swing progress in seconds, or -1. */
  swing: number;
  side: 1 | -1;
  charged: boolean;
  returning: boolean;
  age: number;
  hits: Set<number>;
}
export const makeBar = (): Bar => ({
  state: 'docked', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, swing: -1, side: 1,
  charged: false, returning: false, age: 0, hits: new Set(),
});

export const hpFrac = (hp: number) => clamp(hp / PLAYER.maxHp, 0, 1);
// These take health as 0-100, whatever the hero's full health is.
/** More health: longer bar, more reach and knockback. Less health: faster and stronger. */
export const barLength = (hp: number) => lerp(BAR.minLen, BAR.maxLen, hpFrac(hp));
export const swingTime = (hp: number) => lerp(BAR.swingFast, BAR.swingSlow, hpFrac(hp));
export const barDamage = (hp: number, charged: boolean) =>
  (hp <= BAR.critHp ? BAR.critDamage : BAR.damage) + (charged ? BAR.chargedBonus : 0);
