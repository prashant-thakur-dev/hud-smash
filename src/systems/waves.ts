import { Rng } from '../core/math.ts';
import { ARENA_HALF, WAVE_COUNT } from '../data/tuning.ts';
import { WORLDS, type World } from '../data/worlds.ts';
import type { EnemyKind } from '../entities/enemy.ts';

export interface Spawn { kind: EnemyKind; x: number; z: number; at: number; variant: number }
export const BOSS_WAVE = WAVE_COUNT + 1;
const ORDER: readonly EnemyKind[] = ['badge', 'popup', 'spinner', 'thief', 'bomber'];

/** Builds a whole wave from the seed, so it never depends on how someone plays. */
export function buildWave(wave: number, seed: number, world: World = WORLDS[0]!): Spawn[] {
  if (wave >= BOSS_WAVE) return [{ kind: 'boss', x: 0, z: -9, at: 1.2, variant: 0.5 }];
  const rng = new Rng(seed + wave * 7919 + (world.id - 1) * 104729);
  const kinds = world.waves[wave - 1]!.flatMap((n, i) => Array<EnemyKind>(n).fill(ORDER[i]!));
  for (let i = kinds.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [kinds[i], kinds[j]] = [kinds[j]!, kinds[i]!];
  }
  return kinds.map((kind, i) => {
    const a = rng.range(0, Math.PI * 2), d = rng.range(9, ARENA_HALF - 4);
    return { kind, x: Math.cos(a) * d, z: Math.sin(a) * d, at: 0.4 + i * (1.1 - wave * 0.1), variant: rng.next() };
  });
}
