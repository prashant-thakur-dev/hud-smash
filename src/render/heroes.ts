import * as THREE from 'three';
import type { Hero, HeroId } from '../data/heroes.ts';

const mat = (color: number) => new THREE.MeshLambertMaterial({ color });
const ink = mat(0x14102b), white = mat(0xffffff), wood = mat(0x9a5f34), darkWood = mat(0x6e4023), steel = mat(0xc9d3e6), dark = mat(0x3d3560), gold = mat(0xffc23d);

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const rod = (top: number, bottom: number, h: number) => new THREE.CylinderGeometry(top, bottom, h, 8);

export interface Weapon { group: THREE.Group; setLook: (length: number, health: number, glow: boolean) => void }

/** A real weapon, about 3.4 long, growing along +y from the grip. The glowing band shows health. */
export function weaponModel(hero: Hero): Weapon {
  const group = new THREE.Group(), g = new THREE.Group(), tint = mat(hero.color);
  group.add(g);
  const make: Record<HeroId, () => void> = {
    pix() {
      part(g, rod(0.2, 0.1, 3.2), wood, 0, 1.6); part(g, rod(0.21, 0.21, 0.3), darkWood, 0, 3.15);
      const knot = part(g, rod(0.05, 0.08, 0.5), darkWood, 0.24, 2.2); knot.rotation.z = -0.9;
      part(g, rod(0.13, 0.13, 0.6), tint, 0, 0.3);
    },
    lagg() {
      part(g, rod(0.07, 0.07, 1.1), dark, 0, 0.5);
      for (const s of [-1, 1]) { const b = part(g, box(0.16, 2.3, 0.05), s < 0 ? steel : tint, s * 0.16, 2.15); b.rotation.z = s * -0.05; }
      part(g, box(0.7, 0.12, 0.16), dark, 0, 1);
    },
    buffer() {
      part(g, rod(0.1, 0.1, 2.9), darkWood, 0, 1.45);
      part(g, box(1.5, 0.85, 0.85), steel, 0, 2.9); part(g, box(0.3, 0.95, 0.95), tint, 0.65, 2.9); part(g, box(0.3, 0.95, 0.95), tint, -0.65, 2.9);
    },
    bit() {
      part(g, rod(0.1, 0.07, 2.8), dark, 0, 1.4);
      // The number seven, ready for use.
      part(g, box(0.85, 0.24, 0.2), tint, -0.2, 3.1); const leg = part(g, box(0.24, 1, 0.2), tint, 0.02, 2.65); leg.rotation.z = -0.3;
    },
    cache() {
      part(g, rod(0.08, 0.08, 0.7), dark, 0, 0.35); part(g, box(0.8, 0.16, 0.2), gold, 0, 0.75);
      part(g, box(0.26, 2.4, 0.07), steel, 0, 2.05);
      for (const y of [2.4, 2.75, 3.1]) part(g, box(0.28, 0.16, 0.08), gold, 0.24, y);
    },
    wifi() {
      part(g, rod(0.09, 0.09, 2.7), dark, 0, 1.35); part(g, box(0.85, 0.35, 0.4), white, 0, 2.75);
      for (const s of [-1, 0, 1]) { const a = part(g, rod(0.045, 0.045, 0.8), tint, s * 0.32, 3.25); a.rotation.z = s * -0.25; }
    },
  };
  make[hero.id]();
  const band = new THREE.MeshBasicMaterial({ color: 0x4be08a });
  part(g, rod(0.17, 0.17, 0.34), band, 0, hero.id === 'cache' || hero.id === 'lagg' ? 0.9 : 1.3);
  const aura = new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.35, depthWrite: false });
  const glowMesh = part(g, rod(0.42, 0.3, 3.3), aura, 0, 1.75);
  return {
    group,
    setLook(length, health, glow) {
      g.scale.setScalar(length / 3.4);
      band.color.setHex(health <= 30 ? 0xff4d6d : health <= 60 ? 0xffc23d : 0x4be08a);
      glowMesh.visible = glow;
    },
  };
}

export interface HeroModel {
  group: THREE.Group; body: THREE.Group; weapon: Weapon; pivot: THREE.Group;
  hands: [THREE.Mesh, THREE.Mesh]; feet: [THREE.Mesh, THREE.Mesh];
}

/** Faces -z, with its feet at y = 0. */
export function heroModel(hero: Hero): HeroModel {
  const group = new THREE.Group(), body = new THREE.Group(), pivot = new THREE.Group(), tint = mat(hero.color);
  group.add(body);
  const wide = hero.id === 'buffer' ? 1.3 : hero.id === 'lagg' ? 0.85 : 1;
  const w = 0.8 * wide, h = hero.id === 'bit' ? 0.72 : 0.86;
  part(body, box(w, h, 0.66 * wide), tint, 0, 0.3 + h / 2);
  const y = 0.3 + h * 0.62, front = -0.34 * wide;
  for (const s of [-1, 1]) {
    part(body, box(0.2, 0.25, 0.04), white, s * 0.19 * wide, y, front); part(body, box(0.1, 0.14, 0.04), ink, s * 0.17 * wide, y - 0.02, front - 0.02);
  }
  part(body, box(0.24, 0.06, 0.04), ink, 0, y - 0.25, front);
  const top = 0.3 + h, back = 0.34 * wide;
  const extras: Record<HeroId, () => void> = {
    pix() { part(body, box(w + 0.06, 0.13, 0.72), mat(0xff4d6d), 0, top - 0.1); for (const s of [-1, 1]) { const t = part(body, box(0.1, 0.4, 0.05), mat(0xff4d6d), s * 0.1, top - 0.3, back + 0.05); t.rotation.z = s * 0.3; } },
    lagg() { for (const i of [0, 1, 2]) { const f = part(body, box(0.1, 0.34 - i * 0.05, 0.22), white, 0, top + 0.12, -0.18 + i * 0.22); f.rotation.x = 0.6; } part(body, box(w + 0.05, 0.1, 0.5), dark, 0.08, 0.6, 0.06); },
    buffer() { part(body, box(w * 0.8, 0.22, 0.7), dark, 0, top + 0.1); for (const s of [-1, 1]) part(body, box(0.3, 0.3, 0.55), dark, s * (w / 2 + 0.1), top - 0.2); },
    bit() { part(body, rod(0.62, 0.62, 0.07), dark, 0, top + 0.03); part(body, rod(0.28, 0.36, 0.34), dark, 0, top + 0.22); part(body, rod(0.37, 0.37, 0.08), gold, 0, top + 0.1); },
    cache() { for (const s of [-1, 1]) part(body, box(0.26, 0.26, 0.2), white, s * 0.28, top + 0.1); part(body, box(0.55, 0.5, 0.2), dark, 0, 0.75, back + 0.1); part(body, box(0.2, 0.2, 0.05), gold, 0, 0.75, back + 0.22); },
    wifi() { for (const s of [-1, 1]) { const a = part(body, rod(0.035, 0.035, 0.6), dark, s * 0.25, top + 0.28); a.rotation.z = s * -0.3; part(body, new THREE.SphereGeometry(0.09, 8, 6), white, s * 0.34, top + 0.58); } },
  };
  extras[hero.id]();
  const glove = box(0.24, 0.24, 0.24), shoe = box(0.3, 0.2, 0.42);
  const hands: [THREE.Mesh, THREE.Mesh] = [part(body, glove, white, -w / 2 - 0.18, 0.62), part(body, glove, white, w / 2 + 0.18, 0.62)];
  const feet: [THREE.Mesh, THREE.Mesh] = [part(group, shoe, ink, -0.22 * wide, 0.1), part(group, shoe, ink, 0.22 * wide, 0.1)];
  const weapon = weaponModel(hero);
  pivot.add(weapon.group); body.add(pivot);
  return { group, body, weapon, pivot, hands, feet };
}
