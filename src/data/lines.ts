/** The game itself talks to the player. */
export const LINES = {
  start: ['Welcome! Please touch NOTHING.', 'New player? Great. Try not to break anything.'],
  rip: ['HEY! That is my health bar!', 'Put. That. Back.', 'That is NOT a weapon!', 'Do you know how long I spent aligning that?'],
  dock: ['Thank you. Was that so hard?', 'Good. Now leave it there.'],
  thrown: ['You THREW it?!', 'Do you just throw your health around?', 'That is coming out of your warranty.'],
  catch: ['Okay, that was cool. I hate it.', 'Stop showing off!'],
  low: ['Tiny bar. Tiny chances.', 'You are holding a toothpick.'],
  hurt: ['Ha! Got a piece of it!', 'That looked expensive.'],
  over: ['You broke my screen AND lost.', 'I would show your health, but there is none.', 'Skill issue detected.'],
} as const;
export type LineKey = keyof typeof LINES;
