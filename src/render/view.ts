import * as THREE from 'three';
import { clamp, lerp, lookDir } from '../core/math.ts';
import { ARENA_HALF, SWEEPER } from '../data/tuning.ts';
import type { World } from '../data/worlds.ts';
import { HEROES, type Hero } from '../data/heroes.ts';
import type { Game, GameEvent } from '../systems/game.ts';
import { heroModel, weaponModel, type HeroModel, type Weapon } from './heroes.ts';
import * as models from './models.ts';
import { decorTexture, floorTexture, keyTexture } from './textures.ts';

const MAX_BITS = 160;
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; size: number }

/** Draws a Game with Three.js. Never changes the rules' state. */
export class View {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(78, 1, 0.05, 220);
  private level = new THREE.Group();
  private worldId = 0;
  private blockMeshes: THREE.Mesh[] = [];
  private beam: THREE.Mesh | undefined;
  private decor: THREE.Mesh[] = [];
  private enemies = new Map<number, models.Model>();
  private flying = new Map<number, THREE.Mesh>();
  private shocks: THREE.Mesh[] = [];
  private shadows: THREE.InstancedMesh;
  private bits: THREE.InstancedMesh;
  private bitData: Bit[] = [];
  private nextBit = 0;
  private hands = new THREE.Group();
  private held!: Weapon;
  private heroMesh!: HeroModel;
  private heroId = '';
  /** False shows the hero from behind, so you can see enemies at your feet. */
  firstPerson = false;
  private bolts: { mesh: THREE.Mesh; life: number }[] = [];
  private rings: { mesh: THREE.Mesh; life: number; color: THREE.MeshBasicMaterial }[] = [];
  private pivot = new THREE.Group();
  private gloves: THREE.Mesh[] = [];
  private loose!: Weapon;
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
    this.scene.add(this.level);
    this.buildStars();

    const shadowGeo = new THREE.CircleGeometry(1, 16); shadowGeo.rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(shadowGeo, new THREE.MeshBasicMaterial({ color: 0x14102b, transparent: true, opacity: 0.4, depthWrite: false }), 48);
    this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), MAX_BITS);
    this.shadows.frustumCulled = this.bits.frustumCulled = false;
    for (let i = 0; i < MAX_BITS; i++) { this.bits.setColorAt(i, this.color.set(0xffffff)); this.bitData.push({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, size: 0 }); }
    this.scene.add(this.shadows, this.bits);
    this.buildEffects();

    const glove = new THREE.BoxGeometry(0.1, 0.095, 0.12), yellow = new THREE.MeshLambertMaterial({ color: 0xffe14d });
    for (const s of [-1, 1]) { const g = new THREE.Mesh(glove, yellow); g.position.set(s * 0.42, -0.4, -0.7); this.gloves.push(g); this.hands.add(g); }
    this.setHero(HEROES[0]!);
    this.hands.add(this.pivot); this.camera.add(this.hands);
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  private buildEffects(): void {
    const line = new THREE.BoxGeometry(0.16, 0.16, 1), bright = new THREE.MeshBasicMaterial({ color: 0xe6d6ff });
    for (let i = 0; i < 10; i++) { const mesh = new THREE.Mesh(line, bright); mesh.visible = false; this.bolts.push({ mesh, life: 0 }); this.scene.add(mesh); }
    const hoop = new THREE.TorusGeometry(1, 0.05, 5, 40);
    for (let i = 0; i < 3; i++) {
      const color = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), mesh = new THREE.Mesh(hoop, color);
      mesh.rotation.x = Math.PI / 2; mesh.visible = false; this.rings.push({ mesh, life: 0, color }); this.scene.add(mesh);
    }
  }

  private setHero(hero: Hero): void {
    if (this.heroId === hero.id) return;
    this.heroId = hero.id;
    if (this.held) { this.pivot.remove(this.held.group); this.scene.remove(this.loose.group, this.heroMesh.group); }
    this.held = weaponModel(hero); this.held.group.scale.setScalar(0.27); this.pivot.add(this.held.group);
    this.loose = weaponModel(hero); this.heroMesh = heroModel(hero);
    this.scene.add(this.loose.group, this.heroMesh.group);
    this.gloves.forEach((g) => (g.material as THREE.MeshLambertMaterial).color.setHex(hero.color));
  }

  private buildStars(): void {
    const spots: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = Math.random() * 6.28, up = Math.random() * 1.7 - 0.6;
      spots.push(Math.cos(a) * Math.cos(up) * 140, Math.sin(up) * 140, Math.sin(a) * Math.cos(up) * 140);
    }
    const stars = new THREE.BufferGeometry(); stars.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
    this.scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xfff0ff, size: 3, sizeAttenuation: false, fog: false })));
  }

  /** Swaps the whole level. Old textures are freed so switching worlds never piles up memory. */
  private setWorld(w: World): void {
    if (this.worldId === w.id) return;
    this.worldId = w.id;
    this.level.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) { m.map?.dispose(); m.dispose(); }
    });
    this.level.clear(); this.blockMeshes = []; this.decor = [];
    const { look } = w, size = ARENA_HALF * 2, lambert = (color: number) => new THREE.MeshLambertMaterial({ color });
    const add = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x: number, y: number, z: number) => {
      const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); this.level.add(o); return o;
    };
    (this.scene.background as THREE.Color).setHex(look.sky); this.scene.fog!.color.setHex(look.sky);
    const map = floorTexture(look.tileA, look.tileB, look.line);
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(5.25, 5.25); map.anisotropy = 4;
    const side = lambert(look.side);
    add(new THREE.BoxGeometry(size, 3, size), [side, side, new THREE.MeshLambertMaterial({ map }), side, side, side], 0, -1.5, 0);
    // A bright rim shows where the floor ends.
    const rim = new THREE.MeshBasicMaterial({ color: look.rim });
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(size + 0.4, 0.16, 0.3), rim, 0, 0.02, s * ARENA_HALF);
      add(new THREE.BoxGeometry(0.3, 0.16, size + 0.4), rim, s * ARENA_HALF, 0.02, 0);
    }
    const blockSide = lambert(look.block);
    for (const k of w.blocks) {
      const top = new THREE.MeshLambertMaterial({ map: keyTexture(k.label, k.w, k.d, look.top, look.ink) });
      this.blockMeshes.push(add(new THREE.BoxGeometry(k.w, k.h, k.d), [blockSide, blockSide, top, blockSide, blockSide, blockSide], k.x, 0, k.z));
    }
    for (const p of w.pads) add(new THREE.CylinderGeometry(p.r, p.r * 1.1, 0.16, 20), new THREE.MeshBasicMaterial({ color: look.pad }), p.x, 0.08, p.z);
    const edge = lambert(look.block);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.2, d = 48 + (i % 3) * 14, front = new THREE.MeshLambertMaterial({ map: decorTexture(w.id, i) });
      const m = add(new THREE.BoxGeometry(12, 8.2, 0.5), [edge, edge, edge, edge, front, edge], Math.cos(a) * d, ((i * 37) % 30) - 5, Math.sin(a) * d);
      m.lookAt(0, 4, 0); this.decor.push(m);
    }
    this.beam = undefined;
    if (w.sweeper) this.beam = add(new THREE.BoxGeometry(SWEEPER.length * 2, 0.5, 0.45), new THREE.MeshBasicMaterial({ color: 0xff5cf0 }), 0, 0.35, 0);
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
      if (e.name === 'super') this.hoop(this.lastFeet, 7, e.color ?? 0xffffff);
      if (!e.at) continue;
      if (e.name === 'blast') this.hoop(e.at, 13, e.color ?? 0xffffff);
      if (e.name === 'bolt' && e.to) {
        const b = this.bolts.reduce((x, y) => (y.life < x.life ? y : x));
        b.life = 0.14; b.mesh.visible = true;
        b.mesh.position.set((e.at.x + e.to.x) / 2, (e.at.y + e.to.y) / 2, (e.at.z + e.to.z) / 2);
        b.mesh.lookAt(e.to.x, e.to.y, e.to.z);
        b.mesh.scale.z = Math.hypot(e.at.x - e.to.x, e.at.y - e.to.y, e.at.z - e.to.z);
        continue;
      }
      const big = e.name === 'win' || (e.name === 'kill' && e.color === 0x4be08a);
      const n = big ? 70 : e.name === 'kill' || e.name === 'recycled' ? 16 : e.name === 'stomp' ? 26 : e.name === 'blast' ? 50 : 6;
      this.burst(e.at.x, e.name === 'recycled' ? 0 : e.at.y, e.at.z, n, e.color ?? 0xffffff, big ? 18 : 9);
    }
  }

  private lastFeet = { x: 0, y: 0, z: 0 };
  private hoop(at: { x: number; y: number; z: number }, size: number, color: number): void {
    const r = this.rings.reduce((x, y) => (y.life < x.life ? y : x));
    r.life = 0.45; r.mesh.visible = true; r.mesh.userData.size = size; r.color.color.setHex(color); r.mesh.position.set(at.x, at.y + 0.5, at.z);
  }

  /** Behind the right shoulder, moving closer when a key is in the way. */
  private chase(g: Game): void {
    const p = g.player, eye = g.eye(), d = lookDir(p.yaw, p.pitch), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const at = { x: eye.x, y: eye.y, z: eye.z };
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      const next = { x: eye.x + (rx * 0.9 - d.x * 6.2) * t, y: eye.y + (1.5 - d.y * 6.2) * t, z: eye.z + (rz * 0.9 - d.z * 6.2) * t };
      if (g.arena.onFloor(next.x, next.z)) next.y = Math.max(next.y, 0.5);
      if (g.arena.solid(next)) break;
      Object.assign(at, next);
    }
    this.camera.position.set(at.x, at.y, at.z);
    // Aim at the same point as the weapon, so the crosshair is honest.
    this.camera.lookAt(eye.x + d.x * 14, eye.y + d.y * 14, eye.z + d.z * 14);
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
    this.setHero(g.hero); this.setWorld(g.world); this.lastFeet = { x: p.x, y: p.y, z: p.z };
    if (showcase) {
      cam.position.set(1 + Math.sin(clock * 0.4) * 0.5, 1.5, 0); cam.lookAt(1, 0.45, 5);
    } else {
      const s = g.shake * g.shake * 0.12, bob = p.grounded ? Math.sin(p.walk * 1.7) * 0.05 : 0, eye = g.eye();
      if (this.firstPerson) { cam.position.set(eye.x, eye.y + bob, eye.z); cam.rotation.set(p.pitch, p.yaw, 0); }
      else this.chase(g);
      cam.rotation.x += (Math.random() - 0.5) * s; cam.rotation.y += (Math.random() - 0.5) * s; cam.rotation.z += (Math.random() - 0.5) * s;
    }
    const fov = showcase ? 50 : p.dash > 0 ? 86 : this.firstPerson ? 78 : 70;
    if (Math.abs(cam.fov - fov) > 0.1) { cam.fov = lerp(cam.fov, fov, 0.25); cam.updateProjectionMatrix(); }
    if (this.beam) { this.beam.visible = g.wave > 0 && g.arena.sink === 0; this.beam.rotation.y = -g.sweep; }
    g.world.blocks.forEach((k, i) => { const h = g.arena.height(k); this.blockMeshes[i]!.position.set(k.x, h - k.h / 2 + 0.01, k.z); });
    this.decor.forEach((m, i) => { m.position.y += Math.sin(clock * 0.6 + i) * 0.006; });
    this.drawEnemies(g, clock);
    this.drawFlying(g, clock);
    this.drawHands(g, clock, showcase);
    this.drawHero(g, clock, showcase);
    for (const b of this.bolts) if (b.life > 0 && (b.life -= 1 / 60) <= 0) b.mesh.visible = false;
    for (const r of this.rings) if (r.life > 0) {
      r.life -= 1 / 60; r.mesh.visible = r.life > 0;
      const t = 1 - r.life / 0.45; r.mesh.scale.setScalar(1 + r.mesh.userData.size * t); r.color.opacity = 1 - t;
    }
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
    const p = g.player, below = g.arena.ground(p.x, p.y, p.z);
    if (n < 48 && Number.isFinite(below)) {
      const s = 0.65 * clamp(1.2 - (p.y - below) * 0.06, 0.4, 1.2);
      this.helper.position.set(p.x, below + 0.05, p.z); this.helper.rotation.set(0, 0, 0); this.helper.scale.set(s, 1, s);
      this.helper.updateMatrix(); this.shadows.setMatrixAt(n++, this.helper.matrix);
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
    for (const b of g.bombs) place(b.id, models.bombModel, b).rotation.set(0, clock * 9, clock * 7);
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
    const b = g.bar, len = g.reach;
    this.loose.group.visible = b.state === 'thrown';
    if (b.state === 'thrown') {
      this.loose.setLook(len, g.health, b.charged);
      const a = b.age * 26, half = len / 2;
      // Spin flat around the middle of the bar.
      this.loose.group.rotation.set(Math.PI / 2, 0, a);
      this.loose.group.position.set(b.x + Math.sin(a) * half, b.y, b.z - Math.cos(a) * half);
    }
  }

  private drawHands(g: Game, clock: number, showcase: boolean): void {
    const b = g.bar, p = g.player;
    this.hands.visible = this.firstPerson && !showcase && !g.over;
    this.ripTime = Math.max(0, this.ripTime - 1 / 60);
    this.hands.position.set(Math.sin(p.walk * 0.85) * 0.02, Math.abs(Math.sin(p.walk * 0.85)) * 0.02, 0);
    this.pivot.visible = b.state === 'held';
    const [left, right] = this.gloves as [THREE.Mesh, THREE.Mesh];
    left.position.set(-0.42, -0.4, -0.7);
    if (b.state !== 'held') { right.position.set(0.42, b.state === 'thrown' ? -0.2 : -0.4, -0.7); return; }
    this.held.setLook(g.reach, g.health, b.charged);
    const { across, swinging } = this.swingPose(g);
    this.pivot.position.set(across * 0.42, -0.4 + swinging * 0.16, -0.68);
    this.pivot.rotation.set(0, -across * 0.95, 0);
    this.held.group.rotation.set(-0.35 - swinging * 1.05, 0, -across * 0.32);
    if (this.ripTime > 0) { const r = this.ripTime / 0.35; this.pivot.position.y -= r * 0.25; this.held.group.rotation.x += Math.sin(clock * 60) * 0.2 * r; }
    right.position.copy(this.pivot.position); right.position.y += 0.02;
  }

  /** Where the weapon is: `across` runs from -1 (right) to 1 (left), `swinging` peaks mid-swing. */
  private swingPose(g: Game): { across: number; swinging: number } {
    const b = g.bar;
    // `side` is the current swing or the last one, so the weapon rests where it stopped.
    let t = 1;
    if (b.swing >= 0) { const k = clamp(b.swing / g.swingLength, 0, 1); t = k < 0.15 ? -k * 0.8 : 1 - Math.pow(1 - (k - 0.15) / 0.85, 3); }
    return { across: lerp(-1, 1, t) * b.side, swinging: b.swing >= 0 ? Math.sin(clamp(t, 0, 1) * Math.PI) : 0 };
  }

  private drawHero(g: Game, clock: number, showcase: boolean): void {
    const p = g.player, b = g.bar, m = this.heroMesh, [left, right] = m.hands;
    m.group.visible = showcase || (!this.firstPerson && !g.over && !(p.safe > 0 && g.superLeft <= 0 && p.dash <= 0 && g.time > 1.2 && Math.sin(clock * 40) > 0.3));
    m.group.position.set(p.x, p.y, p.z);
    m.group.rotation.y = p.yaw;
    const spin = g.superLeft > 0 && g.hero.id === 'pix';
    m.body.rotation.y = spin ? clock * 22 : 0;
    const run = p.grounded ? Math.min(1, Math.hypot(p.vx, p.vz) / 6) : 0, step = p.walk * 1.7;
    m.body.position.y = showcase ? Math.sin(clock * 3) * 0.04 : Math.abs(Math.sin(step)) * 0.12 * run;
    m.body.rotation.x = showcase ? 0 : p.dash > 0 ? -0.5 : -0.12 * run;
    m.feet.forEach((f, i) => { f.position.z = Math.sin(step + i * Math.PI) * 0.32 * run; f.position.y = 0.1 + Math.max(0, Math.cos(step + i * Math.PI)) * 0.15 * run + (p.grounded ? 0 : 0.1); });
    const armed = showcase || b.state === 'held', x = g.hero.id === 'buffer' ? 0.75 : 0.6;
    m.pivot.visible = armed;
    left.position.set(-x, 0.62 + Math.sin(step) * 0.08 * run, -0.05); right.position.set(x, b.state === 'thrown' ? 1.1 : 0.62, b.state === 'thrown' ? -0.4 : -0.05);
    if (!armed) return;
    m.weapon.setLook(showcase ? 1.7 : spin ? 5.5 : g.reach * 0.8, showcase ? 100 : g.health, b.charged || spin);
    if (showcase) { m.pivot.position.set(x + 0.05, 0.62, -0.15); m.pivot.rotation.set(0, 0, 0); m.weapon.group.rotation.set(-0.1, 0, -0.15); return; }
    const { across, swinging } = this.swingPose(g);
    m.pivot.position.set(across * x, 0.7 + swinging * 0.15, -0.15 - swinging * 0.5);
    m.pivot.rotation.set(0, -across * 1.2, 0);
    m.weapon.group.rotation.set(spin ? -1.5 : -0.25 - swinging * 1.2, 0, -across * 0.35);
    (across > 0 ? right : left).position.copy(m.pivot.position);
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
