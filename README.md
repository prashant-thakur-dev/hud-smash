# HUD SMASH

A 3D first-person game that fights you, where your only weapons are the things on your screen. Rip off your own health bar and start swinging.

**Play:** https://prashant-thakur-dev.github.io/hud-smash/ (computer with a keyboard)

**Status:** World 1 of 5 is playable. See [the plan](docs/PLAN.md).

## Controls
| Action | Control |
|---|---|
| Move / look | WASD / mouse, or arrow keys |
| Rip off the health bar, then smash | Left click |
| Throw it (it comes back) | Right click |
| Shoot your score | Hold Q |
| Freeze enemies | E |
| Put the bar back to heal | R |
| Jump twice / dash | Space / Shift |
| Pause / mute / full screen / mouse speed | P / M / F / - and + |

## Run it locally
Needs Node 22.12 or newer. On Windows, double-click `play.bat`, or run:

```
npm install
npm run dev
```

`npm test` runs the quick checks. Every push to `main` publishes the game to GitHub Pages.
