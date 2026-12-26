import * as THREE from 'three';
import { clamp, lerp } from '../core/math.ts';
import { ARENA_HALF } from '../data/tuning.ts';
import { barLength, swingTime } from '../entities/player.ts';
import type { Game, GameEvent } from '../systems/game.ts';
import { KEYS, PADS } from '../world/arena.ts';
import * as models from './models.ts';
import { floorTexture, keyTexture, windowTexture } from './textures.ts';

const MAX_BITS = 160;
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number }

/** Draws a Game with Three.js. Never changes the rules' state. */
export class View {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(78, 1, 0.05, 220);
  private keyMeshes: THREE.Mesh[] = [];
  private decor: THREE.Mesh[] = [];
  private enemies = new Map<number, models.Model>();
  private flying = new Map<number, THREE.Mesh>();
  private shocks: THREE.Mesh[] = [];
  private shadows: THREE.InstancedMesh;
  private bits: THREE.InstancedMesh;
  private bitData: Bit[] = [];
  private nextBit = 0;
  private hands = new THREE.Group();
  private held = models.barModel();
  private pivot = new THREE.Group();
  private gloves: THREE.Mesh[] = [];
  private loose = models.barModel();
  private helper = new THREE.Object3D();
  private color = new THREE.Color();
  private ripTime = 0;
  private quality = 1;
  private slowFrames = 0;
  private lastFrame = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene.background = new THREE.Color(0x2a1a6e);
    this.scene.fog = new THREE.Fog(0x2a1a6e, 45, 150);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6a55d8, 2.3));
    const sun = new THREE.DirectionalLight(0xfff2d0, 1.9); sun.position.set(8, 20, 12); this.scene.add(sun);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);
    this.buildWorld();

    const shadowGeo = new THREE.CircleGeometry(1, 16); shadowGeo.rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x14102b, transparent: true, opacity: 0.4, depthWrite: false }), 48);
    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MAX_BITS);
    this.shadows.frustumCulled = this.bits.frustumCulled = false;
    for (let i = 0; i < MAX_BITS; i++) { this.bits.setColorAt(i, this.color.set(0xffffff)); this.bitData.push({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0 }); }
    this.scene.add(this.shadows, this.bits, this.loose.group);

    const glove = new THREE.BoxGeometry(0.1, 0.095, 0.12), yellow = new THREE.MeshLambertMaterial({ color: 0xffe14d });
    for (const s of [-1, 1]) { const g = new THREE.Mesh(glove, yellow); g.position.set(s * 0.42, -0.4, -0.7); this.gloves.push(g); this.hands.add(g); }
    this.held.group.scale.setScalar(0.27);
    this.pivot.add(this.held.group); this.hands.add(this.pivot); this.camera.add(this.hands);
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  private buildWorld(): void {
    const size = ARENA_HALF * 2, map = floorTexture();
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(5.25, 5.25); map.anisotropy = 4;
    const top = new THREE.MeshLambertMaterial({ map }), side = new THREE.MeshLambertMaterial({ color: 0x5b45c9 });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(size, 3, size), [side, side, top, side, side, side]);
    floor.position.y = -1.5; this.scene.add(floor);
    // A bright rim shows where the floor ends.
    const rim = new THREE.MeshBasicMaterial({ color: 0xff5cf0 });
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.BoxGeometry(size + 0.4, 0.16, 0.3), rim); a.position.set(0, 0.02, s * ARENA_HALF);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, size + 0.4), rim); b.position.set(s * ARENA_HALF, 0.02, 0);
      this.scene.add(a, b);
    }
    const keySide = new THREE.MeshLambertMaterial({ color: 0xa598e8 });
    for (const k of KEYS) {
      const face = new THREE.MeshLambertMaterial({ map: keyTexture(k.label, k.w, k.d) });
      const m = new THREE.Mesh(new THREE.BoxGeometry(k.w, k.h, k.d), [keySide, keySide, face, keySide, keySide, keySide]);
      this.keyMeshes.push(m); this.scene.add(m);
    }
    for (const p of PADS) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r * 1.1, 0.16, 20), new THREE.MeshBasicMaterial({ color: 0x3df5e0 }));
      m.position.set(p.x, 0.08, p.z); this.scene.add(m);
    }
    const spots: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * 6.28, up = Math.random() * 1.7 - 0.6;
      spots.push(Math.cos(a) * Math.cos(up) * 140, Math.sin(up) * 140, Math.sin(a) * Math.cos(up) * 140);
    }
    const stars = new THREE.BufferGeometry(); stars.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    this.scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xcfc6ff, size: 3, sizeAttenuation: false, fog: false })));
    // Lost windows drifting around the arena.
    const pane = new THREE.BoxGeometry(12, 8.2, 0.5), edge = new THREE.MeshLambertMaterial({ color: 0x8f7bff });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2, d = 48 + (i % 3) * 14, front = new THREE.MeshLambertMaterial({ map: windowTexture(i) });
      const m = new THREE.Mesh(pane, [edge, edge, edge, edge, front, edge]);
      m.position.set(Math.cos(a) * d, ((i * 37) % 30) - 5, Math.sin(a) * d); m.lookAt(0, 4, 0);
      this.decor.push(m); this.scene.add(m);
    }
  }

  private resize(): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25, 1600 / Math.max(1, innerWidth)) * this.quality);
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / Math.max(1, innerHeight); this.camera.updateProjectionMatrix();
  }

  /** Lowers the resolution if the laptop cannot keep up. */
  private watchSpeed(now: number): void {
    const ms = now - this.lastFrame; this.lastFrame = now;
    if (ms > 200) return;
    this.slowFrames = Math.max(0, this.slowFrames + (ms > 24 ? 1 : -0.5));
    if (this.slowFrames > 60 && this.quality > 0.5) { this.quality -= 0.17; this.slowFrames = 0; this.resize(); }
  }

  react(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.name === 'rip') this.ripTime = 0.35;
      if (!e.at) continue;
      const big = e.name === 'win' || (e.name === 'kill' && e.color === 0x4be08a);
      const n = big ? 70 : e.name === 'kill' || e.name === 'recycled' ? 16 : e.name === 'stomp' ? 26 : 6;
      this.burst(e.at.x, e.name === 'recycled' ? 0 : e.at.y, e.at.z, n, e.color ?? 0xffffff, big ? 18 : 9);
    }
  }

  private burst(x: number, y: number, z: number, n: number, color: number, speed: number): void {
    for (let i = 0; i < n; i++) {
      const b = this.bitData[this.nextBit]!, a = Math.random() * 6.28, s = speed * (0.3 + Math.random() * 0.7);
      Object.assign(b, { x, y, z, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: speed * (Math.random() * 1.1), life: 0.5 + Math.random() * 0.4, size: 0.1 + Math.random() * 0.2 });
      this.bits.setColorAt(this.nextBit, this.color.set(color));
      this.nextBit = (this.nextBit + 1) % MAX_BITS;
    }
    this.bits.instanceColor!.needsUpdate = true;
  }

  draw(g: Game, clock: number, showcase: boolean): void {
    this.watchSpeed(performance.now());
    const p = g.player, cam = this.camera;
    if (showcase) {
      cam.position.set(Math.sin(clock * 0.12) * 30, 14, Math.cos(clock * 0.12) * 30); cam.lookAt(0, 0, 0);
    } else {
      const s = g.shake * g.shake * 0.12, bob = p.grounded ? Math.sin(p.walk * 1.7) * 0.05 : 0, eye = g.eye();
      cam.position.set(eye.x, eye.y + bob, eye.z);
      cam.rotation.set(p.pitch + (Math.random() - 0.5) * s, p.yaw + (Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    }
    const fov = p.dash > 0 && !showcase ? 92 : 78;
    if (Math.abs(cam.fov - fov) > 0.1) { cam.fov = lerp(cam.fov, fov, 0.25); cam.updateProjectionMatrix(); }
    KEYS.forEach((k, i) => { const h = g.arena.height(k); this.keyMeshes[i]!.position.set(k.x, h - k.h / 2 + 0.01, k.z); });
    this.decor.forEach((m, i) => { m.position.y += Math.sin(clock * 0.6 + i) * 0.006; });
    this.drawEnemies(g, clock);
    this.drawFlying(g, clock);
    this.drawHands(g, clock, showcase);
    this.drawBits();
    this.renderer.render(this.scene, cam);
  }

  private drawEnemies(g: Game, clock: number): void {
    const alive = new Set<number>();
    let n = 0;
    for (const e of g.enemies) {
      alive.add(e.id);
      let m = this.enemies.get(e.id);
      if (!m) { m = models.enemyModel(e); this.enemies.set(e.id, m); this.scene.add(m.group); }
      models.dressEnemy(m, e, clock, g.frozen > 0);
      const ground = g.arena.ground(e.x, Math.max(e.y, 0), e.z);
      if (n < 48 && Number.isFinite(ground)) {
        const s = e.r * clamp(1.25 - (e.y - ground) * 0.05, 0.35, 1.25);
        this.helper.position.set(e.x, ground + 0.04, e.z); this.helper.rotation.set(0, 0, 0); this.helper.scale.set(s, 1, s);
        this.helper.updateMatrix(); this.shadows.setMatrixAt(n++, this.helper.matrix);
      }
    }
    this.shadows.count = n; this.shadows.instanceMatrix.needsUpdate = true;
    for (const [id, m] of this.enemies) if (!alive.has(id)) { this.scene.remove(m.group); this.enemies.delete(id); }
  }

  private drawFlying(g: Game, clock: number): void {
    const alive = new Set<number>();
    const place = (id: number, make: () => THREE.Mesh, at: { x: number; y: number; z: number }) => {
      alive.add(id);
      let m = this.flying.get(id);
      if (!m) { m = make(); this.flying.set(id, m); this.scene.add(m); }
      m.position.set(at.x, at.y, at.z);
      return m;
    };
    for (const d of g.digits) place(d.id, () => models.digitModel(d.digit), d).quaternion.copy(this.camera.quaternion);
    for (const s of g.shots) {
      const m = place(s.id, models.shotModel, s);
      m.rotation.set(clock * 6, clock * 5, 0);
      if (s.mine) models.goldShot(m);
    }
    for (const [id, m] of this.flying) if (!alive.has(id)) { this.scene.remove(m); this.flying.delete(id); }
    while (this.shocks.length < g.shockwaves.length) { const m = models.shockModel(); this.shocks.push(m); this.scene.add(m); }
    this.shocks.forEach((m, i) => {
      const w = g.shockwaves[i]; m.visible = !!w;
      if (w) { m.position.set(w.x, 0.3, w.z); m.scale.set(w.r, w.r, 8); }
    });
    const b = g.bar, len = barLength(g.player.hp);
    this.loose.group.visible = b.state === 'thrown';
    if (b.state === 'thrown') {
      this.loose.setLook(len, g.player.hp, b.charged);
      const a = b.age * 26, half = len / 2;
      // Spin flat around the middle of the bar.
      this.loose.group.rotation.set(Math.PI / 2, 0, a);
      this.loose.group.position.set(b.x + Math.sin(a) * half, b.y, b.z - Math.cos(a) * half);
    }
  }

  private drawHands(g: Game, clock: number, showcase: boolean): void {
    const b = g.bar, p = g.player;
    this.hands.visible = !showcase && !g.over;
    this.ripTime = Math.max(0, this.ripTime - 1 / 60);
    this.hands.position.set(Math.sin(p.walk * 0.85) * 0.02, Math.abs(Math.sin(p.walk * 0.85)) * 0.02, 0);
    this.pivot.visible = b.state === 'held';
    const [left, right] = this.gloves as [THREE.Mesh, THREE.Mesh];
    left.position.set(-0.42, -0.4, -0.7);
    if (b.state !== 'held') { right.position.set(0.42, b.state === 'thrown' ? -0.2 : -0.4, -0.7); return; }
    this.held.setLook(barLength(p.hp), p.hp, b.charged);
    // `side` is the swing in progress, or the last one, so the bat rests where it stopped.
    const s = b.side;
    let t = 1;
    if (b.swing >= 0) { const k = clamp(b.swing / swingTime(p.hp), 0, 1); t = k < 0.15 ? -k * 0.8 : 1 - Math.pow(1 - (k - 0.15) / 0.85, 3); }
    const swinging = b.swing >= 0 ? Math.sin(clamp(t, 0, 1) * Math.PI) : 0;
    const across = lerp(-1, 1, t) * s;
    this.pivot.position.set(across * 0.42, -0.4 + swinging * 0.16, -0.68);
    this.pivot.rotation.set(0, -across * 0.95, 0);
    this.held.group.rotation.set(-0.35 - swinging * 1.05, 0, -across * 0.32);
    if (this.ripTime > 0) { const r = this.ripTime / 0.35; this.pivot.position.y -= r * 0.25; this.held.group.rotation.x += Math.sin(clock * 60) * 0.2 * r; }
    right.position.copy(this.pivot.position); right.position.y += 0.02;
  }

  private drawBits(): void {
    const dt = 1 / 60;
    this.bitData.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.vy -= 22 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; }
      this.helper.position.set(b.x, b.y, b.z); this.helper.rotation.set(b.life * 9, b.life * 7, 0);
      this.helper.scale.setScalar(b.life > 0 ? b.size * Math.min(1, b.life * 4) : 0);
      this.helper.updateMatrix(); this.bits.setMatrixAt(i, this.helper.matrix);
    });
    this.bits.instanceMatrix.needsUpdate = true;
  }
}
