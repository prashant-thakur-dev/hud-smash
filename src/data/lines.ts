/** The game itself talks to the player. */
export const LINES = {
  start: ['Welcome! Please touch NOTHING.', 'New player? Great. Try not to break anything.'],
  rip: ['HEY! That is my health bar!', 'Put. That. Back.', 'That is NOT a weapon!', 'Do you know how long I spent aligning that?'],
  heal: ['Thank you. Was that so hard?', 'Good. Now leave it there.'],
  thrown: ['You THREW it?!', 'Do you just throw your health around?'],
  shoot: ['Those are your POINTS, genius!', 'Spending score like pocket money, I see.'],
  freeze: ['Who told you that button WORKS?!', 'You cannot pause ME!'],
  recycled: ['Straight into the recycle bin.', 'That one is not coming back.'],
  super: ['That is NOT in the patch notes!', 'Who gave you THAT?!', 'Nerf. NERF!'],
  low: ['Tiny bar. Tiny chances.', 'You are holding a toothpick.'],
  hurt: ['Ha! Got a piece of it!', 'That looked expensive.'],
  fall: ['The floor was right THERE.', 'Mind the edge. Too late.'],
  boss: ['Fine. You want to START something?!'],
  win: ['You broke my START button. How will anyone play now?'],
  over: ['You broke my screen AND lost.', 'I would show your health, but there is none.', 'Skill issue detected.'],
} as const;
export type LineKey = keyof typeof LINES;
