/** A solid block: cover and a platform. */
export interface Block { x: number; z: number; w: number; d: number; h: number; label: string }
export type BossId = 'start' | 'highscore' | 'loader';
/** Enemies in one wave: badges, popups, spinners, thieves, bombers. */
export type WaveMix = readonly [number, number, number, number, number];

export interface World {
  id: number; name: string; tip: string;
  blocks: readonly Block[];
  pads: readonly { x: number; z: number; r: number }[];
  waves: readonly WaveMix[];
  boss: BossId; bossName: string; bossHp: number;
  /** A beam that sweeps round the middle. */
  sweeper: boolean;
  /** Score earned in this world for S, A, B and C. */
  ranks: readonly [number, number, number, number];
  look: { sky: number; tileA: string; tileB: string; line: string; side: number; rim: number; block: number; top: string; ink: string; pad: number };
}

export const WORLDS: readonly World[] = [
  {
    id: 1, name: 'Main Menu', tip: '',
    blocks: [
      { x: 0, z: -14, w: 3.6, d: 3.6, h: 2.4, label: 'W' }, { x: -4, z: -10, w: 3.6, d: 3.6, h: 1.3, label: 'A' },
      { x: 0, z: -10, w: 3.6, d: 3.6, h: 1.5, label: 'S' }, { x: 4, z: -10, w: 3.6, d: 3.6, h: 1.3, label: 'D' },
      { x: -14, z: -14, w: 4, d: 4, h: 1.6, label: 'ESC' }, { x: 14, z: -13, w: 4, d: 4, h: 2.8, label: 'DEL' },
      { x: 15, z: 4, w: 3.6, d: 7, h: 1.8, label: 'ENTER' }, { x: -15, z: 6, w: 4, d: 3.6, h: 2.2, label: 'CTRL' },
      { x: 0, z: 14, w: 13, d: 3, h: 1.2, label: 'SPACE' },
    ],
    pads: [{ x: -10, z: -2, r: 1.5 }, { x: 10, z: 11, r: 1.5 }],
    waves: [[5, 0, 0, 0, 0], [7, 1, 0, 0, 0], [8, 2, 2, 0, 0], [9, 3, 2, 0, 0], [11, 3, 3, 0, 0]],
    boss: 'start', bossName: 'THE START BUTTON', bossHp: 55, sweeper: false, ranks: [45000, 32000, 20000, 10000],
    look: { sky: 0x2a1a6e, tileA: '#352a78', tileB: '#3e3288', line: '#6f5fd6', side: 0x5b45c9, rim: 0xff5cf0, block: 0xa598e8, top: '#f4f0ff', ink: '#4b3f8f', pad: 0x3df5e0 },
  },
  {
    id: 2, name: 'The Scoreboard', tip: 'Thieves steal your score! Smash them to get double back.',
    blocks: [
      { x: 0, z: -6, w: 5, d: 5, h: 3, label: '1' }, { x: -5, z: -6, w: 5, d: 5, h: 2, label: '2' }, { x: 5, z: -6, w: 5, d: 5, h: 1.2, label: '3' },
      { x: -15, z: -15, w: 4, d: 4, h: 2.4, label: '7' }, { x: 15, z: -15, w: 4, d: 4, h: 1.6, label: '9' },
      { x: -15, z: 10, w: 4, d: 8, h: 1.5, label: 'MAX' }, { x: 15, z: 10, w: 4, d: 4, h: 2.6, label: '0' }, { x: 3, z: 16, w: 8, d: 3, h: 1.2, label: 'TOTAL' },
    ],
    pads: [{ x: -11, z: -1, r: 1.5 }, { x: 11, z: 2, r: 1.5 }],
    waves: [[5, 0, 0, 2, 0], [6, 2, 0, 2, 0], [6, 1, 2, 3, 0], [8, 3, 2, 3, 0], [9, 3, 3, 4, 0]],
    boss: 'highscore', bossName: 'THE HIGH SCORE', bossHp: 60, sweeper: false, ranks: [50000, 37000, 24000, 12000],
    look: { sky: 0x5a1638, tileA: '#7a2342', tileB: '#8a2b4a', line: '#ffb03d', side: 0xa33a4f, rim: 0xffd23d, block: 0xe0a13a, top: '#fff1c9', ink: '#a3541a', pad: 0x4cc9f0 },
  },
  {
    id: 3, name: 'The Loading Screen', tip: 'Jump over the loading beam. Bat the bombs away!',
    blocks: [
      { x: 0, z: 0, w: 2.6, d: 2.6, h: 3.2, label: '...' },
      { x: -16, z: -15, w: 5, d: 4, h: 1.4, label: '25%' }, { x: 16, z: -15, w: 5, d: 4, h: 2, label: '50%' },
      { x: 16, z: 15, w: 5, d: 4, h: 2.6, label: '75%' }, { x: -16, z: 15, w: 5, d: 4, h: 1.7, label: '99%' },
      { x: 0, z: -17, w: 9, d: 3, h: 1.3, label: 'PLEASE WAIT' },
    ],
    pads: [{ x: -16, z: 0, r: 1.5 }, { x: 16, z: 0, r: 1.5 }],
    waves: [[5, 0, 0, 0, 3], [6, 1, 1, 1, 3], [7, 2, 2, 2, 3], [8, 3, 2, 2, 4], [9, 3, 3, 3, 5]],
    boss: 'loader', bossName: 'THE LOADING BAR', bossHp: 60, sweeper: true, ranks: [55000, 41000, 27000, 13000],
    look: { sky: 0x073b4c, tileA: '#0e4d5e', tileB: '#125a6c', line: '#38d9c4', side: 0x1a7a85, rim: 0xb8f04c, block: 0x58b8c4, top: '#e4fffb', ink: '#0e6470', pad: 0xff8c42 },
  },
];
export const worldById = (id: number): World => WORLDS.find((w) => w.id === id) ?? WORLDS[0]!;
