import './style.css';
import './assets/mobile.css';
import { BIOME_PHYSICS, GAME_CONFIG } from './config/constants';
import {
  clearCustomTower,
  devConfig,
  loadCustomTower,
  resetDevConfig,
  saveCustomTower,
  saveDevConfig,
} from './config/devConfig';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { MultiplayerManager } from './engine/MultiplayerManager';
import { SaveManager } from './engine/SaveManager';
import { SoundManager } from './engine/SoundManager';
import { TouchControls } from './engine/TouchControls';
import { Camera } from './game/Camera';
import { CheatManager } from './game/CheatManager';
import { rectsOverlap } from './game/collision';
import { createKnightSpriteSheet } from './game/createKnightSpriteSheet';
import { DevPanel } from './game/DevPanel';
import { PauseMenu, type PauseAction } from './game/PauseMenu';
import { Player } from './game/Player';
import { SceneryRenderer } from './game/SceneryRenderer';
import { TEST_TOWER_ASCII } from './game/testTower';
import { TileMap } from './game/TileMap';
import type { Rect } from './game/types';
import { WindSystem } from './game/WindSystem';

type GameScreen =
  | 'title'
  | 'playing'
  | 'paused'
  | 'teleport'
  | 'victory'
  | 'multiplayer';

const SUMMIT_GOAL: Rect = {
  x: 228,
  y: 44,
  width: 24,
  height: 20,
};

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface CrispCanvasState {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  applyTransform: () => void;
  clientToLogical: (clientX: number, clientY: number) => { x: number; y: number };
}

function setupCrispCanvas(): CrispCanvasState {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Fatal: #game-canvas element not found.');
  }
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    throw new Error('Fatal: 2D rendering context unavailable.');
  }

  let currentScale = 1;
  let currentDpr = 1;

  const resize = (): void => {
    currentDpr = Math.min(window.devicePixelRatio || 1, 3);
    const scale = Math.min(
      window.innerWidth / GAME_CONFIG.VIRTUAL_WIDTH,
      window.innerHeight / GAME_CONFIG.VIRTUAL_HEIGHT
    );
    currentScale = scale;

    const displayW = Math.floor(GAME_CONFIG.VIRTUAL_WIDTH * scale);
    const displayH = Math.floor(GAME_CONFIG.VIRTUAL_HEIGHT * scale);

    canvas.style.width = `${displayW}px`;
    canvas.style.height = `${displayH}px`;

    canvas.width = Math.max(1, Math.round(displayW * currentDpr));
    canvas.height = Math.max(1, Math.round(displayH * currentDpr));
    applyTransform();
  };

  const applyTransform = (): void => {
    const m = currentScale * currentDpr;
    ctx.setTransform(m, 0, 0, m, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
  };

  const clientToLogical = (
    clientX: number,
    clientY: number
  ): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * GAME_CONFIG.VIRTUAL_WIDTH,
      y: ((clientY - rect.top) / rect.height) * GAME_CONFIG.VIRTUAL_HEIGHT,
    };
  };

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => {
    window.setTimeout(resize, 120);
  });
  resize();

  return { canvas, ctx, applyTransform, clientToLogical };
}

function drawSummitCrown(ctx: CanvasRenderingContext2D, time: number): void {
  const { x, y } = SUMMIT_GOAL;
  const bob = Math.sin(time * 3.2) * 1.8;
  const cy = y + bob;

  // Soft golden aura
  const glow = ctx.createRadialGradient(x + 12, cy + 10, 2, x + 12, cy + 10, 22);
  glow.addColorStop(0, 'rgba(246, 213, 92, 0.45)');
  glow.addColorStop(1, 'rgba(246, 213, 92, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x + 12, cy + 10, 22, 0, Math.PI * 2);
  ctx.fill();

  const gold = ctx.createLinearGradient(x, cy, x, cy + 18);
  gold.addColorStop(0, '#fefcbf');
  gold.addColorStop(0.5, '#ecc94b');
  gold.addColorStop(1, '#b7791f');
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(x + 2, cy + 17);
  ctx.lineTo(x + 2, cy + 5);
  ctx.lineTo(x + 7, cy + 10);
  ctx.lineTo(x + 12, cy + 2);
  ctx.lineTo(x + 17, cy + 10);
  ctx.lineTo(x + 22, cy + 5);
  ctx.lineTo(x + 22, cy + 17);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#744210';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Jewels
  ctx.fillStyle = '#e53e3e';
  ctx.beginPath();
  ctx.arc(x + 12, cy + 13, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#63b3ed';
  ctx.beginPath();
  ctx.arc(x + 6.5, cy + 13.5, 1.4, 0, Math.PI * 2);
  ctx.arc(x + 17.5, cy + 13.5, 1.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrispText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
  shadow = 'rgba(0, 0, 0, 0.7)'
): void {
  ctx.fillStyle = shadow;
  ctx.fillText(text, x + 0.8, y + 0.8);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

function bootstrap(): void {
  const { canvas, ctx, applyTransform, clientToLogical } = setupCrispCanvas();
  const input = new InputManager();
  const sound = new SoundManager();
  const saveManager = new SaveManager();
  const pauseMenu = new PauseMenu();
  const scenery = new SceneryRenderer();
  const knightSheet = createKnightSpriteSheet();
  const cheats = new CheatManager();
  const mp = new MultiplayerManager();

  // Load custom edited tower if present, otherwise default tower
  const initialTower = loadCustomTower() ?? TEST_TOWER_ASCII;
  const tileMap = new TileMap(initialTower);
  const camera = new Camera(tileMap.totalScreens);

  const buildWindZones = () => {
    const floor4ScreenIdx = Math.max(0, tileMap.totalScreens - 4);
    return [
      {
        rect: {
          x: 16,
          y: floor4ScreenIdx * GAME_CONFIG.VIRTUAL_HEIGHT,
          width: GAME_CONFIG.VIRTUAL_WIDTH - 32,
          height: GAME_CONFIG.VIRTUAL_HEIGHT,
        },
        forceX: BIOME_PHYSICS.WIND_STRENGTH,
      },
    ];
  };

  const windSystem = new WindSystem(buildWindZones());
  mp.onWindClockOffset = (offsetMs) => windSystem.setClockOffsetMs(offsetMs);

  const getSpawn = () => ({
    x: 232,
    y: tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - 24,
  });

  let screen: GameScreen = 'title';
  let elapsedSeconds = 0;
  let winTimeSeconds: number | null = null;
  let visualClock = 0;
  let hoverTile: { col: number; row: number } | null = null;
  let isPainting = false;
  let paintErase = false;

  const persistProgress = (): void => {
    saveManager.save({
      version: 1,
      x: player.x,
      y: player.y,
      facing: player.facing,
      jumps: player.jumps,
      falls: player.falls,
      elapsedSeconds,
      screenIndex: camera.screenIndex,
    });
  };

  const spawn = getSpawn();
  const player = new Player(spawn.x, spawn.y, knightSheet, sound, persistProgress);

  const saved = saveManager.load();
  if (saved) {
    const maxY = tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - 24;
    player.x = saved.x;
    player.y = Math.min(saved.y, maxY);
    player.facing = saved.facing;
    player.jumps = saved.jumps;
    player.falls = saved.falls;
    elapsedSeconds = saved.elapsedSeconds;
  }
  camera.follow(player.centerY);

  const resetRun = (): void => {
    saveManager.clear();
    const s = getSpawn();
    player.reset(s.x, s.y);
    elapsedSeconds = 0;
    winTimeSeconds = null;
    camera.follow(player.centerY);
    screen = 'playing';
  };

  // --- Multiplayer Modal ---
  const mpModal = document.getElementById('mp-modal') as HTMLDivElement;
  const mpStatus = document.getElementById('mp-status') as HTMLParagraphElement;
  const mpNameInput = document.getElementById('mp-name') as HTMLInputElement;
  const mpCodeInput = document.getElementById('mp-code') as HTMLInputElement;
  const mpHostBtn = document.getElementById('mp-host') as HTMLButtonElement;
  const mpCopyBtn = document.getElementById('mp-copy') as HTMLButtonElement;
  const mpJoinBtn = document.getElementById('mp-join') as HTMLButtonElement;
  const mpLeaveBtn = document.getElementById('mp-leave') as HTMLButtonElement;
  const mpCloseBtn = document.getElementById('mp-close') as HTMLButtonElement;

  let screenBeforeMp: GameScreen = 'playing';

  const openMpModal = (): void => {
    if (devPanel.isOpen) devPanel.close();
    screenBeforeMp = screen === 'paused' ? 'playing' : screen;
    mpModal.classList.remove('hidden');
    screen = 'multiplayer';
  };

  const closeMpModal = (): void => {
    mpModal.classList.add('hidden');
    mpNameInput.blur();
    mpCodeInput.blur();
    screen = screenBeforeMp === 'title' ? 'title' : 'playing';
  };

  mp.onStatusChange = (status, connected) => {
    mpStatus.textContent = status;
    if (!connected) {
      mpCopyBtn.classList.add('hidden');
      mpLeaveBtn.classList.add('hidden');
    }
  };

  mpHostBtn.addEventListener('click', () => {
    void mp
      .hostRoom(mpNameInput.value, (msg) => {
        mpStatus.textContent = msg;
      })
      .then((code) => {
        mpCodeInput.value = code;
        mpCopyBtn.classList.remove('hidden');
        mpLeaveBtn.classList.remove('hidden');
      })
      .catch(() => {});
  });

  mpCopyBtn.addEventListener('click', () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${mp.roomCode}`;
    void navigator.clipboard.writeText(inviteUrl);
    mpStatus.textContent = `Copied link for ${mp.roomCode}!`;
  });

  mpJoinBtn.addEventListener('click', () => {
    if (!mpCodeInput.value.trim()) return;
    void mp
      .joinRoom(mpCodeInput.value, mpNameInput.value, (msg) => {
        mpStatus.textContent = msg;
      })
      .then(() => {
        mpLeaveBtn.classList.remove('hidden');
        closeMpModal();
      })
      .catch(() => {});
  });

  mpLeaveBtn.addEventListener('click', () => {
    mp.disconnect();
    mpStatus.textContent = 'Left room (playing solo).';
  });

  mpCloseBtn.addEventListener('click', closeMpModal);

  window.addEventListener('beforeunload', () => {
    mp.disconnect();
  });

  // --- Teleport Modal ---
  const teleportModal = document.getElementById('teleport-modal') as HTMLDivElement;
  const teleportForm = document.getElementById('teleport-form') as HTMLFormElement;
  const teleportHint = document.getElementById('teleport-hint') as HTMLParagraphElement;
  const teleportInput = document.getElementById('teleport-input') as HTMLInputElement;
  const teleportCancel = document.getElementById('teleport-cancel') as HTMLButtonElement;

  const openTeleportModal = (): void => {
    const worldHeight = tileMap.rows * GAME_CONFIG.TILE_SIZE;
    teleportHint.textContent = `Now: (${Math.round(player.x)}, ${Math.round(player.y)}) | X: 16..448, Y: 16..${worldHeight - 40} | f1..f${tileMap.totalScreens} or summit`;
    teleportInput.value = `${Math.round(player.x)}, ${Math.round(player.y)}`;
    teleportModal.classList.remove('hidden');
    screen = 'teleport';
    requestAnimationFrame(() => {
      teleportInput.focus();
      teleportInput.select();
    });
  };

  const closeTeleportModal = (): void => {
    teleportModal.classList.add('hidden');
    teleportInput.blur();
    screen = 'playing';
  };

  teleportForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const dest = cheats.parseDestination(teleportInput.value, tileMap.totalScreens);
    if (dest) {
      player.teleport(dest.x, dest.y);
      camera.follow(player.centerY);
      persistProgress();
    }
    closeTeleportModal();
  });

  teleportCancel.addEventListener('click', closeTeleportModal);

  // --- Developer Config Drawer ---
  const devPanel = new DevPanel({
    getTotalScreens: () => tileMap.totalScreens,
    getPlayerPosition: () => ({
      x: player.x,
      y: player.y,
      floor: camera.floorNumber,
    }),
    teleportTo: (x, y) => {
      player.teleport(x, y);
      camera.follow(player.centerY);
      if (screen === 'title' || screen === 'victory') screen = 'playing';
      persistProgress();
    },
    teleportFloor: (floor) => {
      const dest = cheats.parseDestination(`f${floor}`, tileMap.totalScreens);
      if (!dest) return;
      player.teleport(dest.x, dest.y);
      camera.follow(player.centerY);
      if (screen === 'title' || screen === 'victory') screen = 'playing';
      persistProgress();
    },
    teleportSummit: () => {
      player.teleport(232, 74);
      camera.follow(player.centerY);
      if (screen === 'title' || screen === 'victory') screen = 'playing';
      persistProgress();
    },
    triggerVictory: () => {
      sound.play('victory');
      winTimeSeconds = elapsedSeconds;
      screen = 'victory';
    },
    resetRun,
    addTopFloor: () => {
      tileMap.addTopFloor();
      player.y += GAME_CONFIG.VIRTUAL_HEIGHT;
      camera.setTotalScreens(tileMap.totalScreens);
      camera.follow(player.centerY);
      windSystem.setZones(buildWindZones());
      saveCustomTower(tileMap.exportAscii());
      persistProgress();
    },
    removeTopFloor: () => {
      if (!tileMap.removeTopFloor()) return;
      player.y = Math.max(32, player.y - GAME_CONFIG.VIRTUAL_HEIGHT);
      camera.setTotalScreens(tileMap.totalScreens);
      camera.follow(player.centerY);
      windSystem.setZones(buildWindZones());
      saveCustomTower(tileMap.exportAscii());
      persistProgress();
    },
    resetTower: () => {
      clearCustomTower();
      tileMap.loadFromAscii(TEST_TOWER_ASCII);
      camera.setTotalScreens(tileMap.totalScreens);
      windSystem.setZones(buildWindZones());
      resetRun();
    },
    copyTowerTs: async () => {
      await navigator.clipboard.writeText(tileMap.exportTypeScript());
    },
    onClose: () => {
      if (screen === 'paused') screen = 'playing';
    },
  });

  // Expose live DevTools console helper
  (window as unknown as Record<string, unknown>).__CROWN_DEV__ = {
    config: devConfig,
    saveConfig: saveDevConfig,
    resetConfig: resetDevConfig,
    openPanel: () => devPanel.open(),
    tp: (x: number, y: number) => {
      player.teleport(x, y);
      camera.follow(player.centerY);
    },
    floor: (f: number) => {
      const dest = cheats.parseDestination(`f${f}`, tileMap.totalScreens);
      if (dest) {
        player.teleport(dest.x, dest.y);
        camera.follow(player.centerY);
      }
    },
    exportTower: () => tileMap.exportTypeScript(),
  };

  // --- Pause Action Dispatcher ---
  const executePauseAction = (action: PauseAction | null): void => {
    if (!action) return;
    if (action === 'resume') {
      screen = 'playing';
    } else if (action === 'toggle_mute') {
      sound.toggleMute();
    } else if (action === 'save') {
      persistProgress();
      pauseMenu.showFeedback('Progress Saved!');
    } else if (action === 'reset') {
      resetRun();
    } else if (action === 'title') {
      persistProgress();
      screen = 'title';
    } else if (action === 'multiplayer') {
      openMpModal();
    } else if (action === 'dev_panel') {
      screen = 'playing';
      devPanel.open();
    }
  };

  // --- Mobile Touch Controls ---
  new TouchControls(input, {
    onMenu: () => {
      if (screen === 'playing') {
        pauseMenu.open();
        screen = 'paused';
      } else if (screen === 'paused') {
        screen = 'playing';
      } else if (screen === 'title') {
        screen = 'playing';
      }
    },
    onMultiplayer: () => openMpModal(),
    onDevPanel: () => devPanel.toggle(),
  });

  // --- Canvas Pointer Interaction (Tap-to-Start, Pause Tap, Live Tile Editor) ---
  const applyEditorPaint = (clientX: number, clientY: number, erase: boolean): void => {
    const pt = clientToLogical(clientX, clientY);
    const worldX = pt.x;
    const worldY = pt.y + camera.y;

    if (devConfig.editor.brush === 'TP' && !erase) {
      player.teleport(worldX - player.width / 2, worldY - player.height / 2);
      camera.follow(player.centerY);
      return;
    }

    const col = Math.floor(worldX / GAME_CONFIG.TILE_SIZE);
    const row = Math.floor(worldY / GAME_CONFIG.TILE_SIZE);
    hoverTile = { col, row };

    const brushChar = erase ? '.' : devConfig.editor.brush;
    if (tileMap.setTileByChar(col, row, brushChar)) {
      saveCustomTower(tileMap.exportAscii());
    }
  };

  canvas.addEventListener('contextmenu', (e) => {
    if (devConfig.editor.tileEditMode) e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    const pt = clientToLogical(e.clientX, e.clientY);

    if (screen === 'title') {
      screen = 'playing';
      return;
    }
    if (screen === 'victory') {
      resetRun();
      return;
    }
    if (screen === 'paused') {
      const action = pauseMenu.handlePointer(pt.x, pt.y);
      executePauseAction(action);
      return;
    }
    if (screen === 'playing' && devConfig.editor.tileEditMode) {
      e.preventDefault();
      isPainting = true;
      paintErase = e.button === 2;
      applyEditorPaint(e.clientX, e.clientY, paintErase);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!devConfig.editor.tileEditMode || screen !== 'playing') {
      hoverTile = null;
      return;
    }
    const pt = clientToLogical(e.clientX, e.clientY);
    hoverTile = {
      col: Math.floor(pt.x / GAME_CONFIG.TILE_SIZE),
      row: Math.floor((pt.y + camera.y) / GAME_CONFIG.TILE_SIZE),
    };
    if (isPainting) {
      applyEditorPaint(e.clientX, e.clientY, paintErase);
    }
  });

  window.addEventListener('pointerup', () => {
    isPainting = false;
  });

  // --- URL Triggers (?room=CODE or ?dev=1) ---
  const params = new URLSearchParams(window.location.search);
  const inviteRoom = params.get('room');
  if (inviteRoom) {
    mpCodeInput.value = inviteRoom.toUpperCase();
    mpStatus.textContent = 'Invite detected! Enter your name and click Join Room.';
    openMpModal();
  }
  if (params.has('dev')) {
    devPanel.open();
  }

  // --- Keyboard Shortcuts ---
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;

    const inField =
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement;

    if (!inField && (e.code === 'Backquote' || e.code === 'F2')) {
      e.preventDefault();
      devPanel.toggle();
      return;
    }

    if (devPanel.isOpen) {
      if (e.code === 'Escape') devPanel.close();
      return;
    }

    if (screen === 'playing' && e.code === 'Escape') {
      pauseMenu.open();
      screen = 'paused';
      return;
    }

    if (screen === 'teleport' && e.code === 'Escape') {
      closeTeleportModal();
      return;
    }

    if (screen === 'multiplayer' && e.code === 'Escape') {
      closeMpModal();
      return;
    }

    if (screen === 'playing' && !inField) {
      const trigger = cheats.handleKey(e.key);
      if (trigger === 'teleport') openTeleportModal();
      else if (trigger === 'open_dev') devPanel.open();
      return;
    }

    if (screen === 'paused') {
      executePauseAction(pauseMenu.handleKeyDown(e.code));
      return;
    }

    if (screen === 'victory' && (e.code === 'KeyR' || e.code === 'Enter')) {
      resetRun();
      return;
    }

    if (screen === 'title' && e.code === 'KeyP') {
      openMpModal();
    }
  });

  // --- Main Fixed-Step Update ---
  const update = (dt: number): void => {
    input.update();
    visualClock += dt;

    if (mp.isConnected) {
      mp.update(dt, {
        x: player.x,
        y: player.y,
        vx: player.vx,
        vy: player.vy,
        facing: player.facing,
        frame: player.animFrame,
        chargeRatio: player.chargeRatio,
        snowSink: player.currentSnowSink,
        floor: camera.floorNumber,
        won: screen === 'victory',
        winTime: winTimeSeconds,
      });
    }

    if (screen === 'title') {
      if (input.wasJustPressed('jump')) {
        screen = 'playing';
      }
      return;
    }

    if (
      screen === 'paused' ||
      screen === 'teleport' ||
      screen === 'multiplayer' ||
      screen === 'victory'
    ) {
      return;
    }

    const scaledDt = dt * devConfig.physics.timeScale;
    elapsedSeconds += dt;
    windSystem.update(scaledDt);
    const windForce = windSystem.getForceAt(player.getBounds());
    player.update(scaledDt, input, tileMap, windForce);
    camera.follow(player.centerY);

    if (rectsOverlap(player.getBounds(), SUMMIT_GOAL)) {
      sound.play('victory');
      winTimeSeconds = elapsedSeconds;
      saveManager.clear();
      screen = 'victory';
    }
  };

  // --- Crisp HiDPI Render ---
  const render = (): void => {
    applyTransform();

    // 1. Background scenery
    scenery.render(ctx, camera.floorNumber, visualClock);

    // 2. World-space layers
    ctx.save();
    ctx.translate(0, -camera.y);
    tileMap.render(ctx, camera.y);
    windSystem.render(ctx, camera.y);
    drawSummitCrown(ctx, visualClock);
    mp.renderGhosts(ctx, knightSheet, camera.y, camera.floorNumber);
    player.render(ctx);

    // Dev Debug Overlays (Wind Zones, Summit Goal, Tile Editor Grid)
    if (devConfig.cheats.showHitboxes) {
      ctx.strokeStyle = '#f6d55c';
      ctx.lineWidth = 1;
      ctx.strokeRect(SUMMIT_GOAL.x, SUMMIT_GOAL.y, SUMMIT_GOAL.width, SUMMIT_GOAL.height);

      ctx.strokeStyle = 'rgba(99, 179, 237, 0.65)';
      for (const z of windSystem.getZones()) {
        ctx.strokeRect(z.rect.x, z.rect.y, z.rect.width, z.rect.height);
      }
    }

    if (devConfig.editor.tileEditMode && screen === 'playing') {
      const T = GAME_CONFIG.TILE_SIZE;
      if (devConfig.editor.showGrid) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 0.5;
        for (let x = 0; x <= GAME_CONFIG.VIRTUAL_WIDTH; x += T) {
          ctx.beginPath();
          ctx.moveTo(x, camera.y);
          ctx.lineTo(x, camera.y + GAME_CONFIG.VIRTUAL_HEIGHT);
          ctx.stroke();
        }
        for (let y = camera.y; y <= camera.y + GAME_CONFIG.VIRTUAL_HEIGHT; y += T) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(GAME_CONFIG.VIRTUAL_WIDTH, y);
          ctx.stroke();
        }
      }
      if (hoverTile) {
        ctx.strokeStyle = '#f6e05e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(hoverTile.col * T, hoverTile.row * T, T, T);
      }
    }

    ctx.restore();

    // 3. Sharp Playing HUD
    if (screen === 'playing') {
      const windPhase = windSystem.getPhase();
      const windHud =
        camera.floorNumber === 4 && !devConfig.cheats.disableWind
          ? `  •  WIND ${windPhase === 'right' ? '>>>' : windPhase === 'left' ? '<<<' : 'CALM'}`
          : '';

      ctx.save();
      // Subtle translucent HUD pill
      ctx.fillStyle = 'rgba(10, 14, 22, 0.68)';
      ctx.beginPath();
      ctx.roundRect(8, 7, 304, 18, 5);
      ctx.fill();

      ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textBaseline = 'middle';
      drawCrispText(
        ctx,
        `FL ${camera.floorNumber}/${tileMap.totalScreens}  •  ${formatTime(elapsedSeconds)}  •  J:${player.jumps}  F:${player.falls}${windHud}`,
        14,
        16,
        '#edf2f7'
      );

      // Active Dev Badges / Telemetry
      if (devConfig.cheats.showCoords || devConfig.editor.tileEditMode) {
        const badgeText = devConfig.editor.tileEditMode
          ? `EDIT MODE [Brush: ${devConfig.editor.brush}] — Click/Drag to paint, Right-click erase`
          : `XY:(${Math.round(player.x)}, ${Math.round(player.y)}) V:(${Math.round(player.vx)}, ${Math.round(player.vy)}) ${player.state.toUpperCase()} [${player.currentSurface}]`;

        ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
        ctx.beginPath();
        ctx.roundRect(8, 28, 304, 15, 4);
        ctx.fill();
        ctx.font = '600 8px "JetBrains Mono", ui-monospace, monospace';
        drawCrispText(ctx, badgeText, 14, 35.5, '#f6d55c');
      }

      ctx.restore();
      mp.renderLeaderboard(ctx, camera.floorNumber, false, null);
      return;
    }

    // 4. Pause Menu
    if (screen === 'paused') {
      pauseMenu.render(ctx, sound.muted);
      return;
    }

    // 5. Title & Victory Screens
    if (screen === 'title' || screen === 'victory') {
      ctx.save();
      ctx.fillStyle = 'rgba(9, 12, 20, 0.78)';
      ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cx = GAME_CONFIG.VIRTUAL_WIDTH / 2;

      if (screen === 'title') {
        ctx.font = '800 30px "Inter", system-ui, sans-serif';
        drawCrispText(ctx, 'CROWN CLIMB', cx, 112, '#f6d55c');

        ctx.font = '500 11px "Inter", system-ui, sans-serif';
        drawCrispText(
          ctx,
          'A / D or Arrows: Move   •   SPACE: Hold to Charge Jump',
          cx,
          158,
          '#e2e8f0'
        );
        drawCrispText(
          ctx,
          'ESC: Menu   •   P: Multiplayer   •   ` / F2: Dev Config',
          cx,
          178,
          '#94a3b8'
        );

        ctx.font = '700 13px "Inter", system-ui, sans-serif';
        const cta = saveManager.load()
          ? 'PRESS SPACE OR TAP TO CONTINUE'
          : 'PRESS SPACE OR TAP TO START';
        drawCrispText(ctx, cta, cx, 232, '#68d391');
      } else {
        ctx.font = '800 28px "Inter", system-ui, sans-serif';
        drawCrispText(ctx, 'SUMMIT REACHED!', cx, 108, '#f6d55c');

        ctx.font = '600 12px "JetBrains Mono", monospace';
        drawCrispText(ctx, `TIME:  ${formatTime(elapsedSeconds)}`, cx, 158, '#edf2f7');
        drawCrispText(ctx, `JUMPS: ${player.jumps}`, cx, 180, '#edf2f7');
        drawCrispText(ctx, `FALLS: ${player.falls}`, cx, 202, '#edf2f7');

        ctx.font = '700 13px "Inter", system-ui, sans-serif';
        drawCrispText(ctx, 'PRESS ENTER / R OR TAP TO PLAY AGAIN', cx, 254, '#68d391');
      }
      ctx.restore();
      mp.renderLeaderboard(ctx, camera.floorNumber, screen === 'victory', winTimeSeconds);
    }
  };

  const loop = new GameLoop(update, render);
  loop.start();
}

bootstrap();