import type { Vec } from '../core/math.ts';
import { ENEMY } from '../data/tuning.ts';

export type EnemyKind = 'badge' | 'popup';

export interface Enemy extends Vec {
  id: number;
  kind: EnemyKind;
  r: number;
  hp: number;
  speed: number;
  /** Knockback velocity, separate from walking. */
  kx: number; ky: number;
  mode: 'spawn' | 'walk' | 'windup' | 'charge' | 'tired';
  timer: number;
  dirX: number; dirY: number;
  flash: number;
  slamCd: number;
  variant: number;
}

export function makeEnemy(id: number, kind: EnemyKind, x: number, y: number, wave: number, variant: number): Enemy {
  const d = ENEMY[kind];
  return {
    id, kind, x, y, r: d.r, hp: d.hp, speed: d.speed * Math.min(1.6, 1 + wave * 0.04) * (0.9 + variant * 0.2),
    kx: 0, ky: 0, mode: 'spawn', timer: 0.75, dirX: 0, dirY: 0, flash: 0, slamCd: 0, variant,
  };
}

/** Moves one enemy towards the player. Popups stop, shake, then charge. */
export function thinkEnemy(e: Enemy, p: Vec, dt: number): 'charge' | null {
  e.timer -= dt;
  const dx = p.x - e.x, dy = p.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const stunned = Math.hypot(e.kx, e.ky) > 140;
  if (e.mode === 'spawn') {
    if (e.timer <= 0) { e.mode = 'walk'; e.timer = 1; }
    return null;
  }
  if (stunned) {
    if (e.mode !== 'walk') { e.mode = 'walk'; e.timer = 0.8; }
    return null;
  }
  if (e.mode === 'walk') {
    e.x += (dx / d) * e.speed * dt;
    e.y += (dy / d) * e.speed * dt;
    if (e.kind === 'popup' && e.timer <= 0 && d < 430) { e.mode = 'windup'; e.timer = 0.6; }
  } else if (e.mode === 'windup') {
    e.dirX = dx / d; e.dirY = dy / d;
    if (e.timer <= 0) { e.mode = 'charge'; e.timer = 0.55; return 'charge'; }
  } else if (e.mode === 'charge') {
    e.x += e.dirX * 680 * dt;
    e.y += e.dirY * 680 * dt;
    if (e.timer <= 0) { e.mode = 'tired'; e.timer = 0.9; }
  } else if (e.timer <= 0) { e.mode = 'walk'; e.timer = 1.2; }
  return null;
}
