/** What the player wants this step. The rules never see raw keys, so tests can play too. */
export interface Intent {
  /** Forward and right, from -1 to 1. */
  forward: number; right: number;
  /** Camera turn in radians. */
  turn: number; tilt: number;
  jump: boolean; dash: boolean;
  swing: boolean; superPower: boolean; throwIt: boolean; shoot: boolean; bomb: boolean; freeze: boolean; heal: boolean;
}

export const idle = (): Intent => ({
  forward: 0, right: 0, turn: 0, tilt: 0, jump: false, dash: false,
  swing: false, superPower: false, throwIt: false, shoot: false, bomb: false, freeze: false, heal: false,
});

const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'Tab']);

export class Input {
  sensitivity = 0.0023;
  private held = new Set<string>();
  private pressed = new Set<string>();
  private mx = 0;
  private my = 0;

  constructor() {
    // Capture phase: browser extensions with their own A/S/D/R shortcuts would otherwise swallow these keys.
    const first = { capture: true };
    addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    }, first);
    addEventListener('keyup', (e) => this.held.delete(e.code), first);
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
    const on = (...c: string[]) => (c.some((k) => this.held.has(k) || this.pressed.has(k)) ? 1 : 0);
    return {
      forward: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), right: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'),
      turn: -this.mx * this.sensitivity,
      tilt: -this.my * this.sensitivity,
      jump: this.hit('Space'), dash: this.hit('ShiftLeft', 'ShiftRight'),
      swing: on('Mouse0') === 1 || on('KeyJ') === 1, throwIt: this.hit('Mouse2', 'KeyK'),
      shoot: on('KeyQ') === 1, freeze: this.hit('KeyE'), bomb: this.hit('KeyG'), heal: this.hit('KeyR', 'KeyT'),
      superPower: this.hit('KeyC', 'KeyX', 'Mouse1'),
    };
  }
}
