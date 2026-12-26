import type { Vec } from '../core/math.ts';
import { PLAYER, VIEW } from '../data/tuning.ts';

export interface Player extends Vec {
  vx: number; vy: number;
  hp: number;
  aim: number;
  dash: number; dashCd: number; dashX: number; dashY: number;
  safe: number;
  sinceHurt: number;
  punch: number;
  walk: number;
}

export const makePlayer = (): Player => ({
  x: VIEW.w / 2, y: VIEW.h / 2, vx: 0, vy: 0, hp: PLAYER.maxHp, aim: 0,
  dash: 0, dashCd: 0, dashX: 0, dashY: 0, safe: 1, sinceHurt: 9, punch: 0, walk: 0,
});
