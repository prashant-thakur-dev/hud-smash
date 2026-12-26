import * as THREE from 'three';
import type { Enemy } from '../entities/enemy.ts';
import * as tex from './textures.ts';

const mat = (o: THREE.MeshLambertMaterialParameters) => new THREE.MeshLambertMaterial(o);
const ink = mat({ color: 0x14102b });
const red = mat({ color: 0xff4d6d }), white = mat({ color: 0xffffff }), pale = mat({ color: 0xd9d2f7 });
const purple = mat({ color: 0xc77dff }), pink = new THREE.MeshBasicMaterial({ color: 0xff5cf0 });
const badgeFaces = [1, 1, 2, 3].map((n) => mat({ map: tex.badgeTexture(n) }));
const popupFaces = [0, 1, 2, 3].map((i) => ({
  calm: mat({ map: tex.popupTexture(i, 'calm') }), angry: mat({ map: tex.popupTexture(i, 'angry') }), tired: mat({ map: tex.popupTexture(i, 'tired') }),
}));
const startFace = { calm: mat({ map: tex.startTexture(false) }), angry: mat({ map: tex.startTexture(true) }) };
const startSide = { calm: mat({ color: 0x229a55 }), angry: mat({ color: 0xc93a22 }) };

const ball = new THREE.SphereGeometry(0.65, 14, 10);
const disc = new THREE.CircleGeometry(0.5, 18);
const foot = new THREE.BoxGeometry(0.24, 0.2, 0.36);
const slab = new THREE.BoxGeometry(2.5, 1.85, 0.42);
const ring = new THREE.TorusGeometry(0.72, 0.17, 6, 18);
const dot = new THREE.SphereGeometry(0.17, 8, 6);
const eye = new THREE.SphereGeometry(0.36, 12, 8);
const bossBox = new THREE.BoxGeometry(6.4, 3.3, 2.8);

/** Geometry and materials are shared, so removing a model needs no clean-up. */
export interface Model { group: THREE.Group; body: THREE.Group; face?: THREE.Mesh; feet: THREE.Mesh[] }

export function enemyModel(e: Enemy): Model {
  const group = new THREE.Group(), body = new THREE.Group(), feet: THREE.Mesh[] = [];
  group.add(body);
  const add = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m); o.position.set(x, y, z); body.add(o); return o;
  };
  const addFeet = (gap: number, y: number, s = 1) => {
    for (const side of [-1, 1]) { const f = add(foot, ink, side * gap, y, 0.05); f.scale.setScalar(s); feet.push(f); }
  };
  let face: THREE.Mesh;
  if (e.kind === 'badge') {
    add(ball, red);
    face = add(disc, badgeFaces[3]!, 0, 0.02, 0.63); addFeet(0.28, -0.58);
  } else if (e.kind === 'popup') {
    face = add(slab, [pale, pale, pale, pale, popupFaces[0]!.calm, pale], 0, 0.15); addFeet(0.6, -1, 1.5);
  } else if (e.kind === 'spinner') {
    face = add(ring, purple);
    for (let i = 0; i < 4; i++) { const d = new THREE.Mesh(dot, white); d.position.set(Math.cos(i * 1.57) * 0.72, Math.sin(i * 1.57) * 0.72, 0.1); face.add(d); }
    add(eye, white); add(dot, ink, 0, 0, 0.3);
  } else {
    face = add(bossBox, [startSide.calm, startSide.calm, startSide.calm, startSide.calm, startFace.calm, startSide.calm]);
    addFeet(1.7, -2.1, 5);
  }
  return { group, body, face, feet };
}

export function dressEnemy(m: Model, e: Enemy, time: number, frozen: boolean): void {
  m.group.position.set(e.x, e.y + e.r, e.z);
  const angry = e.mode === 'windup' || e.mode === 'charge';
  if (e.mode === 'dying') { m.body.rotation.x -= 0.32; m.body.rotation.z += 0.12; m.body.scale.setScalar(Math.max(0.05, Math.min(1, e.timer * 4))); return; }
  m.group.rotation.y = e.yaw;
  const hop = e.mode === 'walk' && e.grounded && !frozen ? Math.abs(Math.sin(time * 9 + e.variant * 9)) : 0;
  m.body.position.set(angry && e.mode === 'windup' ? Math.sin(time * 70) * 0.1 : 0, e.kind === 'boss' ? 0 : hop * 0.22, 0);
  m.body.rotation.set(e.mode === 'charge' ? 0.35 : e.mode === 'windup' ? -0.25 : e.mode === 'tired' && e.kind === 'popup' ? 0.2 : 0, 0, hop * 0.1);
  const q = e.flash > 0 ? e.flash * 2.4 : 0, crouch = e.kind === 'boss' && e.mode === 'windup' ? 0.2 : 0;
  m.body.scale.set(1 + q + crouch, 1 - q - crouch, 1 + q);
  m.feet.forEach((f, i) => { f.position.z = 0.05 + (hop ? Math.sin(time * 9 + i * Math.PI) * 0.2 : 0); });
  const face = m.face!;
  if (e.kind === 'badge') face.material = badgeFaces[Math.max(1, Math.min(3, e.hp))]!;
  else if (e.kind === 'popup') {
    const set = popupFaces[Math.floor(e.variant * 4) % 4]!;
    (face.material as THREE.Material[])[4] = angry ? set.angry : e.mode === 'tired' ? set.tired : set.calm;
  } else if (e.kind === 'spinner') { if (!frozen) face.rotation.z = time * 5; }
  else {
    const k = e.hp < e.maxHp / 2 ? 'angry' : 'calm', mats = face.material as THREE.Material[];
    for (let i = 0; i < 6; i++) mats[i] = i === 4 ? startFace[k] : startSide[k];
  }
}

// ---- Things that fly ----
const digitGeo = new THREE.PlaneGeometry(0.6, 0.6);
const digitMats = Array.from({ length: 10 }, (_, i) => new THREE.MeshBasicMaterial({ map: tex.digitTexture(i), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
export const digitModel = (n: number) => new THREE.Mesh(digitGeo, digitMats[n]!);

const shotGeo = new THREE.IcosahedronGeometry(0.35, 1), gold = new THREE.MeshBasicMaterial({ color: 0xffe14d });
export const shotModel = () => new THREE.Mesh(shotGeo, pink);
export const goldShot = (m: THREE.Mesh) => { m.material = gold; };

const ringGeo = new THREE.TorusGeometry(1, 0.03, 5, 48), ringMat = new THREE.MeshBasicMaterial({ color: 0x7dffb2 });
export function shockModel(): THREE.Mesh { const m = new THREE.Mesh(ringGeo, ringMat); m.rotation.x = Math.PI / 2; return m; }

// ---- The health bar ----
/** Grows along +y from the grip. */
export function barModel(): { group: THREE.Group; setLook: (length: number, hp: number, glow: boolean) => void } {
  const fill = mat({ map: tex.hpTexture(), color: 0x4be08a, emissive: 0x4be08a, emissiveIntensity: 0.25 });
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.rotateZ(Math.PI / 2); geo.translate(0, 0.5, 0);
  const frame = new THREE.Mesh(geo, ink), core = new THREE.Mesh(geo, fill);
  group.add(frame, core);
  return {
    group,
    setLook(length, hp, glow) {
      const w = 0.17 + length * 0.05;
      frame.scale.set(w * 1.22, length, w * 0.6); core.scale.set(w, length * 0.94, w * 0.7); core.position.y = length * 0.03;
      const c = glow ? 0xffe14d : hp <= 30 ? 0xff4d6d : hp <= 60 ? 0xffc23d : 0x4be08a;
      fill.color.setHex(c); fill.emissive.setHex(c); fill.emissiveIntensity = glow ? 0.9 : 0.25;
    },
  };
}
