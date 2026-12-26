import { Rng } from '../core/math.ts';
import { ARENA, ENEMY } from '../data/tuning.ts';
import type { EnemyKind } from '../entities/enemy.ts';

export interface Spawn { kind: EnemyKind; x: number; y: number; at: number; variant: number }

/** Builds a whole wave up front from the seed, so it never depends on how someone plays. */
export function buildWave(wave: number, seed: number): Spawn[] {
  const rng = new Rng(seed + wave * 7919);
  const popups = wave < 2 ? 0 : Math.min(8, Math.floor(wave / 2));
  const badges = Math.min(ENEMY.maxAlive - popups, 3 + wave * 2);
  const out: Spawn[] = [];
  for (let i = 0; i < badges + popups; i++) {
    const edge = Math.floor(rng.next() * 4);
    const x = edge === 0 ? ARENA.left + 60 : edge === 1 ? ARENA.right - 60 : rng.range(ARENA.left + 60, ARENA.right - 60);
    const y = edge === 2 ? ARENA.top + 90 : edge === 3 ? ARENA.bottom - 60 : rng.range(ARENA.top + 90, ARENA.bottom - 60);
    // Spread popups through the wave instead of sending them together.
    const isPopup = popups > 0 && i % Math.ceil((badges + popups) / popups) === 1;
    out.push({ kind: isPopup ? 'popup' : 'badge', x, y, at: 0.3 + i * Math.max(0.22, 0.6 - wave * 0.03), variant: rng.next() });
  }
  return out;
}
