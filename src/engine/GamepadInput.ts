import type { GameAction } from './InputSource';

const DEADZONE = 0.45;

type EdgeKey = 'up' | 'down' | 'a' | 'b' | 'start' | 'select';
const EDGE_CODES: Record<EdgeKey, string> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  a: 'Enter',
  b: 'Escape',
  start: 'Escape',
  select: 'KeyO',
};

function pressed(pad: Gamepad, index: number): boolean {
  const b = pad.buttons[index];
  return !!b && (b.pressed || b.value > 0.5);
}

export class GamepadInput {
  public readonly held: Record<GameAction, boolean> = {
    left: false,
    right: false,
    jump: false,
    up: false,
    down: false,
  };

  private prevEdges: Record<EdgeKey, boolean> = {
    up: false,
    down: false,
    a: false,
    b: false,
    start: false,
    select: false,
  };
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
    const now: Record<EdgeKey, boolean> = {
      up: false,
      down: false,
      a: false,
      b: false,
      start: false,
      select: false,
    };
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

    for (const key of Object.keys(now) as EdgeKey[]) {
      if (now[key] && !this.prevEdges[key]) this.edges.push(EDGE_CODES[key]);
    }
    this.prevEdges = now;
  }

  /** Returns KeyboardEvent.code-like strings for buttons pressed since the last call. */
  public consumeMenuEdges(): string[] {
    const out = this.edges;
    this.edges = [];
    return out;
  }
}
