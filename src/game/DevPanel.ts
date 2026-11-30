import {
  applyDevConfigJson,
  devConfig,
  resetDevConfig,
  saveDevConfig,
  type DevPhysicsConfig,
  type EditorBrush,
} from '../config/devConfig';

export interface DevPanelActions {
  getTotalScreens: () => number;
  getPlayerPosition: () => { x: number; y: number; floor: number };
  teleportTo: (x: number, y: number) => void;
  teleportFloor: (floor: number) => void;
  teleportSummit: () => void;
  triggerVictory: () => void;
  resetRun: () => void;
  addTopFloor: () => void;
  removeTopFloor: () => void;
  resetTower: () => void;
  copyTowerTs: () => Promise<void>;
  onClose: () => void;
}

type DevTab = 'cheats' | 'physics' | 'levels' | 'config';

interface SliderDef {
  key: keyof DevPhysicsConfig;
  label: string;
  min: number;
  max: number;
  step: number;
}

const PHYSICS_SLIDERS: readonly SliderDef[] = [
  { key: 'timeScale', label: 'Game Speed (Time Scale)', min: 0.25, max: 2.0, step: 0.05 },
  { key: 'gravity', label: 'Gravity', min: 300, max: 2400, step: 25 },
  { key: 'walkSpeed', label: 'Walk Speed', min: 20, max: 260, step: 5 },
  { key: 'maxJumpVy', label: 'Max Jump Power', min: 250, max: 1100, step: 10 },
  { key: 'minJumpVy', label: 'Min Tap Hop', min: 60, max: 400, step: 10 },
  { key: 'jumpVx', label: 'Jump Horizontal Speed', min: 60, max: 320, step: 5 },
  { key: 'maxChargeTime', label: 'Max Charge Time (s)', min: 0.15, max: 1.5, step: 0.05 },
  { key: 'wallBounceRestitution', label: 'Wall Bounce Factor', min: 0, max: 1.2, step: 0.05 },
  { key: 'splatFallVelocity', label: 'Splat Threshold Velocity', min: 250, max: 1200, step: 25 },
  { key: 'iceFriction', label: 'Ice Friction', min: 10, max: 250, step: 5 },
  { key: 'snowWalkSpeed', label: 'Snow Walk Speed', min: 0, max: 100, step: 5 },
  { key: 'windStrength', label: 'Wind Force', min: 0, max: 400, step: 10 },
];

const BRUSHES: readonly { id: EditorBrush; label: string }[] = [
  { id: '#', label: 'Solid (#)' },
  { id: '.', label: 'Air (.)' },
  { id: 'I', label: 'Ice (I)' },
  { id: 'S', label: 'Snow (S)' },
  { id: '/', label: 'Slope (/)' },
  { id: '\\', label: 'Slope (\\)' },
  { id: 'TP', label: 'Click Warp' },
];

export class DevPanel {
  private readonly root: HTMLElement;
  private activeTab: DevTab = 'cheats';
  private statusMsg = 'Shortcut: Press ` or F2 anytime';

  constructor(private readonly actions: DevPanelActions) {
    const el = document.getElementById('dev-panel');
    if (!el) throw new Error('Fatal: #dev-panel container not found.');
    this.root = el;
  }

  public get isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  public open(): void {
    this.root.classList.remove('hidden');
    this.render();
  }

  public close(): void {
    this.root.classList.add('hidden');
    this.actions.onClose();
  }

  public toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }

  public setStatus(msg: string): void {
    this.statusMsg = msg;
    const el = this.root.querySelector<HTMLElement>('.dev-status');
    if (el) el.textContent = msg;
  }

  public render(): void {
    this.root.innerHTML = `
      <div class="dev-header">
        <h3>Developer Config</h3>
        <button type="button" class="dev-btn" id="dev-close-btn" style="flex:0">Close</button>
      </div>
      <div class="dev-tabs">
        ${(['cheats', 'physics', 'levels', 'config'] as DevTab[])
          .map(
            (t) =>
              `<button type="button" class="dev-tab ${
                this.activeTab === t ? 'is-active' : ''
              }" data-tab="${t}">${t.toUpperCase()}</button>`
          )
          .join('')}
      </div>
      <div class="dev-body">${this.renderTabBody()}</div>
      <div class="dev-status">${this.statusMsg}</div>
    `;

    this.bindEvents();
  }

  private renderTabBody(): string {
    if (this.activeTab === 'cheats') {
      const floors = this.actions.getTotalScreens();
      const floorButtons = Array.from({ length: floors }, (_, i) => i + 1)
        .map(
          (f) =>
            `<button type="button" class="dev-btn" data-warp-floor="${f}">Floor ${f}</button>`
        )
        .join('');

      return `
        <div class="dev-section">
          <div class="dev-section-title">Cheats & Debug</div>
          ${this.toggleRow('godModeNoSplat', 'God Mode (No Fall Splat)', devConfig.cheats.godModeNoSplat)}
          ${this.toggleRow('infiniteAirJump', 'Infinite Air Jump', devConfig.cheats.infiniteAirJump)}
          ${this.toggleRow('noclipFly', 'Noclip Free Fly (WASD / Arrows)', devConfig.cheats.noclipFly)}
          ${this.toggleRow('disableWind', 'Disable Floor Wind', devConfig.cheats.disableWind)}
          ${this.toggleRow('showHitboxes', 'Show Hitboxes & Zones', devConfig.cheats.showHitboxes)}
          ${this.toggleRow('showCoords', 'Show Live Telemetry / Coords', devConfig.cheats.showCoords)}
        </div>
        <div class="dev-section">
          <div class="dev-section-title">Quick Floor Warp</div>
          <div class="dev-btn-grid">
            ${floorButtons}
            <button type="button" class="dev-btn dev-btn--primary" id="dev-warp-summit">Summit</button>
          </div>
          <div class="dev-btn-row">
            <button type="button" class="dev-btn" id="dev-win-now">Instant Win</button>
            <button type="button" class="dev-btn dev-btn--danger" id="dev-reset-run">Reset Run</button>
          </div>
        </div>
        <div class="dev-section">
          <div class="dev-section-title">Quick Checkpoints</div>
          ${['1', '2', '3']
            .map((slot) => {
              const cp = devConfig.checkpoints[slot];
              const info = cp ? `F${cp.floor} (${Math.round(cp.x)},${Math.round(cp.y)})` : 'Empty';
              return `
                <div class="dev-btn-row" style="align-items:center">
                  <span style="min-width:92px;color:#94a3b8">Slot ${slot}: ${info}</span>
                  <button type="button" class="dev-btn" data-save-slot="${slot}">Save</button>
                  <button type="button" class="dev-btn" data-load-slot="${slot}" ${cp ? '' : 'disabled'}>Load</button>
                </div>`;
            })
            .join('')}
        </div>
      `;
    }

    if (this.activeTab === 'physics') {
      return `
        <div class="dev-section">
          <div class="dev-section-title">Live Physics Tuning</div>
          ${PHYSICS_SLIDERS.map((s) => {
            const val = devConfig.physics[s.key];
            return `
              <div class="dev-slider-row">
                <div class="dev-slider-label">
                  <span>${s.label}</span>
                  <span data-val-for="${s.key}">${val}</span>
                </div>
                <input type="range" data-physics-key="${s.key}" min="${s.min}" max="${s.max}" step="${s.step}" value="${val}" />
              </div>`;
          }).join('')}
        </div>
        <div class="dev-btn-row">
          <button type="button" class="dev-btn dev-btn--danger" id="dev-reset-physics">Reset Physics Defaults</button>
        </div>
      `;
    }

    if (this.activeTab === 'levels') {
      return `
        <div class="dev-section">
          <div class="dev-section-title">Live Canvas Tile Editor</div>
          ${this.toggleRow('tileEditMode', 'Enable Canvas Click/Drag Paint', devConfig.editor.tileEditMode)}
          ${this.toggleRow('showGrid', 'Show Tile Grid Overlay', devConfig.editor.showGrid)}
          <p style="color:#94a3b8;font-size:11px;line-height:1.4">
            Close drawer after enabling paint mode. Left-click/drag paints tiles on the canvas; right-click erases to Air. Edits auto-save locally.
          </p>
          <div class="dev-btn-grid">
            ${BRUSHES.map(
              (b) =>
                `<button type="button" class="dev-btn ${
                  devConfig.editor.brush === b.id ? 'is-selected' : ''
                }" data-brush="${b.id}">${b.label}</button>`
            ).join('')}
          </div>
        </div>
        <div class="dev-section">
          <div class="dev-section-title">Tower Floors (${this.actions.getTotalScreens()} Floors)</div>
          <div class="dev-btn-row">
            <button type="button" class="dev-btn dev-btn--primary" id="dev-add-floor">+ Add New Top Floor</button>
            <button type="button" class="dev-btn" id="dev-remove-floor">- Remove Top Floor</button>
          </div>
          <div class="dev-btn-row">
            <button type="button" class="dev-btn" id="dev-copy-tower">Copy Tower TS</button>
            <button type="button" class="dev-btn dev-btn--danger" id="dev-reset-tower">Reset Default Tower</button>
          </div>
        </div>
      `;
    }

    // Config Tab
    return `
      <div class="dev-section">
        <div class="dev-section-title">Import / Export Dev JSON</div>
        <div class="dev-btn-row">
          <button type="button" class="dev-btn dev-btn--primary" id="dev-copy-json">Copy Config JSON</button>
          <button type="button" class="dev-btn" id="dev-import-json">Paste / Import JSON</button>
        </div>
        <div class="dev-btn-row">
          <button type="button" class="dev-btn dev-btn--danger" id="dev-reset-all">Factory Reset All Dev Settings</button>
        </div>
      </div>
      <div class="dev-section">
        <div class="dev-section-title">Console & Typed Cheats</div>
        <p style="color:#94a3b8;font-size:11px;line-height:1.5">
          • Press <b>\`</b> or <b>F2</b> to toggle Dev Config<br/>
          • Type <b>goto</b> for Teleport modal<br/>
          • Type <b>coords</b>, <b>flymode</b>, <b>godmode</b>, <b>devmode</b><br/>
          • DevTools API: <code>window.__CROWN_DEV__</code>
        </p>
      </div>
    `;
  }

  private toggleRow(id: string, label: string, checked: boolean): string {
    return `
      <label class="dev-toggle">
        <span>${label}</span>
        <input type="checkbox" data-toggle-key="${id}" ${checked ? 'checked' : ''} />
      </label>
    `;
  }

  private bindEvents(): void {
    this.root.querySelector('#dev-close-btn')?.addEventListener('click', () => this.close());

    this.root.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.activeTab = btn.dataset.tab as DevTab;
        this.render();
      });
    });

    // Toggles
    this.root.querySelectorAll<HTMLInputElement>('[data-toggle-key]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.toggleKey!;
        if (key === 'tileEditMode') {
          devConfig.editor.tileEditMode = input.checked;
        } else if (key === 'showGrid') {
          devConfig.editor.showGrid = input.checked;
        } else if (key in devConfig.cheats) {
          (devConfig.cheats as unknown as Record<string, boolean>)[key] = input.checked;
        }
        saveDevConfig();
        this.setStatus(`${key}: ${input.checked ? 'ON' : 'OFF'}`);
      });
    });

    // Physics sliders
    this.root.querySelectorAll<HTMLInputElement>('[data-physics-key]').forEach((slider) => {
      slider.addEventListener('input', () => {
        const key = slider.dataset.physicsKey as keyof DevPhysicsConfig;
        const val = Number(slider.value);
        devConfig.physics[key] = val;
        const readout = this.root.querySelector<HTMLElement>(`[data-val-for="${key}"]`);
        if (readout) readout.textContent = String(val);
        saveDevConfig();
      });
    });

    // Floor warps
    this.root.querySelectorAll<HTMLButtonElement>('[data-warp-floor]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const floor = Number(btn.dataset.warpFloor);
        this.actions.teleportFloor(floor);
        this.setStatus(`Warped to Floor ${floor}`);
      });
    });

    this.root.querySelector('#dev-warp-summit')?.addEventListener('click', () => {
      this.actions.teleportSummit();
      this.setStatus('Warped to Summit');
    });

    this.root.querySelector('#dev-win-now')?.addEventListener('click', () => {
      this.actions.triggerVictory();
      this.close();
    });

    this.root.querySelector('#dev-reset-run')?.addEventListener('click', () => {
      this.actions.resetRun();
      this.setStatus('Run reset to Floor 1');
    });

    // Checkpoints
    this.root.querySelectorAll<HTMLButtonElement>('[data-save-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.saveSlot!;
        devConfig.checkpoints[slot] = this.actions.getPlayerPosition();
        saveDevConfig();
        this.setStatus(`Saved checkpoint Slot ${slot}`);
        this.render();
      });
    });

    this.root.querySelectorAll<HTMLButtonElement>('[data-load-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const slot = btn.dataset.loadSlot!;
        const cp = devConfig.checkpoints[slot];
        if (!cp) return;
        this.actions.teleportTo(cp.x, cp.y);
        this.setStatus(`Loaded checkpoint Slot ${slot}`);
      });
    });

    // Brushes
    this.root.querySelectorAll<HTMLButtonElement>('[data-brush]').forEach((btn) => {
      btn.addEventListener('click', () => {
        devConfig.editor.brush = btn.dataset.brush as EditorBrush;
        devConfig.editor.tileEditMode = true;
        saveDevConfig();
        this.setStatus(`Brush selected: ${btn.textContent}`);
        this.render();
      });
    });

    // Tower level actions
    this.root.querySelector('#dev-add-floor')?.addEventListener('click', () => {
      this.actions.addTopFloor();
      this.setStatus(`Added Floor ${this.actions.getTotalScreens()}!`);
      this.render();
    });

    this.root.querySelector('#dev-remove-floor')?.addEventListener('click', () => {
      this.actions.removeTopFloor();
      this.setStatus(`Now ${this.actions.getTotalScreens()} floors`);
      this.render();
    });

    this.root.querySelector('#dev-copy-tower')?.addEventListener('click', () => {
      void this.actions.copyTowerTs().then(() => {
        this.setStatus('Copied TEST_TOWER_ASCII TypeScript to clipboard!');
      });
    });

    this.root.querySelector('#dev-reset-tower')?.addEventListener('click', () => {
      this.actions.resetTower();
      this.setStatus('Restored default 5-floor tower');
      this.render();
    });

    // Config tab actions
    this.root.querySelector('#dev-reset-physics')?.addEventListener('click', () => {
      resetDevConfig();
      this.setStatus('Physics reset to defaults');
      this.render();
    });

    this.root.querySelector('#dev-copy-json')?.addEventListener('click', () => {
      void navigator.clipboard.writeText(JSON.stringify(devConfig, null, 2));
      this.setStatus('Copied Dev Config JSON to clipboard!');
    });

    this.root.querySelector('#dev-import-json')?.addEventListener('click', () => {
      const raw = window.prompt('Paste Dev Config JSON:');
      if (!raw) return;
      if (applyDevConfigJson(raw)) {
        this.setStatus('Imported Dev Config JSON!');
        this.render();
      } else {
        this.setStatus('Invalid JSON format.');
      }
    });

    this.root.querySelector('#dev-reset-all')?.addEventListener('click', () => {
      resetDevConfig();
      this.setStatus('All Developer settings reset');
      this.render();
    });
  }
}