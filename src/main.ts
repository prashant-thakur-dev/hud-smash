import { Sound } from './audio/sound.ts';
import { Input } from './core/input.ts';
import { startLoop } from './core/loop.ts';
import { View } from './render/view.ts';
import { Game } from './systems/game.ts';
import { BOSS_WAVE } from './systems/waves.ts';
import { Hud, type Screen } from './ui/hud.ts';

// A new key, because 2D scores cannot be compared with 3D ones.
const BEST_KEY = 'hud-smash-3d-best';
const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const hudRoot = document.querySelector<HTMLElement>('#hud')!;
const input = new Input();
const sound = new Sound();
const hud = new Hud(hudRoot);

let screen: Screen = 'title';
let game = new Game(newSeed());
let best = loadBest();
let newBest = false;
let clock = 0;
let endFor = 0;

function newSeed(): number { return Math.floor(Math.random() * 1e9); }
// Storage can be blocked in private windows; the game must still run.
function loadBest(): number { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } }
function saveBest(v: number): void { try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* not saved */ } }

/** Hides the cursor so the mouse turns the camera. The game still works if a browser refuses. */
function lockMouse(): void {
  if (document.pointerLockElement === canvas) return;
  try { (canvas.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => { /* refused */ }); } catch { /* refused */ }
}
function pause(): void { if (screen === 'play') { screen = 'paused'; input.releaseAll(); } }
function go(): void {
  if (screen === 'play') { lockMouse(); return; }
  if (screen === 'end' && endFor < 1.2) return;
  if (screen !== 'paused') { game = new Game(newSeed()); newBest = false; }
  screen = 'play'; input.releaseAll(); lockMouse();
}

addEventListener('mousedown', () => { sound.unlock(); go(); });
addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.repeat) return;
  if (e.code === 'Enter' && screen !== 'play') go();
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (screen === 'play') { pause(); document.exitPointerLock(); } }
  else if (e.code === 'KeyM') sound.toggleMute();
  else if (e.code === 'Minus') input.sensitivity = Math.max(0.0006, input.sensitivity * 0.85);
  else if (e.code === 'Equal') input.sensitivity = Math.min(0.01, input.sensitivity * 1.18);
  else if (e.code === 'KeyF') {
    (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { /* refused */ });
  }
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', pause);

function start(view: View): void {
  // Lets local checks reach the running game. Not included in the published build.
  if (import.meta.env.DEV) Object.assign(window, { hudSmash: () => ({ game, screen }) });
  startLoop((dt) => {
    clock += dt;
    if (screen === 'play') {
      game.update(dt, input.intent());
      if (game.over || game.won) {
        endFor = 0; screen = 'end';
        newBest = game.score > best;
        if (newBest) { best = game.score; saveBest(best); }
      }
    } else if (screen === 'end') {
      if (endFor < 1.2 && endFor + dt >= 1.2) document.exitPointerLock();
      endFor += dt;
    }
    for (const e of game.events) sound.play(e.name);
    view.react(game.events); hud.react(game.events, game);
    game.events.length = 0;
    input.endStep();
  }, () => {
    sound.energy = game.wave === BOSS_WAVE ? 2 : game.wave > 0 ? 1 : 0;
    sound.music(screen === 'play', game.frozen > 0);
    view.draw(game, clock, screen === 'title');
    hud.update(game, screen, best, newBest, sound.muted, 1 / 60);
  });
}

try { start(new View(canvas)); } catch (err) {
  console.error(err);
  hudRoot.innerHTML = '<div class="panel"><h1 class="bad">NO 3D</h1><p>This browser could not start 3D graphics. Try Chrome or Edge, and turn on hardware acceleration in its settings.</p></div>';
}
