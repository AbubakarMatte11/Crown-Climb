import type { GameAction, InputManager } from './InputManager';

export interface TouchUiCallbacks {
  onMenu: () => void;
  onMultiplayer: () => void;
  onDevPanel: () => void;
}

export class TouchControls {
  private readonly root: HTMLElement | null;
  private readonly pointerActions = new Map<number, GameAction>();
  private readonly actionCounts = new Map<GameAction, number>();

  constructor(
    private readonly input: InputManager,
    private readonly callbacks: TouchUiCallbacks
  ) {
    this.root = document.querySelector<HTMLElement>('.touch-controls');
    this.detectTouchCapability();
    if (!this.root) return;

    this.root.addEventListener('pointerdown', this.handlePointerDown);
    document.addEventListener('pointermove', this.handlePointerMove);
    document.addEventListener('pointerup', this.handlePointerEnd);
    document.addEventListener('pointercancel', this.handlePointerEnd);
    this.root.addEventListener('contextmenu', this.preventDefault);
    window.addEventListener('blur', this.releaseAll);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  private detectTouchCapability(): void {
    const isTouch =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;

    if (isTouch) {
      document.body.classList.add('is-touch');
    }

    // Also auto-enable if a touch pointer appears later (e.g., 2-in-1 laptops)
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch') {
          document.body.classList.add('is-touch');
        }
      },
      { passive: true }
    );
  }

  private readonly preventDefault = (e: Event): void => {
    e.preventDefault();
  };

  private readonly handleVisibility = (): void => {
    if (document.hidden) this.releaseAll();
  };

  private getButtonAt(x: number, y: number): HTMLButtonElement | null {
    const el = document.elementFromPoint(x, y);
    const btn = el?.closest<HTMLButtonElement>('.touch-btn') ?? null;
    return btn && this.root?.contains(btn) ? btn : null;
  }

  private getButtonForAction(action: GameAction): HTMLButtonElement | null {
    return (
      this.root?.querySelector<HTMLButtonElement>(
        `[data-action="${action}"]`
      ) ?? null
    );
  }

  private pressAction(action: GameAction): void {
    const count = this.actionCounts.get(action) ?? 0;
    this.actionCounts.set(action, count + 1);
    if (count === 0) {
      this.input.setTouchAction(action, true);
      this.getButtonForAction(action)?.classList.add('is-active');
    }
  }

  private releaseAction(action: GameAction): void {
    const count = this.actionCounts.get(action) ?? 0;
    if (count <= 1) {
      this.actionCounts.delete(action);
      if (count === 1) {
        this.input.setTouchAction(action, false);
        this.getButtonForAction(action)?.classList.remove('is-active');
      }
    } else {
      this.actionCounts.set(action, count - 1);
    }
  }

  private readonly handlePointerDown = (e: PointerEvent): void => {
    const target = e.target as HTMLElement | null;
    const btn = target?.closest<HTMLButtonElement>('.touch-btn');
    if (!btn) return;

    e.preventDefault();
    e.stopPropagation();

    const uiAction = btn.dataset.ui;
    if (uiAction) {
      btn.classList.add('is-active');
      window.setTimeout(() => btn.classList.remove('is-active'), 140);
      if (uiAction === 'menu') this.callbacks.onMenu();
      else if (uiAction === 'mp') this.callbacks.onMultiplayer();
      else if (uiAction === 'dev') this.callbacks.onDevPanel();
      return;
    }

    const action = btn.dataset.action as GameAction | undefined;
    if (!action) return;

    // Release implicit capture so sliding fingers across Left <-> Right works seamlessly
    if (btn.hasPointerCapture?.(e.pointerId)) {
      try {
        btn.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    this.pointerActions.set(e.pointerId, action);
    this.pressAction(action);
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    const prevAction = this.pointerActions.get(e.pointerId);
    if (!prevAction) return;

    const prevBtn = this.getButtonForAction(prevAction);
    if (!prevBtn?.hasAttribute('data-slide')) return;

    const hoveredBtn = this.getButtonAt(e.clientX, e.clientY);
    const nextAction =
      hoveredBtn?.hasAttribute('data-slide')
        ? (hoveredBtn.dataset.action as GameAction | undefined)
        : undefined;

    if (nextAction === prevAction) return;

    this.releaseAction(prevAction);
    if (nextAction) {
      this.pointerActions.set(e.pointerId, nextAction);
      this.pressAction(nextAction);
    } else {
      this.pointerActions.delete(e.pointerId);
    }
  };

  private readonly handlePointerEnd = (e: PointerEvent): void => {
    const prevAction = this.pointerActions.get(e.pointerId);
    if (!prevAction) return;
    this.releaseAction(prevAction);
    this.pointerActions.delete(e.pointerId);
  };

  public readonly releaseAll = (): void => {
    this.pointerActions.clear();
    for (const action of this.actionCounts.keys()) {
      this.input.setTouchAction(action, false);
      this.getButtonForAction(action)?.classList.remove('is-active');
    }
    this.actionCounts.clear();
  };
}