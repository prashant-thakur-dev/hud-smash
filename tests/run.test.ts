import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEROES } from '../src/data/heroes.ts';
import { Game } from '../src/systems/game.ts';
import { bot, DT, steps } from './helpers.ts';

test('standing still loses', () => { const g = new Game(3); steps(g, 60 * 120); assert.ok(g.over); });

test('a bot can play full runs', () => {
  const report: string[] = []; let bossSeen = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const g = new Game(seed, HEROES[seed % 6]);
    let f = 0;
    for (; f < 60 * 600 && !g.over && !g.won; f++) {
      g.update(DT, bot(g, f)); g.events.length = 0;
      const p = g.player;
      assert.ok(Number.isFinite(p.x + p.y + p.z + p.hp + g.score));
      assert.ok(g.enemies.every((e) => Number.isFinite(e.x + e.y + e.z)) && g.enemies.length < 40);
    }
    assert.ok(g.over || g.won, `seed ${seed} got stuck on wave ${g.wave}`);
    if (g.wave === 6) bossSeen++;
    report.push(`${g.hero.name}: ${g.won ? 'WON ' : 'lost'} wave ${g.wave} ${Math.round(g.time)}s score ${g.score} rank ${g.rank} combo ${g.bestCombo} recycled ${g.recycled}`);
  }
  console.log(report.join('\n'));
  assert.ok(bossSeen > 0, 'someone should reach the boss');
});
