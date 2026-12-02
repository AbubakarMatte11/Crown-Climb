export type GameAction = 'left' | 'right' | 'jump' | 'up' | 'down';

export const GAME_ACTIONS: readonly GameAction[] = ['left', 'right', 'jump', 'up', 'down'];

/** What the simulation reads each tick (live input, replays and ghosts all implement this) */
export interface InputSource {
  isDown(action: GameAction): boolean;
  wasJustPressed(action: GameAction): boolean;
  wasJustReleased(action: GameAction): boolean;
}

/** Packs the resolved per-tick action state into 5 bits (replay format) */
export function packActions(isDown: (a: GameAction) => boolean): number {
  let mask = 0;
  GAME_ACTIONS.forEach((a, i) => {
    if (isDown(a)) mask |= 1 << i;
  });
  return mask;
}

/** Input source fed by recorded per-tick masks */
export class MaskInput implements InputSource {
  private current = 0;
  private previous = 0;

  public push(mask: number): void {
    this.previous = this.current;
    this.current = mask;
  }

  public reset(): void {
    this.current = 0;
    this.previous = 0;
  }

  public isDown(action: GameAction): boolean {
    return (this.current & (1 << GAME_ACTIONS.indexOf(action))) !== 0;
  }

  public wasJustPressed(action: GameAction): boolean {
    const bit = 1 << GAME_ACTIONS.indexOf(action);
    return (this.current & bit) !== 0 && (this.previous & bit) === 0;
  }

  public wasJustReleased(action: GameAction): boolean {
    const bit = 1 << GAME_ACTIONS.indexOf(action);
    return (this.current & bit) === 0 && (this.previous & bit) !== 0;
  }
}
