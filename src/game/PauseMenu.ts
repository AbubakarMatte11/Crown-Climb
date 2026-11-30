import { GAME_CONFIG } from '../config/constants';

export type PauseAction =
  | 'resume'
  | 'multiplayer'
  | 'toggle_mute'
  | 'save'
  | 'reset'
  | 'title';

interface MenuItem {
  readonly action: PauseAction;
  readonly getLabel: (muted: boolean) => string;
}

const MENU_ITEMS: readonly MenuItem[] = [
  { action: 'resume', getLabel: () => 'Resume Game' },
  {
    action: 'toggle_mute',
    getLabel: (muted) => `Sound Effects: ${muted ? 'OFF' : 'ON'}`,
  },
  { action: 'save', getLabel: () => 'Save Progress' },
  { action: 'reset', getLabel: () => 'Reset Run (Floor 1)' },
  { action: 'title', getLabel: () => 'Return to Title' },
  { action: 'multiplayer', getLabel: () => 'Multiplayer Room' }
];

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
    if (code === 'Escape') {
      return 'resume';
    }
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

  public render(ctx: CanvasRenderingContext2D, muted: boolean): void {
    const cx = GAME_CONFIG.VIRTUAL_WIDTH / 2;

    // Dim backdrop
    ctx.fillStyle = 'rgba(10, 12, 18, 0.82)';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);

    // Menu panel
    const panelW = 240;
    const panelH = 242;
    const panelX = cx - panelW / 2;
    const panelY = 68;
    ctx.fillStyle = '#1a202c';
    ctx.fillRect(panelX, panelY, panelW, panelH);
    ctx.strokeStyle = '#4a5568';
    ctx.lineWidth = 2;
    ctx.strokeRect(panelX, panelY, panelW, panelH);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ecc94b';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PAUSED', cx, panelY + 32);

    ctx.font = '12px monospace';
    MENU_ITEMS.forEach((item, index) => {
      const y = panelY + 68 + index * 26;
      const isSelected = index === this.selectedIndex;

      if (isSelected) {
        ctx.fillStyle = '#2d3748';
        ctx.fillRect(panelX + 16, y - 14, panelW - 32, 20);
        ctx.fillStyle = '#68d391';
        ctx.fillText(`> ${item.getLabel(muted)} <`, cx, y);
      } else {
        ctx.fillStyle = '#cbd5e0';
        ctx.fillText(item.getLabel(muted), cx, y);
      }
    });

    if (this.feedbackText) {
      ctx.fillStyle = '#f6e05e';
      ctx.font = '11px monospace';
      ctx.fillText(this.feedbackText, cx, panelY + panelH - 12);
    }

    ctx.textAlign = 'left';
  }
}