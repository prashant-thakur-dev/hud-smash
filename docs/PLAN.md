# HUD SMASH - plan

**Hook:** the game fights you, and your only weapons are the things on your screen.

**Format:** 3D, third person by default with first person on V. The HUD is stuck to your own view, so you tear your weapons off it.

## Goals
- A full run takes 10-15 minutes. Easy to learn: move, jump, dash, smash, throw.
- Good enough to publish, not only to show in a video.
- Competitive: comparable scores for four people on one laptop.
- A sense of achievement: ranks, unlocks and achievements.
- Original characters, art and sound. Light on CPU.

## The full game: five worlds, about 2-3 minutes each
| World | New weapon | Boss |
|---|---|---|
| 1. Main Menu | Health bar | The Start Button |
| 2. Scoreboard | Score digits | The High Score |
| 3. Loading Screen | Timer bomb | The Loading Bar stuck at 99% |
| 4. Settings | Pause button, volume slider | The Settings Menu |
| 5. Desktop | Everything | The Cursor |

## Competition
- Each world and each full run gives a score and a rank (D to S).
- Party mode: 2-4 named players take turns on the same seed (same enemy waves), then a podium.
- Single-world duels, so four players do not need a full hour.
- Leaderboard saved in the browser. An online one needs a server: decide in Stage 5.

## Stages (a playable build and a review after each)
1. **World 1 in 3D** - health bar bat, score gun, pause button, three enemies, five waves, the Start Button boss.
2. **Worlds 2-3** - timer bomb, new arenas, enemies and bosses, moving from world to world.
3. **Worlds 4-5** - volume slider, remaining enemies and bosses, the finale.
4. **Achievement and competition** - ranks, achievements, unlocks, party mode, leaderboard.
5. **Release** - music, tutorial, balancing, settings, publishing.

## Structure
- `src/core` loop, input, maths; `src/world` arena; `src/entities` player, bar, enemies; `src/systems` game rules and waves
- `src/render` Three.js drawing only; `src/ui` HUD and menus; `src/audio` sound and music; `src/data` tuning and dialogue; `tests` headless checks

## Feedback log
- Before Stage 1: 3 minutes is too short; wants 10-15 minutes, publishable, achievements, score comparison for 4 players.
- 2D version: rejected. Wants 3D and first person, and clicking the health bar did nothing. Now one click anywhere rips it off.
- First 3D version: smashing is fun, runs smoothly, likes all three attacks. Reached wave 4, not the boss. Asked for: visible enemies near the feet, a superpower, 5-6 characters with unique powers, real-looking weapons, and working A/S/D/R.
  - Done: third-person camera, danger arrows, six heroes in `src/data/heroes.ts`, easier waves and boss, retry from the wave you lost on.
  - A/S/D/R bug: reproduced by swallowing those keys before the page sees them, as shortcut extensions do. Keys are now read in the capture phase, with arrow keys as a backup.
- Later: unlock heroes through achievements (all are open for now, for testing).
- Worlds 1-3 build: A/S/D/R confirmed working. Built World 2 (thieves, flying High Score boss) and World 3 (loading beam, bombers, Loading Bar boss), the timer bomb, moving from world to world and a best rank per world. All worlds are open for now, for testing. Data lives in `src/data/worlds.ts`.
