/** Every number worth tweaking for game feel lives here. Distances are metres. */
export const ARENA_HALF = 21;
export const GRAVITY = 26;

export const PLAYER = {
  r: 0.5, eye: 1.65, speed: 8.5, accel: 13, jump: 10, jumps: 2, padJump: 19,
  dashSpeed: 26, dashTime: 0.16, dashCooldown: 0.8,
  maxHp: 100, hurtSafe: 0.9, fallDamage: 15, waveHeal: 40,
  regen: 14, regenDelay: 3,
};

export const BAR = {
  minLen: 1.5, maxLen: 3.4,
  swingFast: 0.24, swingSlow: 0.36, cone: 0.15,
  damage: 2, critDamage: 4, critHp: 30, chargedBonus: 3,
  knockMin: 14, knockMax: 21, lift: 6,
  throwSpeed: 34, throwTime: 0.5, returnSpeed: 40,
};

export const GUN = { cost: 25, damage: 1, speed: 48, gap: 0.12, life: 1.2 };
export const FREEZE = { time: 3, cooldown: 14 };
export const COMBO = { window: 3.2, step: 5, maxMult: 8 };

export const ENEMY = {
  badge: { r: 0.65, hp: 2, speed: 3.7, damage: 7, score: 100 },
  popup: { r: 1.15, hp: 7, speed: 2.5, damage: 13, score: 300 },
  spinner: { r: 0.8, hp: 2, speed: 3.3, damage: 7, score: 200 },
  boss: { r: 2.7, hp: 55, speed: 0, damage: 14, score: 5000 },
  chargeSpeed: 15, windup: 0.95, bumpSpeed: 8, bumpDamage: 2,
  shotSpeed: 9.5, shotDamage: 7, shockDamage: 11, reflectSpeed: 30, reflectDamage: 4,
};

/** Superpower charge per enemy, out of 100. */
export const SUPER = { badge: 10, popup: 18, spinner: 14, boss: 0, bossHit: 3 };

/** Badges, popups and spinners per wave. The boss follows the last one. */
export const WAVES = [[5, 0, 0], [7, 1, 0], [8, 2, 2], [9, 3, 2], [11, 3, 3]] as const;

/** Score needed for each rank on World 1. */
export const RANKS = [['S', 45000], ['A', 32000], ['B', 20000], ['C', 10000], ['D', 0]] as const;
