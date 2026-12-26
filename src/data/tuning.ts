/** Every number worth tweaking for game feel lives here. */
export const VIEW = { w: 1280, h: 720 };
export const ARENA = { left: 20, top: 20, right: 1260, bottom: 700 };

/** Where the health bar sits when it is part of the HUD. */
export const SOCKET = { x: 44, y: 44, w: 260, h: 30 };

export const PLAYER = {
  r: 17, speed: 330, accel: 14, maxHp: 100,
  dashSpeed: 1000, dashTime: 0.15, dashCooldown: 0.6,
  hurtSafe: 0.9, grabRange: 110, regen: 5, regenDelay: 2,
};

export const BAR = {
  minLen: 62, maxLen: 215, thick: 26,
  arc: 2.7, swingFast: 0.13, swingSlow: 0.24, rest: 0.07,
  damage: 2, critDamage: 3, critHp: 30, chargedBonus: 3,
  knockMin: 560, knockMax: 950,
  throwSpeed: 1250, drag: 1.05, landSpeed: 230,
  catchDelay: 0.22, groundTime: 8,
};

export const PUNCH = { reach: 58, damage: 1, time: 0.16, knock: 420 };

export const ENEMY = {
  badge: { r: 19, hp: 3, speed: 135, damage: 12, score: 100 },
  popup: { r: 36, hp: 7, speed: 85, damage: 20, score: 300 },
  slamSpeed: 380, slamDamage: 1, maxAlive: 32,
};

export const COMBO = { window: 2.6, step: 5, maxMult: 8 };
