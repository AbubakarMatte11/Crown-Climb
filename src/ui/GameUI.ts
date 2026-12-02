import './ui.css';

export interface TitleState { hasRun: boolean; runSummary: string; presetLabel: string; mirror: boolean; floors: number; lifetime: string; towerName: string }
export interface PauseInfo { muted: boolean; musicMuted: boolean; floorText: string; timeText: string }
export interface VictoryInfo { time: string; jumps: number; falls: number; pbText: string; pbGood: boolean; status: string; note: string }
export type UiScreen = 'title' | 'pause' | 'victory' | 'howto';
export interface GameUICallbacks {
  onContinue(): void; onNewGame(): void;
  onSettings(): void; onLeaderboard(): void; onMultiplayer(): void;
  onResume(): void; onRestartRun(): void; onQuitToTitle(): void; onSave(): void; onToggleMute(): void; onToggleMusic(): void;
  onVictoryAction(id: 'again' | 'share' | 'submit' | 'board' | 'title'): void;
  onUiSound?(): void;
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

// ---------- tile swatches (How to Play legend) ----------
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
    case 'B':
      ctx.fillStyle = '#48bb78'; ctx.fillRect(x, y, s, s);
      ctx.fillStyle = '#9ae6b4'; ctx.fillRect(x, y, s, Math.max(1, s * 0.25));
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
    case '~': // wind
      ctx.strokeStyle = 'rgba(190,227,248,0.85)'; ctx.lineWidth = Math.max(1, s * 0.1); ctx.lineCap = 'round';
      for (const [oy, len] of [[0.3, 0.7], [0.55, 0.5], [0.78, 0.62]] as const) {
        ctx.beginPath(); ctx.moveTo(x + s * 0.12, y + s * oy); ctx.lineTo(x + s * (0.12 + len), y + s * oy); ctx.stroke();
      }
      break;
    default:
      break;
  }
  ctx.restore();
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

let confirmSeq = 0;

export class GameUI {
  private cb: GameUICallbacks;
  private root: HTMLDivElement;
  private scroll: HTMLDivElement;
  private screen: UiScreen | null = null;
  private confirm: string | null = null;
  private lastTitle: TitleState | null = null;
  private lastPause: PauseInfo | null = null;
  private lastVictory: VictoryInfo | null = null;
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
    // Keyboard/gamepad navigation shows a focus ring even when :focus-visible would not (gamepad has no key events)
    this.root.addEventListener('pointerdown', () => this.root.classList.remove('gu-kbnav'), { passive: true });
    // Buttons are activated from keydown (handleKey); stop the native Space/Enter keyup click from firing a second time
    this.root.addEventListener('keyup', (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        if (!isTextInput(e.target as Element | null)) e.preventDefault();
      }
    });
    document.body.appendChild(this.root);
  }

  get active(): UiScreen | null { return this.screen; }

  // ---------- core ----------
  private btn(label: string, fn: () => void, opts: { cls?: string; icon?: string; sub?: string; id?: string } = {}): HTMLButtonElement {
    const b = h('button', 'gu-btn' + (opts.cls ? ' ' + opts.cls : ''));
    b.type = 'button';
    if (opts.id) b.dataset.gid = opts.id;
    if (opts.icon) b.append(h('span', 'gu-ico', opts.icon));
    if (opts.sub) {
      b.append(h('span', 'gu-btn-col', h('span', '', label), h('span', 'gu-sub', opts.sub)));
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
    const p = h('p', '', text);
    p.id = `gu-confirm-${++confirmSeq}`;
    const box = h('div', 'gu-confirm', p);
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-labelledby', p.id);
    box.append(h('div', 'gu-grid2',
      this.btn(yesLabel, onYes, { cls: 'gu-yes', id: 'confirm-yes' }),
      this.btn('Cancel', onNo, { id: 'confirm-no' })));
    return box;
  }

  // ---------- TITLE ----------
  showTitle(s: TitleState): void {
    this.lastTitle = s;
    this.render('title', () => this.buildTitle(s), 'Main menu');
  }

  private buildTitle(s: TitleState): HTMLElement {
    const rerender = () => this.render('title', () => this.buildTitle(s), 'Main menu');
    const badges = h('div', 'gu-chips');
    if (s.presetLabel) badges.append(h('span', 'gu-chip gu-gold', s.presetLabel));
    if (s.mirror) badges.append(h('span', 'gu-chip gu-blue', '⇄ Mirror'));

    const hero = h('div', 'gu-hero',
      svg(CROWN_SVG, 'gu-crown'),
      h('h1', 'gu-logo', h('span', '', 'Crown'), h('span', '', 'Climb')),
      h('p', 'gu-tagline', `Climb ${s.floors} floors. Claim the crown.`),
      badges.childElementCount ? badges : null,
    );

    const menu = h('div', 'gu-menu');
    menu.append(s.hasRun
      ? this.btn('Continue', () => this.cb.onContinue(), { cls: 'gu-primary', icon: '▶', sub: s.runSummary, id: 'continue' })
      : this.btn('Play', () => this.cb.onNewGame(), { cls: 'gu-primary', icon: '▶', id: 'play' }));
    menu.append(h('div', 'gu-grid2',
      this.btn('How to Play', () => this.showHowTo('title'), { icon: '?', id: 'howto' }),
      this.btn('Settings', () => this.cb.onSettings(), { icon: '⚙', id: 'settings' }),
      this.btn('Leaderboard', () => this.cb.onLeaderboard(), { icon: '\u{1F3C6}', id: 'board' }),
      this.btn('Multiplayer', () => this.cb.onMultiplayer(), { icon: '\u{1F465}', id: 'mp' }),
    ));
    if (s.hasRun) {
      if (this.confirm === 'newgame') {
        menu.append(this.confirmBox('Start over? Your current run will be lost.', 'Start Over',
          () => { this.confirm = null; this.cb.onNewGame(); },
          () => this.setConfirm(null, rerender, '[data-gid="newgame"]')));
      } else {
        menu.append(this.btn('New Game', () => this.setConfirm('newgame', rerender), { cls: 'gu-ghost', icon: '✦', id: 'newgame' }));
      }
    }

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
      this.btn('Settings', () => this.cb.onSettings(), { icon: '⚙', id: 'settings' }),
      this.btn('Leaderboard', () => this.cb.onLeaderboard(), { icon: '\u{1F3C6}', id: 'board' }),
      this.btn('Multiplayer', () => this.cb.onMultiplayer(), { icon: '\u{1F465}', id: 'mp' }),
      this.btn('How to Play', () => this.showHowTo('pause'), { icon: '?', id: 'howto' }),
      this.btn('Save', () => this.cb.onSave(), { icon: '\u{1F4BE}', id: 'save' }),
    );
    // Sound / Music / Restart / Quit share one grid: 2 columns normally, 4 on short landscape phones
    const foot = h('div', 'gu-pfoot',
      toggle('Sound', '\u{1F50A}', !p.muted, () => this.cb.onToggleMute(), 'sound'),
      toggle('Music', '♫', !p.musicMuted, () => this.cb.onToggleMusic(), 'music'),
    );
    if (this.confirm === 'restart') {
      foot.append(this.confirmBox('Restart the run from Floor 1? Progress will be lost.', 'Restart',
        () => { this.confirm = null; this.cb.onRestartRun(); },
        () => this.setConfirm(null, rerender, '[data-gid="restart"]')));
    } else {
      foot.append(this.btn('Restart Run', () => this.setConfirm('restart', rerender), { cls: 'gu-danger', icon: '↺', id: 'restart' }));
    }
    foot.append(this.btn('Quit to Title', () => this.cb.onQuitToTitle(), { cls: 'gu-ghost', icon: '⏏', id: 'quit' }));

    return h('div', 'gu-screen gu-pause', h('div', 'gu-card', head, main, h('div', 'gu-sep'), foot));
  }

  // ---------- VICTORY ----------
  showVictory(v: VictoryInfo): void {
    this.lastVictory = v;
    this.render('victory', () => this.buildVictory(v), 'Summit reached');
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
      h('h2', 'gu-h2', 'Summit Reached!'),
      h('div', 'gu-bigtime', v.time),
      v.pbText ? h('div', 'gu-pb' + (v.pbGood ? ' gu-good' : ''), v.pbText) : null,
    );
    const btns = h('div', 'gu-vbtns',
      this.btn('Play Again', () => this.cb.onVictoryAction('again'), { cls: 'gu-primary', icon: '↻', id: 'again' }),
      this.btn('Share Card', () => this.cb.onVictoryAction('share'), { icon: '\u{1F4E4}', id: 'share' }),
      this.btn('Submit Score', () => this.cb.onVictoryAction('submit'), { icon: '⬆', id: 'submit' }),
      this.btn('Leaderboard', () => this.cb.onVictoryAction('board'), { icon: '\u{1F3C6}', id: 'board' }),
      this.btn('Title', () => this.cb.onVictoryAction('title'), { cls: 'gu-ghost', icon: '⌂', id: 'title' }),
    );
    const right = h('div', 'gu-vright',
      h('div', 'gu-tiles', tile(v.jumps, 'Jumps'), tile(v.falls, 'Falls')),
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

  // ---------- shared ----------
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
        'Release to jump', 'Aim left or right, then let go. Once airborne there is no air control, so commit!'),
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="150" height="12" fill="#4a5568"/><rect x="128" y="0" width="22" height="62" fill="#4a5568"/>
        <path d="M30 58 L126 18 L80 56" fill="none" stroke="#63b3ed" stroke-width="2" stroke-dasharray="5 5"/>${knight(30, 62)}</svg>`,
        'Wall bounce', 'Hit a wall mid-air and you bounce off it. Use bounces to reach tricky ledges.'),
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="150" height="12" fill="#4a5568"/>
        <path d="M75 4 L75 44" stroke="#fc8181" stroke-width="2" stroke-dasharray="4 4"/>${knight(75, 62, 0.35)}<text x="98" y="52" fill="#fc8181" font-size="13" font-weight="800" font-family="Inter,sans-serif">SPLAT</text></svg>`,
        'Big falls splat', 'Falling a long way stuns you briefly. Falls can drop you whole floors.'),
      step(`<svg viewBox="0 0 150 74"><rect x="0" y="62" width="150" height="12" fill="#4a5568"/>${knight(75, 62)}
        <circle cx="112" cy="26" r="16" fill="none" stroke="#68d391" stroke-width="2.5"/><path d="M104 26 l6 6 l11 -12" fill="none" stroke="#68d391" stroke-width="3" stroke-linecap="round"/></svg>`,
        'Auto-save', 'Progress saves automatically every time you land, so you can quit any time.'),
    );

    const legendData: [string, string, string][] = [
      ['#', 'Stone', 'solid ground and walls'],
      ['I', 'Ice', 'slippery: you keep sliding after landing'],
      ['S', 'Snow', 'soft: cushions landings, no walking'],
      ['/', 'Slopes', 'you slide down them'],
      ['B', 'Slime', 'bouncy: landing bounces you, and charge-jumping off it launches you much higher'],
      ['>', 'Moving belts', 'carry you along while you stand or charge'],
      ['~', 'Wind', 'on some floors, gusts push your jumps sideways'],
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
        li(k('Esc'), ' pause • keys can be rebound in Settings'))),
      h('div', 'gu-ctrl', h('h4', '', '\u{1F446} Touch'), h('ul', '',
        li('Hold JUMP to charge; hold ◀ or ▶ to aim, then release'),
        li('Drag mode (Settings): hold the right side to charge, drag to aim'),
        li('MENU button to pause'))),
      h('div', 'gu-ctrl', h('h4', '', '\u{1F3AE} Gamepad'), h('ul', '',
        li(k('A'), ' hold to charge, release to jump'),
        li('Stick / D-pad to aim'),
        li(k('Start'), ' pause • D-pad + ', k('A'), ' select • ', k('B'), ' back'))),
    );
    const tip = h('p', 'gu-tip', 'Stuck? Type ', k('goto'), ' while playing to teleport to any coordinates. Teleported runs don’t count for the leaderboard.');

    const card = h('div', 'gu-card',
      h('div', '', h('h3', 'gu-h3', 'The basics'), steps),
      h('div', '', h('h3', 'gu-h3', 'Blocks'), legend),
      h('div', '', h('h3', 'gu-h3', 'Controls'), ctrls, tip),
    );
    return h('div', 'gu-screen gu-howto', this.topbar('How to Play', 'Climb the tower. Reach the crown.'), card);
  }

  // ---------- input ----------
  handleKey(code: string): boolean {
    if (!this.screen) return false;
    if (isTextInput(document.activeElement)) return false;
    const ae = document.activeElement as HTMLElement | null;
    const inside = !!ae && this.root.contains(ae);
    if (code !== 'Escape' && code !== 'GamepadB') this.root.classList.add('gu-kbnav');

    switch (code) {
      case 'Escape':
      case 'GamepadB':
        if (this.confirm) {
          const id = this.confirm === 'restart' ? 'restart' : 'newgame';
          this.confirm = null;
          if (this.screen === 'pause' && this.lastPause) this.showPause(this.lastPause);
          else if (this.screen === 'title' && this.lastTitle) this.showTitle(this.lastTitle);
          this.root.querySelector<HTMLElement>(`[data-gid="${id}"]`)?.focus({ preventScroll: true });
          return true;
        }
        if (this.screen === 'howto') { this.cb.onUiSound?.(); this.goBack(); return true; }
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

  /** Spatial focus movement (works for the 2-4 column grids); falls back to linear order with wrap-around. */
  private moveFocus(code: string, cur: HTMLElement | null): void {
    const list = this.focusables();
    if (!list.length) return;
    const idx = cur ? list.indexOf(cur) : -1;
    if (idx < 0) { this.focusEl(list[0]); return; }

    const r = list[idx].getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const vertical = code === 'ArrowUp' || code === 'ArrowDown';
    const sign = code === 'ArrowDown' || code === 'ArrowRight' ? 1 : -1;
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < list.length; i++) {
      if (i === idx) continue;
      const b = list[i].getBoundingClientRect();
      const dx = b.left + b.width / 2 - cx;
      const dy = b.top + b.height / 2 - cy;
      const primary = (vertical ? dy : dx) * sign;
      if (primary <= 4) continue;
      let secondary: number;
      if (vertical) {
        // horizontal gap between the boxes (0 when they overlap in x)
        secondary = Math.max(0, b.left - r.right, r.left - b.right);
      } else {
        // left/right only moves within the same row
        if (b.bottom <= r.top + 4 || b.top >= r.bottom - 4) continue;
        secondary = Math.abs(dy);
      }
      const score = primary + secondary * 2;
      if (score < bestScore) { bestScore = score; best = list[i]; }
    }
    if (!best) {
      const forward = sign > 0;
      best = list[(idx + (forward ? 1 : -1) + list.length) % list.length];
    }
    this.focusEl(best);
  }

  private focusEl(el: HTMLElement): void {
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
