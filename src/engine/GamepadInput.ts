import type { GameAction } from './InputSource';

const DEADZONE = 0.45;
/** Held D-pad / stick directions repeat menu navigation after this delay, at this interval (ms). */
const REPEAT_DELAY = 380;
const REPEAT_INTERVAL = 110;

type EdgeKey = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start' | 'select';
/**
 * Menu edge codes (KeyboardEvent.code-like). B is also a jump button, so it emits its own 'GamepadB'
 * code (main treats it as Back only in menus); only Start emits 'Escape' (pause).
 */
const EDGE_CODES: Record<EdgeKey, string> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
  a: 'Enter',
  b: 'GamepadB',
  start: 'Escape',
  select: 'KeyO',
};
const REPEATABLE: readonly EdgeKey[] = ['up', 'down', 'left', 'right'];

/**
 * Optional menu-edge interceptor (e.g. the Settings dialog while it is open). Edges for which it returns
 * true are consumed here and never reach the caller of consumeMenuEdges().
 */
export type GamepadMenuInterceptor = (code: string) => boolean;
let menuInterceptor: GamepadMenuInterceptor | null = null;
export function setGamepadMenuInterceptor(fn: GamepadMenuInterceptor | null): void {
  menuInterceptor = fn;
}

function pressed(pad: Gamepad, index: number): boolean {
  const b = pad.buttons[index];
  return !!b && (b.pressed || b.value > 0.5);
}

function emptyEdges(): Record<EdgeKey, boolean> {
  return { up: false, down: false, left: false, right: false, a: false, b: false, start: false, select: false };
}

export class GamepadInput {
  public readonly held: Record<GameAction, boolean> = {
    left: false,
    right: false,
    jump: false,
    up: false,
    down: false,
  };

  private prevEdges: Record<EdgeKey, boolean> = emptyEdges();
  private nextRepeat: Partial<Record<EdgeKey, number>> = {};
  private edges: string[] = [];
  private anyConnected = false;

  public get connected(): boolean {
    return this.anyConnected;
  }

  public poll(): void {
    let pads: (Gamepad | null)[] = [];
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
        pads = Array.from(navigator.getGamepads() ?? []);
      }
    } catch {
      pads = [];
    }

    let left = false;
    let right = false;
    let up = false;
    let down = false;
    let jump = false;
    const now = emptyEdges();
    let found = false;

    for (const pad of pads) {
      if (!pad || !pad.connected) continue;
      found = true;
      const ax = pad.axes[0] ?? 0;
      const ay = pad.axes[1] ?? 0;
      const padLeft = ax < -DEADZONE || pressed(pad, 14);
      const padRight = ax > DEADZONE || pressed(pad, 15);
      const dUp = pressed(pad, 12);
      const dDown = pressed(pad, 13);
      left ||= padLeft;
      right ||= padRight;
      up ||= dUp;
      down ||= dDown;
      const a = pressed(pad, 0);
      const b = pressed(pad, 1);
      jump ||= a || b;
      now.up ||= dUp || ay < -DEADZONE;
      now.down ||= dDown || ay > DEADZONE;
      now.left ||= padLeft;
      now.right ||= padRight;
      now.a ||= a;
      now.b ||= b;
      now.start ||= pressed(pad, 9);
      now.select ||= pressed(pad, 8);
    }

    this.anyConnected = found;
    this.held.left = left;
    this.held.right = right;
    this.held.up = up;
    this.held.down = down;
    this.held.jump = jump;

    const t = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const key of Object.keys(now) as EdgeKey[]) {
      if (now[key] && !this.prevEdges[key]) {
        this.edges.push(EDGE_CODES[key]);
        if (REPEATABLE.includes(key)) this.nextRepeat[key] = t + REPEAT_DELAY;
      } else if (now[key] && REPEATABLE.includes(key)) {
        const due = this.nextRepeat[key];
        if (due !== undefined && t >= due) {
          this.edges.push(EDGE_CODES[key]);
          this.nextRepeat[key] = t + REPEAT_INTERVAL;
        }
      } else if (!now[key]) {
        delete this.nextRepeat[key];
      }
    }
    this.prevEdges = now;
    // Never let a backlog build up if nobody consumes the edges for a while
    if (this.edges.length > 16) this.edges.splice(0, this.edges.length - 16);
  }

  /** Returns KeyboardEvent.code-like strings for buttons pressed since the last call. */
  public consumeMenuEdges(): string[] {
    const out = this.edges;
    this.edges = [];
    const intercept = menuInterceptor;
    if (!intercept) return out;
    return out.filter((code) => {
      try {
        return !intercept(code);
      } catch (err) {
        console.error('gamepad menu interceptor failed', err);
        return true;
      }
    });
  }
}
