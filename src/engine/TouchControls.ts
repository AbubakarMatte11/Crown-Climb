import type { InputManager } from './InputManager';
import type { GameAction } from './InputSource';
import { Platform, canFullscreen, detectTouchPrimary } from './Platform';

export interface TouchUiCallbacks {
  onMenu: () => void;
  onMultiplayer: () => void;
  onEmote?: () => void;
}

export type TouchMode = 'buttons' | 'drag';

export interface TouchLayout {
  scale: number;
  opacity: number;
  leftHanded: boolean;
}

const AIM_THRESHOLD = 18;
const STICK_THRESHOLD = 14;

interface DragPointer {
  id: number;
  startX: number;
}

type Dir = -1 | 0 | 1;

export class TouchControls {
  private readonly root: HTMLElement | null;
  private readonly pointerActions = new Map<number, GameAction>();
  private readonly actionCounts = new Map<GameAction, number>();

  private mode: TouchMode = 'buttons';
  private dragZone: HTMLElement | null = null;
  private jumpPointer: DragPointer | null = null;
  private stickPointer: DragPointer | null = null;
  private stickDir: Dir = 0;
  private dragDirApplied: { left: boolean; right: boolean } = { left: false, right: false };
  private dragJumpApplied = false;

  /** Current drag-mode aim direction (main draws an aim arrow from this) */
  public aimDir: Dir = 0;
  /** True while the drag-mode jump finger is down (charging) */
  public dragActive = false;

  constructor(
    private readonly input: InputManager,
    private readonly callbacks: TouchUiCallbacks
  ) {
    this.root = document.querySelector<HTMLElement>('.touch-controls');
    this.detectTouchCapability();
    if (!this.root) return;

    this.createEmoteButton();
    this.createDragZone();

    this.root.addEventListener('pointerdown', this.handlePointerDown);
    document.addEventListener('pointermove', this.handlePointerMove);
    document.addEventListener('pointerup', this.handlePointerEnd);
    document.addEventListener('pointercancel', this.handlePointerEnd);
    this.root.addEventListener('contextmenu', this.preventDefault);
    window.addEventListener('blur', this.releaseAll);
    window.addEventListener('pagehide', this.releaseAll);
    document.addEventListener('visibilitychange', this.handleVisibility);

    // Release held touch input when gameplay stops (pause/menu/modal): the controls are hidden then
    try {
      new MutationObserver(() => {
        if (document.body.classList.contains('screen-playing')) return;
        if (this.jumpPointer || this.stickPointer || this.actionCounts.size > 0) this.releaseAll();
      }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    } catch {
      // Ignore
    }
  }

  // ---------------------------------------------------------------- public API

  public setMode(mode: TouchMode): void {
    if (mode === this.mode) return;
    this.releaseAll();
    this.mode = mode;
    document.body.classList.toggle('touch-mode-drag', mode === 'drag');
  }

  public getMode(): TouchMode {
    return this.mode;
  }

  public setLayout(layout: TouchLayout): void {
    const rootStyle = document.documentElement.style;
    const scale = Number.isFinite(layout.scale) && layout.scale > 0 ? layout.scale : 1;
    const opacity = Number.isFinite(layout.opacity) ? Math.min(1, Math.max(0.1, layout.opacity)) : 0.9;
    rootStyle.setProperty('--touch-scale', String(scale));
    rootStyle.setProperty('--touch-opacity', String(opacity));
    document.body.classList.toggle('left-handed', !!layout.leftHanded);
  }

  public readonly releaseAll = (): void => {
    this.pointerActions.clear();
    for (const action of this.actionCounts.keys()) {
      this.input.setTouchAction(action, false);
      this.getButtonForAction(action)?.classList.remove('is-active');
    }
    this.actionCounts.clear();
    this.resetDrag();
  };

  // ---------------------------------------------------------------- setup

  private detectTouchCapability(): void {
    if (detectTouchPrimary()) document.body.classList.add('is-touch');

    // Also switch on if a touch pointer appears later (e.g., 2-in-1 laptops). The canvas reserve depends
    // on body.is-touch, so trigger a resize when it changes.
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType !== 'touch' || document.body.classList.contains('is-touch')) return;
        document.body.classList.add('is-touch');
        window.dispatchEvent(new Event('resize'));
      },
      { passive: true }
    );

    // Fullscreen needs user activation, which touch only grants on pointerup/touchend (not pointerdown).
    // Try once per enable of the setting so leaving fullscreen manually is respected.
    let fsTried = false;
    window.addEventListener(
      'pointerup',
      (e) => {
        if (!Platform.autoFullscreen) {
          fsTried = false;
          return;
        }
        if (fsTried || e.pointerType !== 'touch' || !canFullscreen()) return;
        const t = e.target as Element | null;
        if (t?.closest('input, textarea, select, a')) return;
        fsTried = true;
        void Platform.requestFullscreen().then(() => Platform.lockLandscape());
      },
      { passive: true }
    );

    // iOS Safari ignores user-scalable=no: block pinch-zoom gestures and long-press menus outside text fields
    const notField = (t: EventTarget | null): boolean =>
      !(t instanceof Element && t.closest('input, textarea, select, [contenteditable="true"]'));
    document.addEventListener(
      'gesturestart',
      (e) => {
        e.preventDefault();
      },
      { passive: false }
    );
    document.addEventListener('contextmenu', (e) => {
      if (notField(e.target)) e.preventDefault();
    });
  }

  private createEmoteButton(): void {
    const top = this.root?.querySelector<HTMLElement>('.touch-group--top');
    if (!top || top.querySelector('[data-ui="emote"]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'touch-btn touch-btn--small touch-btn--emote';
    btn.dataset.ui = 'emote';
    btn.setAttribute('aria-label', 'Emote');
    btn.textContent = '\u{1F600}';
    top.insertBefore(btn, top.firstChild);
  }

  private createDragZone(): void {
    if (!this.root) return;
    const zone = document.createElement('div');
    zone.className = 'touch-drag-zone';
    zone.setAttribute('aria-hidden', 'true');
    const hint = document.createElement('div');
    hint.className = 'touch-drag-hint';
    const right = document.createElement('span');
    right.className = 'hint-right';
    right.textContent = 'hold the right side to charge • drag to aim';
    const left = document.createElement('span');
    left.className = 'hint-left';
    left.textContent = 'hold the left side to charge • drag to aim';
    hint.append(right, left);
    zone.appendChild(hint);

    const top = this.root.querySelector('.touch-group--top');
    if (top) this.root.insertBefore(zone, top);
    else this.root.insertBefore(zone, this.root.firstChild);

    zone.addEventListener('pointerdown', this.handleZoneDown);
    zone.addEventListener('contextmenu', this.preventDefault);
    this.dragZone = zone;
  }

  private readonly preventDefault = (e: Event): void => {
    e.preventDefault();
  };

  private readonly handleVisibility = (): void => {
    if (document.hidden) this.releaseAll();
  };

  // ---------------------------------------------------------------- button mode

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
      else if (uiAction === 'emote') this.callbacks.onEmote?.();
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

    // A pointer that never reported pointerup (lost events) must not leave its old action stuck
    const stale = this.pointerActions.get(e.pointerId);
    if (stale) this.releaseAction(stale);
    this.pointerActions.set(e.pointerId, action);
    this.pressAction(action);
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.handleDragMove(e)) return;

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
    if (this.handleDragEnd(e)) return;

    const prevAction = this.pointerActions.get(e.pointerId);
    if (!prevAction) return;
    this.releaseAction(prevAction);
    this.pointerActions.delete(e.pointerId);
  };

  // ---------------------------------------------------------------- drag mode

  private readonly handleZoneDown = (e: PointerEvent): void => {
    if (this.mode !== 'drag' || !document.body.classList.contains('screen-playing')) return;
    e.preventDefault();
    e.stopPropagation();

    const leftHanded = document.body.classList.contains('left-handed');
    const onRightHalf = e.clientX >= window.innerWidth / 2;
    const isJumpSide = leftHanded ? !onRightHalf : onRightHalf;

    try {
      this.dragZone?.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    this.dragZone?.classList.add('is-used');

    if (isJumpSide) {
      if (this.jumpPointer) return;
      this.jumpPointer = { id: e.pointerId, startX: e.clientX };
      this.aimDir = 0;
      this.dragActive = true;
      if (!this.dragJumpApplied) {
        this.dragJumpApplied = true;
        this.input.setTouchAction('jump', true);
      }
      this.applyDragDirs();
    } else {
      if (this.stickPointer) return;
      this.stickPointer = { id: e.pointerId, startX: e.clientX };
      this.stickDir = 0;
      this.applyDragDirs();
    }
  };

  /** Returns true if the event belonged to a drag-mode pointer */
  private handleDragMove(e: PointerEvent): boolean {
    if (this.jumpPointer?.id === e.pointerId) {
      const dx = e.clientX - this.jumpPointer.startX;
      const dir: Dir = dx > AIM_THRESHOLD ? 1 : dx < -AIM_THRESHOLD ? -1 : 0;
      if (dir !== this.aimDir) {
        this.aimDir = dir;
        this.applyDragDirs();
      }
      return true;
    }
    if (this.stickPointer?.id === e.pointerId) {
      const dx = e.clientX - this.stickPointer.startX;
      const dir: Dir = dx > STICK_THRESHOLD ? 1 : dx < -STICK_THRESHOLD ? -1 : 0;
      if (dir !== this.stickDir) {
        this.stickDir = dir;
        this.applyDragDirs();
      }
      return true;
    }
    return false;
  }

  private handleDragEnd(e: PointerEvent): boolean {
    if (this.jumpPointer?.id === e.pointerId) {
      const dir = this.aimDir;
      this.jumpPointer = null;
      this.aimDir = 0;
      this.dragActive = false;
      if (this.dragJumpApplied) {
        this.dragJumpApplied = false;
        this.input.setTouchAction('jump', false);
      }
      const action: GameAction | null = dir === -1 ? 'left' : dir === 1 ? 'right' : null;
      if (action && this.stickDir !== dir && this.dragDirApplied[action]) {
        // Keep the aim held through the launch tick, then release
        this.dragDirApplied[action] = false;
        this.input.queueTouchRelease(action);
      }
      this.applyDragDirs();
      return true;
    }
    if (this.stickPointer?.id === e.pointerId) {
      this.stickPointer = null;
      this.stickDir = 0;
      this.applyDragDirs();
      return true;
    }
    return false;
  }

  /** Aim (while charging) takes priority over the walk stick */
  private applyDragDirs(): void {
    const dir: Dir = this.jumpPointer && this.aimDir !== 0 ? this.aimDir : this.stickDir;
    const want = { left: dir === -1, right: dir === 1 };
    for (const action of ['left', 'right'] as const) {
      if (want[action] !== this.dragDirApplied[action]) {
        this.dragDirApplied[action] = want[action];
        this.input.setTouchAction(action, want[action]);
      }
    }
  }

  private resetDrag(): void {
    const hadInput =
      this.dragJumpApplied || this.dragDirApplied.left || this.dragDirApplied.right;
    this.jumpPointer = null;
    this.stickPointer = null;
    this.stickDir = 0;
    this.aimDir = 0;
    this.dragActive = false;
    if (this.dragJumpApplied) this.input.setTouchAction('jump', false);
    if (this.dragDirApplied.left) this.input.setTouchAction('left', false);
    if (this.dragDirApplied.right) this.input.setTouchAction('right', false);
    this.dragJumpApplied = false;
    this.dragDirApplied = { left: false, right: false };
    if (hadInput) this.input.clearAllTouch();
  }
}
