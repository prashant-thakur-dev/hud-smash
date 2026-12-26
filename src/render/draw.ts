import { clamp } from '../core/math.ts';
import { ARENA, BAR, COMBO, PLAYER, SOCKET, VIEW } from '../data/tuning.ts';
import { barLength, hpFrac } from '../entities/bar.ts';
import type { Enemy } from '../entities/enemy.ts';
import type { Game } from '../systems/game.ts';

type Ctx = CanvasRenderingContext2D;
const INK = '#14102b', FLOOR = '#2b2356', GRID = '#352c69', WHITE = '#ffffff';
const YELLOW = '#ffe14d', RED = '#ff4d6d', GREEN = '#4be08a', BLUE = '#5aa9ff';
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function text(c: Ctx, s: string, x: number, y: number, size: number, color = WHITE, align: CanvasTextAlign = 'center'): void {
  c.font = `900 ${size}px ${FONT}`;
  c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.lineWidth = Math.max(4, size * 0.2); c.strokeStyle = INK; c.strokeText(s, x, y);
  c.fillStyle = color; c.fillText(s, x, y);
}

function box(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, line = 4): void {
  c.beginPath(); c.roundRect(x, y, w, h, r);
  c.fillStyle = fill; c.fill();
  if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); }
}

const hpColor = (hp: number) => (hp <= BAR.critHp ? RED : hp <= 60 ? YELLOW : GREEN);

export function drawGame(c: Ctx, g: Game, best: number, clock: number): void {
  c.fillStyle = INK; c.fillRect(0, 0, VIEW.w, VIEW.h);
  c.save();
  const s = g.fx.shake;
  if (s > 0) c.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  drawFloor(c);
  drawHud(c, g, best, clock);
  for (const r of g.fx.rings) {
    const t = 1 - r.life / r.max;
    c.globalAlpha = 1 - t; c.lineWidth = 8 * (1 - t) + 1; c.strokeStyle = r.color;
    c.beginPath(); c.arc(r.x, r.y, r.size * (0.3 + 0.7 * t), 0, Math.PI * 2); c.stroke();
  }
  c.globalAlpha = 1;
  if (g.bar.state === 'ground') drawLooseBar(c, g, clock);
  for (const e of g.enemies) drawEnemy(c, e, g, clock);
  if (!g.over) drawPlayer(c, g, clock);
  if (g.bar.state === 'thrown') drawLooseBar(c, g, clock);
  for (const p of g.fx.particles) {
    const z = p.size * (p.life / p.max);
    c.fillStyle = p.color; c.fillRect(p.x - z / 2, p.y - z / 2, z, z);
  }
  for (const t of g.fx.texts) { c.globalAlpha = clamp(t.life * 3, 0, 1); text(c, t.text, clamp(t.x, 150, VIEW.w - 150), Math.max(30, t.y), t.size, t.color); }
  c.globalAlpha = 1;
  if (g.waveBanner > 0 && !g.over) {
    c.globalAlpha = clamp(g.waveBanner * 2, 0, 1);
    text(c, 'WAVE ' + g.wave, VIEW.w / 2, 210, 76, YELLOW);
    c.globalAlpha = 1;
  }
  drawHint(c, g, clock);
  if (g.lineTime > 0) drawLine(c, g.line, g.lineTime);
  c.restore();
}

function drawFloor(c: Ctx): void {
  const w = ARENA.right - ARENA.left, h = ARENA.bottom - ARENA.top;
  box(c, ARENA.left, ARENA.top, w, h, 14, FLOOR, 0);
  c.strokeStyle = GRID; c.lineWidth = 2; c.beginPath();
  for (let x = ARENA.left + 62; x < ARENA.right; x += 62) { c.moveTo(x, ARENA.top); c.lineTo(x, ARENA.bottom); }
  for (let y = ARENA.top + 62; y < ARENA.bottom; y += 62) { c.moveTo(ARENA.left, y); c.lineTo(ARENA.right, y); }
  c.stroke();
}

function drawHud(c: Ctx, g: Game, best: number, clock: number): void {
  const { x, y, w, h } = SOCKET, hp = g.player.hp;
  if (g.bar.state === 'docked') {
    const wobble = g.nearSocket() ? Math.sin(clock * 40) * 0.012 : 0;
    c.save(); c.translate(x, y); c.rotate(wobble);
    box(c, 0, 0, w, h, 8, INK);
    box(c, 4, 4, Math.max(8, (w - 8) * hpFrac(hp)), h - 8, 5, hpColor(hp), 0);
    text(c, `HP ${Math.ceil(hp)}`, 14, h / 2 + 1, 18, WHITE, 'left');
    c.restore();
  } else {
    c.setLineDash([10, 8]); c.lineWidth = 3; c.strokeStyle = '#7a6fb8';
    c.beginPath(); c.roundRect(x, y, w, h, 8); c.stroke(); c.setLineDash([]);
    text(c, 'HP ???', x + w / 2, y + h / 2 + 1, 18, '#a79ddd');
  }
  text(c, String(g.score), VIEW.w - 46, 60, 42, WHITE, 'right');
  text(c, 'BEST ' + Math.max(best, g.score), VIEW.w - 46, 96, 18, '#a79ddd', 'right');
  if (g.combo > 1) {
    text(c, `${g.combo} COMBO   x${g.mult}`, VIEW.w / 2, 54, 26 + g.mult * 2, YELLOW);
    const cw = 160 * clamp(g.comboTime / COMBO.window, 0, 1);
    c.fillStyle = YELLOW; c.fillRect(VIEW.w / 2 - cw / 2, 80, cw, 6);
  }
}

/** Draws the bar from the origin along +x. */
function drawBar(c: Ctx, g: Game, from: number): void {
  const len = barLength(g.player.hp), t = BAR.thick;
  if (g.bar.charged) box(c, from - 6, -t / 2 - 6, len + 12, t + 12, 12, YELLOW, 0);
  box(c, from, -t / 2, len, t, 7, hpColor(g.player.hp));
  c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(from + 7, -t / 2 + 5, len - 14, 5);
  text(c, 'HP', from + len - 24, 1, 15);
}

function drawLooseBar(c: Ctx, g: Game, clock: number): void {
  const b = g.bar, len = barLength(g.player.hp);
  if (b.state === 'ground' && b.age > BAR.groundTime - 2.5 && Math.sin(clock * 25) > 0.2) return;
  if (b.state === 'ground') {
    c.lineWidth = 4; c.strokeStyle = WHITE;
    c.beginPath(); c.arc(b.x, b.y, len / 2 + 14 + Math.sin(clock * 7) * 5, 0, Math.PI * 2); c.stroke();
  }
  c.save(); c.translate(b.x, b.y); c.rotate(b.angle); drawBar(c, g, -len / 2); c.restore();
}

function drawPlayer(c: Ctx, g: Game, clock: number): void {
  const p = g.player, b = g.bar;
  if (b.state === 'held') {
    if (b.swing >= 0) {
      const start = b.swingAim - (b.side * BAR.arc) / 2;
      c.globalAlpha = 0.3; c.fillStyle = b.charged ? YELLOW : WHITE;
      c.beginPath(); c.moveTo(p.x, p.y);
      c.arc(p.x, p.y, barLength(p.hp) + 8, start, b.angle, b.side < 0);
      c.closePath(); c.fill(); c.globalAlpha = 1;
    }
    c.save(); c.translate(p.x, p.y); c.rotate(b.angle); drawBar(c, g, 12); c.restore();
  }
  const r = PLAYER.r, blink = p.safe > 0 && p.dash <= 0 && g.time > 1 && Math.sin(clock * 45) > 0;
  c.save();
  c.translate(p.x, p.y);
  c.fillStyle = 'rgba(20,16,43,0.45)'; c.beginPath(); c.ellipse(0, r + 3, r, 6, 0, 0, Math.PI * 2); c.fill();
  c.translate(0, -Math.abs(Math.sin(p.walk * 0.045)) * 5);
  if (blink) c.globalAlpha = 0.45;
  if (p.punch > 0) box(c, Math.cos(p.aim) * 34 - 10, Math.sin(p.aim) * 34 - 10, 20, 20, 8, WHITE);
  // Pix: a lost yellow pixel with a very determined face.
  box(c, -r, -r, r * 2, r * 2, 7, YELLOW);
  const ex = Math.cos(p.aim) * 4, ey = Math.sin(p.aim) * 3;
  c.fillStyle = WHITE; c.fillRect(-11 + ex, -8 + ey, 9, 11); c.fillRect(2 + ex, -8 + ey, 9, 11);
  c.fillStyle = INK; c.fillRect(-8 + ex * 1.5, -5 + ey * 1.5, 5, 6); c.fillRect(5 + ex * 1.5, -5 + ey * 1.5, 5, 6);
  c.fillRect(-5 + ex, 8 + ey, 10, 3);
  c.restore();
  // Aim tick, useful for keyboard-only players.
  c.fillStyle = WHITE; c.beginPath();
  c.arc(p.x + Math.cos(p.aim) * 44, p.y + Math.sin(p.aim) * 44, 4, 0, Math.PI * 2); c.fill();
}

function drawEnemy(c: Ctx, e: Enemy, g: Game, clock: number): void {
  if (e.mode === 'spawn') {
    const t = 1 - e.timer / 0.75;
    c.strokeStyle = RED; c.lineWidth = 4; c.globalAlpha = 0.4 + 0.6 * t;
    c.beginPath(); c.arc(e.x, e.y, e.r * (2 - t), 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
    text(c, '!', e.x, e.y, 26, RED);
    return;
  }
  c.save();
  c.translate(e.x, e.y);
  const flash = e.flash > 0;
  if (e.kind === 'badge') {
    c.rotate(Math.sin(clock * 9 + e.variant * 9) * 0.14);
    c.beginPath(); c.arc(0, 0, e.r, 0, Math.PI * 2);
    c.fillStyle = flash ? WHITE : RED; c.fill(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
    // The badge number is its remaining health.
    text(c, String(e.hp), 0, 5, 19);
    c.lineWidth = 4; c.strokeStyle = INK; c.beginPath();
    c.moveTo(-12, -11); c.lineTo(-3, -7); c.moveTo(12, -11); c.lineTo(3, -7); c.stroke();
  } else {
    if (e.mode === 'windup') c.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
    const angry = e.mode === 'windup' || e.mode === 'charge';
    box(c, -44, -32, 88, 64, 6, flash ? WHITE : '#f1edff');
    box(c, -44, -32, 88, 19, 6, angry ? RED : BLUE);
    text(c, 'x', 34, -23, 15);
    c.fillStyle = INK;
    if (e.mode === 'tired') { text(c, 'zZ', 0, 9, 22, BLUE); }
    else {
      const look = clamp((g.player.x - e.x) / 60, -4, 4);
      c.fillRect(-19 + look, -4, 9, 11); c.fillRect(10 + look, -4, 9, 11);
      c.fillRect(-13, 16, 26, angry ? 9 : 4);
    }
  }
  c.restore();
}

function drawHint(c: Ctx, g: Game, clock: number): void {
  const b = g.bar;
  if (g.over) return;
  if (b.state === 'docked') {
    if (g.nearSocket()) text(c, 'PRESS E TO RIP IT OFF!', SOCKET.x + 6, 104, 24, YELLOW, 'left');
    else if (!g.everRipped) text(c, '\u2191 THIS IS YOUR WEAPON. COME GET IT!', SOCKET.x + 6, 104 + Math.sin(clock * 6) * 5, 22, YELLOW, 'left');
  } else if (b.state === 'held' && g.nearSocket()) text(c, 'E: put it back to heal', SOCKET.x + 6, 104, 20, WHITE, 'left');
}

function drawLine(c: Ctx, line: string, left: number): void {
  c.globalAlpha = clamp(left * 3, 0, 1);
  c.font = `900 20px ${FONT}`;
  const w = c.measureText(line).width + 100;
  box(c, VIEW.w / 2 - w / 2, 640, w, 42, 12, INK, 0);
  text(c, 'GAME:', VIEW.w / 2 - w / 2 + 16, 662, 16, RED, 'left');
  text(c, line, VIEW.w / 2 - w / 2 + 78, 662, 20, WHITE, 'left');
  c.globalAlpha = 1;
}

function dim(c: Ctx): void { c.fillStyle = 'rgba(20,16,43,0.8)'; c.fillRect(0, 0, VIEW.w, VIEW.h); }

export function drawTitle(c: Ctx, clock: number): void {
  dim(c);
  c.save(); c.translate(VIEW.w / 2, 190); c.rotate(-0.04 + Math.sin(clock * 2) * 0.012);
  text(c, 'HUD', -165, 0, 130, GREEN); text(c, 'SMASH', 135, 8, 130, YELLOW);
  c.restore();
  text(c, 'Your screen is your weapon.', VIEW.w / 2, 300, 30);
  const rows: [string, string][] = [
    ['Move', 'W A S D'], ['Dash', 'Space'], ['Rip off / put back', 'E  (near the health bar)'],
    ['Swing', 'Left click  or  Arrow keys'], ['Throw', 'Right click  or  Q'],
  ];
  rows.forEach(([a, b], i) => {
    text(c, a, VIEW.w / 2 - 24, 372 + i * 38, 22, '#a79ddd', 'right');
    text(c, b, VIEW.w / 2 + 24, 372 + i * 38, 22, WHITE, 'left');
  });
  text(c, 'PRESS ENTER OR CLICK TO PLAY', VIEW.w / 2, 612 + Math.sin(clock * 5) * 4, 32, YELLOW);
  text(c, 'P pause    M mute    F full screen', VIEW.w / 2, 662, 18, '#a79ddd');
}

export function drawPaused(c: Ctx): void {
  dim(c);
  text(c, 'PAUSED', VIEW.w / 2, 320, 80, YELLOW);
  text(c, 'Press P to continue', VIEW.w / 2, 400, 26);
}

export function drawOver(c: Ctx, g: Game, best: number, isBest: boolean, clock: number): void {
  dim(c);
  text(c, 'GAME OVER', VIEW.w / 2, 170, 84, RED);
  text(c, g.line, VIEW.w / 2, 240, 24, '#a79ddd');
  text(c, String(g.score), VIEW.w / 2, 335, 96, WHITE);
  text(c, isBest ? 'NEW BEST SCORE!' : 'BEST ' + best, VIEW.w / 2, 408, 30, isBest ? YELLOW : '#a79ddd');
  text(c, `Wave ${g.wave}     ${g.kills} smashed     Best combo ${g.bestCombo}`, VIEW.w / 2, 475, 26);
  text(c, 'PRESS ENTER OR CLICK TO TRY AGAIN', VIEW.w / 2, 585 + Math.sin(clock * 5) * 4, 32, YELLOW);
}
