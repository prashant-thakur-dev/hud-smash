import { clamp, dist, distToSegment } from '../core/math.ts';
import type { Intent } from '../core/input.ts';
import { ARENA, BAR, COMBO, ENEMY, PLAYER, PUNCH, SOCKET } from '../data/tuning.ts';
import { LINES, type LineKey } from '../data/lines.ts';
import { barDamage, barLength, hpFrac, makeBar, swingAngle, swingTime } from '../entities/bar.ts';
import { makeEnemy, thinkEnemy, type Enemy } from '../entities/enemy.ts';
import { makePlayer } from '../entities/player.ts';
import { Effects } from './effects.ts';
import { buildWave, type Spawn } from './waves.ts';

export type Sound = 'rip' | 'dock' | 'swing' | 'hit' | 'kill' | 'slam' | 'throw' | 'bounce' | 'catch'
  | 'pickup' | 'hurt' | 'dash' | 'wave' | 'over' | 'charge' | 'punch';

/** All the rules. Knows nothing about the screen or speakers, so it can run in a test. */
export class Game {
  readonly seed: number;
  player = makePlayer();
  bar = makeBar();
  enemies: Enemy[] = [];
  fx = new Effects();
  sounds: Sound[] = [];
  score = 0;
  combo = 0;
  comboTime = 0;
  bestCombo = 0;
  kills = 0;
  wave = 0;
  waveBanner = 0;
  time = 0;
  over = false;
  everRipped = false;
  line = '';
  lineTime = 0;
  private queue: Spawn[] = [];
  private waveTime = 0;
  private waveGap = 2.2;
  private freeze = 0;
  private attackBuffer = 0;
  private punchHits = new Set<number>();
  private nextId = 1;

  constructor(seed: number) {
    this.seed = seed;
    this.say('start');
  }

  get mult(): number { return Math.min(COMBO.maxMult, 1 + Math.floor(this.combo / COMBO.step)); }

  nearSocket(): boolean {
    const p = this.player;
    const x = clamp(p.x, SOCKET.x, SOCKET.x + SOCKET.w), y = clamp(p.y, SOCKET.y, SOCKET.y + SOCKET.h);
    return Math.hypot(p.x - x, p.y - y) < PLAYER.grabRange;
  }

  update(dt: number, input: Intent): void {
    this.fx.update(dt);
    this.lineTime = Math.max(0, this.lineTime - dt);
    if (this.over) return;
    this.attackBuffer = input.attack ? 0.12 : Math.max(0, this.attackBuffer - dt);
    // Buttons work during hit-freeze, so quick presses are never lost.
    this.aim(input);
    if (input.grab) this.grab();
    if (input.throwIt) this.throwBar();
    if (input.dash) this.dash(input);
    if (this.freeze > 0) { this.freeze -= dt; return; }

    this.time += dt;
    this.waveBanner = Math.max(0, this.waveBanner - dt);
    if (this.comboTime > 0 && (this.comboTime -= dt) <= 0) this.combo = 0;
    this.movePlayer(dt, input);
    this.updateAttack(dt);
    this.updateLooseBar(dt);
    this.updateEnemies(dt);
    this.updateWaves(dt);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  private say(key: LineKey): void {
    const options = LINES[key];
    this.line = options[Math.floor(Math.random() * options.length)]!;
    this.lineTime = 2.6;
  }

  private aim(input: Intent): void {
    const p = this.player;
    if (input.aim) p.aim = Math.atan2(input.aim.y, input.aim.x);
    else if (input.pointer) p.aim = Math.atan2(input.pointer.y - p.y, input.pointer.x - p.x);
    else if (input.move.x || input.move.y) p.aim = Math.atan2(input.move.y, input.move.x);
  }

  private grab(): void {
    const { player: p, bar: b, fx } = this;
    if (!this.nearSocket()) return;
    if (b.state === 'docked') {
      Object.assign(b, { state: 'held', swing: -1, rest: 0, charged: false });
      this.everRipped = true;
      fx.kick(14); fx.ring(p.x, p.y, 190, '#ffffff'); fx.burst(b.x, b.y, '#4be08a', 22, 480);
      fx.text(p.x, p.y - 40, 'RIIIP!', '#ffffff', 40);
      this.sounds.push('rip'); this.say('rip'); this.freeze = 0.09;
      for (const e of this.enemies) if (e.mode !== 'spawn' && dist(e, p) < 190) this.push(e, Math.atan2(e.y - p.y, e.x - p.x), 700);
    } else if (b.state === 'held') {
      this.dock(); this.say('dock');
    }
  }

  private dock(): void {
    this.bar = makeBar();
    this.sounds.push('dock');
    this.fx.burst(this.bar.x, this.bar.y, '#4be08a', 12, 260);
  }

  private throwBar(): void {
    const { player: p, bar: b } = this;
    if (b.state !== 'held') return;
    Object.assign(b, {
      state: 'thrown', x: p.x + Math.cos(p.aim) * 30, y: p.y + Math.sin(p.aim) * 30,
      vx: Math.cos(p.aim) * BAR.throwSpeed, vy: Math.sin(p.aim) * BAR.throwSpeed,
      spin: 24, swing: -1, age: 0,
    });
    b.hits.clear();
    this.sounds.push('throw');
    this.fx.kick(5);
    if (Math.random() < 0.3) this.say('thrown');
  }

  private dash(input: Intent): void {
    const p = this.player;
    if (p.dashCd > 0) return;
    const l = Math.hypot(input.move.x, input.move.y);
    p.dashX = l ? input.move.x / l : Math.cos(p.aim);
    p.dashY = l ? input.move.y / l : Math.sin(p.aim);
    p.dash = PLAYER.dashTime; p.dashCd = PLAYER.dashCooldown;
    p.safe = Math.max(p.safe, PLAYER.dashTime + 0.08);
    this.sounds.push('dash');
  }

  private movePlayer(dt: number, input: Intent): void {
    const p = this.player;
    p.dashCd = Math.max(0, p.dashCd - dt);
    p.safe = Math.max(0, p.safe - dt);
    p.sinceHurt += dt;
    if (p.dash > 0) {
      p.dash -= dt;
      p.vx = p.dashX * PLAYER.dashSpeed; p.vy = p.dashY * PLAYER.dashSpeed;
      this.fx.burst(p.x, p.y, '#ffe14d', 1, 60);
    } else {
      const l = Math.max(1, Math.hypot(input.move.x, input.move.y));
      const k = 1 - Math.exp(-PLAYER.accel * dt);
      p.vx += ((input.move.x / l) * PLAYER.speed - p.vx) * k;
      p.vy += ((input.move.y / l) * PLAYER.speed - p.vy) * k;
    }
    p.x = clamp(p.x + p.vx * dt, ARENA.left + PLAYER.r, ARENA.right - PLAYER.r);
    p.y = clamp(p.y + p.vy * dt, ARENA.top + PLAYER.r, ARENA.bottom - PLAYER.r);
    p.walk += Math.hypot(p.vx, p.vy) * dt;
    // The trade-off: health only comes back while the bar is in its place.
    if (this.bar.state === 'docked' && p.sinceHurt > PLAYER.regenDelay) p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.regen * dt);
  }

  private updateAttack(dt: number): void {
    const { player: p, bar: b } = this;
    b.rest = Math.max(0, b.rest - dt);
    if (b.state !== 'held') { this.updatePunch(dt); return; }
    p.punch = 0;
    const total = swingTime(p.hp), reach = barLength(p.hp);
    if (b.swing < 0 && b.rest <= 0 && this.attackBuffer > 0) {
      b.swing = 0; b.swingAim = p.aim; b.side = b.side === 1 ? -1 : 1; b.hits.clear();
      this.sounds.push('swing');
    }
    if (b.swing >= 0) {
      const from = b.swing;
      b.swing += dt;
      // Check a few angles per step so a fast swing cannot skip an enemy.
      for (let i = 1; i <= 5; i++) {
        const a = swingAngle(b, from + (dt * i) / 5, p.hp);
        const tip = { x: p.x + Math.cos(a) * reach, y: p.y + Math.sin(a) * reach };
        for (const e of this.enemies) {
          if (e.hp <= 0 || e.mode === 'spawn' || b.hits.has(e.id)) continue;
          if (distToSegment(e, p, tip) > e.r + BAR.thick / 2) continue;
          b.hits.set(e.id, 1);
          this.hit(e, barDamage(p.hp, b.charged), this.swingPush(e, b.swingAim), this.barKnock());
        }
      }
      b.angle = swingAngle(b, b.swing, p.hp);
      if (b.swing >= total) { b.swing = -1; b.rest = BAR.rest; b.charged = false; }
    } else b.angle = p.aim + (b.side * BAR.arc) / 2;
    b.x = p.x; b.y = p.y;
  }

  private barKnock(): number {
    return BAR.knockMin + (BAR.knockMax - BAR.knockMin) * hpFrac(this.player.hp) + (this.bar.charged ? 400 : 0);
  }

  private updatePunch(dt: number): void {
    const p = this.player;
    if (p.punch > 0) p.punch -= dt;
    else if (this.attackBuffer > 0 && this.bar.rest <= 0) {
      p.punch = PUNCH.time; this.bar.rest = 0.3; this.punchHits.clear(); this.sounds.push('punch');
    } else return;
    const at = { x: p.x + Math.cos(p.aim) * PUNCH.reach * 0.6, y: p.y + Math.sin(p.aim) * PUNCH.reach * 0.6 };
    for (const e of this.enemies) {
      if (e.hp <= 0 || e.mode === 'spawn' || this.punchHits.has(e.id) || dist(at, e) > e.r + 26) continue;
      this.punchHits.add(e.id);
      this.hit(e, PUNCH.damage, p.aim, PUNCH.knock);
    }
  }

  private updateLooseBar(dt: number): void {
    const { player: p, bar: b, fx } = this;
    if (b.state !== 'thrown' && b.state !== 'ground') return;
    b.age += dt;
    const half = barLength(p.hp) / 2;
    if (b.state === 'thrown') {
      const drag = Math.exp(-BAR.drag * dt);
      b.vx *= drag; b.vy *= drag;
      b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.spin * dt;
      const m = 22;
      const hitX = b.x < ARENA.left + m || b.x > ARENA.right - m, hitY = b.y < ARENA.top + m || b.y > ARENA.bottom - m;
      if (hitX || hitY) {
        if (hitX) b.vx *= -0.95;
        if (hitY) b.vy *= -0.95;
        b.x = clamp(b.x, ARENA.left + m, ARENA.right - m); b.y = clamp(b.y, ARENA.top + m, ARENA.bottom - m);
        this.sounds.push('bounce'); fx.kick(5); fx.burst(b.x, b.y, '#ffffff', 6, 260);
      }
      for (const e of this.enemies) {
        if (e.hp <= 0 || e.mode === 'spawn' || (b.hits.get(e.id) ?? -9) > b.age - 0.3) continue;
        if (dist(b, e) > e.r + half * 0.8) continue;
        b.hits.set(e.id, b.age);
        this.hit(e, barDamage(p.hp, b.charged), Math.atan2(b.vy, b.vx), this.barKnock());
      }
      if (Math.hypot(b.vx, b.vy) < BAR.landSpeed) { b.state = 'ground'; b.age = 0; }
      else if (b.age > BAR.catchDelay && dist(b, p) < half * 0.6 + PLAYER.r + 8) {
        this.pickUp(); b.charged = true;
        fx.text(p.x, p.y - 40, 'CATCH! POWER HIT', '#ffe14d', 32); fx.ring(p.x, p.y, 90, '#ffe14d');
        this.score += 50 * this.mult;
        this.sounds.push('catch');
        if (Math.random() < 0.35) this.say('catch');
      }
    } else if (dist(b, p) < half * 0.7 + PLAYER.r) { this.pickUp(); this.sounds.push('pickup'); }
    else if (b.age > BAR.groundTime) this.dock();
  }

  private pickUp(): void {
    Object.assign(this.bar, { state: 'held', swing: -1, rest: 0, charged: false });
  }

  private push(e: Enemy, angle: number, speed: number): void {
    const s = e.kind === 'popup' ? speed * 0.7 : speed;
    e.kx = Math.cos(angle) * s; e.ky = Math.sin(angle) * s;
  }

  /** Halfway between the swing direction and straight away from the player. */
  private swingPush(e: Enemy, swing: number): number {
    const away = Math.atan2(e.y - this.player.y, e.x - this.player.x);
    return Math.atan2(Math.sin(away) + Math.sin(swing), Math.cos(away) + Math.cos(swing));
  }

  private hit(e: Enemy, damage: number, angle: number, knock: number): void {
    e.hp -= damage; e.flash = 0.1;
    this.push(e, angle, knock);
    this.fx.burst(e.x, e.y, '#ffffff', 5, 380);
    this.fx.kick(damage >= 3 ? 11 : 6);
    this.freeze = Math.max(this.freeze, damage >= 3 ? 0.06 : 0.035);
    this.sounds.push('hit');
    if (e.hp <= 0) this.kill(e);
  }

  private kill(e: Enemy): void {
    this.kills++; this.combo++; this.comboTime = COMBO.window;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const points = ENEMY[e.kind].score * this.mult;
    this.score += points;
    const color = e.kind === 'badge' ? '#ff4d6d' : '#5aa9ff';
    this.fx.burst(e.x, e.y, color, e.kind === 'badge' ? 12 : 22, 520);
    this.fx.ring(e.x, e.y, e.r * 2.4, color);
    this.fx.text(e.x, e.y - 20, '+' + points, '#ffffff', 20 + this.mult * 2);
    this.sounds.push('kill');
  }

  private updateEnemies(dt: number): void {
    const p = this.player, list = this.enemies;
    const drag = Math.exp(-3.6 * dt);
    for (const e of list) {
      if (e.hp <= 0) continue;
      e.flash = Math.max(0, e.flash - dt); e.slamCd = Math.max(0, e.slamCd - dt);
      if (thinkEnemy(e, p, dt)) this.sounds.push('charge');
      if (e.mode === 'spawn') continue;
      e.x += e.kx * dt; e.y += e.ky * dt; e.kx *= drag; e.ky *= drag;
      this.wallSlam(e);
      if (e.hp > 0 && p.safe <= 0 && Math.hypot(e.kx, e.ky) < 200 && dist(e, p) < e.r * 0.85 + PLAYER.r) this.hurt(e);
      if (this.over) return;
    }
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) this.bump(list[i]!, list[j]!);
  }

  private wallSlam(e: Enemy): void {
    const x = clamp(e.x, ARENA.left + e.r, ARENA.right - e.r), y = clamp(e.y, ARENA.top + e.r, ARENA.bottom - e.r);
    if (x === e.x && y === e.y) return;
    const speed = Math.hypot(e.kx, e.ky);
    if (x !== e.x) e.kx *= -0.6;
    if (y !== e.y) e.ky *= -0.6;
    e.x = x; e.y = y;
    if (speed > ENEMY.slamSpeed && e.slamCd <= 0) this.slam(e);
  }

  /** Knocked enemies work like bowling balls. */
  private bump(a: Enemy, b: Enemy): void {
    if (a.hp <= 0 || b.hp <= 0 || a.mode === 'spawn' || b.mode === 'spawn') return;
    const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r;
    if (Math.abs(dx) > min || Math.abs(dy) > min) return;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= min) return;
    const nx = dx / d, ny = dy / d, half = (min - d) / 2;
    a.x -= nx * half; a.y -= ny * half; b.x += nx * half; b.y += ny * half;
    const sa = Math.hypot(a.kx, a.ky), sb = Math.hypot(b.kx, b.ky);
    const [fast, slow, dir] = sa > sb ? [a, b, 1] as const : [b, a, -1] as const;
    const speed = Math.max(sa, sb);
    if (speed < ENEMY.slamSpeed || slow.slamCd > 0) return;
    slow.kx = nx * dir * speed * 0.8; slow.ky = ny * dir * speed * 0.8;
    fast.kx *= 0.5; fast.ky *= 0.5;
    this.slam(slow);
    if (fast.slamCd <= 0) this.slam(fast);
  }

  private slam(e: Enemy): void {
    e.slamCd = 0.25; e.flash = 0.08; e.hp -= ENEMY.slamDamage;
    this.fx.burst(e.x, e.y, '#ffe14d', 4, 300);
    this.sounds.push('slam');
    if (e.hp <= 0) this.kill(e);
  }

  private hurt(e: Enemy): void {
    const p = this.player, before = p.hp;
    p.hp -= ENEMY[e.kind].damage; p.safe = PLAYER.hurtSafe; p.sinceHurt = 0;
    this.combo = 0; this.comboTime = 0;
    const a = Math.atan2(p.y - e.y, p.x - e.x);
    p.vx = Math.cos(a) * 620; p.vy = Math.sin(a) * 620;
    this.push(e, a + Math.PI, 300);
    this.fx.kick(16); this.fx.burst(p.x, p.y, '#4be08a', 16, 420); this.freeze = 0.1;
    this.sounds.push('hurt');
    if (p.hp <= 0) {
      p.hp = 0; this.over = true; this.sounds.push('over'); this.say('over');
      this.fx.burst(p.x, p.y, '#ffe14d', 50, 700); this.fx.kick(20);
    } else if (before > BAR.critHp && p.hp <= BAR.critHp) {
      this.say('low'); this.fx.text(p.x, p.y - 44, 'SHORT = FAST + STRONG', '#ff4d6d', 26);
    } else if (Math.random() < 0.35) this.say('hurt');
  }

  private updateWaves(dt: number): void {
    if (this.queue.length === 0 && this.enemies.every((e) => e.hp <= 0)) {
      this.waveGap -= dt;
      if (this.waveGap > 0) return;
      if (this.wave > 0) this.score += this.wave * 100;
      this.wave++; this.waveGap = 1.4; this.waveTime = 0; this.waveBanner = 1.6;
      this.queue = buildWave(this.wave, this.seed);
      this.sounds.push('wave');
    }
    this.waveTime += dt;
    while (this.queue.length && this.queue[0]!.at <= this.waveTime) {
      const s = this.queue.shift()!;
      this.enemies.push(makeEnemy(this.nextId++, s.kind, s.x, s.y, this.wave, s.variant));
    }
  }
}
