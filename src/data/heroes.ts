export type HeroId = 'pix' | 'lagg' | 'buffer' | 'bit' | 'cache' | 'wifi';

export interface Hero {
  id: HeroId; name: string; role: string; color: number; css: string;
  weapon: string; perk: string; superName: string; superText: string;
  /** Multipliers and bonuses on the shared tuning. */
  hp: number; speed: number; swing: number; damage: number; knock: number; reach: number;
}

/** Six originals. Each has a real weapon, one always-on perk and one superpower. */
export const HEROES: readonly Hero[] = [
  { id: 'pix', name: 'PIX', role: 'All-rounder', color: 0xffe14d, css: '#ffe14d', weapon: 'Big Stick', perk: 'Catching a throw gives a much stronger power hit',
    superName: 'HOME RUN', superText: 'Spin a giant stick and launch everyone', hp: 100, speed: 1, swing: 1, damage: 0, knock: 1, reach: 0 },
  { id: 'lagg', name: 'LAGG', role: 'Speedster', color: 0x4cc9f0, css: '#4cc9f0', weapon: 'Twin Blade', perk: 'Dashing through enemies hurts them',
    superName: 'LAG SPIKE', superText: 'Everyone else freezes. You hit double', hp: 85, speed: 1.2, swing: 0.8, damage: 0, knock: 0.9, reach: 0 },
  { id: 'buffer', name: 'BUFFER', role: 'Tank', color: 0xff8c42, css: '#ff8c42', weapon: 'Hammer', perk: 'Extra health and the hardest hits',
    superName: 'SYSTEM CRASH', superText: 'Leap up and flatten the whole area', hp: 145, speed: 0.87, swing: 1.3, damage: 1, knock: 1.35, reach: 0 },
  { id: 'bit', name: 'BIT', role: 'Gunslinger', color: 0xb8f04c, css: '#b8f04c', weapon: 'Number Cane', perk: 'Shoots three numbers for the price of one',
    superName: 'JACKPOT', superText: 'A free storm of homing numbers', hp: 95, speed: 1.05, swing: 1, damage: 0, knock: 1, reach: -0.3 },
  { id: 'cache', name: 'CACHE', role: 'Survivor', color: 0xff7bac, css: '#ff7bac', weapon: 'Key Sword', perk: 'Every enemy you beat gives back health',
    superName: 'VACUUM', superText: 'Pull enemies in, blow them up, heal', hp: 100, speed: 1, swing: 0.9, damage: 0, knock: 0.95, reach: 0.2 },
  { id: 'wifi', name: 'WIFI', role: 'Shocker', color: 0xb388ff, css: '#b388ff', weapon: 'Router Staff', perk: 'Hits jump to two nearby enemies',
    superName: 'THUNDER', superText: 'Lightning strikes enemy after enemy', hp: 90, speed: 1, swing: 1.05, damage: 0, knock: 0.9, reach: 0.4 },
];
export const heroById = (id: string): Hero => HEROES.find((h) => h.id === id) ?? HEROES[0]!;
