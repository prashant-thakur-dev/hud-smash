import { Sound } from './audio/sound.ts';
import { Input } from './core/input.ts';
import { WORLDS, worldById } from './data/worlds.ts';
import { startLoop } from './core/loop.ts';
import { heroById, HEROES } from './data/heroes.ts';
import { View } from './render/view.ts';
import { Game } from './systems/game.ts';
import { BOSS_WAVE } from './systems/waves.ts';
import { Hud, type Screen } from './ui/hud.ts';

// A new key, because 2D scores cannot be compared with 3D ones.
const BEST_KEY = 'hud-smash-3d-best';
const HERO_KEY = 'hud-smash-hero';
const WORLD_KEY = 'hud-smash-world';
const RANK_KEY = 'hud-smash-ranks';
const RANK_ORDER = 'DCBAS';
const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const hudRoot = document.querySelector<HTMLElement>('#hud')!;
const input = new Input();
const sound = new Sound();
const hud = new Hud(hudRoot);

let screen: Screen = 'title';
let hero = heroById(load(HERO_KEY));
let world = worldById(Number(load(WORLD_KEY)));
let game = fresh();
hud.ranks = loadRanks();
let best = Number(load(BEST_KEY)) || 0;
let newBest = false;
let clock = 0;
let endFor = 0;

function newSeed(): number { return Math.floor(Math.random() * 1e9); }
// Storage can be blocked in private windows; the game must still run.
function load(key: string): string { try { return localStorage.getItem(key) ?? ''; } catch { return ''; } }
function save(key: string, v: string): void { try { localStorage.setItem(key, v); } catch { /* not saved */ } }

/** Hides the cursor so the mouse turns the camera. The game still works if a browser refuses. */
function lockMouse(): void {
  if (document.pointerLockElement === canvas) return;
  try { (canvas.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => { /* refused */ }); } catch { /* refused */ }
}
function pause(): void { if (screen === 'play') { screen = 'paused'; input.releaseAll(); } }
/** A new run from the chosen world. */
function fresh(): Game { return new Game(newSeed(), hero, { world }); }
function loadRanks(): Record<number, string> {
  try { return JSON.parse(load(RANK_KEY) || '{}') as Record<number, string>; } catch { return {}; }
}
function saveRank(): void {
  const old = hud.ranks[game.world.id];
  if (old && RANK_ORDER.indexOf(old) >= RANK_ORDER.indexOf(game.rank)) return;
  hud.ranks[game.world.id] = game.rank; save(RANK_KEY, JSON.stringify(hud.ranks));
}
function play(next?: Game): void {
  if (next) { game = next; newBest = false; }
  screen = 'play'; input.releaseAll(); lockMouse();
}
function choose(id: string): void {
  hero = heroById(id); save(HERO_KEY, hero.id);
  if (screen === 'title') game = fresh();
}
/** Carries the score, and the lessons already learned, into the next world. */
function nextWorld(): void {
  world = worldById(game.world.id + 1); save(WORLD_KEY, String(world.id));
  play(new Game(game.seed, hero, { world, score: game.score, used: game.used, continued: game.continued }));
}
function chooseWorld(id: number): void { world = worldById(id); save(WORLD_KEY, String(id)); game = fresh(); }
/** What a button, or Enter, does. */
function act(name: string): void {
  if (screen === 'end' && endFor < 1) return;
  if (name === 'new') play(fresh());
  else if (name === 'retry') {
    const score = Math.floor(game.score / 2);
    play(new Game(game.seed, hero, { world: game.world, wave: game.wave, score, startScore: Math.min(score, game.startScore), used: game.used, continued: true }));
  } else if (name === 'next' && game.won && game.world.id < WORLDS.length) nextWorld();
  else if (name === 'menu') { screen = 'title'; game = fresh(); }
}

addEventListener('mousedown', (e) => {
  sound.unlock();
  const button = e.target instanceof Element ? e.target.closest('button') : null;
  if (button?.dataset.world) chooseWorld(Number(button.dataset.world));
  else if (button?.dataset.hero) choose(button.dataset.hero);
  else if (button?.dataset.act) act(button.dataset.act);
  else if (screen === 'play') lockMouse();
  else if (screen === 'paused') play();
});
addEventListener('keydown', (e) => {
  sound.unlock();
  if (e.repeat) return;
  const digit = /^Digit([1-6])$/.exec(e.code);
  if (e.code === 'Enter' && screen !== 'play') {
    e.preventDefault();
    if (screen === 'paused') play(); else act(screen !== 'end' ? 'new' : game.over && game.wave > 1 ? 'retry' : game.won && game.world.id < WORLDS.length ? 'next' : 'new');
  } else if (digit && screen === 'title') choose(HEROES[Number(digit[1]) - 1]!.id);
  else if (e.code === 'KeyP' || e.code === 'Escape') { if (screen === 'play') { pause(); document.exitPointerLock(); } }
  else if (e.code === 'KeyV') camera?.();
  else if (e.code === 'KeyM') sound.toggleMute();
  else if (e.code === 'Minus') input.sensitivity = Math.max(0.0006, input.sensitivity * 0.85);
  else if (e.code === 'Equal') input.sensitivity = Math.min(0.01, input.sensitivity * 1.18);
  else if (e.code === 'KeyF') {
    (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { /* refused */ });
  }
}, { capture: true });
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('blur', pause);

let camera: (() => void) | undefined;
function start(view: View): void {
  camera = () => { view.firstPerson = !view.firstPerson; };
  // Lets local checks reach the running game. Not included in the published build.
  if (import.meta.env.DEV) Object.assign(window, { hudSmash: () => ({ game, screen }) });
  startLoop((dt) => {
    clock += dt;
    if (screen === 'play') {
      game.update(dt, input.intent());
      if (game.over || game.won) {
        endFor = 0; screen = 'end';
        if (game.won) saveRank();
        newBest = game.score > best;
        if (newBest) { best = game.score; save(BEST_KEY, String(best)); }
      }
    } else if (screen === 'end') {
      if (endFor < 0.8 && endFor + dt >= 0.8) document.exitPointerLock();
      endFor += dt;
    }
    for (const e of game.events) sound.play(e.name);
    view.react(game.events); hud.react(game.events, game);
    game.events.length = 0;
    input.endStep();
  }, () => {
    sound.energy = game.wave === BOSS_WAVE ? 2 : game.wave > 0 ? 1 : 0;
    sound.key = [0, 2, -2][game.world.id - 1] ?? 0;
    sound.music(screen === 'play', game.frozen > 0);
    view.draw(game, clock, screen === 'title');
    hud.update(game, screen, best, newBest, sound.muted, 1 / 60);
  });
}

try { start(new View(canvas)); } catch (err) {
  console.error(err);
  hudRoot.innerHTML = '<div class="panel"><h1 class="bad">NO 3D</h1><p>This browser could not start 3D graphics. Try Chrome or Edge, and turn on hardware acceleration in its settings.</p></div>';
}
