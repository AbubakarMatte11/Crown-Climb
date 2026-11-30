import { GAME_CONFIG } from '../config/constants';

export type PauseAction =
  | 'resume'
  | 'multiplayer'
  | 'dev_panel'
  | 'toggle_mute'
  | 'toggle_music'
  | 'save'
  | 'reset'
  | 'title';

interface MenuItem {
  readonly action: PauseAction;
  readonly getLabel: (muted: boolean, musicMuted: boolean) => string;
}

const MENU_ITEMS: readonly MenuItem[] = [
  { action: 'resume', getLabel: () => 'Resume Game' },
  { action: 'multiplayer', getLabel: () => 'Multiplayer Room' },
  { action: 'dev_panel', getLabel: () => 'Developer Config' },
  {
    action: 'toggle_mute',
    getLabel: (muted) => `All Audio: ${muted ? 'OFF' : 'ON'}`,
  },
  {
    action: 'toggle_music',
    getLabel: (_, musicMuted) => `Level Music: ${musicMuted ? 'OFF' : 'ON'}`,
  },
  { action: 'save', getLabel: () => 'Save Progress' },
  { action: 'reset', getLabel: () => 'Reset Run (Floor 1)' },
  { action: 'title', getLabel: () => 'Return to Title' },
];

const PANEL_W = 248;
const PANEL_H = 290;
const PANEL_X = (GAME_CONFIG.VIRTUAL_WIDTH - PANEL_W) / 2;
const PANEL_Y = 32;
const ROW_START_Y = PANEL_Y + 52;
const ROW_HEIGHT = 26;

export class PauseMenu {
  private selectedIndex = 0;
  private feedbackText = '';

  public open(): void {
    this.selectedIndex = 0;
    this.feedbackText = '';
  }

  public showFeedback(message: string): void {
    this.feedbackText = message;
  }

  public handleKeyDown(code: string): PauseAction | null {
    if (code === 'Escape') return 'resume';
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.selectedIndex =
        (this.selectedIndex - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
      this.feedbackText = '';
      return null;
    }
    if (code === 'ArrowDown' || code === 'KeyS') {
      this.selectedIndex = (this.selectedIndex + 1) % MENU_ITEMS.length;
      this.feedbackText = '';
      return null;
    }
    if (code === 'Enter' || code === 'Space') {
      return MENU_ITEMS[this.selectedIndex].action;
    }
    return null;
  }

  public handlePointer(logicalX: number, logicalY: number): PauseAction | null {
    if (logicalX < PANEL_X + 14 || logicalX > PANEL_X + PANEL_W - 14) {
      return null;
    }
    for (let i = 0; i < MENU_ITEMS.length; i++) {
      const top = ROW_START_Y + i * ROW_HEIGHT;
      if (logicalY >= top && logicalY <= top + ROW_HEIGHT - 4) {
        this.selectedIndex = i;
        return MENU_ITEMS[i].action;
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

    ctx.fillStyle = 'rgba(8, 11, 18, 0.8)';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    ctx.save();
    ctx.fillStyle = '#141a28';
    ctx.beginPath();
    ctx.roundRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H, 8);
    ctx.fill();
    ctx.strokeStyle = '#3b4a66';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = '#f6d55c';
    ctx.font = '700 16px "Inter", system-ui, sans-serif';
    ctx.fillText('PAUSED', cx, PANEL_Y + 26);

    MENU_ITEMS.forEach((item, index) => {
      const top = ROW_START_Y + index * ROW_HEIGHT;
      const midY = top + (ROW_HEIGHT - 4) / 2;
      const isSelected = index === this.selectedIndex;

      if (isSelected) {
        ctx.fillStyle = 'rgba(72, 187, 120, 0.18)';
        ctx.beginPath();
        ctx.roundRect(PANEL_X + 16, top, PANEL_W - 32, ROW_HEIGHT - 4, 5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(104, 211, 145, 0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.fillStyle = '#68d391';
        ctx.font = '700 11px "Inter", system-ui, sans-serif';
        ctx.fillText(`▸  ${item.getLabel(muted, musicMuted)}  ◂`, cx, midY);
      } else {
        ctx.fillStyle = '#cbd5e0';
        ctx.font = '500 11px "Inter", system-ui, sans-serif';
        ctx.fillText(item.getLabel(muted, musicMuted), cx, midY);
      }
    });

    if (this.feedbackText) {
      ctx.fillStyle = '#f6e05e';
      ctx.font = '600 10px "Inter", system-ui, sans-serif';
      ctx.fillText(this.feedbackText, cx, PANEL_Y + PANEL_H - 12);
    }

    ctx.restore();
  }
}