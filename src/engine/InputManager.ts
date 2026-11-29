export type GameAction = 'left' | 'right' | 'jump';

const ACTION_BINDINGS: Record<GameAction, readonly string[]> = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'ArrowUp', 'KeyW'],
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

  private current: Record<GameAction, boolean> = {
    left: false,
    right: false,
    jump: false,
  };

  private previous: Record<GameAction, boolean> = {
    left: false,
    right: false,
    jump: false,
  };

  constructor() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  /** Call once at the start of every fixed physics tick */
  public update(): void {
    this.previous = { ...this.current };

    this.current = {
      left: this.isAnyCodeHeld(ACTION_BINDINGS.left),
      right: this.isAnyCodeHeld(ACTION_BINDINGS.right),
      jump: this.isAnyCodeHeld(ACTION_BINDINGS.jump),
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
  }

  private isAnyCodeHeld(codes: readonly string[]): boolean {
    return codes.some((code) => this.rawHeldCodes.has(code));
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement) return;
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
  };
}