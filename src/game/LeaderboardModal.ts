import { GAME_CONFIG } from '../config/constants';
import { fetchBoard, type Entry } from '../net/LeaderboardClient';

export interface LeaderboardModalOptions {
  onRaceGhost: (replayId: string, name: string) => void;
  personalBestText?: string;
}

const SHOW_TOP = 20;

function formatTicks(ticks: number): string {
  const ms = (ticks / GAME_CONFIG.FIXED_FPS) * 1000;
  const totalTenths = Math.floor(ms / 100);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
}

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  style: Partial<CSSStyleDeclaration> = {},
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, style);
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Self-contained DOM modal listing the global top runs for a board. */
export class LeaderboardModal {
  private root: HTMLDivElement;
  private titleEl: HTMLHeadingElement;
  private pbEl: HTMLParagraphElement;
  private body: HTMLDivElement;
  private opts: LeaderboardModalOptions | null = null;
  private loadToken = 0;
  private lastFocus: Element | null = null;

  constructor() {
    this.root = el('div');
    this.root.className = 'modal hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });

    const card = el('div', { width: 'min(460px, 100%)', maxHeight: '86vh' });
    card.className = 'modal-card';

    this.titleEl = el('h2');
    this.pbEl = el('p');
    this.body = el('div', { overflowY: 'auto', minHeight: '80px', maxHeight: '56vh' });

    const actions = el('div');
    actions.className = 'modal-actions';
    const refreshBtn = el('button', {}, 'Refresh');
    refreshBtn.type = 'button';
    refreshBtn.addEventListener('click', () => void this.load());
    const closeBtn = el('button', {}, 'Close');
    closeBtn.type = 'button';
    closeBtn.addEventListener('click', () => this.close());
    actions.append(refreshBtn, closeBtn);

    card.append(this.titleEl, this.pbEl, this.body, actions);
    this.root.append(card);
    document.body.append(this.root);

    window.addEventListener(
      'keydown',
      (e) => {
        if (this.isOpen && e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.close();
        }
      },
      true
    );
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  private boardKey = '';

  public open(boardKey: string, title: string, opts: LeaderboardModalOptions): void {
    this.boardKey = boardKey;
    this.opts = opts;
    this.titleEl.textContent = title;
    this.pbEl.textContent = opts.personalBestText ?? '';
    this.pbEl.style.display = opts.personalBestText ? '' : 'none';
    this.lastFocus = document.activeElement;
    this.root.classList.remove('hidden');
    void this.load();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.loadToken++;
    this.root.classList.add('hidden');
    if (this.lastFocus instanceof HTMLElement) this.lastFocus.focus();
  }

  private setMessage(text: string): void {
    this.body.replaceChildren(
      el('p', { padding: '18px 0', textAlign: 'center', color: '#a0aec0', fontSize: '12px' }, text)
    );
  }

  /** Never rejects: every failure becomes a message in the modal. */
  private async load(): Promise<void> {
    const token = ++this.loadToken;
    this.setMessage('Loading…');
    let entries: Entry[] | null = null;
    try {
      entries = await fetchBoard(this.boardKey);
    } catch {
      entries = null;
    }
    if (token !== this.loadToken || !this.isOpen) return;
    if (entries === null) {
      const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
      this.setMessage(
        offline ? 'You are offline — the leaderboard needs a connection.' : 'Leaderboard unavailable right now. Try again later.'
      );
      return;
    }
    if (entries.length === 0) {
      this.setMessage('No verified runs yet. Be the first to the crown!');
      return;
    }
    this.renderTable(entries.slice(0, SHOW_TOP));
  }

  private renderTable(entries: Entry[]): void {
    const table = el('table', {
      width: '100%',
      borderCollapse: 'collapse',
      fontSize: '12px',
      fontVariantNumeric: 'tabular-nums',
    });
    const head = el('tr');
    const thStyle: Partial<CSSStyleDeclaration> = {
      textAlign: 'left',
      color: '#f6d55c',
      fontWeight: '700',
      padding: '4px 6px',
      borderBottom: '1px solid #39465e',
      position: 'sticky',
      top: '0',
      background: '#141926',
    };
    for (const label of ['#', 'Name', 'Time', 'Jumps', 'Falls', '']) {
      head.append(el('th', thStyle, label));
    }
    table.append(head);

    entries.forEach((entry, i) => {
      const row = el('tr', { borderBottom: '1px solid rgba(57, 70, 94, 0.45)' });
      const td: Partial<CSSStyleDeclaration> = { padding: '5px 6px', whiteSpace: 'nowrap' };
      const mono: Partial<CSSStyleDeclaration> = {
        ...td,
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
      };
      const rankColor = i === 0 ? '#f6d55c' : i === 1 ? '#e2e8f0' : i === 2 ? '#dd9a5b' : '#a0aec0';
      row.append(
        el('td', { ...td, color: rankColor, fontWeight: '700' }, String(i + 1)),
        el('td', { ...td, maxWidth: '110px', overflow: 'hidden', textOverflow: 'ellipsis' }, entry.name),
        el('td', mono, formatTicks(entry.ticks)),
        el('td', { ...mono, color: '#a0aec0' }, String(entry.jumps)),
        el('td', { ...mono, color: '#a0aec0' }, String(entry.falls))
      );
      const btnCell = el('td', { ...td, textAlign: 'right' });
      const btn = el(
        'button',
        {
          background: '#232c3d',
          color: '#e2e8f0',
          border: '1px solid #4a5568',
          borderRadius: '5px',
          padding: '3px 8px',
          fontSize: '11px',
          fontWeight: '600',
          cursor: 'pointer',
        },
        'Race ghost'
      );
      btn.type = 'button';
      btn.addEventListener('click', () => {
        const cb = this.opts?.onRaceGhost;
        this.close();
        cb?.(entry.id, entry.name);
      });
      btnCell.append(btn);
      row.append(btnCell);
      table.append(row);
    });

    this.body.replaceChildren(table);
  }
}
