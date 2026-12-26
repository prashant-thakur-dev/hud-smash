import assert from 'node:assert/strict';
import { test } from 'node:test';
import { idle } from '../src/core/input.ts';
import { ARENA, PLAYER } from '../src/data/tuning.ts';
import { barLength, swingTime } from '../src/entities/bar.ts';
import { makeEnemy } from '../src/entities/enemy.ts';
import { drawGame, drawOver, drawPaused, drawTitle } from '../src/render/draw.ts';
import { Game } from '../src/systems/game.ts';
import { buildWave } from '../src/systems/waves.ts';

const DT = 1 / 60;
const ripped = () => {
  const g = new Game(1);
  g.player.x = 150; g.player.y = 120;
  g.update(DT, { ...idle(), grab: true });
  return g;
};
const steps = (g: Game, n: number, i = idle()) => { for (let k = 0; k < n; k++) g.update(DT, i); };

/** Stands in for a canvas so drawing code runs without a browser. */
const fakeCtx = new Proxy({} as Record<string, unknown>, {
  get: (t, k) => (k in t ? t[k as string] : k === 'measureText' ? () => ({ width: 100 }) : () => undefined),
  set: (t, k, v) => { t[k as string] = v; return true; },
}) as unknown as CanvasRenderingContext2D;

/** Chases the nearest enemy, swings, throws and dashes. */
function bot(g: Game, frame: number) {
  const i = idle(), p = g.player;
  let target: { x: number; y: number } = { x: 640, y: 360 };
  if (g.bar.state === 'docked') { target = { x: 170, y: 100 }; i.grab = g.nearSocket(); }
  else if (g.bar.state === 'ground') target = g.bar;
  else {
    const e = g.enemies.filter((q) => q.mode !== 'spawn').sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    if (e) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      i.pointer = { x: e.x, y: e.y }; i.attack = d < barLength(p.hp) + 25;
      target = d < 110 ? { x: 2 * p.x - e.x, y: 2 * p.y - e.y } : e;
      i.throwIt = frame % 500 === 0; i.dash = d < 60;
    }
  }
  const dx = target.x - p.x, dy = target.y - p.y, l = Math.hypot(dx, dy) || 1;
  i.move = { x: dx / l, y: dy / l };
  return i;
}

test('more health gives longer reach, less health gives faster swings', () => {
  assert.ok(barLength(100) > barLength(20));
  assert.ok(swingTime(20) < swingTime(100));
});

test('the bar is only grabbed near its place', () => {
  const g = new Game(1);
  g.update(DT, { ...idle(), grab: true });
  assert.equal(g.bar.state, 'docked');
  assert.equal(ripped().bar.state, 'held');
});

test('health returns only while the bar is docked', () => {
  const g = ripped();
  g.player.hp = 50;
  steps(g, 60);
  assert.equal(g.player.hp, 50);
  g.update(DT, { ...idle(), grab: true });
  assert.equal(g.bar.state, 'docked');
  steps(g, 60);
  assert.ok(g.player.hp > 52);
});

test('a swing hits an enemy in front once, and not one behind', () => {
  const g = ripped();
  steps(g, 10);
  g.player.x = 600; g.player.y = 360;
  const front = makeEnemy(900, 'popup', 720, 360, 1, 0.5), back = makeEnemy(901, 'popup', 440, 360, 1, 0.5);
  front.mode = back.mode = 'walk';
  g.enemies.push(front, back);
  g.update(DT, { ...idle(), attack: true, pointer: { x: 900, y: 360 } });
  steps(g, 20);
  assert.equal(front.hp, 5);
  assert.equal(back.hp, 7);
  assert.ok(front.x > 720);
});

test('a thrown bar stays in the arena, lands, and returns to the HUD if ignored', () => {
  const g = ripped();
  g.player.safe = 999;
  steps(g, 10);
  g.update(DT, { ...idle(), throwIt: true, pointer: { x: 1000, y: 500 } });
  assert.equal(g.bar.state, 'thrown');
  let landed = false;
  for (let k = 0; k < 900 && (g.bar.state === 'thrown' || g.bar.state === 'ground'); k++) {
    g.player.x = 60; g.player.y = 660; g.player.safe = 999;
    g.update(DT, idle());
    landed ||= g.bar.state === 'ground';
    assert.ok(g.bar.x >= ARENA.left && g.bar.x <= ARENA.right && g.bar.y >= ARENA.top && g.bar.y <= ARENA.bottom);
  }
  assert.ok(landed);
  assert.notEqual(g.bar.state, 'thrown');
});

test('the same seed always builds the same wave', () => {
  assert.deepEqual(buildWave(6, 42), buildWave(6, 42));
  assert.notDeepEqual(buildWave(6, 42), buildWave(6, 43));
});

test('standing still loses', () => {
  const g = new Game(3);
  steps(g, 60 * 90);
  assert.ok(g.over);
});

test('a bot can play whole runs, and every screen draws', () => {
  const report: string[] = [];
  for (const seed of [1, 2, 3, 4]) {
    const g = new Game(seed);
    for (let f = 1; f < 60 * 240 && !g.over; f++) {
      g.update(DT, bot(g, f));
      const p = g.player;
      assert.ok(Number.isFinite(p.x + p.y + p.hp + g.score));
      assert.ok(p.hp <= PLAYER.maxHp && g.enemies.every((e) => Number.isFinite(e.x + e.y)));
      if (f % 20 === 0) drawGame(fakeCtx, g, 0, f * DT);
      g.sounds.length = 0;
    }
    drawTitle(fakeCtx, 1); drawPaused(fakeCtx); drawOver(fakeCtx, g, 0, true, 1);
    assert.ok(g.kills > 5, 'the bot should be able to fight');
    report.push(`seed ${seed}: wave ${g.wave}, ${Math.round(g.time)}s, score ${g.score}, combo ${g.bestCombo}`);
  }
  console.log(report.join('\n'));
});
