import assert from 'node:assert/strict';
import { test } from 'node:test';
import { idle } from '../src/core/input.ts';
import { ARENA_HALF } from '../src/data/tuning.ts';
import { makeEnemy } from '../src/entities/enemy.ts';
import { barLength, swingTime } from '../src/entities/player.ts';
import { Game } from '../src/systems/game.ts';
import { buildWave } from '../src/systems/waves.ts';
import { DT, steps } from './helpers.ts';

const ripped = () => { const g = new Game(1); g.update(DT, { ...idle(), swing: true }); return g; };
const add = (g: Game, kind: 'badge' | 'popup' | 'spinner', x: number, z: number, y = 0) => {
  const e = makeEnemy(900 + g.enemies.length, kind, x, z, 1, 0.5);
  e.mode = 'walk'; e.y = y; g.enemies.push(e); return e;
};

test('one click anywhere rips off the health bar', () => assert.equal(ripped().bar.state, 'held'));

test('health sets the weapon: long and slow, or short and fast', () => {
  assert.ok(barLength(100) > barLength(20) && swingTime(20) < swingTime(100));
});

test('health returns only while the bar is on the HUD', () => {
  const g = ripped(); g.player.hp = 50;
  steps(g, 30); assert.equal(g.player.hp, 50);
  g.update(DT, { ...idle(), heal: true }); steps(g, 30);
  assert.ok(g.player.hp > 55);
});

test('a swing hits in front, not behind', () => {
  const g = ripped(), front = add(g, 'popup', 0, 2), back = add(g, 'popup', 0, 8.6);
  g.update(DT, { ...idle(), swing: true }); steps(g, 25);
  assert.equal(front.hp, 5); assert.equal(back.hp, 7);
  assert.ok(front.z < 1);
});

test('a throw always comes back with a power hit', () => {
  const g = ripped();
  g.update(DT, { ...idle(), throwIt: true }); assert.equal(g.bar.state, 'thrown');
  steps(g, 100); assert.equal(g.bar.state, 'held'); assert.ok(g.bar.charged);
});

test('a batted shot turns against the enemies', () => {
  const g = ripped();
  g.shots.push({ id: 1, x: 0, y: 1.6, z: 2.5, vx: 0, vy: 0, vz: 11, life: 5, mine: false });
  g.update(DT, { ...idle(), swing: true }); steps(g, 10);
  assert.ok(g.shots[0]!.mine && g.shots[0]!.vz < 0); assert.equal(g.player.hp, 100);
});

test('pausing stops enemies, and hits land when time resumes', () => {
  const g = ripped(), e = add(g, 'popup', 0, 2);
  g.update(DT, { ...idle(), freeze: true });
  g.update(DT, { ...idle(), swing: true }); steps(g, 60);
  assert.equal(e.z, 2); assert.equal(e.hp, 5);
  steps(g, 180); assert.ok(e.z < 0);
});

test('shooting spends score', () => {
  const g = ripped(); g.update(DT, { ...idle(), shoot: true }); assert.equal(g.digits.length, 0);
  g.score = 100; steps(g, 30); g.update(DT, { ...idle(), shoot: true });
  assert.equal(g.score, 75); assert.equal(g.digits.length, 1);
});

test('enemies knocked off the edge are recycled for double points', () => {
  const g = ripped(), e = add(g, 'popup', ARENA_HALF - 0.5, 9);
  e.vx = 20; steps(g, 120);
  assert.equal(g.recycled, 1); assert.equal(g.score, 600);
});

test('falling costs health and puts the player back', () => {
  const g = ripped(); g.player.x = ARENA_HALF + 2; steps(g, 90);
  assert.equal(g.player.hp, 80); assert.ok(g.arena.onFloor(g.player.x, g.player.z));
});

test('the same seed builds the same wave', () => {
  assert.deepEqual(buildWave(4, 42), buildWave(4, 42)); assert.notDeepEqual(buildWave(4, 42), buildWave(4, 43));
});
