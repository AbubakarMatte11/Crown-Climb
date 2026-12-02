import { GAME_ACTIONS, type GameAction, type InputSource } from './InputSource';

export type { GameAction } from './InputSource';

const DEFAULT_BINDINGS: Record<GameAction, readonly string[]> = {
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

function emptyState(): Record<GameAction, boolean> {
  return { left: false, right: false, jump: false, up: false, down: false };
}

/**
 * Resolves keyboard + touch + gamepad into one per-tick action state.
 * - Very short taps (down+up between two ticks) are latched so they still register for one tick.
 * - `blockUntilReleased` hides an action until it is physically released (used after menus).
 * - Optional toggle-to-charge assist turns jump presses into an on/off switch.
 * The resolved state is exactly what replays record.
 */
export class InputManager implements InputSource {
  private readonly rawHeldCodes = new Set<string>();
  private readonly pressedSinceTick = new Set<string>();
  private readonly touchHeld = emptyState();
  private readonly touchLatched = emptyState();
  private readonly touchReleaseQueue = new Set<GameAction>();
  private gamepadHeld = emptyState();
  private readonly blocked = new Set<GameAction>();
  private bindings: Record<GameAction, readonly string[]> = { ...DEFAULT_BINDINGS };

  public toggleCharge = false;
  private toggleState = false;
  private prevRawJump = false;

  private current = emptyState();
  private previous = emptyState();

  constructor() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  public setBindings(b: Partial<Record<GameAction, readonly string[]>>): void {
    const next = { ...DEFAULT_BINDINGS };
    for (const a of GAME_ACTIONS) {
      const codes = b[a];
      if (Array.isArray(codes) && codes.length > 0) next[a] = [...codes];
    }
    // "up" follows jump's non-Space keys so menus/noclip keep working after a rebind
    if (b.jump && !b.up) next.up = next.jump.filter((c) => c !== 'Space');
    this.bindings = next;
  }

  /** Directly driven by TouchControls for zero-latency mobile input */
  public setTouchAction(action: GameAction, pressed: boolean): void {
    this.touchHeld[action] = pressed;
    if (pressed) {
      this.touchLatched[action] = true;
      this.touchReleaseQueue.delete(action);
    }
  }

  /** Keeps the action held through the next tick, then releases it (aim directions) */
  public queueTouchRelease(action: GameAction): void {
    this.touchReleaseQueue.add(action);
  }

  public clearAllTouch(): void {
    for (const a of GAME_ACTIONS) {
      this.touchHeld[a] = false;
      this.touchLatched[a] = false;
    }
    this.touchReleaseQueue.clear();
  }

  public setGamepadHeld(held: Record<GameAction, boolean>): void {
    this.gamepadHeld = { ...held };
  }

  /** Hides an action until every source releases it (prevents menu presses leaking into play) */
  public blockUntilReleased(action: GameAction): void {
    this.blocked.add(action);
  }

  public resetToggle(): void {
    this.toggleState = false;
  }

  /** True while any key/touch/pad currently holds the action (ignores blocking) */
  public isPhysicallyDown(action: GameAction): boolean {
    return (
      this.bindings[action].some((c) => this.rawHeldCodes.has(c)) ||
      this.touchHeld[action] ||
      this.gamepadHeld[action]
    );
  }

  /** Call once at the start of every fixed physics tick */
  public update(): void {
    this.previous = this.current;
    const next = emptyState();
    for (const a of GAME_ACTIONS) {
      const latchedKey = this.bindings[a].some((c) => this.pressedSinceTick.has(c));
      const physical = this.isPhysicallyDown(a);
      let down = physical || latchedKey || this.touchLatched[a];
      if (this.blocked.has(a)) {
        if (!physical && !latchedKey && !this.touchLatched[a]) this.blocked.delete(a);
        down = false;
      }
      next[a] = down;
    }
    if (this.toggleCharge) {
      if (next.jump && !this.prevRawJump) this.toggleState = !this.toggleState;
      this.prevRawJump = next.jump;
      next.jump = this.toggleState;
    } else {
      this.prevRawJump = next.jump;
    }
    this.current = next;
    this.pressedSinceTick.clear();
    for (const a of GAME_ACTIONS) this.touchLatched[a] = false;
    for (const a of this.touchReleaseQueue) this.touchHeld[a] = false;
    this.touchReleaseQueue.clear();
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
    this.pressedSinceTick.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.rawHeldCodes.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.rawHeldCodes.clear();
    this.pressedSinceTick.clear();
    this.clearAllTouch();
  };

  private readonly handleVisibility = (): void => {
    if (document.hidden) {
      this.rawHeldCodes.clear();
      this.pressedSinceTick.clear();
      this.clearAllTouch();
    }
  };
}
