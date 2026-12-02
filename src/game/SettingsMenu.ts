import { PHYSICS_PRESETS, type PhysicsPresetId } from '../config/presets';
import { DEFAULT_BINDINGS, RESERVED_BINDING_CODES, settings, updateSettings, type Settings } from '../config/settings';
import type { GameAction } from '../engine/InputSource';
import { setGamepadMenuInterceptor } from '../engine/GamepadInput';
import { canFullscreen, canVibrate, isTouchDevice } from '../engine/Platform';

export interface SettingsMenuOptions {
  onStartNewRun: (preset: PhysicsPresetId, mirror: boolean) => void;
  onClose: () => void;
  canUseMirror: () => boolean;
  currentRun: () => { preset: PhysicsPresetId; mirror: boolean };
}

const STYLE_ID = 'settings-modal-style';
const CSS = `
#settings-modal .modal-card.settings-card { width: min(520px, 100%); max-height: 100%; overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; touch-action: pan-y; gap: 10px; text-align: left; padding: 0 20px 20px; }
#settings-modal .settings-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; position: sticky; top: 0; background: #141926; padding: 14px 0 8px; z-index: 1; }
#settings-modal .settings-head h2 { margin: 0; }
#settings-modal section { border-top: 1px solid #2d3748; padding-top: 10px; display: flex; flex-direction: column; gap: 8px; }
#settings-modal h3 { font-size: 12px; letter-spacing: 0.12em; color: #f6d55c; margin: 0; }
#settings-modal .s-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; font-size: 14px; }
#settings-modal .s-row > span:first-child { flex: 1; min-width: 0; overflow-wrap: anywhere; }
#settings-modal .s-row input[type=range] { flex: 1.2; min-width: 0; height: 44px; accent-color: #f6d55c; padding: 0; background: transparent; border: none; box-shadow: none; touch-action: pan-y; cursor: pointer; }
#settings-modal .s-row input[type=checkbox] { flex: none; width: 24px; height: 24px; min-height: 0; accent-color: #f6d55c; margin: 10px; cursor: pointer; }
#settings-modal .s-row input[type=text] { flex: 1; min-width: 0; min-height: 44px; }
#settings-modal .s-val { flex: none; min-width: 48px; text-align: right; color: #a0aec0; font-variant-numeric: tabular-nums; }
#settings-modal .s-note { font-size: 12px; color: #a0aec0; line-height: 1.4; text-align: left; margin: 0; }
#settings-modal .s-note.s-warn { color: #fbd38d; }
#settings-modal .s-choice { display: flex; gap: 6px; flex-wrap: wrap; }
#settings-modal button { min-height: 44px; background: #232c3d; color: #e2e8f0; border: 1px solid #4a5568; border-radius: 6px; padding: 8px 12px; font: 600 14px/1.2 'Inter', system-ui, sans-serif; cursor: pointer; touch-action: manipulation; }
#settings-modal button:hover:not(:disabled) { background: #2f3b52; }
#settings-modal button:disabled { opacity: 0.45; cursor: not-allowed; }
#settings-modal :is(button, input):focus { outline: none; }
#settings-modal :is(button, input):focus-visible, #settings-modal.s-kbnav :is(button, input):focus { outline: 3px solid #f6d55c; outline-offset: 2px; }
#settings-modal .s-choice button { flex: 1; min-width: 90px; }
#settings-modal button.active { background: #744210; border-color: #f6d55c; color: #fff; }
#settings-modal button.primary { background: #276749; border-color: #48bb78; color: #fff; }
#settings-modal button.capturing { background: #9b2c2c; border-color: #fc8181; }
#settings-modal .s-keys { flex: 1.2; min-width: 0; font-family: 'JetBrains Mono', ui-monospace, monospace; color: #e2e8f0; font-size: 12px; overflow-wrap: anywhere; }
#settings-modal .s-rebind { flex: none; min-width: 88px; }
#settings-modal label.s-row { cursor: pointer; }
#settings-modal label.s-row.disabled { opacity: 0.55; cursor: not-allowed; }
@media (max-height: 420px) { #settings-modal .modal-card.settings-card { padding: 0 16px 12px; } #settings-modal .settings-head { padding-top: 10px; } }
`;

const KEY_ACTIONS: { action: Extract<GameAction, 'left' | 'right' | 'jump'>; label: string }[] = [
  { action: 'left', label: 'Left' },
  { action: 'right', label: 'Right' },
  { action: 'jump', label: 'Jump' },
];

/** Keys that can never be bound: menu/back, focus navigation and browser/OS keys. */
const RESERVED_CODES = new Set([
  ...RESERVED_BINDING_CODES,
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'ContextMenu',
  'F5',
  'F11',
  'F12',
]);

function prettyKey(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  const map: Record<string, string> = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Space: 'Space',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt',
    AltRight: 'R-Alt',
    Enter: 'Enter',
    Backspace: 'Backspace',
  };
  return map[code] ?? code;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> = {},
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node, props);
  for (const c of children) node.append(c);
  return node;
}

let uid = 0;

export class SettingsMenu {
  private readonly opts: SettingsMenuOptions;
  private readonly root: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private open_ = false;
  private capturing: GameAction | null = null;
  private bindNote = '';
  private lastFocus: Element | null = null;

  constructor(opts: SettingsMenuOptions) {
    this.opts = opts;
    if (!document.getElementById(STYLE_ID)) {
      document.head.append(el('style', { id: STYLE_ID, textContent: CSS }));
    }
    document.getElementById('settings-modal')?.remove();

    this.root = el('div', { id: 'settings-modal', className: 'modal hidden' });
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'settings-title');
    this.card = el('div', { className: 'modal-card settings-card' });
    const closeBtn = el('button', { type: 'button', textContent: 'Close' });
    closeBtn.setAttribute('aria-keyshortcuts', 'Escape');
    closeBtn.addEventListener('click', () => this.close());
    this.card.append(
      el('div', { className: 'settings-head' }, [el('h2', { id: 'settings-title', textContent: 'SETTINGS' }), closeBtn]),
    );
    this.body = el('div', { className: 'settings-body' });
    this.body.style.display = 'flex';
    this.body.style.flexDirection = 'column';
    this.body.style.gap = '10px';
    this.card.append(this.body);
    this.root.append(this.card);

    // Tap/click on the backdrop closes.
    this.root.addEventListener('pointerdown', (e) => {
      if (e.target === this.root && !this.capturing) this.close();
    });
    this.root.addEventListener('pointerdown', () => this.root.classList.remove('s-kbnav'), { passive: true });

    // Window capture-phase listener: runs before the game's handlers so keys never reach it while open.
    window.addEventListener('keydown', (e) => this.onKeyDown(e), true);
    // Gamepad menu edges (D-pad, A, B, Start, Select) drive this dialog while it is open and never reach the game.
    setGamepadMenuInterceptor((code) => {
      if (!this.open_) return false;
      this.handleKey(code === 'KeyO' ? 'Escape' : code);
      return true;
    });

    document.body.append(this.root);
  }

  public get isOpen(): boolean {
    return this.open_;
  }

  public get isCapturingKey(): boolean {
    return this.capturing !== null;
  }

  public open(): void {
    if (this.open_) return;
    this.open_ = true;
    this.capturing = null;
    this.bindNote = '';
    this.lastFocus = document.activeElement;
    this.render();
    this.root.classList.remove('hidden');
    this.card.scrollTop = 0;
    this.root.querySelector<HTMLButtonElement>('.settings-head button')?.focus({ preventScroll: true });
  }

  public close(): void {
    if (!this.open_) return;
    this.open_ = false;
    this.capturing = null;
    this.root.classList.add('hidden');
    this.root.classList.remove('s-kbnav');
    const prev = this.lastFocus;
    this.lastFocus = null;
    const ae = document.activeElement as HTMLElement | null;
    if (ae && this.root.contains(ae)) ae.blur();
    // Return focus to the menu button that opened us (keyboard/gamepad users keep their place)
    if (prev instanceof HTMLElement && prev !== document.body && prev.isConnected && prev.getClientRects().length > 0) {
      prev.focus({ preventScroll: true });
    }
    this.opts.onClose();
  }

  /**
   * Gamepad / programmatic navigation while open. Codes: ArrowUp/Down (move focus), ArrowLeft/Right
   * (adjust slider, move within a choice row), Enter (activate), Escape or GamepadB (back/close).
   * Returns true when the code was handled.
   */
  public handleKey(code: string): boolean {
    if (!this.open_) return false;
    if (this.capturing) {
      if (code === 'Escape' || code === 'GamepadB') {
        this.capturing = null;
        this.render();
      }
      return true;
    }
    const ae = document.activeElement as HTMLElement | null;
    const inside = !!ae && this.root.contains(ae);
    switch (code) {
      case 'Escape':
      case 'GamepadB':
        this.close();
        return true;
      case 'ArrowUp':
      case 'ArrowDown': {
        this.root.classList.add('s-kbnav');
        const list = this.focusables();
        if (!list.length) return true;
        const idx = inside && ae ? list.indexOf(ae) : -1;
        const next =
          idx < 0 ? list[0] : list[(idx + (code === 'ArrowDown' ? 1 : -1) + list.length) % list.length];
        next.focus({ preventScroll: true });
        next.scrollIntoView({ block: 'nearest' });
        return true;
      }
      case 'ArrowLeft':
      case 'ArrowRight': {
        this.root.classList.add('s-kbnav');
        if (!inside || !ae) return true;
        const dir = code === 'ArrowRight' ? 1 : -1;
        if (ae instanceof HTMLInputElement && ae.type === 'range') {
          if (dir > 0) ae.stepUp();
          else ae.stepDown();
          ae.dispatchEvent(new Event('input', { bubbles: true }));
          ae.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
        const group = ae.closest('.s-choice');
        if (group) {
          const btns = Array.from(group.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
          const i = btns.indexOf(ae as HTMLButtonElement);
          const t = btns[i + dir];
          t?.focus({ preventScroll: true });
        }
        return true;
      }
      case 'Enter':
      case 'NumpadEnter':
      case 'Space': {
        this.root.classList.add('s-kbnav');
        if (!inside || !ae) {
          this.focusables()[0]?.focus({ preventScroll: true });
          return true;
        }
        if (ae instanceof HTMLButtonElement || (ae instanceof HTMLInputElement && ae.type === 'checkbox')) {
          ae.click();
        }
        return true;
      }
      default:
        return false;
    }
  }

  private focusables(): HTMLElement[] {
    return Array.from(
      this.root.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)'),
    ).filter((n) => n.getClientRects().length > 0);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.open_) return;
    e.stopImmediatePropagation();
    if (this.capturing) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.code === 'Escape') {
        this.capturing = null;
        this.bindNote = '';
        this.render();
        return;
      }
      if (!e.code || RESERVED_CODES.has(e.code)) {
        this.bindNote = `${prettyKey(e.code || e.key || '?')} is reserved and can't be bound. Try another key.`;
        this.render();
        return;
      }
      const action = this.capturing;
      this.capturing = null;
      this.applyBinding(action, e.code);
      this.render();
      this.root.querySelector<HTMLElement>(`[data-rebind="${action}"]`)?.focus({ preventScroll: true });
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    // (This capture listener stops propagation, so element-level keydown handlers never run while open.)
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type === 'text') {
      e.target.blur();
      return;
    }
    // Arrow keys move between controls / within a choice row, except where the control uses them natively
    const t = e.target instanceof HTMLElement ? e.target : null;
    const nativeArrows = t instanceof HTMLInputElement && (t.type === 'range' || t.type === 'text');
    if ((e.code === 'ArrowUp' || e.code === 'ArrowDown') && !nativeArrows) {
      e.preventDefault();
      this.handleKey(e.code);
      return;
    }
    if ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && t?.closest('.s-choice')) {
      e.preventDefault();
      this.handleKey(e.code);
      return;
    }
    if (e.key === 'Tab') {
      // Keep focus inside the dialog
      const list = this.focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      const ae = document.activeElement;
      if (e.shiftKey && (ae === first || !this.root.contains(ae))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (ae === last || !this.root.contains(ae))) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  /** Bind `code` as the only key for `action`, removing it from the other movement/jump actions. */
  private applyBinding(action: GameAction, code: string): void {
    const prev = settings.bindings;
    const next: Record<GameAction, string[]> = {
      left: [...prev.left],
      right: [...prev.right],
      jump: [...prev.jump],
      up: [...prev.up],
      down: [...prev.down],
    };
    const oldKeys = prev[action].filter((c) => c !== code);
    next[action] = [code];
    let swapped: string | null = null;
    for (const { action: other, label } of KEY_ACTIONS) {
      if (other === action || !next[other].includes(code)) continue;
      let list = next[other].filter((c) => c !== code);
      if (list.length === 0 && oldKeys.length > 0) {
        // Would leave that action unbound: give it the keys this action just gave up (a swap)
        list = oldKeys;
        swapped = label;
      }
      if (list.length > 0) next[other] = list;
    }
    this.bindNote = swapped ? `${prettyKey(code)} was used by ${swapped}; ${swapped} now uses ${oldKeys.map(prettyKey).join(' / ')}.` : '';
    updateSettings({ bindings: next });
  }

  // ---------- rendering ----------

  private render(): void {
    const scroll = this.card.scrollTop;
    const ae = document.activeElement as HTMLElement | null;
    const focusKey = ae && this.root.contains(ae) ? ae.dataset.fk : undefined;
    this.body.replaceChildren(
      this.runSection(),
      this.audioSection(),
      this.displaySection(),
      this.controlsSection(),
      this.ghostSection(),
      this.assistSection(),
      this.nameSection(),
    );
    this.card.scrollTop = scroll;
    if (focusKey) this.root.querySelector<HTMLElement>(`[data-fk="${focusKey}"]`)?.focus({ preventScroll: true });
  }

  private section(title: string, children: Node[]): HTMLElement {
    const id = `s-sec-${++uid}`;
    const sec = el('section', {}, [el('h3', { id, textContent: title }), ...children]);
    sec.setAttribute('aria-labelledby', id);
    return sec;
  }

  private note(text: string, warn = false): HTMLParagraphElement {
    return el('p', { className: warn ? 's-note s-warn' : 's-note', textContent: text });
  }

  private choice<T extends string>(
    label: string,
    current: T,
    items: { value: T; label: string }[],
    onPick: (v: T) => void,
  ): HTMLDivElement {
    const wrap = el('div', { className: 's-choice' });
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', label);
    for (const it of items) {
      const on = it.value === current;
      const b = el('button', { type: 'button', textContent: it.label, className: on ? 'active' : '' });
      b.dataset.fk = `choice-${label}-${it.value}`;
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => {
        onPick(it.value);
        this.render();
      });
      wrap.append(b);
    }
    return wrap;
  }

  private checkbox(label: string, key: keyof Settings, opts: { disabled?: boolean } = {}): HTMLLabelElement {
    const input = el('input', { type: 'checkbox', checked: Boolean(settings[key]), disabled: !!opts.disabled });
    input.dataset.fk = `cb-${key}`;
    input.addEventListener('change', () => {
      updateSettings({ [key]: input.checked } as Partial<Settings>);
      this.render();
    });
    return el('label', { className: `s-row${opts.disabled ? ' disabled' : ''}` }, [el('span', { textContent: label }), input]);
  }

  private slider(
    label: string,
    key: keyof Settings,
    min: number,
    max: number,
    step: number,
    fmt: (v: number) => string,
  ): HTMLLabelElement {
    const clamp = (v: number): number => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min));
    const value = clamp(Number(settings[key]));
    const out = el('span', { className: 's-val', textContent: fmt(value) });
    out.setAttribute('aria-hidden', 'true');
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    input.dataset.fk = `sl-${key}`;
    input.setAttribute('aria-label', label);
    input.setAttribute('aria-valuetext', fmt(value));
    input.addEventListener('input', () => {
      // Round to the step to avoid float noise like 0.7000000001 being persisted
      const v = clamp(Math.round(Number(input.value) / step) * step);
      updateSettings({ [key]: Number(v.toFixed(4)) } as Partial<Settings>);
      const shown = fmt(Number(settings[key]));
      out.textContent = shown;
      input.setAttribute('aria-valuetext', shown);
    });
    return el('label', { className: 's-row' }, [el('span', { textContent: label }), input, out]);
  }

  private runSection(): HTMLElement {
    const run = this.opts.currentRun();
    const mirrorOk = this.opts.canUseMirror();
    const preset = PHYSICS_PRESETS[settings.preset];
    const startBtn = el('button', { type: 'button', className: 'primary', textContent: 'Start new run with these options' });
    startBtn.dataset.fk = 'start-run';
    startBtn.addEventListener('click', () => {
      const mirror = mirrorOk && settings.mirror;
      this.close();
      this.opts.onStartNewRun(settings.preset, mirror);
    });
    const children: Node[] = [
      this.choice(
        'Physics',
        settings.preset,
        (Object.keys(PHYSICS_PRESETS) as PhysicsPresetId[]).map((id) => ({ value: id, label: PHYSICS_PRESETS[id].label })),
        (v) => updateSettings({ preset: v }),
      ),
      this.note(preset.description),
      this.checkbox('Mirror Tower (NG+)', 'mirror', { disabled: !mirrorOk }),
    ];
    if (!mirrorOk) children.push(this.note('Reach the summit once to unlock Mirror Tower.'));
    children.push(
      this.note(
        `Current run: ${PHYSICS_PRESETS[run.preset].label}${run.mirror ? ' + Mirror' : ''}. ` +
          'Physics and Mirror apply when you start a new run.',
      ),
      startBtn,
    );
    return this.section('RUN', children);
  }

  private audioSection(): HTMLElement {
    const pct = (v: number): string => `${Math.round(v * 100)}%`;
    return this.section('AUDIO', [
      this.slider('Master volume', 'masterVolume', 0, 1, 0.05, pct),
      this.slider('Sound effects', 'sfxVolume', 0, 1, 0.05, pct),
      this.slider('Music', 'musicVolume', 0, 1, 0.05, pct),
    ]);
  }

  private displaySection(): HTMLElement {
    return this.section('DISPLAY', [
      this.checkbox('Reduced motion', 'reducedMotion'),
      this.checkbox('High contrast', 'highContrast'),
      this.slider('HUD size', 'hudScale', 1, 2, 0.1, (v) => `${v.toFixed(1)}x`),
      this.checkbox('Pixel-perfect scaling', 'pixelPerfect'),
    ]);
  }

  private controlsSection(): HTMLElement {
    const rows: Node[] = KEY_ACTIONS.map(({ action, label }) => {
      const isCap = this.capturing === action;
      const keys = el('span', {
        className: 's-keys',
        textContent: isCap ? 'Press a key… (Esc cancels)' : settings.bindings[action].map(prettyKey).join(' / '),
      });
      keys.setAttribute('aria-live', 'polite');
      const btn = el('button', {
        type: 'button',
        textContent: isCap ? 'Cancel' : 'Rebind',
        className: isCap ? 's-rebind capturing' : 's-rebind',
      });
      btn.dataset.rebind = action;
      btn.dataset.fk = `rebind-${action}`;
      btn.setAttribute('aria-label', isCap ? `Cancel rebinding ${label}` : `Rebind ${label}`);
      btn.addEventListener('click', () => {
        this.capturing = isCap ? null : action;
        this.bindNote = '';
        this.render();
      });
      return el('div', { className: 's-row' }, [el('span', { textContent: label }), keys, btn]);
    });
    const reset = el('button', { type: 'button', textContent: 'Reset keys' });
    reset.dataset.fk = 'reset-keys';
    reset.addEventListener('click', () => {
      this.capturing = null;
      this.bindNote = '';
      updateSettings({
        bindings: {
          left: [...DEFAULT_BINDINGS.left],
          right: [...DEFAULT_BINDINGS.right],
          jump: [...DEFAULT_BINDINGS.jump],
          up: [...DEFAULT_BINDINGS.up],
          down: [...DEFAULT_BINDINGS.down],
        },
      });
      this.render();
    });
    const children: Node[] = [...rows];
    if (this.bindNote) children.push(this.note(this.bindNote, true));
    children.push(reset);

    const touchCapable = isTouchDevice() || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
    if (touchCapable) {
      const pct = (v: number): string => `${Math.round(v * 100)}%`;
      children.push(
        this.note('Touch controls'),
        this.choice(
          'Touch controls',
          settings.touchMode,
          [
            { value: 'buttons', label: 'Buttons' },
            { value: 'drag', label: 'Drag to aim' },
          ],
          (v) => updateSettings({ touchMode: v }),
        ),
        this.slider('Touch button size', 'touchScale', 0.7, 1.4, 0.05, pct),
        this.slider('Touch button opacity', 'touchOpacity', 0.3, 1, 0.05, pct),
        this.checkbox('Left-handed layout', 'leftHanded'),
      );
      if (canVibrate()) children.push(this.checkbox('Haptics (vibration)', 'haptics'));
      if (canFullscreen()) children.push(this.checkbox('Auto fullscreen on touch', 'autoFullscreen'));
    }
    return this.section('CONTROLS', children);
  }

  private ghostSection(): HTMLElement {
    return this.section('GHOST', [
      this.choice(
        'Ghost',
        settings.ghost,
        [
          { value: 'off', label: 'Off' },
          { value: 'personal', label: 'Personal best' },
          { value: 'global', label: 'Global #1' },
        ],
        (v) => updateSettings({ ghost: v }),
      ),
    ]);
  }

  private assistSection(): HTMLElement {
    return this.section('ASSIST', [
      this.slider('Game speed', 'assistSpeed', 0.5, 1, 0.05, (v) => `${Math.round(v * 100)}%`),
      this.checkbox('No splat stun', 'assistNoSplat'),
      this.checkbox('Toggle to charge (tap to start, tap to jump)', 'assistToggleCharge'),
      this.note('Assisted runs are marked and kept off leaderboards.'),
    ]);
  }

  private nameSection(): HTMLElement {
    const input = el('input', {
      type: 'text',
      maxLength: 12,
      value: settings.playerName,
      placeholder: 'Your name',
    });
    input.dataset.fk = 'player-name';
    input.setAttribute('autocomplete', 'nickname');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('enterkeyhint', 'done');
    input.setAttribute('aria-label', 'Player name');
    input.addEventListener('input', () => updateSettings({ playerName: input.value }));
    input.addEventListener('change', () => {
      updateSettings({ playerName: input.value });
      input.value = settings.playerName;
    });
    return this.section('PLAYER NAME', [
      el('div', { className: 's-row' }, [input]),
      this.note('Up to 12 characters. Shown on leaderboards and in multiplayer.'),
    ]);
  }
}
