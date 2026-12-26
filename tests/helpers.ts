import { idle, type Intent } from '../src/core/input.ts';
import { clamp, type Vec3 } from '../src/core/math.ts';
import { centre } from '../src/entities/enemy.ts';
import type { Game } from '../src/systems/game.ts';

export const DT = 1 / 60;
export const steps = (g: Game, n: number, i: Intent = idle()) => { for (let k = 0; k < n; k++) g.update(DT, i); };

/** A middling player: turns at a human speed, swings, throws, shoots and heals. */
export function bot(g: Game, f: number): Intent {
  const i = idle(), p = g.player, eye = g.eye();
  if (g.bar.state === 'docked' && p.hp > 75) i.swing = true;
  const list = g.enemies.filter((e) => e.mode !== 'dying' && e.mode !== 'spawn' && e.y > -2);
  const far = (v: Vec3) => Math.hypot(v.x - p.x, v.z - p.z);
  const e = list.sort((a, b) => far(a) - far(b))[0];
  const wave = g.shockwaves.find((w) => { const d = Math.hypot(p.x - w.x, p.z - w.z) - w.r; return d > 0 && d < 2.5; });
  const beam = g.world.sweeper && g.arena.sink === 0 && Math.hypot(p.x, p.z) < 13
    && Math.abs(Math.sin(Math.atan2(p.z, p.x) - g.sweep - 0.13)) * Math.hypot(p.x, p.z) < 1.5;
  const l = g.boss?.boss === 'loader' && g.boss.mode === 'charge' ? g.boss : undefined;
  const blade = l && Math.hypot(p.x - l.x, p.z - l.z) < 7 && Math.abs(Math.sin(Math.atan2(p.z - l.z, p.x - l.x) - l.spin - 0.35)) * Math.hypot(p.x - l.x, p.z - l.z) < 1.7;
  i.jump = (!!wave || beam || !!blade) && p.grounded;
  if (!e) { if (p.hp < 60) i.heal = true; }
  const aim = e ? centre(e) : { x: 0, y: 1.6, z: 0 };
  const want = Math.atan2(-(aim.x - eye.x), -(aim.z - eye.z));
  const off = Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw));
  i.turn = clamp(off, -0.09, 0.09);
  i.tilt = clamp(Math.atan2(aim.y - eye.y, far(aim)) - p.pitch, -0.05, 0.05);
  if (!e) { i.forward = far(aim) > 3 ? 1 : 0; return i; }
  const d = far(e) - e.r;
  if (g.bar.state === 'held' && Math.abs(off) < 0.5) i.swing = d < 3.4 && f % 3 === 0;
  i.throwIt = d > 7 && Math.abs(off) < 0.1 && f % 240 === 0;
  i.shoot = (e.kind === 'spinner' || (e.kind === 'boss' && e.y > 1)) && g.score > 1500 && Math.abs(off) < 0.1;
  i.bomb = d < 9 && d > 3 && Math.abs(off) < 0.2;
  if (g.shots.some((s) => !s.mine && Math.hypot(s.x - p.x, s.z - p.z) < 3.5)) i.swing = true;
  i.freeze = list.length >= 5; i.superPower = list.length >= 3 || e.kind === 'boss';
  i.forward = d > 2.6 ? 1 : d < 1.4 ? -1 : 0;
  // Stay away from the edge.
  const s = Math.sin(p.yaw), c = Math.cos(p.yaw), nx = p.x - s * i.forward * 2, nz = p.z - c * i.forward * 2;
  if (!g.arena.onFloor(nx, nz, 1)) i.forward = 0;
  i.dash = d < 0.5 && g.arena.onFloor(p.x + s * 5, p.z + c * 5, 1) && i.forward < 0;
  return i;
}
