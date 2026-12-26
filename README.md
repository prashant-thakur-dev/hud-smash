# HUD SMASH

A 3D action game that fights you, where your only weapons are the things on your screen. Rip off your own health bar and start swinging.

**Play:** https://prashant-thakur-dev.github.io/hud-smash/ (computer with a keyboard)

**Status:** Worlds 1 to 3 of 5 are playable. See [the plan](docs/PLAN.md).

## Controls
| Action | Control |
|---|---|
| Move / look | WASD or arrow keys / mouse |
| Turn the health bar into a weapon, then smash | Left click |
| Throw it (it comes back) | Right click |
| Shoot your score | Hold Q |
| Superpower, when the meter is full | C |
| Freeze enemies | E |
| Timer bomb (World 2 on) | G |
| Put the weapon back to heal | R |
| Third or first person | V |
| Jump twice / dash | Space / Shift |
| Pause / mute / full screen / mouse speed | P / M / F / - and + |

## Characters
| Name | Weapon | Superpower |
|---|---|---|
| Pix | Big Stick | Home Run |
| Lagg | Twin Blade | Lag Spike |
| Buffer | Hammer | System Crash |
| Bit | Number Cane | Jackpot |
| Cache | Key Sword | Vacuum |
| Wifi | Router Staff | Thunder |

## Run it locally
Needs Node 22.12 or newer. On Windows, double-click `play.bat`, or run:

```
npm install
npm run dev
```

`npm test` runs the quick checks. Every push to `main` publishes the game to GitHub Pages.
