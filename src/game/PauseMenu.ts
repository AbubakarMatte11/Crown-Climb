import { GAME_CONFIG } from '../config/constants';

export type PauseAction =
  | 'resume'
  | 'settings'
  | 'leaderboard'
  | 'multiplayer'
  | 'dev_panel'
  | 'toggle_mute'
  | 'toggle_music'
  | 'save'
  | 'reset'
  | 'title';

interface MenuItem {
  readonly action: PauseAction;
  readonly getLabel: (muted: boolean, musicMuted: boolean, confirmReset: boolean) => string;
  readonly devOnly?: boolean;
}

const MENU_ITEMS: readonly MenuItem[] = [
  { action: 'resume', getLabel: () => 'Resume Game' },
  { action: 'settings', getLabel: () => 'Settings' },
  { action: 'leaderboard', getLabel: () => 'Leaderboard' },
  { action: 'multiplayer', getLabel: () => 'Multiplayer Room' },
  { action: 'dev_panel', getLabel: () => 'Developer Config', devOnly: true },
  {
    action: 'toggle_mute',
    getLabel: (muted) => `All Audio: ${muted ? 'OFF' : 'ON'}`,
  },
  {
    action: 'toggle_music',
    getLabel: (_, musicMuted) => `Level Music: ${musicMuted ? 'OFF' : 'ON'}`,
  },
  { action: 'save', getLabel: () => 'Save Progress' },
  {
    action: 'reset',
    getLabel: (_m, _mm, confirm) => (confirm ? 'Really reset? Select again' : 'Reset Run (Floor 1)'),
  },
  { action: 'title', getLabel: () => 'Return to Title' },
];

const PANEL_W = 256;
const PANEL_Y = 14;
const ROW_HEIGHT = 25;
const ROW_START_Y = PANEL_Y + 44;

export class PauseMenu {
  private selectedIndex = 0;
  private feedbackText = '';
  private confirmReset = false;

  constructor(private readonly showDevItems: boolean) {}

  private get items(): readonly MenuItem[] {
    return MENU_ITEMS.filter((i) => !i.devOnly || this.showDevItems);
  }

  private get panelH(): number {
    return 44 + this.items.length * ROW_HEIGHT + 22;
  }

  private get panelX(): number {
    return (GAME_CONFIG.VIRTUAL_WIDTH - PANEL_W) / 2;
  }

  public open(): void {
    this.selectedIndex = 0;
    this.feedbackText = '';
    this.confirmReset = false;
  }

  public showFeedback(message: string): void {
    this.feedbackText = message;
  }

  /** Reset needs two selections in a row */
  private choose(index: number): PauseAction | null {
    const action = this.items[index].action;
    if (action === 'reset') {
      if (!this.confirmReset) {
        this.confirmReset = true;
        return null;
      }
      this.confirmReset = false;
      return 'reset';
    }
    this.confirmReset = false;
    return action;
  }

  public handleKeyDown(code: string): PauseAction | null {
    const n = this.items.length;
    if (code === 'Escape') return 'resume';
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.selectedIndex = (this.selectedIndex - 1 + n) % n;
      this.feedbackText = '';
      this.confirmReset = false;
      return null;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.selectedIndex = (this.selectedIndex + 1) % n;
      this.feedbackText = '';
      this.confirmReset = false;
      return null;
    }
    if (code === 'Enter' || code === 'Space') {
      return this.choose(this.selectedIndex);
    }
    return null;
  }

  public handlePointer(logicalX: number, logicalY: number): PauseAction | null {
    if (logicalX < this.panelX + 14 || logicalX > this.panelX + PANEL_W - 14) {
      return null;
    }
    for (let i = 0; i < this.items.length; i++) {
      const top = ROW_START_Y + i * ROW_HEIGHT;
      if (logicalY >= top && logicalY <= top + ROW_HEIGHT - 3) {
        if (this.selectedIndex !== i) this.confirmReset = false;
        this.selectedIndex = i;
        return this.choose(i);
      }
    }
    return null;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    muted: boolean,
    musicMuted: boolean
  ): void {
    const cx = GAME_CONFIG.VIRTUAL_WIDTH / 2;
    const items = this.items;

    ctx.fillStyle = 'rgba(8, 11, 18, 0.8)';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    ctx.save();
    ctx.fillStyle = '#141a28';
    ctx.beginPath();
    ctx.roundRect(this.panelX, PANEL_Y, PANEL_W, this.panelH, 8);
    ctx.fill();
    ctx.strokeStyle = '#3b4a66';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f6d55c';
    ctx.font = '700 16px "Inter", system-ui, sans-serif';
    ctx.fillText('PAUSED', cx, PANEL_Y + 24);

    items.forEach((item, index) => {
      const top = ROW_START_Y + index * ROW_HEIGHT;
      const midY = top + (ROW_HEIGHT - 3) / 2;
      const isSelected = index === this.selectedIndex;
      const label = item.getLabel(muted, musicMuted, this.confirmReset && item.action === 'reset');

      if (isSelected) {
        ctx.fillStyle = item.action === 'reset' && this.confirmReset ? 'rgba(229, 62, 62, 0.25)' : 'rgba(72, 187, 120, 0.18)';
        ctx.beginPath();
        ctx.roundRect(this.panelX + 16, top, PANEL_W - 32, ROW_HEIGHT - 3, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(104, 211, 145, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = item.action === 'reset' && this.confirmReset ? '#feb2b2' : '#68d391';
        ctx.font = '700 11px "Inter", system-ui, sans-serif';
        ctx.fillText(`▸  ${label}  ◂`, cx, midY);
      } else {
        ctx.fillStyle = '#cbd5e0';
        ctx.font = '500 11px "Inter", system-ui, sans-serif';
        ctx.fillText(label, cx, midY);
      }
    });

    if (this.feedbackText) {
      ctx.fillStyle = '#f6e05e';
      ctx.font = '600 10px "Inter", system-ui, sans-serif';
      ctx.fillText(this.feedbackText, cx, PANEL_Y + this.panelH - 11);
    }

    ctx.restore();
  }
}
