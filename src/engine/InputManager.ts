export type GameAction = 'left' | 'right' | 'jump' | 'up' | 'down';

const ACTION_BINDINGS: Record<GameAction, readonly string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'ArrowUp', 'KeyW'],
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
};

const PREVENT_DEFAULT_CODES: ReadonlySet<string> = new Set([
  'Space',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

export class InputManager {
  private readonly rawHeldCodes = new Set<string>();
  private readonly touchHeld: Record<GameAction, boolean> = {
    left: false,
    right: false,
    jump: false,
    up: false,
    down: false,
  };

  private current: Record<GameAction, boolean> = {
    left: false,
    right: false,
    jump: false,
    up: false,
    down: false,
  };

  private previous: Record<GameAction, boolean> = {
    left: false,
    right: false,
    jump: false,
    up: false,
    down: false,
  };

  constructor() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  /** Directly driven by TouchControls for zero-latency mobile input */
  public setTouchAction(action: GameAction, pressed: boolean): void {
    this.touchHeld[action] = pressed;
  }

  public clearAllTouch(): void {
    this.touchHeld.left = false;
    this.touchHeld.right = false;
    this.touchHeld.jump = false;
    this.touchHeld.up = false;
    this.touchHeld.down = false;
  }

  /** Call once at the start of every fixed physics tick */
  public update(): void {
    this.previous = { ...this.current };

    this.current = {
      left: this.isAnyCodeHeld(ACTION_BINDINGS.left) || this.touchHeld.left,
      right: this.isAnyCodeHeld(ACTION_BINDINGS.right) || this.touchHeld.right,
      jump: this.isAnyCodeHeld(ACTION_BINDINGS.jump) || this.touchHeld.jump,
      up: this.isAnyCodeHeld(ACTION_BINDINGS.up) || this.touchHeld.up,
      down: this.isAnyCodeHeld(ACTION_BINDINGS.down) || this.touchHeld.down,
    };
  }

  public isDown(action: GameAction): boolean {
    return this.current[action];
  }

  public wasJustPressed(action: GameAction): boolean {
    return this.current[action] && !this.previous[action];
  }

  public wasJustReleased(action: GameAction): boolean {
    return !this.current[action] && this.previous[action];
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
  }

  private isAnyCodeHeld(codes: readonly string[]): boolean {
    return codes.some((code) => this.rawHeldCodes.has(code));
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (PREVENT_DEFAULT_CODES.has(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    this.rawHeldCodes.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.rawHeldCodes.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.rawHeldCodes.clear();
    this.clearAllTouch();
  };

  private readonly handleVisibility = (): void => {
    if (document.hidden) {
      this.rawHeldCodes.clear();
      this.clearAllTouch();
    }
  };
}