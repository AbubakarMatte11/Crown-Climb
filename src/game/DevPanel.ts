import {
  applyDevConfigJson,
  devConfig,
  resetDevConfig,
  saveDevConfig,
  setPhysicsValue,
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
  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
  getFloorInfo: () => { floor: number; name: string; wind: number };
  setFloorInfo: (name: string, wind: number) => void;
  getShareLink: () => Promise<string>;
  importShareCode: (code: string) => Promise<boolean>;
  playFromHere: () => void;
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
  { key: 'minJumpVy', label: 'Min Tap Hop', min: 0, max: 400, step: 10 },
  { key: 'jumpVx', label: 'Jump Horizontal Speed', min: 60, max: 320, step: 5 },
  { key: 'maxChargeTime', label: 'Max Charge Time (s)', min: 0.15, max: 1.5, step: 0.05 },
  { key: 'wallBounceRestitution', label: 'Wall Bounce Factor', min: 0, max: 1.2, step: 0.05 },
  { key: 'splatFallDistance', label: 'Splat Fall Distance (px)', min: 40, max: 1200, step: 10 },
  { key: 'splatDuration', label: 'Splat Stun (s)', min: 0, max: 3, step: 0.1 },
  { key: 'maxFallSpeed', label: 'Max Fall Speed', min: 100, max: 900, step: 10 },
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
  { id: 'D', label: 'Decoy (D)' },
  { id: 'H', label: 'Hidden (H)' },
  { id: 'W', label: 'Warp (W)' },
  { id: 'B', label: 'Spring (B)' },
  { id: '=', label: 'One-way (=)' },
  { id: 'C', label: 'Crumble (C)' },
  { id: 'G', label: 'Gear A (G)' },
  { id: 'g', label: 'Gear B (g)' },
  { id: '<', label: 'Belt (<)' },
  { id: '>', label: 'Belt (>)' },
  { id: '^', label: 'Updraft (^)' },
  { id: 'R', label: 'Relic (R)' },
  { id: 'PICK', label: 'Eyedropper' },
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

  public open(tab?: DevTab): void {
    if (tab) this.activeTab = tab;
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
            `<button type="button" class="dev-btn" data-warp-floor="${f}">F${f}</button>`
        )
        .join('');

      return `
        <div class="dev-section">
          <div class="dev-section-title">Cheats & Debug</div>
          ${this.toggleRow('godModeNoSplat', 'God Mode (No Fall Splat)', devConfig.cheats.godModeNoSplat)}
          ${this.toggleRow('infiniteAirJump', 'Infinite Air Jump', devConfig.cheats.infiniteAirJump)}
          ${this.toggleRow('noclipFly', 'Noclip Free Fly (WASD / Arrows)', devConfig.cheats.noclipFly)}
          ${this.toggleRow('disableWind', 'Disable Floor Wind', devConfig.cheats.disableWind)}
          ${this.toggleRow('showHitboxes', 'Reveal Decoys, Hidden & Hitboxes', devConfig.cheats.showHitboxes)}
          ${this.toggleRow('showCoords', 'Show Live Telemetry / Coords', devConfig.cheats.showCoords)}
        </div>
        <div class="dev-section">
          <div class="dev-section-title">Quick Floor Warp (${floors} Floors)</div>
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
      const floorInfo = this.actions.getFloorInfo();
      return `
        <div class="dev-section">
          <div class="dev-section-title">Live Canvas Tile Editor</div>
          ${this.toggleRow('tileEditMode', 'Enable Canvas Click/Drag Paint', devConfig.editor.tileEditMode)}
          ${this.toggleRow('showGrid', 'Show Tile Grid Overlay', devConfig.editor.showGrid)}
          ${this.toggleRow('rectMode', 'Rectangle Fill (or Shift-drag)', devConfig.editor.rectMode)}
          <div class="dev-btn-row">
            <button type="button" class="dev-btn" id="dev-undo" ${this.actions.canUndo() ? '' : 'disabled'}>Undo (Ctrl+Z)</button>
            <button type="button" class="dev-btn" id="dev-redo" ${this.actions.canRedo() ? '' : 'disabled'}>Redo (Ctrl+Y)</button>
            <button type="button" class="dev-btn dev-btn--primary" id="dev-play-here">Play From Here</button>
          </div>
          <p style="color:#94a3b8;font-size:11px;line-height:1.4">
            Close drawer after enabling paint mode. Left-click/drag paints tiles; right-click erases to Air.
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
          <div class="dev-section-title">Floor ${floorInfo.floor} Settings</div>
          <div class="dev-btn-row" style="align-items:center">
            <input id="dev-floor-name" value="${floorInfo.name.replace(/"/g, '')}" maxlength="24" style="flex:2;min-width:0;background:#0b0e15;color:#fff;border:1px solid #4a5568;border-radius:5px;padding:6px" />
            <input id="dev-floor-wind" type="number" min="0" max="2" step="0.05" value="${floorInfo.wind}" title="Wind multiplier" style="flex:1;min-width:0;background:#0b0e15;color:#fff;border:1px solid #4a5568;border-radius:5px;padding:6px" />
            <button type="button" class="dev-btn" id="dev-floor-save">Apply</button>
          </div>
          <div class="dev-btn-row">
            <button type="button" class="dev-btn dev-btn--primary" id="dev-share-tower">Get Share Link</button>
            <button type="button" class="dev-btn" id="dev-import-tower">Import Share Code</button>
          </div>
          <div class="dev-btn-row">
            <button type="button" class="dev-btn" id="dev-copy-tower">Copy Tower TS</button>
            <button type="button" class="dev-btn dev-btn--danger" id="dev-reset-tower">Reset Default Tower</button>
          </div>
        </div>
      `;
    }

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
        <div class="dev-section-title">Secret Hints & Shortcuts</div>
        <p style="color:#94a3b8;font-size:11px;line-height:1.5">
          • Press <b>\`</b> or <b>F2</b> for Dev Config<br/>
          • Secret Warps: Hidden walls on <b>Floor 2</b> (right) &amp; <b>Floor 6</b> (left)<br/>
          • Hidden Relic Pocket: Upper-right wall on <b>Floor 9</b><br/>• Level maker: open the game with <code>?edit</code><br/>
          • Console API: <code>window.__CROWN_DEV__</code>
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

    this.root.querySelectorAll<HTMLInputElement>('[data-toggle-key]').forEach((input) => {
      input.addEventListener('change', () => {
        const key = input.dataset.toggleKey!;
        if (key === 'tileEditMode') {
          devConfig.editor.tileEditMode = input.checked;
        } else if (key === 'showGrid') {
          devConfig.editor.showGrid = input.checked;
        } else if (key === 'rectMode') {
          devConfig.editor.rectMode = input.checked;
        } else if (key in devConfig.cheats) {
          (devConfig.cheats as unknown as Record<string, boolean>)[key] = input.checked;
        }
        saveDevConfig();
        this.setStatus(`${key}: ${input.checked ? 'ON' : 'OFF'}`);
      });
    });

    this.root.querySelectorAll<HTMLInputElement>('[data-physics-key]').forEach((slider) => {
      slider.addEventListener('input', () => {
        const key = slider.dataset.physicsKey as keyof DevPhysicsConfig;
        const val = Number(slider.value);
        setPhysicsValue(key, val);
        const readout = this.root.querySelector<HTMLElement>(`[data-val-for="${key}"]`);
        if (readout) readout.textContent = String(val);
      });
    });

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

    this.root.querySelectorAll<HTMLButtonElement>('[data-brush]').forEach((btn) => {
      btn.addEventListener('click', () => {
        devConfig.editor.brush = btn.dataset.brush as EditorBrush;
        devConfig.editor.tileEditMode = true;
        saveDevConfig();
        this.setStatus(`Brush selected: ${btn.textContent}`);
        this.render();
      });
    });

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

    this.root.querySelector('#dev-undo')?.addEventListener('click', () => {
      this.actions.undo();
      this.render();
    });
    this.root.querySelector('#dev-redo')?.addEventListener('click', () => {
      this.actions.redo();
      this.render();
    });
    this.root.querySelector('#dev-play-here')?.addEventListener('click', () => this.actions.playFromHere());
    this.root.querySelector('#dev-floor-save')?.addEventListener('click', () => {
      const name = (this.root.querySelector('#dev-floor-name') as HTMLInputElement | null)?.value ?? '';
      const wind = Number((this.root.querySelector('#dev-floor-wind') as HTMLInputElement | null)?.value ?? 0);
      this.actions.setFloorInfo(name, Number.isFinite(wind) ? wind : 0);
      this.setStatus('Floor settings saved');
    });
    this.root.querySelector('#dev-share-tower')?.addEventListener('click', () => {
      void this.actions.getShareLink().then((msg) => this.setStatus(msg));
    });
    this.root.querySelector('#dev-import-tower')?.addEventListener('click', () => {
      const code = window.prompt('Paste a share code or ?tower= link:');
      if (!code) return;
      void this.actions.importShareCode(code).then((ok) => {
        this.setStatus(ok ? 'Imported shared tower!' : 'Invalid share code.');
        this.render();
      });
    });

    this.root.querySelector('#dev-copy-tower')?.addEventListener('click', () => {
      void this.actions.copyTowerTs().then(() => {
        this.setStatus('Copied TEST_TOWER_ASCII TypeScript to clipboard!');
      });
    });

    this.root.querySelector('#dev-reset-tower')?.addEventListener('click', () => {
      this.actions.resetTower();
      this.setStatus('Restored default tower');
      this.render();
    });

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