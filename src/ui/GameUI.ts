import './ui.css';

export interface FloorPreview { floor: number; name: string; rows: string[] /* 22 strings of 30 chars, top row first */; features: string[]; best?: string; isNew?: boolean }
export interface TitleState { hasRun: boolean; runSummary: string; presetLabel: string; mirror: boolean; floors: number; lifetime: string; devTools: boolean; towerName: string }
export interface PauseInfo { muted: boolean; musicMuted: boolean; devTools: boolean; floorText: string; timeText: string; practice: boolean }
export interface VictoryInfo { time: string; jumps: number; falls: number; relics: string; pbText: string; pbGood: boolean; status: string; note: string; practice: boolean }
export type UiScreen = 'title' | 'pause' | 'victory' | 'floors' | 'howto';
export interface GameUICallbacks {
  onContinue(): void; onNewGame(): void; onPractice(floor: number): void;
  onSettings(): void; onLeaderboard(): void; onMultiplayer(): void; onEditor(): void; onDevPanel(): void;
  onResume(): void; onRestartRun(): void; onQuitToTitle(): void; onSave(): void; onToggleMute(): void; onToggleMusic(): void;
  onVictoryAction(id: 'again' | 'share' | 'submit' | 'board' | 'title'): void;
  onUiSound?(): void;
  /** Optional: called when Floor Select is pressed; main should respond with showFloorSelect(floors, backTo).
   *  If omitted, the floors last passed to setFloors()/showFloorSelect() are shown. */
  onFloorSelect?(backTo: 'title' | 'pause'): void;
}

type Child = Node | string | null | undefined | false;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c);
  }
  return el;
}

function svg(markup: string, cls?: string): SVGElement {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  const el = t.content.firstElementChild as SVGElement;
  if (cls) el.setAttribute('class', cls);
  el.setAttribute('aria-hidden', 'true');
  return el;
}

const CROWN_SVG = `<svg viewBox="0 0 64 48" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="guCrownG" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f6d55c"/><stop offset="1" stop-color="#b7791f"/></linearGradient></defs>
  <path d="M6 40 L4 12 L19 24 L32 4 L45 24 L60 12 L58 40 Z" fill="url(#guCrownG)" stroke="#7a4f0c" stroke-width="2" stroke-linejoin="round"/>
  <rect x="6" y="38" width="52" height="7" rx="2" fill="url(#guCrownG)" stroke="#7a4f0c" stroke-width="2"/>
  <circle cx="32" cy="29" r="4" fill="#e53e3e" stroke="#7a1d1d" stroke-width="1.5"/>
  <circle cx="18" cy="32" r="2.6" fill="#63b3ed"/><circle cx="46" cy="32" r="2.6" fill="#63b3ed"/>
  <circle cx="4" cy="11" r="3" fill="#f6d55c"/><circle cx="32" cy="4" r="3.2" fill="#f6d55c"/><circle cx="60" cy="11" r="3" fill="#f6d55c"/>
</svg>`;

// ---------- tile rendering (shared by floor previews + legend) ----------
function drawTile(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number, s: number): void {
  ctx.save();
  switch (ch) {
    case '#':
      ctx.fillStyle = '#4a5568'; ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(x, y, s, Math.max(1, s * 0.18));
      break;
    case 'I':
      ctx.fillStyle = '#63b3ed'; ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x + s * 0.15, y + s * 0.15, s * 0.3, Math.max(1, s * 0.15));
      break;
    case 'S':
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(x, y, s, s);
      break;
    case '/':
      ctx.fillStyle = '#64748b'; ctx.beginPath();
      ctx.moveTo(x, y + s); ctx.lineTo(x + s, y); ctx.lineTo(x + s, y + s); ctx.closePath(); ctx.fill();
      break;
    case '\\':
      ctx.fillStyle = '#64748b'; ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + s, y + s); ctx.lineTo(x, y + s); ctx.closePath(); ctx.fill();
      break;
    case 'D':
      ctx.fillStyle = 'rgba(113,128,150,0.55)'; ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = '#a0aec0'; ctx.lineWidth = Math.max(1, s * 0.12);
      ctx.setLineDash([Math.max(1, s * 0.25), Math.max(1, s * 0.2)]);
      ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
      break;
    case 'H':
      ctx.globalAlpha = 0.45; ctx.fillStyle = '#4a5568'; ctx.fillRect(x, y, s, s);
      break;
    case 'B':
      ctx.fillStyle = '#48bb78'; ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#9ae6b4'; ctx.fillRect(x, y, s, Math.max(1, s * 0.25));
      break;
    case '=':
      ctx.fillStyle = '#d69e2e'; ctx.fillRect(x, y, s, Math.max(1, s * 0.3));
      break;
    case 'C':
      ctx.fillStyle = '#c4a06a'; ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(60,40,10,0.7)'; ctx.lineWidth = Math.max(1, s * 0.1);
      ctx.beginPath(); ctx.moveTo(x + s * 0.2, y); ctx.lineTo(x + s * 0.5, y + s * 0.5); ctx.lineTo(x + s * 0.35, y + s); ctx.stroke();
      break;
    case 'G':
    case 'g':
      ctx.fillStyle = ch === 'G' ? '#d69e2e' : '#c05621'; ctx.fillRect(x, y, s, s);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath();
      ctx.arc(x + s / 2, y + s / 2, s * 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    case '<':
    case '>': {
      ctx.fillStyle = '#2d3748'; ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = '#ecc94b'; ctx.lineWidth = Math.max(1, s * 0.14);
      const d = ch === '>' ? 1 : -1, cx = x + s / 2;
      ctx.beginPath();
      ctx.moveTo(cx - d * s * 0.18, y + s * 0.25); ctx.lineTo(cx + d * s * 0.15, y + s * 0.5); ctx.lineTo(cx - d * s * 0.18, y + s * 0.75);
      ctx.stroke();
      break;
    }
    case '^':
      ctx.fillStyle = 'rgba(144,205,244,0.28)'; ctx.fillRect(x, y, s, s);
      ctx.strokeStyle = 'rgba(190,227,248,0.6)'; ctx.lineWidth = Math.max(1, s * 0.1);
      ctx.beginPath(); ctx.moveTo(x + s * 0.3, y + s * 0.6); ctx.lineTo(x + s * 0.5, y + s * 0.35); ctx.lineTo(x + s * 0.7, y + s * 0.6); ctx.stroke();
      break;
    case 'R':
      ctx.fillStyle = '#b794f4'; ctx.shadowColor = '#b794f4'; ctx.shadowBlur = s * 0.6;
      ctx.beginPath();
      ctx.moveTo(x + s / 2, y + s * 0.1); ctx.lineTo(x + s * 0.85, y + s / 2); ctx.lineTo(x + s / 2, y + s * 0.9); ctx.lineTo(x + s * 0.15, y + s / 2);
      ctx.closePath(); ctx.fill();
      break;
    default:
      break;
  }
  ctx.restore();
}

const COLS = 30, ROWS = 22;

function drawPreview(canvas: HTMLCanvasElement, rows: string[]): void {
  const s = 6;
  canvas.width = COLS * s; canvas.height = ROWS * s;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  g.addColorStop(0, '#1e2a4a'); g.addColorStop(0.6, '#121a30'); g.addColorStop(1, '#0b0f1a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let r = 0; r < ROWS; r++) {
    const line = rows[r] ?? '';
    for (let c = 0; c < COLS; c++) {
      const ch = line[c];
      if (ch && ch !== '.' && ch !== ' ') drawTile(ctx, ch, c * s, r * s, s);
    }
  }
}

function swatch(ch: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const s = 28;
  c.width = s * 2; c.height = s * 2;
  const ctx = c.getContext('2d');
  if (ctx) drawTile(ctx, ch, s * 0.4, s * 0.4, s * 1.2);
  return c;
}

function isTextInput(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const t = (el as HTMLInputElement).type;
    return !['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file'].includes(t);
  }
  return (el as HTMLElement).isContentEditable === true;
}

function reducedMotion(): boolean {
  return document.body.classList.contains('reduced-motion') ||
    (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

export class GameUI {
  private cb: GameUICallbacks;
  private root: HTMLDivElement;
  private scroll: HTMLDivElement;
  private screen: UiScreen | null = null;
  private confirm: string | null = null;
  private lastTitle: TitleState | null = null;
  private lastPause: PauseInfo | null = null;
  private lastVictory: VictoryInfo | null = null;
  private lastFloors: FloorPreview[] = [];
  private backTo: 'title' | 'pause' = 'title';
  private statusEl: HTMLElement | null = null;
  private lastActivate = 0;

  constructor(cb: GameUICallbacks) {
    this.cb = cb;
    this.root = h('div', 'gu-root');
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.scroll = h('div', 'gu-scroll');
    this.root.append(h('div', 'gu-backdrop'), this.scroll);
    document.body.appendChild(this.root);
  }

  get active(): UiScreen | null { return this.screen; }

  // ---------- core ----------
  private btn(label: string, fn: () => void, opts: { cls?: string; icon?: string; sub?: string; hint?: string; id?: string } = {}): HTMLButtonElement {
    const b = h('button', 'gu-btn' + (opts.cls ? ' ' + opts.cls : ''));
    b.type = 'button';
    if (opts.id) b.dataset.gid = opts.id;
    if (opts.icon) b.append(h('span', 'gu-ico', opts.icon));
    if (opts.sub || opts.hint) {
      b.append(h('span', 'gu-btn-col', h('span', '', label),
        opts.sub ? h('span', 'gu-sub', opts.sub) : null,
        opts.hint ? h('span', 'gu-hint', opts.hint) : null));
    } else {
      b.append(h('span', '', label));
    }
    b.addEventListener('click', () => this.activate(fn));
    return b;
  }

  private activate(fn: () => void): void {
    const now = performance.now();
    if (now - this.lastActivate < 220) return; // swallow native+programmatic double activation
    this.lastActivate = now;
    this.cb.onUiSound?.();
    fn();
  }

  private render(screen: UiScreen, build: () => HTMLElement, label: string): void {
    const same = this.screen === screen;
    const wasOpen = this.screen !== null;
    const prevFocus = document.activeElement as HTMLElement | null;
    const focusId = same && prevFocus && this.root.contains(prevFocus) ? prevFocus.dataset.gid : undefined;
    const scrollTop = same ? this.scroll.scrollTop : 0;
    if (!same) this.confirm = null;

    this.screen = screen;
    this.statusEl = null;
    const el = build();
    if (same) el.classList.add('gu-noanim');
    this.scroll.replaceChildren(el);
    this.scroll.scrollTop = scrollTop;
    this.root.setAttribute('aria-label', label);
    this.root.classList.toggle('gu-victory-bg', screen === 'victory');
    this.root.classList.add('gu-visible');
    const bd = this.root.firstElementChild as HTMLElement;
    bd.style.animation = wasOpen ? 'none' : '';
    document.body.classList.add('ui-open');

    if (focusId) {
      const t = this.root.querySelector<HTMLElement>(`[data-gid="${focusId}"]`);
      if (t) { t.focus({ preventScroll: true }); return; }
    }
    if (same && !(prevFocus && this.root.contains(prevFocus))) return;
    this.autoFocus();
  }

  private autoFocus(): void {
    const ae = document.activeElement;
    if (isTextInput(ae)) return;
    // don't steal focus from another modal that is open on top of us
    if (ae && ae !== document.body && !this.root.contains(ae) && ae.tagName !== 'CANVAS' && ae.closest('[role="dialog"], .modal, [id$="-modal"]')) return;
    const first = this.focusables()[0];
    first?.focus({ preventScroll: true });
  }

  private focusables(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll<HTMLButtonElement>('button')).filter(
      (b) => !b.disabled && b.getClientRects().length > 0,
    );
  }

  hideAll(): void {
    this.screen = null;
    this.confirm = null;
    this.statusEl = null;
    const ae = document.activeElement as HTMLElement | null;
    if (ae && this.root.contains(ae)) ae.blur();
    this.root.classList.remove('gu-visible', 'gu-victory-bg');
    this.scroll.replaceChildren();
    document.body.classList.remove('ui-open');
  }

  private setConfirm(id: string | null, rerender: () => void, focusSel?: string): void {
    this.confirm = id;
    rerender();
    const sel = focusSel ?? (id ? '.gu-confirm .gu-btn' : null);
    if (sel) this.root.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  }

  private confirmBox(text: string, yesLabel: string, onYes: () => void, onNo: () => void): HTMLElement {
    const box = h('div', 'gu-confirm', h('p', '', text));
    box.setAttribute('role', 'alertdialog');
    box.append(h('div', 'gu-grid2',
      this.btn(yesLabel, onYes, { cls: 'gu-yes', id: 'confirm-yes' }),
      this.btn('Cancel', onNo, { id: 'confirm-no' })));
    return box;
  }

  // ---------- TITLE ----------
  showTitle(s: TitleState): void {
    this.lastTitle = s;
    const rerender = () => this.render('title', () => this.buildTitle(s), 'Main menu');
    rerender();
  }

  private buildTitle(s: TitleState): HTMLElement {
    const rerender = () => this.render('title', () => this.buildTitle(s), 'Main menu');
    const badges = h('div', 'gu-chips');
    if (s.presetLabel) badges.append(h('span', 'gu-chip gu-gold', s.presetLabel));
    if (s.mirror) badges.append(h('span', 'gu-chip gu-blue', '⇄ Mirror'));

    const hero = h('div', 'gu-hero',
      svg(CROWN_SVG, 'gu-crown'),
      h('h1', 'gu-logo', h('span', '', 'Crown'), h('span', '', 'Climb')),
      h('p', 'gu-tagline', `${s.floors} floors • ${s.towerName}`),
      badges.childElementCount ? badges : null,
    );

    const menu = h('div', 'gu-menu');
    if (s.hasRun) {
      menu.append(this.btn('Continue', () => this.cb.onContinue(), { cls: 'gu-primary', icon: '▶', sub: s.runSummary, id: 'continue' }));
      if (this.confirm === 'newgame') {
        menu.append(this.confirmBox('Start over? Your current run will be lost.', 'Confirm',
          () => { this.confirm = null; this.cb.onNewGame(); },
          () => this.setConfirm(null, rerender, '[data-gid="newgame"]')));
      } else {
        menu.append(this.btn('New Game', () => this.setConfirm('newgame', rerender), { icon: '✦', id: 'newgame' }));
      }
    } else {
      menu.append(this.btn('Play', () => this.cb.onNewGame(), { cls: 'gu-primary', icon: '▶', id: 'play' }));
    }
    menu.append(
      this.btn('Floor Select', () => this.openFloors('title'), { icon: '\u{1F5FA}', hint: 'Practice any floor', id: 'floors' }),
      h('div', 'gu-grid2',
        this.btn('How to Play', () => this.showHowTo('title'), { icon: '?', id: 'howto' }),
        this.btn('Settings', () => this.cb.onSettings(), { icon: '⚙', id: 'settings' }),
        this.btn('Leaderboard', () => this.cb.onLeaderboard(), { icon: '\u{1F3C6}', id: 'board' }),
        this.btn('Multiplayer', () => this.cb.onMultiplayer(), { icon: '\u{1F465}', id: 'mp' }),
      ),
    );
    if (s.devTools) menu.append(this.btn('Level Editor', () => this.cb.onEditor(), { cls: 'gu-ghost', icon: '✎', id: 'editor' }));

    const footer = h('div', 'gu-footer',
      s.lifetime ? h('span', 'gu-stat', s.lifetime) : null,
      h('span', 'gu-press', 'Press ', h('span', 'gu-kbd', 'Space'), ' to start'),
    );

    return h('div', 'gu-screen gu-title', h('div', 'gu-title-layout', hero, menu), footer);
  }

  // ---------- PAUSE ----------
  showPause(p: PauseInfo): void {
    this.lastPause = p;
    this.render('pause', () => this.buildPause(p), 'Paused');
  }

  private buildPause(p: PauseInfo): HTMLElement {
    const rerender = () => this.render('pause', () => this.buildPause(this.lastPause ?? p), 'Paused');
    const chips = h('div', 'gu-chips',
      p.floorText ? h('span', 'gu-chip gu-mono gu-gold', p.floorText) : null,
      p.timeText ? h('span', 'gu-chip gu-mono', '⏱ ' + p.timeText) : null,
      p.practice ? h('span', 'gu-chip gu-purple', 'Practice') : null,
    );
    const head = h('div', 'gu-pause-head', h('h2', 'gu-h2', 'Paused'), chips);

    const toggle = (label: string, icon: string, on: boolean, fn: () => void, id: string) => {
      const b = this.btn('', fn, { cls: 'gu-toggle' + (on ? '' : ' gu-off'), id });
      b.replaceChildren(h('span', 'gu-lbl', h('span', 'gu-ico', icon), label), h('span', 'gu-state', on ? 'ON' : 'OFF'));
      b.setAttribute('aria-pressed', String(on));
      return b;
    };

    const main = h('div', 'gu-stack gu-pmain',
      this.btn('Resume', () => this.cb.onResume(), { cls: 'gu-primary', icon: '▶', id: 'resume' }),
      this.btn('Floor Select', () => this.openFloors('pause'), { icon: '\u{1F5FA}', id: 'floors' }),
      this.btn('Settings', () => this.cb.onSettings(), { icon: '⚙', id: 'settings' }),
      this.btn('Leaderboard', () => this.cb.onLeaderboard(), { icon: '\u{1F3C6}', id: 'board' }),
      this.btn('Multiplayer', () => this.cb.onMultiplayer(), { icon: '\u{1F465}', id: 'mp' }),
      this.btn('How to Play', () => this.showHowTo('pause'), { icon: '?', id: 'howto' }),
      this.btn('Save', () => this.cb.onSave(), { icon: '\u{1F4BE}', id: 'save' }),
    );
    const toggles = h('div', 'gu-grid2',
      toggle('Sound', '\u{1F50A}', !p.muted, () => this.cb.onToggleMute(), 'sound'),
      toggle('Music', '♫', !p.musicMuted, () => this.cb.onToggleMusic(), 'music'),
    );
    const tail = h('div', 'gu-stack');
    if (this.confirm === 'restart') {
      tail.append(this.confirmBox('Restart the run from Floor 1? Progress will be lost.', 'Restart',
        () => { this.confirm = null; this.cb.onRestartRun(); },
        () => this.setConfirm(null, rerender, '[data-gid="restart"]')));
    } else {
      tail.append(this.btn('Restart Run', () => this.setConfirm('restart', rerender), { cls: 'gu-danger', icon: '↺', id: 'restart' }));
    }
    const tail2 = h('div', 'gu-grid2',
      p.devTools ? this.btn('Developer Tools', () => this.cb.onDevPanel(), { cls: 'gu-ghost', icon: '\u{1F6E0}', id: 'dev' }) : null,
      this.btn('Quit to Title', () => this.cb.onQuitToTitle(), { cls: 'gu-ghost', icon: '⏏', id: 'quit' }),
    );
    if (!p.devTools) tail2.style.gridTemplateColumns = '1fr';

    return h('div', 'gu-screen gu-pause', h('div', 'gu-card', head, main, h('div', 'gu-sep'), toggles, tail, tail2));
  }

  // ---------- VICTORY ----------
  showVictory(v: VictoryInfo): void {
    this.lastVictory = v;
    this.render('victory', () => this.buildVictory(v), v.practice ? 'Practice complete' : 'Summit reached');
  }

  setVictoryStatus(text: string): void {
    if (this.lastVictory) this.lastVictory = { ...this.lastVictory, status: text };
    if (this.statusEl) this.statusEl.textContent = text;
  }

  private buildVictory(v: VictoryInfo): HTMLElement {
    const tile = (val: string | number, label: string) => h('div', 'gu-tile', h('b', '', String(val)), h('span', '', label));
    const status = h('p', 'gu-status', v.status || '');
    status.setAttribute('aria-live', 'polite');
    this.statusEl = status;

    const left = h('div', 'gu-vleft',
      svg(CROWN_SVG, 'gu-crown'),
      h('h2', 'gu-h2', v.practice ? 'Practice Complete' : 'Summit Reached!'),
      h('div', 'gu-bigtime', v.time),
      v.pbText ? h('div', 'gu-pb' + (v.pbGood ? ' gu-good' : ''), v.pbText) : null,
    );
    const btns = h('div', 'gu-vbtns',
      this.btn('Play Again', () => this.cb.onVictoryAction('again'), { cls: 'gu-primary', icon: '↻', id: 'again' }),
      this.btn('Share Card', () => this.cb.onVictoryAction('share'), { icon: '\u{1F4E4}', id: 'share' }),
      v.practice ? null : this.btn('Submit Score', () => this.cb.onVictoryAction('submit'), { icon: '⬆', id: 'submit' }),
      this.btn('Leaderboard', () => this.cb.onVictoryAction('board'), { icon: '\u{1F3C6}', id: 'board' }),
      this.btn('Title', () => this.cb.onVictoryAction('title'), { cls: 'gu-ghost', icon: '⌂', id: 'title' }),
    );
    const right = h('div', 'gu-vright',
      h('div', 'gu-tiles', tile(v.jumps, 'Jumps'), tile(v.falls, 'Falls'), tile(v.relics, 'Relics')),
      v.note ? h('p', 'gu-note', v.note) : null,
      status,
      btns,
    );
    const card = h('div', 'gu-card', left, right);
    const screen = h('div', 'gu-screen gu-victory', card);
    if (!reducedMotion()) {
      const conf = h('div', 'gu-confetti');
      const colors = ['#f6d55c', '#ecc94b', '#fff3b0', '#b794f4', '#63b3ed', '#68d391', '#fc8181'];
      for (let i = 0; i < 46; i++) {
        const p = document.createElement('i');
        p.style.setProperty('--x', `${Math.random() * 100}%`);
        p.style.setProperty('--sx', `${(Math.random() - 0.5) * 160}px`);
        p.style.setProperty('--r', `${(Math.random() - 0.5) * 1440}deg`);
        p.style.setProperty('--d', `${3 + Math.random() * 3.5}s`);
        p.style.setProperty('--dl', `${-Math.random() * 6}s`);
        p.style.setProperty('--c', colors[i % colors.length]);
        conf.append(p);
      }
      const wrap = h('div', '', conf);
      wrap.style.cssText = 'position:fixed;inset:0;pointer-events:none;';
      screen.append(wrap);
    }
    return screen;
  }

  // ---------- FLOOR SELECT ----------
  /** Provide floor previews up-front so the Floor Select button works without a round-trip. */
  setFloors(floors: FloorPreview[]): void { this.lastFloors = floors; }

  private openFloors(backTo: 'title' | 'pause'): void {
    if (this.cb.onFloorSelect) this.cb.onFloorSelect(backTo);
    else this.showFloorSelect(this.lastFloors, backTo);
  }

  showFloorSelect(floors: FloorPreview[], backTo: 'title' | 'pause'): void {
    this.lastFloors = floors;
    this.backTo = backTo;
    this.render('floors', () => this.buildFloors(floors), 'Floor select');
  }

  private goBack(): void {
    if (this.backTo === 'pause' && this.lastPause) this.showPause(this.lastPause);
    else if (this.lastTitle) this.showTitle(this.lastTitle);
    else if (this.lastPause) this.showPause(this.lastPause);
    else this.hideAll();
  }

  private topbar(title: string, sub: string): HTMLElement {
    return h('div', 'gu-topbar',
      this.btn('Back', () => this.goBack(), { cls: 'gu-back', icon: '←', id: 'back' }),
      h('div', 'gu-ttl', h('h2', 'gu-h2', title), sub ? h('p', '', sub) : null),
    );
  }

  private buildFloors(floors: FloorPreview[]): HTMLElement {
    const grid = h('div', 'gu-fgrid');
    const sorted = [...floors].sort((a, b) => b.floor - a.floor);
    sorted.forEach((f, i) => {
      const card = h('button', 'gu-floor');
      card.type = 'button';
      card.dataset.gid = `floor-${f.floor}`;
      card.style.setProperty('--i', String(Math.min(i, 24)));
      card.setAttribute('aria-label', `Floor ${f.floor}: ${f.name}${f.best ? ', best ' + f.best : ''}`);
      const cv = document.createElement('canvas');
      drawPreview(cv, f.rows);
      const map = h('div', 'gu-map', cv, h('span', 'gu-fnum', String(f.floor)), f.isNew ? h('span', 'gu-ribbon', 'NEW') : null);
      const chips = h('div', 'gu-chips');
      for (const feat of f.features) chips.append(h('span', 'gu-chip', feat));
      card.append(map, h('div', 'gu-fname', f.name));
      if (f.features.length) card.append(chips);
      card.append(f.best ? h('div', 'gu-best', 'Best ', h('b', '', f.best)) : h('div', 'gu-best', 'Not cleared yet'));
      card.addEventListener('click', () => this.activate(() => this.cb.onPractice(f.floor)));
      grid.append(card);
    });
    const body = sorted.length ? grid : h('div', 'gu-card gu-empty', 'No floors available yet.');
    return h('div', 'gu-screen gu-floors', this.topbar('Floor Select', 'Practice any floor — runs here don’t affect your main climb'), body);
  }

  // ---------- HOW TO PLAY ----------
  showHowTo(backTo: 'title' | 'pause'): void {
    this.backTo = backTo;
    this.render('howto', () => this.buildHowTo(), 'How to play');
  }

  private buildHowTo(): HTMLElement {
    const knight = (x: number, y: number, squash = 1) =>
      `<g transform="translate(${x} ${y}) scale(1 ${squash})"><rect x="-7" y="-16" width="14" height="16" rx="3" fill="#a0aec0"/><rect x="-5" y="-13" width="10" height="4" rx="1" fill="#1a202c"/><rect x="-7" y="-19" width="14" height="4" rx="2" fill="#f6d55c"/></g>`;
    const step = (art: string, title: string, text: string) =>
      h('div', 'gu-step', svg(art), h('b', '', title), h('p', '', text));
    const steps = h('div', 'gu-steps',
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="150" height="12" fill="#4a5568"/>${knight(75, 62, 0.7)}
        <rect x="40" y="10" width="70" height="9" rx="4.5" fill="#1a202c" stroke="#f6d55c" stroke-width="1.5"/><rect x="42" y="12" width="46" height="5" rx="2.5" fill="#f6d55c"/></svg>`,
        'Hold to charge', 'Hold jump to build power. The longer you hold, the higher and farther you go.'),
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="50" height="12" fill="#4a5568"/><rect x="100" y="34" width="50" height="40" fill="#4a5568"/>
        <path d="M25 58 Q70 -10 122 30" fill="none" stroke="#f6d55c" stroke-width="2" stroke-dasharray="5 5"/>${knight(25, 62)}</svg>`,
        'Release to jump', 'Aim left or right, then let go. Once airborne there is no air control — commit!'),
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="150" height="12" fill="#4a5568"/><rect x="128" y="0" width="22" height="62" fill="#4a5568"/>
        <path d="M30 58 L126 18 L80 56" fill="none" stroke="#63b3ed" stroke-width="2" stroke-dasharray="5 5"/>${knight(30, 62)}</svg>`,
        'Wall bounce', 'Hit a wall mid-air and you bounce off it. Use bounces to reach tricky ledges.'),
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="150" height="12" fill="#4a5568"/>
        <path d="M75 4 L75 44" stroke="#fc8181" stroke-width="2" stroke-dasharray="4 4"/>${knight(75, 62, 0.35)}<text x="98" y="52" fill="#fc8181" font-size="13" font-weight="800" font-family="Inter,sans-serif">SPLAT</text></svg>`,
        'Big falls splat', 'Falling a long way stuns you briefly. Falls can drop you whole floors.'),
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="150" height="12" fill="#4a5568"/>${knight(75, 62)}
        <circle cx="112" cy="26" r="16" fill="none" stroke="#68d391" stroke-width="2.5"/><path d="M104 26 l6 6 l11 -12" fill="none" stroke="#68d391" stroke-width="3" stroke-linecap="round"/></svg>`,
        'Auto-save', 'Your climb saves every time you land, so you can quit any time.'),
    );

    const legendData: [string, string, string][] = [
      ['#', 'Stone', 'solid ground and walls'],
      ['I', 'Ice', 'slippery — you slide on landing'],
      ['S', 'Snow', 'soft and grippy'],
      ['/', 'Slopes', 'you slide down them'],
      ['D', 'Decoy', 'looks solid, but you pass through'],
      ['H', 'Hidden wall', 'invisible until you find it'],
      ['B', 'Spring moss', 'bounces + boosted jump'],
      ['=', 'One-way ledge', 'jump up through from below'],
      ['C', 'Crumble', 'falls ~1s after you stand on it'],
      ['G', 'Gear blocks', 'swap with their partner every 2s'],
      ['>', 'Belts', 'carry you along while standing'],
      ['^', 'Updrafts', 'gusting lift pushes you upward'],
      ['R', 'Relics', 'hidden collectibles'],
    ];
    const legend = h('div', 'gu-legend');
    for (const [ch, name, desc] of legendData) {
      legend.append(h('div', 'gu-leg', swatch(ch), h('div', '', h('b', '', name), h('br'), h('span', '', desc))));
    }

    const k = (t: string) => h('span', 'gu-kbd', t);
    const li = (...c: Child[]) => h('li', '', ...c);
    const ctrls = h('div', 'gu-ctrls',
      h('div', 'gu-ctrl', h('h4', '', '⌨ Keyboard'), h('ul', '',
        li(k('Space'), '/', k('W'), '/', k('↑'), ' hold to charge, release to jump'),
        li(k('A'), k('D'), '/', k('←'), k('→'), ' aim direction'),
        li(k('Esc'), '/', k('P'), ' pause'))),
      h('div', 'gu-ctrl', h('h4', '', '\u{1F446} Touch'), h('ul', '',
        li('Use the on-screen ← JUMP → buttons'),
        li('or drag anywhere to aim, release to jump'),
        li('MENU button to pause'))),
      h('div', 'gu-ctrl', h('h4', '', '\u{1F3AE} Gamepad'), h('ul', '',
        li(k('A'), ' hold to charge, release to jump'),
        li('Stick / D-pad to aim'),
        li(k('Start'), ' pause • D-pad + ', k('A'), ' navigate menus'))),
    );

    const card = h('div', 'gu-card',
      h('div', '', h('h3', 'gu-h3', 'The basics'), steps),
      h('div', '', h('h3', 'gu-h3', 'Blocks'), legend),
      h('div', '', h('h3', 'gu-h3', 'Controls'), ctrls),
    );
    return h('div', 'gu-screen gu-howto', this.topbar('How to Play', 'Climb the tower. Reach the crown.'), card);
  }

  // ---------- input ----------
  handleKey(code: string): boolean {
    if (!this.screen) return false;
    if (isTextInput(document.activeElement)) return false;
    const ae = document.activeElement as HTMLElement | null;
    const inside = !!ae && this.root.contains(ae);

    switch (code) {
      case 'Escape':
        if (this.confirm) {
          const id = this.confirm === 'restart' ? 'restart' : 'newgame';
          this.confirm = null;
          if (this.screen === 'pause' && this.lastPause) this.showPause(this.lastPause);
          else if (this.screen === 'title' && this.lastTitle) this.showTitle(this.lastTitle);
          this.root.querySelector<HTMLElement>(`[data-gid="${id}"]`)?.focus({ preventScroll: true });
          return true;
        }
        if (this.screen === 'floors' || this.screen === 'howto') { this.cb.onUiSound?.(); this.goBack(); return true; }
        if (this.screen === 'pause') { this.cb.onUiSound?.(); this.cb.onResume(); return true; }
        return true;
      case 'Enter':
      case 'NumpadEnter':
      case 'Space': {
        if (inside && ae instanceof HTMLButtonElement) { ae.click(); return true; }
        const first = this.focusables()[0];
        if (first) first.click();
        return true;
      }
      case 'ArrowUp':
      case 'ArrowDown':
      case 'ArrowLeft':
      case 'ArrowRight':
        this.moveFocus(code, inside ? ae : null);
        return true;
      default:
        return false;
    }
  }

  private moveFocus(code: string, cur: HTMLElement | null): void {
    const list = this.focusables();
    if (!list.length) return;
    if (!cur) { list[0].focus(); return; }
    const idx = list.indexOf(cur);

    if (this.screen === 'floors' && cur.classList.contains('gu-floor')) {
      const cards = list.filter((e) => e.classList.contains('gu-floor'));
      const ci = cards.indexOf(cur);
      const top0 = cards[0].offsetTop;
      let cols = 0;
      while (cols < cards.length && cards[cols].offsetTop === top0) cols++;
      cols = Math.max(1, cols);
      let ni = ci;
      if (code === 'ArrowLeft') ni = ci - 1;
      else if (code === 'ArrowRight') ni = ci + 1;
      else if (code === 'ArrowUp') ni = ci - cols;
      else ni = Math.min(cards.length - 1, ci + cols);
      if (ni < 0) { list[0].focus(); return; } // back button
      if (ni >= cards.length) ni = cards.length - 1;
      if (ni !== ci || code === 'ArrowDown') { cards[ni].focus(); cards[ni].scrollIntoView({ block: 'nearest' }); }
      return;
    }

    const forward = code === 'ArrowDown' || code === 'ArrowRight';
    const ni = idx < 0 ? 0 : (idx + (forward ? 1 : -1) + list.length) % list.length;
    list[ni].focus();
    list[ni].scrollIntoView({ block: 'nearest' });
  }
}
