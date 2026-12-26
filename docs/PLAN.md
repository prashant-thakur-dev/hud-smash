# HUD SMASH - plan

**Hook:** the game fights you, and your only weapons are the things on your screen.

## Goals
- A full run takes 10-15 minutes. Easy to learn: move, dash, grab, swing, throw.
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
1. **Feel** - move, dash, rip off the health bar, swing, throw, catch, two enemies.
2. **Worlds 1-2** - score digits as weapons, two bosses, level flow.
3. **Worlds 3-5** - remaining weapons, enemies and bosses, the finale.
4. **Achievement and competition** - ranks, achievements, unlocks, party mode, leaderboard.
5. **Release** - music, tutorial, balancing, settings, publishing.

## Structure
- `src/core` loop, input, maths; `src/entities` player, bar, enemies; `src/systems` game rules, waves, effects
- `src/render` drawing only; `src/audio` sound; `src/data` tuning numbers and dialogue; `tests` headless checks

## Feedback log
- Before Stage 1: 3 minutes is too short; wants 10-15 minutes, publishable, achievements, score comparison for 4 players.
