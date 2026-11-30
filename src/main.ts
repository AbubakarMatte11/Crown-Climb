import './style.css';
import { BIOME_PHYSICS, GAME_CONFIG } from './config/constants';
import { GameLoop } from './engine/GameLoop';
import { InputManager } from './engine/InputManager';
import { SaveManager } from './engine/SaveManager';
import { SoundManager } from './engine/SoundManager';
import { Camera } from './game/Camera';
import { rectsOverlap } from './game/collision';
import { createKnightSpriteSheet } from './game/createKnightSpriteSheet';
import { PauseMenu } from './game/PauseMenu';
import { Player } from './game/Player';
import { SceneryRenderer } from './game/SceneryRenderer';
import { CheatManager } from './game/CheatManager';
import { TEST_TOWER_ASCII } from './game/testTower';
import { TileMap } from './game/TileMap';
import type { Rect } from './game/types';
import { WindSystem } from './game/WindSystem';
import { MultiplayerManager } from './engine/MultiplayerManager';

type GameScreen = 'title' | 'playing' | 'paused' | 'teleport' | 'victory' | 'multiplayer';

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

function initCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.getElementById('game-canvas');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Fatal: #game-canvas element not found.');
  }
  canvas.width = GAME_CONFIG.VIRTUAL_WIDTH;
  canvas.height = GAME_CONFIG.VIRTUAL_HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Fatal: 2D rendering context unavailable.');
  }
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function drawSummitCrown(ctx: CanvasRenderingContext2D): void {
  const { x, y } = SUMMIT_GOAL;
  ctx.fillStyle = '#ecc94b';
  ctx.fillRect(x + 2, y + 10, 20, 8);
  ctx.fillRect(x + 2, y + 4, 4, 6);
  ctx.fillRect(x + 10, y + 2, 4, 8);
  ctx.fillRect(x + 18, y + 4, 4, 6);
  ctx.fillStyle = '#e53e3e';
  ctx.fillRect(x + 10, y + 12, 4, 4);
}

function bootstrap(): void {
  const { ctx } = initCanvas();
  const input = new InputManager();
  const sound = new SoundManager();
  const saveManager = new SaveManager();
  const pauseMenu = new PauseMenu();
  const scenery = new SceneryRenderer();
  const knightSheet = createKnightSpriteSheet();
  const cheats = new CheatManager();
  const mp = new MultiplayerManager();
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
    mpCopyBtn.classList.add('hidden');
    mpLeaveBtn.classList.add('hidden');
  });

  mpCloseBtn.addEventListener('click', closeMpModal);

  // Auto-open modal if friend opened an invite link (?room=CROWN-4821)
  const inviteRoom = new URLSearchParams(window.location.search).get('room');
  if (inviteRoom) {
    mpCodeInput.value = inviteRoom.toUpperCase();
    mpStatus.textContent = `Invite detected! Enter your name and click Join Room.`;
    openMpModal();
  }

  const tileMap = new TileMap(TEST_TOWER_ASCII);
  const camera = new Camera(tileMap.totalScreens);
const teleportModal = document.getElementById('teleport-modal') as HTMLDivElement;
const teleportForm = document.getElementById('teleport-form') as HTMLFormElement;
const teleportHint = document.getElementById('teleport-hint') as HTMLParagraphElement;
const teleportInput = document.getElementById('teleport-input') as HTMLInputElement;
const teleportCancel = document.getElementById('teleport-cancel') as HTMLButtonElement;

const openTeleportModal = (): void => {
  const worldHeight = tileMap.rows * GAME_CONFIG.TILE_SIZE;
  teleportHint.textContent = `Current: (${Math.round(player.x)}, ${Math.round(player.y)}) | X: 16..448, Y: 16..${worldHeight - 40} | or f1..f${tileMap.totalScreens}`;
  teleportInput.value = `${Math.round(player.x)}, ${Math.round(player.y)}`;
  teleportModal.classList.remove('hidden');
  screen = 'teleport';
  // Focus on next tick so the 'o' from 'goto' isn't typed into the input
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

  // Place alternating wind across Floor 4 (Screen index 1: y = 352..704)
  const windSystem = new WindSystem([
    {
      rect: {
        x: 16,
        y: GAME_CONFIG.VIRTUAL_HEIGHT,
        width: GAME_CONFIG.VIRTUAL_WIDTH - 32,
        height: GAME_CONFIG.VIRTUAL_HEIGHT,
      },
      forceX: BIOME_PHYSICS.WIND_STRENGTH,
    },
  ]);

  const spawnX = 232;
  const spawnY =
    tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - 24;

  let screen: GameScreen = 'title';
  let elapsedSeconds = 0;
  let visualClock = 0;

  const persistProgress = (): void => {
    saveManager.save({
      version: 1,
      x: player.x,
      y: player.y,
      facing: player.facing,
      jumps: player.jumps,
      falls: player.falls,
      elapsedSeconds,
      screenIndex: camera.screenIndex
    });
  };

  const player = new Player(
    spawnX,
    spawnY,
    knightSheet,
    sound,
    persistProgress
  );

  const saved = saveManager.load();
  if (saved) {
    player.x = saved.x;
    player.y = saved.y;
    player.facing = saved.facing;
    player.jumps = saved.jumps;
    player.falls = saved.falls;
    elapsedSeconds = saved.elapsedSeconds;
  }
  camera.follow(player.centerY);

  const resetRun = (): void => {
    saveManager.clear();
    player.reset(spawnX, spawnY);
    elapsedSeconds = 0;
    camera.follow(player.centerY);
    screen = 'playing';
  };

  // Menu & Escape key handling
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;

    if (screen === 'playing' && e.code === 'Escape') {
      pauseMenu.open();
      screen = 'paused';
      return;
    }
    
    if(screen === 'teleport' && e.code === 'Escape'){
      closeTeleportModal();
      return;
    }

    if (screen === 'playing') {
      const trigger = cheats.handleKey(e.key);
      if (trigger === 'teleport') {
        openTeleportModal();
      }
      return;
    }

    if (screen === 'paused') {
      const action = pauseMenu.handleKeyDown(e.code);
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
      }
      return;
    }

    if (screen === 'victory' && (e.code === 'KeyR' || e.code === 'Enter')) {
      resetRun();
    }

    if (screen === 'title' && e.code === 'KeyP') {
      openMpModal();
    }

    if(screen === 'multiplayer' && e.code === 'Escape'){
      closeMpModal();
    }
  });

  const update = (dt: number): void => {
    input.update();
    visualClock += dt;

    // Keep multiplayer heartbeat & ghost interpolation alive on ALL screens
    if (mp.isConnected) {
      mp.update(dt, {
        x: player.x,
        y: player.y,
        facing: player.facing,
        frame: player.animFrame,
        snowSink: player.currentSnowSink,
        floor: camera.floorNumber,
        won: screen === 'victory',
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

    elapsedSeconds += dt;
    windSystem.update(dt);
    const windForce = windSystem.getForceAt(player.getBounds());
    player.update(dt, input, tileMap, windForce);
    camera.follow(player.centerY);

    if (rectsOverlap(player.getBounds(), SUMMIT_GOAL)) {
      sound.play('victory');
      saveManager.clear();
      screen = 'victory';
    }
  };

  const render = (): void => {
    // 1. Per-floor background scenery
    scenery.render(ctx, camera.floorNumber, visualClock);

    // 2. World-space tilemap, wind streaks, crown, and player
    ctx.save();
    ctx.translate(0, -camera.y);
    tileMap.render(ctx, camera.y);
    windSystem.render(ctx, camera.y);
    drawSummitCrown(ctx);
    mp.renderGhosts(ctx, knightSheet, camera.y);
    player.render(ctx);
    ctx.restore();

    // 3. HUD when playing
    if (screen === 'playing') {
      const windPhase = windSystem.getPhase();
      const windHud =
        camera.floorNumber === 4
          ? ` | WIND: ${windPhase === 'right' ? '>>>' : windPhase === 'left' ? '<<<' : 'CALM'}`
          : '';
      const coordsHud = cheats.showCoords
        ? ` | (${Math.round(player.x)}, ${Math.round(player.y)})`
        : '';
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '10px monospace';
      ctx.fillText(
        `FL ${camera.floorNumber}/${tileMap.totalScreens} | ${formatTime(elapsedSeconds)} | J:${player.jumps} F:${player.falls}${windHud} | [ESC] Menu | ${coordsHud}`,
        16,
        24
      );
      mp.renderLeaderboard(ctx, camera.floorNumber, false);
      return;
    }

    // 4. Pause menu overlay
    if (screen === 'paused') {
      pauseMenu.render(ctx, sound.muted);
      return;
    }

    // 5. Title & Victory overlays
    ctx.fillStyle = 'rgba(13, 15, 20, 0.78)';
    ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);
    ctx.textAlign = 'center';
    const cx = GAME_CONFIG.VIRTUAL_WIDTH / 2;

    if (screen === 'title') {
      ctx.fillStyle = '#ecc94b';
      ctx.font = 'bold 28px monospace';
      ctx.fillText('CROWN CLIMB', cx, 120);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px monospace';
      ctx.fillText('A / D or Arrows: Move   |   SPACE: Hold to Jump', cx, 165);
      ctx.fillText('ESC: Pause / Save / Mute / Reset', cx, 185);
      ctx.fillStyle = '#68d391';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(
        saveManager.load() ? 'PRESS SPACE TO CONTINUE' : 'PRESS SPACE TO START',
        cx,
        235
      );
    } else if (screen === 'victory') {
      ctx.fillStyle = '#ecc94b';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('SUMMIT REACHED!', cx, 115);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px monospace';
      ctx.fillText(`TIME:  ${formatTime(elapsedSeconds)}`, cx, 165);
      ctx.fillText(`JUMPS: ${player.jumps}`, cx, 188);
      ctx.fillText(`FALLS: ${player.falls}`, cx, 211);
      ctx.fillStyle = '#68d391';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('PRESS ENTER OR R TO PLAY AGAIN', cx, 260);
    }

    ctx.textAlign = 'left';
  };

  const loop = new GameLoop(update, render);
  loop.start();
}

bootstrap();