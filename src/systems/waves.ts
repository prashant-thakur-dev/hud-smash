import { Rng } from '../core/math.ts';
import { ARENA_HALF, WAVES } from '../data/tuning.ts';
import type { EnemyKind } from '../entities/enemy.ts';

export interface Spawn { kind: EnemyKind; x: number; z: number; at: number; variant: number }
export const BOSS_WAVE = WAVES.length + 1;

/** Builds a whole wave from the seed, so it never depends on how someone plays. */
export function buildWave(wave: number, seed: number): Spawn[] {
  if (wave >= BOSS_WAVE) return [{ kind: 'boss', x: 0, z: -9, at: 1.2, variant: 0.5 }];
  const rng = new Rng(seed + wave * 7919);
  const [badges, popups, spinners] = WAVES[wave - 1]!;
  const kinds: EnemyKind[] = [
    ...Array<EnemyKind>(badges).fill('badge'), ...Array<EnemyKind>(popups).fill('popup'), ...Array<EnemyKind>(spinners).fill('spinner'),
  ];
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
  }
  return kinds.map((kind, i) => {
    const a = rng.range(0, Math.PI * 2), d = rng.range(9, ARENA_HALF - 4);
    return { kind, x: Math.cos(a) * d, z: Math.sin(a) * d, at: 0.4 + i * (1.1 - wave * 0.1), variant: rng.next() };
  });
}
