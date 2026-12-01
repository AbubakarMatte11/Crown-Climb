import { PHYSICS_PRESETS, type PhysicsPresetId } from '../config/presets';
import { DEFAULT_BINDINGS, settings, updateSettings, type Settings } from '../config/settings';
import type { GameAction } from '../engine/InputSource';

export interface SettingsMenuOptions {
  onStartNewRun: (preset: PhysicsPresetId, mirror: boolean) => void;
  onClose: () => void;
  canUseMirror: () => boolean;
  currentRun: () => { preset: PhysicsPresetId; mirror: boolean };
}

const STYLE_ID = 'settings-modal-style';
const CSS = `
#settings-modal .modal-card.settings-card { width: min(520px, 100%); max-height: calc(100vh - 32px); max-height: calc(100dvh - 32px); overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; gap: 10px; text-align: left; }
#settings-modal .settings-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; position: sticky; top: -20px; background: #141926; padding: 4px 0 8px; z-index: 1; }
#settings-modal .settings-head h2 { margin: 0; }
#settings-modal section { border-top: 1px solid #2d3748; padding-top: 10px; display: flex; flex-direction: column; gap: 8px; }
#settings-modal h3 { font-size: 12px; letter-spacing: 0.12em; color: #f6d55c; margin: 0; }
#settings-modal .s-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; font-size: 13px; }
#settings-modal .s-row > span { flex: 1; }
#settings-modal .s-row input[type=range] { flex: 1.2; min-width: 0; height: 44px; accent-color: #f6d55c; padding: 0; background: transparent; border: none; }
#settings-modal .s-row input[type=checkbox] { width: 24px; height: 24px; accent-color: #f6d55c; margin: 10px; }
#settings-modal .s-row input[type=text] { flex: 1; min-width: 0; min-height: 44px; }
#settings-modal .s-val { min-width: 48px; text-align: right; color: #a0aec0; font-variant-numeric: tabular-nums; }
#settings-modal .s-note { font-size: 11px; color: #a0aec0; line-height: 1.4; text-align: left; margin: 0; }
#settings-modal .s-choice { display: flex; gap: 6px; flex-wrap: wrap; }
#settings-modal button { min-height: 44px; background: #232c3d; color: #e2e8f0; border: 1px solid #4a5568; border-radius: 6px; padding: 8px 12px; font-size: 13px; font-weight: 600; cursor: pointer; }
#settings-modal button:hover:not(:disabled) { background: #2f3b52; }
#settings-modal button:disabled { opacity: 0.45; cursor: not-allowed; }
#settings-modal .s-choice button { flex: 1; min-width: 90px; }
#settings-modal button.active { background: #744210; border-color: #f6d55c; color: #fff; }
#settings-modal button.primary { background: #276749; border-color: #48bb78; color: #fff; }
#settings-modal button.capturing { background: #9b2c2c; border-color: #fc8181; }
#settings-modal .s-keys { font-family: 'JetBrains Mono', ui-monospace, monospace; color: #e2e8f0; font-size: 12px; }
#settings-modal label.s-row { cursor: pointer; }
#settings-modal label.s-row.disabled { opacity: 0.55; cursor: not-allowed; }
`;

const KEY_ACTIONS: { action: GameAction; label: string }[] = [
  { action: 'left', label: 'Left' },
  { action: 'right', label: 'Right' },
  { action: 'jump', label: 'Jump' },
];

const RESERVED_CODES = new Set(['Escape', 'Backquote', 'F2']);

function prettyKey(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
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

export class SettingsMenu {
  private readonly opts: SettingsMenuOptions;
  private readonly root: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private open_ = false;
  private capturing: GameAction | null = null;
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
    this.root.setAttribute('aria-label', 'Settings');
    const card = el('div', { className: 'modal-card settings-card' });
    const closeBtn = el('button', { type: 'button', textContent: 'Close' });
    closeBtn.addEventListener('click', () => this.close());
    card.append(el('div', { className: 'settings-head' }, [el('h2', { textContent: 'SETTINGS' }), closeBtn]));
    this.body = el('div', { className: 'settings-body' });
    this.body.style.display = 'flex';
    this.body.style.flexDirection = 'column';
    this.body.style.gap = '10px';
    card.append(this.body);
    this.root.append(card);

    // Click on backdrop closes.
    this.root.addEventListener('pointerdown', (e) => {
      if (e.target === this.root && !this.capturing) this.close();
    });

    // Window capture-phase listener: runs before the game's handlers so keys never reach it while open.
    window.addEventListener('keydown', (e) => this.onKeyDown(e), true);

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
    this.lastFocus = document.activeElement;
    this.render();
    this.root.classList.remove('hidden');
    const card = this.root.querySelector<HTMLElement>('.settings-card');
    if (card) card.scrollTop = 0;
    this.root.querySelector<HTMLButtonElement>('.settings-head button')?.focus();
  }

  public close(): void {
    if (!this.open_) return;
    this.open_ = false;
    this.capturing = null;
    this.root.classList.add('hidden');
    if (this.lastFocus instanceof HTMLElement) this.lastFocus.blur();
    (document.activeElement as HTMLElement | null)?.blur?.();
    this.opts.onClose();
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (!this.open_) return;
    e.stopImmediatePropagation();
    if (this.capturing) {
      e.preventDefault();
      if (e.code === 'Escape') {
        this.capturing = null;
        this.render();
        return;
      }
      if (!e.code || RESERVED_CODES.has(e.code)) return;
      const action = this.capturing;
      this.capturing = null;
      updateSettings({ bindings: { ...settings.bindings, [action]: [e.code] } });
      this.render();
      return;
    }
    if (e.code === 'Escape') {
      e.preventDefault();
      this.close();
    }
  }

  // ---------- rendering ----------

  private render(): void {
    const scroll = this.root.querySelector<HTMLElement>('.settings-card')?.scrollTop ?? 0;
    this.body.replaceChildren(
      this.runSection(),
      this.audioSection(),
      this.displaySection(),
      this.controlsSection(),
      this.ghostSection(),
      this.assistSection(),
      this.nameSection(),
    );
    const card = this.root.querySelector<HTMLElement>('.settings-card');
    if (card) card.scrollTop = scroll;
  }

  private section(title: string, children: Node[]): HTMLElement {
    return el('section', {}, [el('h3', { textContent: title }), ...children]);
  }

  private note(text: string): HTMLParagraphElement {
    return el('p', { className: 's-note', textContent: text });
  }

  private choice<T extends string>(
    current: T,
    items: { value: T; label: string }[],
    onPick: (v: T) => void,
  ): HTMLDivElement {
    const wrap = el('div', { className: 's-choice' });
    wrap.setAttribute('role', 'radiogroup');
    for (const it of items) {
      const b = el('button', { type: 'button', textContent: it.label, className: it.value === current ? 'active' : '' });
      b.setAttribute('aria-pressed', String(it.value === current));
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
    const value = Number(settings[key]);
    const out = el('span', { className: 's-val', textContent: fmt(value) });
    const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
    input.setAttribute('aria-label', label);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      updateSettings({ [key]: v } as Partial<Settings>);
      out.textContent = fmt(Number(settings[key]));
    });
    return el('label', { className: 's-row' }, [el('span', { textContent: label }), input, out]);
  }

  private runSection(): HTMLElement {
    const run = this.opts.currentRun();
    const mirrorOk = this.opts.canUseMirror();
    const preset = PHYSICS_PRESETS[settings.preset];
    const startBtn = el('button', { type: 'button', className: 'primary', textContent: 'Start new run with these options' });
    startBtn.addEventListener('click', () => {
      const mirror = mirrorOk && settings.mirror;
      this.close();
      this.opts.onStartNewRun(settings.preset, mirror);
    });
    const children: Node[] = [
      this.choice(
        settings.preset,
        (Object.keys(PHYSICS_PRESETS) as PhysicsPresetId[]).map((id) => ({ value: id, label: PHYSICS_PRESETS[id].label })),
        (v) => updateSettings({ preset: v }),
      ),
      this.note(preset.description),
      this.checkbox('Mirror Tower (NG+)', 'mirror', { disabled: !mirrorOk }),
    ];
    if (!mirrorOk) children.push(this.note('Reach the summit once to unlock'));
    children.push(
      this.note(
        `Current run: ${PHYSICS_PRESETS[run.preset].label}${run.mirror ? ' + Mirror' : ''}. ` +
          'Changing these options starts a new run.',
      ),
      startBtn,
    );
    return this.section('RUN', children);
  }

  private audioSection(): HTMLElement {
    const pct = (v: number): string => `${Math.round(v * 100)}%`;
    return this.section('AUDIO', [
      this.slider('Master', 'masterVolume', 0, 1, 0.05, pct),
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
      const btn = el('button', { type: 'button', textContent: isCap ? 'Cancel' : 'Rebind', className: isCap ? 'capturing' : '' });
      btn.addEventListener('click', () => {
        this.capturing = isCap ? null : action;
        this.render();
      });
      return el('div', { className: 's-row' }, [el('span', { textContent: label }), keys, btn]);
    });
    const reset = el('button', { type: 'button', textContent: 'Reset keys' });
    reset.addEventListener('click', () => {
      this.capturing = null;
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
    const pct = (v: number): string => `${Math.round(v * 100)}%`;
    return this.section('CONTROLS', [
      ...rows,
      reset,
      this.note('Touch controls'),
      this.choice(
        settings.touchMode,
        [
          { value: 'buttons', label: 'Buttons' },
          { value: 'drag', label: 'Drag to aim' },
        ],
        (v) => updateSettings({ touchMode: v }),
      ),
      this.slider('Touch size', 'touchScale', 0.7, 1.4, 0.05, pct),
      this.slider('Touch opacity', 'touchOpacity', 0.3, 1, 0.05, pct),
      this.checkbox('Left-handed layout', 'leftHanded'),
      this.checkbox('Haptics (vibration)', 'haptics'),
      this.checkbox('Auto fullscreen on touch', 'autoFullscreen'),
    ]);
  }

  private ghostSection(): HTMLElement {
    return this.section('GHOST', [
      this.choice(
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
    input.setAttribute('autocomplete', 'nickname');
    input.setAttribute('aria-label', 'Player name');
    input.addEventListener('change', () => {
      updateSettings({ playerName: input.value });
      input.value = settings.playerName;
    });
    input.addEventListener('input', () => updateSettings({ playerName: input.value }));
    return this.section('PLAYER NAME', [el('div', { className: 's-row' }, [input]), this.note('Up to 12 characters. Shown on leaderboards and in multiplayer.')]);
  }
}
