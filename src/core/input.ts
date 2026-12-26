/** What the player wants this step. The rules never see raw keys, so tests can play too. */
export interface Intent {
  /** Forward and right, from -1 to 1. */
  forward: number; right: number;
  /** Camera turn in radians. */
  turn: number; tilt: number;
  jump: boolean; dash: boolean;
  swing: boolean; throwIt: boolean; shoot: boolean; freeze: boolean; heal: boolean;
}

export const idle = (): Intent => ({
  forward: 0, right: 0, turn: 0, tilt: 0, jump: false, dash: false,
  swing: false, throwIt: false, shoot: false, freeze: false, heal: false,
});

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Tab']);
const KEY_TURN = 2.6 / 60;

export class Input {
  sensitivity = 0.0023;
  private held = new Set<string>();
  private pressed = new Set<string>();
  private mx = 0;
  private my = 0;

  constructor() {
    addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
    addEventListener('mousemove', (e) => {
      // Some browsers report rare huge jumps while the mouse is locked.
      if (Math.abs(e.movementX) > 350 || Math.abs(e.movementY) > 350) return;
      this.mx += e.movementX; this.my += e.movementY;
    });
    addEventListener('mousedown', (e) => { this.held.add('Mouse' + e.button); this.pressed.add('Mouse' + e.button); });
    addEventListener('mouseup', (e) => this.held.delete('Mouse' + e.button));
    addEventListener('contextmenu', (e) => e.preventDefault());
  }

  hit(...codes: string[]): boolean { return codes.some((c) => this.pressed.has(c)); }
  endStep(): void { this.pressed.clear(); this.mx = 0; this.my = 0; }
  releaseAll(): void { this.held.clear(); this.endStep(); }

  intent(): Intent {
    const on = (c: string) => (this.held.has(c) || this.pressed.has(c) ? 1 : 0);
    return {
      forward: on('KeyW') - on('KeyS'), right: on('KeyD') - on('KeyA'),
      turn: -this.mx * this.sensitivity + (on('ArrowLeft') - on('ArrowRight')) * KEY_TURN,
      tilt: -this.my * this.sensitivity + (on('ArrowUp') - on('ArrowDown')) * KEY_TURN * 0.7,
      jump: this.hit('Space'), dash: this.hit('ShiftLeft', 'ShiftRight'),
      swing: on('Mouse0') === 1 || on('KeyJ') === 1, throwIt: this.hit('Mouse2', 'KeyK'),
      shoot: on('KeyQ') === 1, freeze: this.hit('KeyE'), heal: this.hit('KeyR'),
    };
  }
}
