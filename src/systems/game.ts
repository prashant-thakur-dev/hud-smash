import { clamp, dist3, lerp, lookDir, type Vec3 } from '../core/math.ts';
import type { Intent } from '../core/input.ts';
import { BAR, COMBO, ENEMY, FREEZE, GRAVITY, GUN, PLAYER, RANKS } from '../data/tuning.ts';
import { LINES, type LineKey } from '../data/lines.ts';
import { centre, makeEnemy, type Enemy } from '../entities/enemy.ts';
import { barDamage, barLength, hpFrac, makeBar, makePlayer, swingTime } from '../entities/player.ts';
import { Arena, PADS } from '../world/arena.ts';
import { BOSS_WAVE, buildWave, type Spawn } from './waves.ts';

export type EventName = 'rip' | 'dock' | 'swing' | 'hit' | 'kill' | 'slam' | 'throw' | 'catch' | 'hurt' | 'dash' | 'jump'
  | 'pad' | 'wave' | 'boss' | 'over' | 'win' | 'charge' | 'shoot' | 'empty' | 'freeze' | 'unfreeze' | 'recycled' | 'reflect'
  | 'stomp' | 'enemyshot' | 'fall';
/** Things that happened, for the sound, drawing and HUD code to react to. */
export interface GameEvent { name: EventName; at?: Vec3; color?: number; text?: string }

export interface Digit extends Vec3 { id: number; vx: number; vy: number; vz: number; life: number; digit: number }
export interface Shot extends Vec3 { id: number; vx: number; vy: number; vz: number; life: number; mine: boolean }
export interface Wave { x: number; z: number; r: number; hit: boolean }

const COLORS = { badge: 0xff4d6d, popup: 0x5aa9ff, spinner: 0xc77dff, boss: 0x4be08a } as const;
const TUTORIAL = ['rip', 'smash', 'throw', 'shoot', 'freeze'] as const;

/** All the rules. Knows nothing about the screen or speakers, so it can run in a test. */
export class Game {
  readonly seed: number;
  arena = new Arena();
  player = makePlayer();
  bar = makeBar();
  enemies: Enemy[] = [];
  digits: Digit[] = [];
  shots: Shot[] = [];
  shockwaves: Wave[] = [];
  events: GameEvent[] = [];
  score = 0; combo = 0; comboTime = 0; bestCombo = 0; kills = 0; recycled = 0;
  wave = 0; time = 0;
  frozen = 0; freezeCd = 0;
  over = false; won = false;
  line = ''; lineTime = 0;
  shake = 0;
  used = new Set<string>();
  private queue: Spawn[] = [];
  private waveTime = 0;
  private waveGap = 2.5;
  private stop = 0;
  private swingBuffer = 0;
  private gunCd = 0;
  private nextId = 1;

  constructor(seed: number) { this.seed = seed; this.say('start'); }

  get mult(): number { return Math.min(COMBO.maxMult, 1 + Math.floor(this.combo / COMBO.step)); }
  get rank(): string { return RANKS.find(([, need]) => this.score >= need)![0]; }
  get boss(): Enemy | undefined { return this.enemies.find((e) => e.kind === 'boss'); }
  /** The next control the player has not tried yet. */
  get lesson(): string | undefined {
    if (this.bar.state === 'docked' && this.player.hp > 60) return 'rip';
    return TUTORIAL.find((t) => !this.used.has(t) && (t !== 'shoot' || this.score >= 200));
  }
  eye(): Vec3 { const p = this.player; return { x: p.x, y: p.y + PLAYER.eye, z: p.z }; }

  update(dt: number, input: Intent): void {
    this.lineTime = Math.max(0, this.lineTime - dt);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const p = this.player;
    if (this.over || this.won) return;
    p.yaw += input.turn;
    p.pitch = clamp(p.pitch + input.tilt, -1.45, 1.45);
    this.swingBuffer = input.swing ? 0.12 : Math.max(0, this.swingBuffer - dt);
    // Buttons work during hit-stop, so quick presses are never lost.
    if (input.heal) this.dock();
    if (input.throwIt) this.throwBar();
    if (input.freeze) this.freeze();
    if (input.dash) this.dash(input);
    if (input.jump) this.jump();
    if (this.stop > 0) { this.stop -= dt; return; }

    this.time += dt;
    if (this.comboTime > 0 && (this.comboTime -= dt) <= 0) this.combo = 0;
    this.freezeCd = Math.max(0, this.freezeCd - dt);
    this.movePlayer(dt, input);
    this.updateSwing(dt);
    this.updateThrown(dt);
    this.updateGun(dt, input.shoot);
    if (this.frozen > 0) {
      if ((this.frozen -= dt) <= 0) { this.frozen = 0; this.emit('unfreeze'); }
      for (const e of this.enemies) e.flash = Math.max(0, e.flash - dt);
    } else {
      this.updateEnemies(dt);
      this.updateShots(dt);
      this.updateShockwaves(dt);
    }
    this.enemies = this.enemies.filter((e) => !(e.mode === 'dying' && e.timer <= 0));
    this.updateWaves(dt);
  }

  private emit(name: EventName, at?: Vec3, color?: number, text?: string): void { this.events.push({ name, at, color, text }); }
  private say(key: LineKey): void {
    const o = LINES[key];
    this.line = o[Math.floor(Math.random() * o.length)]!; this.lineTime = 2.8;
  }
  private kick(v: number): void { this.shake = Math.min(1, Math.max(this.shake, v)); }

  // ---- Player ----
  private jump(): void {
    const p = this.player;
    if (p.jumps >= PLAYER.jumps) return;
    p.jumps++; p.vy = PLAYER.jump; p.grounded = false;
    this.emit('jump');
  }

  private dash(input: Intent): void {
    const p = this.player;
    if (p.dashCd > 0) return;
    const m = this.wish(input);
    const still = m.x === 0 && m.z === 0;
    p.dashX = still ? -Math.sin(p.yaw) : m.x; p.dashZ = still ? -Math.cos(p.yaw) : m.z;
    p.dash = PLAYER.dashTime; p.dashCd = PLAYER.dashCooldown;
    p.safe = Math.max(p.safe, PLAYER.dashTime + 0.1);
    this.emit('dash');
  }

  private wish(i: Intent): { x: number; z: number } {
    const s = Math.sin(this.player.yaw), c = Math.cos(this.player.yaw), l = Math.max(1, Math.hypot(i.forward, i.right));
    return { x: (-s * i.forward + c * i.right) / l, z: (-c * i.forward - s * i.right) / l };
  }

  private movePlayer(dt: number, input: Intent): void {
    const p = this.player;
    p.dashCd = Math.max(0, p.dashCd - dt); p.safe = Math.max(0, p.safe - dt); p.sinceHurt += dt;
    if (p.dash > 0) {
      p.dash -= dt;
      p.vx = p.dashX * PLAYER.dashSpeed; p.vz = p.dashZ * PLAYER.dashSpeed; p.vy = Math.max(p.vy, 0);
      if (p.dash <= 0) { p.vx *= 0.4; p.vz *= 0.4; }
    } else {
      const w = this.wish(input), k = 1 - Math.exp(-(p.grounded ? PLAYER.accel : PLAYER.accel * 0.5) * dt);
      p.vx += (w.x * PLAYER.speed - p.vx) * k; p.vz += (w.z * PLAYER.speed - p.vz) * k;
    }
    p.x += p.vx * dt; p.z += p.vz * dt;
    this.arena.collide(p, PLAYER.r);
    const ground = this.arena.ground(p.x, p.y, p.z);
    p.vy -= GRAVITY * dt; p.y += p.vy * dt;
    p.grounded = p.y <= ground;
    if (p.grounded) {
      p.y = ground; p.vy = 0; p.jumps = 0;
      p.walk += Math.hypot(p.vx, p.vz) * dt;
      if (PADS.some((d) => Math.hypot(p.x - d.x, p.z - d.z) < d.r)) {
        p.vy = PLAYER.padJump; p.jumps = 1; p.grounded = false; this.emit('pad', { ...p });
      }
    } else if (p.jumps === 0) p.jumps = 1;
    if (p.y < -14) {
      Object.assign(p, { x: 0, y: 7, z: 5, vx: 0, vy: 0, vz: 0, jumps: 1, dash: 0 });
      this.emit('fall'); this.damage(PLAYER.fallDamage, 'fall'); p.safe = 1.6;
    }
    // The trade-off: health only comes back while the bar is on the HUD.
    if (this.bar.state === 'docked' && p.sinceHurt > PLAYER.regenDelay) p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.regen * dt);
  }

  private damage(amount: number, line: LineKey = 'hurt'): void {
    const p = this.player, before = p.hp;
    p.hp -= amount; p.safe = PLAYER.hurtSafe; p.sinceHurt = 0;
    this.combo = 0; this.comboTime = 0; this.kick(0.9); this.stop = 0.07;
    this.emit('hurt');
    if (p.hp <= 0) { p.hp = 0; this.over = true; this.say('over'); this.emit('over'); }
    else if (before > BAR.critHp && p.hp <= BAR.critHp) { this.say('low'); this.emit('hit', undefined, undefined, 'TINY BAR = DOUBLE DAMAGE'); }
    else if (line !== 'hurt' || Math.random() < 0.35) this.say(line);
  }

  private hurtFrom(from: Vec3, amount: number): void {
    const p = this.player;
    if (p.safe > 0) return;
    const d = Math.hypot(p.x - from.x, p.z - from.z) || 1;
    p.vx = ((p.x - from.x) / d) * 13; p.vz = ((p.z - from.z) / d) * 13; p.vy = 4;
    this.damage(amount);
  }

  // ---- Health bar ----
  private rip(): void {
    const p = this.player;
    this.bar.state = 'held'; this.bar.swing = -1; this.used.add('rip');
    this.emit('rip', undefined, undefined, 'RIIIP!'); this.say('rip'); this.kick(0.7);
    for (const e of this.enemies) {
      const d = dist3(centre(e), this.eye());
      if (d < 6 && e.mode !== 'dying') this.push(e, (e.x - p.x) / d, (e.z - p.z) / d, 13);
    }
  }

  private dock(): void {
    if (this.bar.state !== 'held') return;
    this.bar = makeBar(); this.used.add('heal'); this.say('heal'); this.emit('dock', undefined, undefined, 'HEALING...');
  }

  private updateSwing(dt: number): void {
    const { bar: b, player: p } = this;
    if (b.state === 'docked') {
      if (this.swingBuffer > 0) { this.rip(); this.swingBuffer = 0; }
      return;
    }
    if (b.state !== 'held') return;
    const total = swingTime(p.hp);
    if (b.swing < 0) {
      if (this.swingBuffer <= 0) return;
      b.swing = 0; b.side = b.side === 1 ? -1 : 1; b.hits.clear();
      this.used.add('swing'); this.emit('swing');
    }
    b.swing += dt;
    const t = b.swing / total;
    if (t > 0.2 && t < 0.7) this.swingHits();
    if (t >= 1) { b.swing = -1; b.charged = false; }
  }

  private swingHits(): void {
    const { bar: b, player: p } = this;
    const eye = this.eye(), dir = lookDir(p.yaw, p.pitch), reach = barLength(p.hp) + 1.1;
    const inFront = (c: Vec3, r: number) => {
      const d = dist3(c, eye);
      return d < reach + r && (d < r + 0.8 || ((c.x - eye.x) * dir.x + (c.y - eye.y) * dir.y + (c.z - eye.z) * dir.z) / d > BAR.cone);
    };
    for (const e of this.enemies) {
      if (e.mode === 'dying' || b.hits.has(e.id) || !inFront(centre(e), e.r)) continue;
      b.hits.add(e.id);
      this.used.add('smash');
      this.hit(e, barDamage(p.hp, b.charged), -Math.sin(p.yaw), -Math.cos(p.yaw), this.knock());
    }
    // Baseball: bat shots straight back to where you are looking.
    for (const s of this.shots) {
      if (s.mine || !inFront(s, 0.6)) continue;
      const aim = this.assist(eye, dir, 0.88);
      Object.assign(s, { mine: true, life: 2, vx: aim.x * ENEMY.reflectSpeed, vy: aim.y * ENEMY.reflectSpeed, vz: aim.z * ENEMY.reflectSpeed });
      this.score += 50 * this.mult; this.kick(0.4);
      this.emit('reflect', { ...s }, 0xffe14d, 'HOME RUN!');
    }
  }

  private knock(): number { return lerp(BAR.knockMin, BAR.knockMax, hpFrac(this.player.hp)) + (this.bar.charged ? 8 : 0); }

  private throwBar(): void {
    const { bar: b, player: p } = this;
    if (b.state === 'thrown') return;
    if (b.state === 'docked') this.rip();
    const d = this.assist(this.eye(), lookDir(p.yaw, p.pitch), 0.985), eye = this.eye();
    Object.assign(b, {
      state: 'thrown', returning: false, age: 0, swing: -1, x: eye.x + d.x, y: eye.y + d.y - 0.2, z: eye.z + d.z,
      vx: d.x * BAR.throwSpeed, vy: d.y * BAR.throwSpeed, vz: d.z * BAR.throwSpeed,
    });
    b.hits.clear(); this.used.add('throw'); this.emit('throw');
    if (Math.random() < 0.3) this.say('thrown');
  }

  private updateThrown(dt: number): void {
    const { bar: b, player: p } = this;
    if (b.state !== 'thrown') return;
    b.age += dt;
    const eye = this.eye();
    if (!b.returning && (b.age > BAR.throwTime || this.arena.solid(b))) {
      if (b.age <= BAR.throwTime) this.emit('slam', { ...b }, 0xffffff);
      b.returning = true; b.hits.clear();
    }
    if (b.returning) {
      const d = dist3(b, eye) || 1;
      if (d < 1.3) {
        b.state = 'held'; b.charged = true; this.emit('catch', undefined, undefined, 'CATCH! POWER HIT READY'); return;
      }
      b.vx = ((eye.x - b.x) / d) * BAR.returnSpeed; b.vy = ((eye.y - b.y) / d) * BAR.returnSpeed; b.vz = ((eye.z - b.z) / d) * BAR.returnSpeed;
    }
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    const l = Math.hypot(b.vx, b.vz) || 1;
    for (const e of this.enemies) {
      if (e.mode === 'dying' || b.hits.has(e.id) || dist3(centre(e), b) > e.r + barLength(p.hp) * 0.4) continue;
      b.hits.add(e.id);
      this.hit(e, barDamage(p.hp, b.charged), b.vx / l, b.vz / l, this.knock() * 0.8);
    }
  }

  // ---- Score gun and pause button ----
  /** Bends a shot towards an enemy that is almost under the crosshair. */
  private assist(from: Vec3, dir: Vec3, minDot: number): Vec3 {
    let best = dir, bestDot = minDot;
    for (const e of this.enemies) {
      if (e.mode === 'dying') continue;
      const c = centre(e), d = dist3(c, from) || 1;
      const v = { x: (c.x - from.x) / d, y: (c.y - from.y) / d, z: (c.z - from.z) / d };
      const dot = v.x * dir.x + v.y * dir.y + v.z * dir.z;
      if (dot > bestDot) { bestDot = dot; best = v; }
    }
    return best;
  }

  private updateGun(dt: number, firing: boolean): void {
    this.gunCd = Math.max(0, this.gunCd - dt);
    if (firing && this.gunCd <= 0) {
      this.gunCd = GUN.gap;
      if (this.score < GUN.cost) { this.gunCd = 0.4; this.emit('empty', undefined, undefined, 'NO SCORE TO SHOOT!'); }
      else {
        const text = String(this.score), eye = this.eye(), look = lookDir(this.player.yaw, this.player.pitch);
        const d = this.assist(eye, look, 0.993), c = Math.cos(this.player.yaw), s = Math.sin(this.player.yaw);
        this.score -= GUN.cost;
        this.digits.push({
          id: this.nextId++, digit: Number(text[Math.floor(Math.random() * text.length)]), life: GUN.life,
          x: eye.x + d.x + c * 0.25, y: eye.y + d.y - 0.15, z: eye.z + d.z - s * 0.25,
          vx: d.x * GUN.speed, vy: d.y * GUN.speed, vz: d.z * GUN.speed,
        });
        if (!this.used.has('shoot')) this.say('shoot');
        this.used.add('shoot'); this.emit('shoot');
      }
    }
    for (const g of this.digits) {
      g.life -= dt; g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt;
      if (this.arena.solid(g)) { g.life = 0; this.emit('slam', { ...g }, 0xffe14d); continue; }
      for (const e of this.enemies) {
        if (e.mode === 'dying' || dist3(centre(e), g) > e.r + 0.5) continue;
        g.life = 0; this.hit(e, GUN.damage, g.vx / GUN.speed, g.vz / GUN.speed, 5);
        break;
      }
    }
    this.digits = this.digits.filter((g) => g.life > 0);
  }

  private freeze(): void {
    if (this.freezeCd > 0 || this.frozen > 0) return;
    this.frozen = FREEZE.time; this.freezeCd = FREEZE.cooldown; this.used.add('freeze');
    this.emit('freeze', undefined, undefined, 'PAUSED! SMASH THEM!'); this.say('freeze');
  }

  // ---- Damage to enemies ----
  private push(e: Enemy, dx: number, dz: number, speed: number, lift = BAR.lift): void {
    const k = e.kind === 'boss' ? 0 : e.kind === 'popup' ? 0.8 : 1;
    e.vx = dx * speed * k; e.vz = dz * speed * k; e.vy = Math.max(e.vy, lift * k);
  }

  private hit(e: Enemy, damage: number, dx: number, dz: number, knock: number): void {
    e.hp -= damage; e.flash = 0.16;
    this.push(e, dx, dz, knock, knock > 8 ? BAR.lift : 1.5);
    const big = damage >= 2;
    this.kick(big ? 0.35 : 0.1);
    if (big) this.stop = Math.max(this.stop, damage >= 4 ? 0.06 : 0.035);
    this.emit('hit', centre(e), 0xffffff);
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Enemy, label = ''): void {
    e.hp = 0; e.mode = 'dying'; e.timer = e.kind === 'boss' ? 0.05 : 0.5;
    this.kills++; this.combo++; this.comboTime = COMBO.window; this.bestCombo = Math.max(this.bestCombo, this.combo);
    const points = ENEMY[e.kind].score * this.mult * (label ? 2 : 1);
    this.score += points;
    this.emit(label ? 'recycled' : 'kill', centre(e), COLORS[e.kind], `${label}+${points}`);
    if (e.kind !== 'boss') return;
    this.won = true;
    // Quick and healthy runs earn a bonus.
    this.score += Math.max(0, Math.round(300 - this.time)) * 50 + Math.round(this.player.hp) * 50;
    this.say('win'); this.emit('win');
  }

  // ---- Enemies ----
  private updateEnemies(dt: number): void {
    const p = this.player;
    for (const e of this.enemies) {
      e.timer -= dt; e.flash = Math.max(0, e.flash - dt); e.bumpCd = Math.max(0, e.bumpCd - dt);
      const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1;
      if (e.mode !== 'charge' && e.mode !== 'dying') e.yaw = Math.atan2(dx, dz);
      if (e.kind === 'boss') { this.updateBoss(e, dt, dx, dz, d); if (this.over) return; continue; }
      const knocked = Math.hypot(e.vx, e.vz) > 2.5;
      let mx = 0, mz = 0;
      if (e.mode !== 'dying' && !knocked) {
        if (e.kind === 'spinner') [mx, mz] = this.thinkSpinner(e, dx / d, dz / d, d);
        else [mx, mz] = this.thinkWalker(e, dx / d, dz / d, d);
      } else if (e.mode === 'windup' || e.mode === 'charge') { e.mode = 'walk'; e.timer = 1; }
      this.moveEnemy(e, dt, mx, mz);
      if (e.mode === 'dying') continue;
      if (e.y < -10) { this.recycled++; this.kill(e, 'RECYCLED! '); e.timer = 0; if (Math.random() < 0.4) this.say('recycled'); continue; }
      if (e.mode !== 'spawn' && !knocked && dist3(centre(e), { x: p.x, y: clamp(e.y + e.r, p.y, p.y + 1.7), z: p.z }) < e.r + PLAYER.r) {
        this.hurtFrom(e, ENEMY[e.kind].damage);
        if (this.over) return;
      }
    }
    for (let i = 0; i < this.enemies.length; i++) for (let j = i + 1; j < this.enemies.length; j++) this.bump(this.enemies[i]!, this.enemies[j]!);
  }

  private thinkWalker(e: Enemy, dx: number, dz: number, d: number): [number, number] {
    if (e.mode === 'spawn') return [0, 0];
    if (e.mode === 'walk') {
      if (e.kind === 'popup' && e.timer <= 0 && d < 14 && e.grounded) { e.mode = 'windup'; e.timer = 0.75; }
      const s = e.speed;
      // Walkers respect the edge; only knocks and charges carry them over.
      return this.arena.onFloor(e.x + dx * 0.5, e.z + dz * 0.5, 0.4) ? [dx * s, dz * s] : [0, 0];
    }
    if (e.mode === 'windup') {
      e.dirX = dx; e.dirZ = dz;
      if (e.timer <= 0) { e.mode = 'charge'; e.timer = 0.75; this.emit('charge', centre(e)); }
      return [-dx * 1.5, -dz * 1.5];
    }
    if (e.mode === 'charge') {
      if (e.timer <= 0) { e.mode = 'tired'; e.timer = 1.1; }
      return [e.dirX * ENEMY.chargeSpeed, e.dirZ * ENEMY.chargeSpeed];
    }
    if (e.timer <= 0) { e.mode = 'walk'; e.timer = 1.6; }
    return [0, 0];
  }

  private thinkSpinner(e: Enemy, dx: number, dz: number, d: number): [number, number] {
    if (e.mode === 'spawn') return [0, 0];
    if (e.timer <= 0) {
      e.timer = 2.6 + e.variant;
      const c = centre(e), eye = this.eye(), l = dist3(c, eye) || 1, s = ENEMY.shotSpeed / l;
      this.shots.push({ id: this.nextId++, ...c, vx: (eye.x - c.x) * s, vy: (eye.y - 0.3 - c.y) * s, vz: (eye.z - c.z) * s, life: 5, mine: false });
      this.emit('enemyshot', c);
    }
    const side = e.variant > 0.5 ? 1 : -1, pull = clamp((d - 9) * 0.5, -1, 1);
    const mx = (dx * pull - dz * side * 0.7) * e.speed, mz = (dz * pull + dx * side * 0.7) * e.speed;
    return this.arena.onFloor(e.x + mx * 0.2, e.z + mz * 0.2, 1) ? [mx, mz] : [dx * e.speed, dz * e.speed];
  }

  private moveEnemy(e: Enemy, dt: number, mx: number, mz: number): void {
    e.x += (e.vx + mx) * dt; e.z += (e.vz + mz) * dt;
    const blocked = this.arena.collide(e, e.r);
    const flies = e.kind === 'spinner' && e.mode !== 'dying' && Math.hypot(e.vx, e.vz) < 9;
    const drag = Math.exp(-(e.grounded ? 3.2 : flies ? 2.5 : 0.5) * dt);
    e.vx *= drag; e.vz *= drag;
    if (flies) {
      const target = 2.3 + Math.sin(this.time * 2 + e.variant * 9) * 0.4;
      e.vy = clamp((target - e.y) * 3, -9, 6); e.y += e.vy * dt;
      if (e.mode === 'spawn' && Math.abs(e.y - target) < 0.5) { e.mode = 'walk'; e.timer = 1 + e.variant; }
      return;
    }
    const ground = this.arena.ground(e.x, e.y, e.z);
    e.vy -= GRAVITY * dt; e.y += e.vy * dt;
    e.grounded = e.y <= ground;
    if (!e.grounded) return;
    e.y = ground; e.vy = 0;
    if (e.mode === 'spawn') { e.mode = 'walk'; e.timer = 1 + e.variant; this.emit('slam', { ...e }, 0xffffff); }
    if (e.mode === 'walk' && blocked && this.arena.onFloor(e.x, e.z)) e.vy = 13;
  }

  /** Knocked enemies work like bowling balls. */
  private bump(a: Enemy, b: Enemy): void {
    if (a.kind === 'boss' || b.kind === 'boss' || a.mode === 'spawn' || b.mode === 'spawn') return;
    const dx = b.x - a.x, dz = b.z - a.z, min = a.r + b.r;
    if (Math.abs(dx) > min || Math.abs(dz) > min || Math.abs(a.y + a.r - b.y - b.r) > min) return;
    const d = Math.hypot(dx, dz) || 1;
    if (d >= min) return;
    const nx = dx / d, nz = dz / d, half = (min - d) / 2;
    if (a.mode !== 'dying' && b.mode !== 'dying') { a.x -= nx * half; a.z -= nz * half; b.x += nx * half; b.z += nz * half; }
    const sa = Math.hypot(a.vx, a.vz), sb = Math.hypot(b.vx, b.vz), speed = Math.max(sa, sb);
    const slow = sa > sb ? b : a, dir = sa > sb ? 1 : -1;
    if (speed < ENEMY.bumpSpeed || slow.mode === 'dying' || slow.bumpCd > 0) return;
    slow.bumpCd = 0.4;
    this.push(slow, nx * dir, nz * dir, speed * 0.85, 5);
    slow.hp -= ENEMY.bumpDamage; slow.flash = 0.16;
    this.emit('slam', centre(slow), 0xffe14d, 'BOWLED!');
    if (slow.hp <= 0) this.kill(slow);
  }

  /** The START button: leaps at you and makes a shockwave you must jump over. */
  private updateBoss(e: Enemy, dt: number, dx: number, dz: number, d: number): void {
    const p = this.player, angry = e.hp < e.maxHp / 2;
    if (e.mode === 'dying') return;
    if (e.mode === 'spawn' || e.mode === 'leap') {
      e.vy -= GRAVITY * dt; e.y += e.vy * dt;
      if (e.mode === 'leap') { e.x = clamp(e.x + e.dirX * dt, -17, 17); e.z = clamp(e.z + e.dirZ * dt, -17, 17); }
      if (e.y <= 0) {
        e.y = 0; e.vy = 0; e.mode = 'tired'; e.timer = angry ? 1.1 : 1.7;
        this.shockwaves.push({ x: e.x, z: e.z, r: e.r, hit: false });
        this.kick(0.8); this.emit('stomp', { ...e }, 0x4be08a);
        if (angry && this.enemies.filter((o) => o.kind !== 'boss' && o.mode !== 'dying').length < 5) {
          for (const s of [-1, 1]) this.enemies.push(makeEnemy(this.nextId++, 'badge', clamp(e.x + s * 6, -18, 18), e.z, 3, 0.5));
        }
      }
    } else if (e.mode === 'tired' && e.timer <= 0) { e.mode = 'windup'; e.timer = 0.5; }
    else if (e.mode === 'windup' && e.timer <= 0) {
      const up = angry ? 13 : 15, air = (2 * up) / GRAVITY, go = Math.min(d, 16) / d / air;
      e.vy = up; e.dirX = dx * go; e.dirZ = dz * go; e.mode = 'leap';
      this.emit('charge', centre(e));
    }
    if (d < e.r + PLAYER.r && p.y < e.y + 3.2 && p.y + 1.7 > e.y) this.hurtFrom(e, ENEMY.boss.damage);
  }

  private updateShots(dt: number): void {
    const p = this.player;
    for (const s of this.shots) {
      s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt;
      if (this.arena.solid(s)) { s.life = 0; this.emit('slam', { ...s }, 0xff5cf0); continue; }
      if (!s.mine) {
        if (dist3(s, { x: p.x, y: clamp(s.y, p.y, p.y + 1.7), z: p.z }) < 0.35 + PLAYER.r && p.safe <= 0) {
          s.life = 0; this.hurtFrom(s, ENEMY.shotDamage);
          if (this.over) return;
        }
        continue;
      }
      for (const e of this.enemies) {
        if (e.mode === 'dying' || dist3(centre(e), s) > e.r + 0.7) continue;
        s.life = 0; this.hit(e, ENEMY.reflectDamage, s.vx / ENEMY.reflectSpeed, s.vz / ENEMY.reflectSpeed, 15);
        break;
      }
    }
    this.shots = this.shots.filter((s) => s.life > 0);
  }

  private updateShockwaves(dt: number): void {
    const p = this.player;
    for (const w of this.shockwaves) {
      w.r += 13 * dt;
      if (!w.hit && p.y < 0.6 && Math.abs(Math.hypot(p.x - w.x, p.z - w.z) - w.r) < 0.6 && p.safe <= 0) {
        w.hit = true; this.hurtFrom({ x: w.x, y: 0, z: w.z }, 15);
      }
    }
    this.shockwaves = this.shockwaves.filter((w) => w.r < 26);
  }

  private updateWaves(dt: number): void {
    if (this.over || this.won) return;
    if (this.wave === BOSS_WAVE) this.arena.sink = Math.min(1, this.arena.sink + dt);
    if (this.queue.length === 0 && this.enemies.length === 0) {
      this.waveGap -= dt;
      if (this.waveGap > 0) return;
      if (this.wave > 0) { this.score += this.wave * 250; this.player.hp = Math.min(PLAYER.maxHp, this.player.hp + PLAYER.waveHeal); }
      this.wave++; this.waveGap = 1.8; this.waveTime = 0;
      this.queue = buildWave(this.wave, this.seed);
      const boss = this.wave === BOSS_WAVE;
      this.emit(boss ? 'boss' : 'wave');
      if (boss) this.say('boss');
    }
    if (this.frozen > 0) return;
    this.waveTime += dt;
    while (this.queue.length && this.queue[0]!.at <= this.waveTime) {
      const s = this.queue.shift()!;
      this.enemies.push(makeEnemy(this.nextId++, s.kind, s.x, s.z, this.wave, s.variant));
    }
  }
}
