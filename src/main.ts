import { Sfx } from './audio/sfx.ts';
import { idle, Input } from './core/input.ts';
import { startLoop } from './core/loop.ts';
import { VIEW } from './data/tuning.ts';
import { drawGame, drawOver, drawPaused, drawTitle } from './render/draw.ts';
import { Game } from './systems/game.ts';

const BEST_KEY = 'hud-smash-best';
const canvas = document.querySelector<HTMLCanvasElement>('#game')!;
const ctx = canvas.getContext('2d', { alpha: false })!;
const input = new Input(canvas);
const sfx = new Sfx();

let screen: 'title' | 'play' | 'paused' | 'over' = 'title';
let game = new Game(newSeed());
let best = loadBest();
let isBest = false;
let clock = 0;
let overFor = 0;

function newSeed(): number { return Math.floor(Math.random() * 1e9); }

// Storage can be blocked in private windows; the game must still run.
function loadBest(): number {
  try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; }
}
function saveBest(v: number): void {
  try { localStorage.setItem(BEST_KEY, String(v)); } catch { /* not saved */ }
}

function resize(): void {
  const scale = Math.min(innerWidth / VIEW.w, innerHeight / VIEW.h);
  // Cap the drawing size at 1080p to stay light on weak laptops.
  const pixels = Math.min(scale * devicePixelRatio, 1.5);
  canvas.width = Math.round(VIEW.w * pixels);
  canvas.height = Math.round(VIEW.h * pixels);
  canvas.style.width = VIEW.w * scale + 'px';
  canvas.style.height = VIEW.h * scale + 'px';
}
addEventListener('resize', resize);
resize();

const pauseIfPlaying = () => { if (screen === 'play') screen = 'paused'; };
addEventListener('blur', pauseIfPlaying);
document.addEventListener('visibilitychange', () => { if (document.hidden) pauseIfPlaying(); });
addEventListener('keydown', () => sfx.unlock());
addEventListener('mousedown', () => sfx.unlock());
// Full screen is only allowed directly inside a key event.
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyF' || e.repeat) return;
  const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
  change.catch(() => { /* browser refused */ });
});

function update(dt: number): void {
  clock += dt;
  if (input.hit('KeyM')) sfx.muted = !sfx.muted;
  const go = input.hit('Enter', 'Mouse0');
  if (screen === 'play') {
    if (input.hit('KeyP', 'Escape')) screen = 'paused';
    else {
      game.update(dt, input.intent());
      if (game.over) {
        screen = 'over'; overFor = 0;
        isBest = game.score > best;
        if (isBest) { best = game.score; saveBest(best); }
      }
    }
  } else if (screen === 'paused') {
    if (input.hit('KeyP', 'Escape') || go) screen = 'play';
  } else {
    if (screen === 'over') { overFor += dt; game.update(dt, idle()); }
    // A short wait stops frantic clicking from skipping the results.
    if (go && (screen === 'title' || overFor > 0.9)) { game = new Game(newSeed()); screen = 'play'; }
  }
  for (const s of game.sounds) sfx.play(s);
  game.sounds.length = 0;
  input.endStep();
}

function draw(): void {
  const k = canvas.width / VIEW.w;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  drawGame(ctx, game, best, clock);
  if (screen === 'title') drawTitle(ctx, clock);
  else if (screen === 'paused') drawPaused(ctx);
  else if (screen === 'over' && overFor > 0.6) drawOver(ctx, game, best, isBest, clock);
}

startLoop(update, draw);
