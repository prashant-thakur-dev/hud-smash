import type { Vec } from './math.ts';
import { VIEW } from '../data/tuning.ts';

/** What the player wants this step. The game never sees raw keys, so tests can play too. */
export interface Intent {
  move: Vec;
  pointer: Vec | null;
  aim: Vec | null;
  attack: boolean;
  throwIt: boolean;
  grab: boolean;
  dash: boolean;
}

export const idle = (): Intent => ({
  move: { x: 0, y: 0 }, pointer: null, aim: null,
  attack: false, throwIt: false, grab: false, dash: false,
});

const USED = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);

export class Input {
  private held = new Set<string>();
  private pressed = new Set<string>();
  private pointer: Vec = { x: VIEW.w / 2, y: VIEW.h / 2 };
  private mouseMode = true;

  constructor(canvas: HTMLCanvasElement) {
    addEventListener('keydown', (e) => {
      if (USED.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    const track = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      this.pointer = {
        x: ((e.clientX - r.left) / r.width) * VIEW.w,
        y: ((e.clientY - r.top) / r.height) * VIEW.h,
      };
      this.mouseMode = true;
    };
    addEventListener('pointermove', track);
    // Mouse events, because pointerdown does not fire for a second button while one is held.
    addEventListener('mousedown', (e) => {
      this.mouseMode = true;
      this.held.add('Mouse' + e.button);
      this.pressed.add('Mouse' + e.button);
    });
    addEventListener('mouseup', (e) => this.held.delete('Mouse' + e.button));
    addEventListener('contextmenu', (e) => e.preventDefault());
  }

  hit(...codes: string[]): boolean { return codes.some((c) => this.pressed.has(c)); }
  endStep(): void { this.pressed.clear(); }

  intent(): Intent {
    const on = (c: string) => (this.held.has(c) || this.pressed.has(c) ? 1 : 0);
    const ax = on('ArrowRight') - on('ArrowLeft');
    const ay = on('ArrowDown') - on('ArrowUp');
    const arrows = ax !== 0 || ay !== 0;
    if (arrows) this.mouseMode = false;
    return {
      move: { x: on('KeyD') - on('KeyA'), y: on('KeyS') - on('KeyW') },
      pointer: this.mouseMode ? { ...this.pointer } : null,
      aim: arrows ? { x: ax, y: ay } : null,
      attack: arrows || on('Mouse0') === 1,
      throwIt: this.hit('Mouse2', 'KeyQ'),
      grab: this.hit('KeyE'),
      dash: this.hit('Space', 'ShiftLeft', 'ShiftRight'),
    };
  }
}
