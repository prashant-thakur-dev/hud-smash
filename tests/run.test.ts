import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEROES } from '../src/data/heroes.ts';
import { WORLDS } from '../src/data/worlds.ts';
import { Game } from '../src/systems/game.ts';
import { bot, DT, steps } from './helpers.ts';

test('standing still loses', () => { const g = new Game(3); steps(g, 60 * 120); assert.ok(g.over); });

for (const world of WORLDS) test(`a bot can finish World ${world.id}`, () => {
  const report: string[] = []; let wins = 0;
  HEROES.forEach((hero, n) => {
    const g = new Game(n + 1, hero, { world, score: world.id > 1 ? 20000 : 0 });
    for (let f = 0; f < 60 * 600 && !g.over && !g.won; f++) {
      g.update(DT, bot(g, f)); g.events.length = 0;
      const p = g.player;
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.hp + g.score));
      assert.ok(g.enemies.every((e) => Number.isFinite(e.x + e.y + e.z)) && g.enemies.length < 40);
    }
    assert.ok(g.over || g.won, `${hero.name} got stuck on wave ${g.wave}`);
    if (g.won) wins++;
    report.push(`W${world.id} ${hero.name}: ${g.won ? 'WON ' : 'lost'} wave ${g.wave} ${Math.round(g.time)}s hp ${Math.round(g.health)} score ${g.worldScore} rank ${g.rank}`);
  });
  console.log(report.join('\n'));
  assert.ok(wins > 0, 'someone should win');
});
