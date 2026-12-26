import assert from 'node:assert/strict';
import { test } from 'node:test';
import { idle } from '../src/core/input.ts';
import { HEROES } from '../src/data/heroes.ts';
import { ARENA_HALF } from '../src/data/tuning.ts';
import { WORLDS } from '../src/data/worlds.ts';
import { makeEnemy } from '../src/entities/enemy.ts';
import { barLength, swingTime } from '../src/entities/player.ts';
import { Game } from '../src/systems/game.ts';
import { buildWave } from '../src/systems/waves.ts';
import { DT, steps } from './helpers.ts';

const ripped = () => { const g = new Game(1); g.update(DT, { ...idle(), swing: true }); return g; };
const add = (g: Game, kind: 'badge' | 'popup' | 'spinner' | 'thief' | 'bomber', x: number, z: number, y = 0) => {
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
  assert.equal(g.player.hp, 85); assert.ok(g.arena.onFloor(g.player.x, g.player.z));
});

test('the same seed builds the same wave', () => {
  assert.deepEqual(buildWave(4, 42), buildWave(4, 42)); assert.notDeepEqual(buildWave(4, 42), buildWave(4, 43));
});

test('every direction moves the player', () => {
  for (const [move, axis, sign] of [[{ forward: 1 }, 'z', -1], [{ forward: -1 }, 'z', 1], [{ right: 1 }, 'x', 1], [{ right: -1 }, 'x', -1]] as const) {
    const g = ripped(), from = g.player[axis];
    steps(g, 20, { ...idle(), ...move });
    assert.ok((g.player[axis] - from) * sign > 1);
  }
});

test('each superpower needs a full meter and beats a nearby crowd', () => {
  for (const hero of HEROES) {
    const g = new Game(1, hero);
    g.update(DT, { ...idle(), swing: true });
    for (let k = 0; k < 4; k++) add(g, 'badge', k * 2 - 3, 0);
    g.update(DT, { ...idle(), superPower: true });
    assert.equal(g.superLeft, 0, hero.name);
    g.power = 100; g.update(DT, { ...idle(), superPower: true });
    assert.ok(g.superLeft > 0 && g.power < 100, hero.name);
    // LAGG's power helps the player attack; the others attack by themselves.
    steps(g, 260, hero.id === 'lagg' ? { ...idle(), swing: true, forward: 0.3 } : idle());
    assert.ok(g.kills >= 2, `${hero.name} got ${g.kills}`);
  }
});

test('a second chance starts at the same wave', () => {
  const g = new Game(5, HEROES[2], { wave: 6, score: 4000 });
  steps(g, 260); assert.equal(g.wave, 6); assert.ok(g.boss); assert.equal(g.score, 4000);
});

test('a thief steals score, and beating it pays back double', () => {
  const g = ripped(), e = add(g, 'thief', 0, 4.6); g.score = 1000;
  steps(g, 3); assert.equal(g.score, 500); assert.equal(e.loot, 500);
  e.x = g.player.x; e.z = g.player.z - 2.5; g.player.yaw = 0;
  g.update(DT, { ...idle(), swing: true }); steps(g, 20);
  assert.equal(g.score, 500 + 1000 + 250);
});

test('a thief that is ignored leaves, so the wave can end', () => {
  const g = ripped(); add(g, 'thief', 0, 4.6); g.score = 1000;
  steps(g, 60 * 9); assert.ok(g.score <= 500); assert.ok(!g.enemies.some((e) => e.loot > 0));
});

test('a batted bomber blows up other enemies, not the player', () => {
  const g = ripped(); add(g, 'bomber', 0, 2.4); add(g, 'badge', 0, -3);
  g.update(DT, { ...idle(), swing: true }); steps(g, 60);
  assert.equal(g.player.hp, 100); assert.equal(g.kills, 2);
});

test('a bomber left alone explodes on the player', () => {
  const g = ripped(); add(g, 'bomber', 0, 3); g.player.safe = 0; steps(g, 100);
  assert.ok(g.player.hp < 100);
});

test('the timer bomb belongs to World 2 and later', () => {
  const one = new Game(1), two = new Game(1, HEROES[0], { world: WORLDS[1] });
  for (const g of [one, two]) g.update(DT, { ...idle(), bomb: true });
  assert.equal(one.bombs.length, 0); assert.equal(two.bombs.length, 1);
  add(two, 'badge', 0, -1); steps(two, 100);
  assert.equal(two.bombs.length, 0); assert.ok(two.bombCd > 0); assert.equal(two.kills, 1);
});

test('the World 3 beam hurts on the ground and can be jumped', () => {
  for (const y of [0, 1.5]) {
    const g = new Game(1, HEROES[0], { world: WORLDS[2] });
    steps(g, 160); g.player.hp = 100; g.player.safe = 0;
    Object.assign(g.player, { x: 6, z: 0, y, vy: 0, vx: 0, vz: 0 }); g.sweep = 0; g.update(DT, idle());
    assert.equal(g.player.hp < 100, y === 0);
  }
});

test('score carries into the next world, but its rank starts fresh', () => {
  const g = new Game(1, HEROES[0], { world: WORLDS[1], score: 60000 });
  assert.equal(g.rank, 'D'); g.score += 60000; assert.equal(g.rank, 'S');
});
