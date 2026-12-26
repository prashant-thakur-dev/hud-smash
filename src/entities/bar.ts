import { clamp, lerp, type Vec } from '../core/math.ts';
import { BAR, PLAYER, SOCKET } from '../data/tuning.ts';

/** The health bar: part of the HUD, a bat and a throwing weapon. */
export interface Bar extends Vec {
  state: 'docked' | 'held' | 'thrown' | 'ground';
  vx: number; vy: number;
  angle: number;
  spin: number;
  /** Seconds since the current swing began, or -1 when not swinging. */
  swing: number;
  swingAim: number;
  side: 1 | -1;
  rest: number;
  age: number;
  charged: boolean;
  hits: Map<number, number>;
}

export const makeBar = (): Bar => ({
  state: 'docked', x: SOCKET.x + SOCKET.w / 2, y: SOCKET.y + SOCKET.h / 2, vx: 0, vy: 0,
  angle: 0, spin: 0, swing: -1, swingAim: 0, side: 1, rest: 0, age: 0, charged: false, hits: new Map(),
});

export const hpFrac = (hp: number) => clamp(hp / PLAYER.maxHp, 0, 1);
/** More health means a longer bar with more reach... */
export const barLength = (hp: number) => lerp(BAR.minLen, BAR.maxLen, hpFrac(hp));
/** ...but less health means a quicker swing. */
export const swingTime = (hp: number) => lerp(BAR.swingFast, BAR.swingSlow, hpFrac(hp));
export const barDamage = (hp: number, charged: boolean) =>
  (hp <= BAR.critHp ? BAR.critDamage : BAR.damage) + (charged ? BAR.chargedBonus : 0);

export function swingAngle(bar: Bar, time: number, hp: number): number {
  const t = clamp(time / swingTime(hp), 0, 1);
  const eased = 1 - (1 - t) * (1 - t);
  return bar.swingAim + bar.side * BAR.arc * (eased - 0.5);
}
