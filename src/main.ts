import './style.css';
import './assets/mobile.css';
import { GAME_CONFIG, PLAYER_PHYSICS } from './config/constants';
import {
  applyPhysicsPreset,
  areGameplayCheatsActive,
  devConfig,
  isPhysicsModified,
  loadStoredDevConfig,
  resetDevConfig,
  saveDevConfig,
} from './config/devConfig';
import { DEV_TOOLS_ENABLED, EDIT_MODE_REQUESTED } from './config/env';
import { PHYSICS_PRESETS, type PhysicsPresetId } from './config/presets';
import { onSettingsChange, settings, updateSettings } from './config/settings';
import { GameLoop } from './engine/GameLoop';
import { GamepadInput } from './engine/GamepadInput';
import { haptics } from './engine/Haptics';
import { InputManager } from './engine/InputManager';
import { packActions } from './engine/InputSource';
import { MultiplayerManager } from './engine/MultiplayerManager';
import {
  getLayoutReserve,
  installRotatePrompt,
  Platform,
  registerServiceWorker,
  WakeLockManager,
} from './engine/Platform';
import { SaveManager, type SaveDataV2 } from './engine/SaveManager';
import { SoundManager } from './engine/SoundManager';
import { TouchControls } from './engine/TouchControls';
import { Camera } from './game/Camera';
import { CheatManager } from './game/CheatManager';
import { rectsOverlap } from './game/collision';
import { createKnightSpriteSheet } from './game/createKnightSpriteSheet';
import { DevPanel } from './game/DevPanel';
import { GameSim, type SimEvents } from './game/GameSim';
import { GhostRunner } from './game/Ghost';
import { LeaderboardModal } from './game/LeaderboardModal';
import { Particles } from './game/Particles';
import { PauseMenu, type PauseAction } from './game/PauseMenu';
import { Records, formatDelta, formatTicks } from './game/Records';
import { InputRecorder } from './game/Replay';
import { SceneryRenderer } from './game/SceneryRenderer';
import { SettingsMenu } from './game/SettingsMenu';
import { getFloorMeta, setActiveFloorMeta } from './game/testTower';
import { ROWS_PER_SCREEN } from './game/TileMap';
import {
  boardKey,
  clearCustomTowerDef,
  decodeShareCode,
  defaultTowerDef,
  encodeShareCode,
  isTowerVerified,
  loadCustomTowerDef,
  markTowerVerified,
  mirrorTowerDef,
  saveCustomTowerDef,
  towerHash,
  type TowerDef,
} from './game/TowerDef';
import type { Rect } from './game/types';
import { shareVictoryCard } from './game/VictoryCard';
import { fetchBoard, fetchReplay, submitRun } from './net/LeaderboardClient';

type GameScreen =
  | 'title'
  | 'playing'
  | 'paused'
  | 'teleport'
  | 'victory'
  | 'multiplayer';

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
  /** Canvas pixels per logical pixel */
  deviceScale: () => number;
  /** CSS pixels per logical pixel */
  displayScale: () => number;
  resize: () => void;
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
    currentDpr = Math.min(window.devicePixelRatio || 1, GAME_CONFIG.MAX_DPR);
    const vv = window.visualViewport;
    const vw = vv?.width ?? window.innerWidth;
    const vh = vv?.height ?? window.innerHeight;
    const reserve = getLayoutReserve();
    const availW = Math.max(120, vw - reserve.left - reserve.right);
    const availH = Math.max(90, vh - reserve.top - reserve.bottom);
    let scale = Math.min(availW / GAME_CONFIG.VIRTUAL_WIDTH, availH / GAME_CONFIG.VIRTUAL_HEIGHT);
    if (settings.pixelPerfect && scale >= 1) scale = Math.floor(scale);
    currentScale = scale;

    const displayW = Math.floor(GAME_CONFIG.VIRTUAL_WIDTH * scale);
    const displayH = Math.floor(GAME_CONFIG.VIRTUAL_HEIGHT * scale);

    canvas.style.width = `${displayW}px`;
    canvas.style.height = `${displayH}px`;
    canvas.style.position = 'fixed';
    canvas.style.left = `${Math.round(reserve.left + (availW - displayW) / 2)}px`;
    canvas.style.top = `${Math.round(reserve.top + (availH - displayH) / 2)}px`;

    canvas.width = Math.max(1, Math.round(displayW * currentDpr));
    canvas.height = Math.max(1, Math.round(displayH * currentDpr));
    applyTransform();
  };

  const applyTransform = (): void => {
    const m = currentScale * currentDpr;
    ctx.setTransform(m, 0, 0, m, 0, 0);
    ctx.imageSmoothingEnabled = !settings.pixelPerfect;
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
  window.visualViewport?.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => {
    window.setTimeout(resize, 120);
  });
  resize();

  return {
    canvas,
    ctx,
    applyTransform,
    clientToLogical,
    deviceScale: () => currentScale * currentDpr,
    displayScale: () => currentScale,
    resize,
  };
}

function drawSummitCrown(ctx: CanvasRenderingContext2D, time: number, goal: Rect): void {
  const { x, y } = goal;
  const bob = Math.sin(time * 3.2) * 1.8;
  const cy = y + bob;

  const glow = ctx.createRadialGradient(x + 12, cy + 10, 2, x + 12, cy + 10, 24);
  glow.addColorStop(0, 'rgba(246, 213, 92, 0.52)');
  glow.addColorStop(1, 'rgba(246, 213, 92, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x + 12, cy + 10, 24, 0, Math.PI * 2);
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
  shadow = 'rgba(0, 0, 0, 0.72)'
): void {
  ctx.fillStyle = shadow;
  ctx.fillText(text, x + 0.8, y + 0.8);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

interface UiButton {
  id: string;
  label: string;
  rect: Rect;
}

async function bootstrap(): Promise<void> {
  if (DEV_TOOLS_ENABLED) {
    loadStoredDevConfig();
    document.body.classList.add('dev-tools');
  }

  const records = new Records();
  const params = new URLSearchParams(window.location.search);

  // --- Tower selection: ?tower= share code > dev custom tower > default ---
  let towerSource: 'default' | 'shared' | 'custom' = 'default';
  let baseDef: TowerDef = defaultTowerDef();
  const shareCode = params.get('tower');
  if (shareCode) {
    const shared = await decodeShareCode(shareCode);
    if (shared) {
      baseDef = shared;
      towerSource = 'shared';
    }
  } else if (DEV_TOOLS_ENABLED) {
    const custom = loadCustomTowerDef();
    if (custom) {
      baseDef = custom;
      towerSource = 'custom';
    }
  }

  let runPreset: PhysicsPresetId = settings.preset;
  let runMirror = settings.mirror && records.hasAnyWin();
  applyPhysicsPreset(runPreset);

  const crisp = setupCrispCanvas();
  const { canvas, ctx, applyTransform, clientToLogical } = crisp;
  const input = new InputManager();
  const gamepad = new GamepadInput();
  const sound = new SoundManager();
  const pauseMenu = new PauseMenu(DEV_TOOLS_ENABLED);
  const scenery = new SceneryRenderer();
  const particles = new Particles();
  const knightSheet = createKnightSpriteSheet();
  const cheats = new CheatManager();
  const mp = new MultiplayerManager();
  const wakeLock = new WakeLockManager();
  installRotatePrompt();
  registerServiceWorker();

  const playDefFor = (mirror: boolean): TowerDef => (mirror ? mirrorTowerDef(baseDef) : baseDef);
  let playDef = playDefFor(runMirror);
  setActiveFloorMeta(playDef.floors);

  const sim = new GameSim(playDef, knightSheet);
  sim.setModifiers({ mirror: runMirror });
  const player = sim.player;
  const tileMap = sim.tileMap;
  const windSystem = sim.wind;
  const camera = new Camera(tileMap.totalScreens);

  const currentHash = (): string => towerHash(baseDef);
  const currentBoardKey = (): string => boardKey(baseDef, runPreset, runMirror);
  const slotName = (): string => (towerSource === 'default' ? '' : `t_${currentHash()}`);
  const saveManager = new SaveManager(slotName());

  // --- Run state ---
  let screen: GameScreen = 'title';
  let winTicks: number | null = null;
  let visualClock = 0;
  let hoverTile: { col: number; row: number } | null = null;
  let isPainting = false;
  let paintErase = false;
  let recorder = new InputRecorder();
  let replayValid = true;
  let runCheated = false;
  let runAssisted = false;
  let runSharedWind = false;
  let splits: number[] = [];
  let ghost: GhostRunner | null = null;
  let victoryButtons: UiButton[] = [];
  let victoryLockUntil = 0;
  let victoryStatus = '';
  let victoryPb: { improved: boolean; deltaTicks: number | null } | null = null;
  let shakeTime = 0;
  let shakeMag = 0;
  let saveTimer = 0;
  let localEmote: { text: string; until: number } | null = null;
  let inRace = false;

  // Floor & Secret announcement banner state
  let lastAnnouncedFloor = 1;
  let bannerText = '';
  let bannerSubtext = '';
  let bannerTimer = 0;

  const showBanner = (title: string, subtitle = '', duration = 2.6): void => {
    bannerText = title;
    bannerSubtext = subtitle;
    bannerTimer = duration;
  };

  const elapsedSeconds = (): number => sim.ticks / GAME_CONFIG.FIXED_FPS;

  const markCheated = (): void => {
    runCheated = true;
  };

  const runEligible = (): boolean =>
    !runCheated && !runAssisted && replayValid && !runSharedWind && towerSource !== 'custom';

  const persistProgress = (): void => {
    if (screen === 'victory' || sim.won) return;
    const data: SaveDataV2 = {
      version: 2,
      towerHash: currentHash(),
      preset: runPreset,
      mirror: runMirror,
      totalRows: tileMap.rows,
      sim: sim.snapshot(),
      replay: replayValid ? recorder.encode() : '',
      replayValid,
      cheated: runCheated,
      assisted: runAssisted,
      splits,
      savedAt: Date.now(),
    };
    saveManager.save(data);
  };

  // --- Ghost (personal best / global #1) ---
  const pbReplayKey = (): string => `crown_climb_pb_replay:${currentBoardKey()}`;

  const setupGhost = async (): Promise<void> => {
    ghost = null;
    if (settings.ghost === 'off' || inRace) return;
    let inputs: string | null = null;
    let label = 'PB';
    if (settings.ghost === 'personal') {
      try {
        inputs = window.localStorage.getItem(pbReplayKey());
      } catch {
        inputs = null;
      }
    } else {
      const board = await fetchBoard(currentBoardKey());
      const top = board?.[0];
      if (top) {
        const rep = await fetchReplay(top.id);
        if (rep) {
          inputs = rep.inputs;
          label = `#1 ${top.name}`;
        }
      }
    }
    if (!inputs) return;
    const g = new GhostRunner(playDef, runMirror, inputs, label, settings.ghost === 'personal' ? '#f6d55c' : '#90cdf4');
    g.stepTo(sim.ticks);
    ghost = g;
  };

  const raceGhost = async (replayId: string, name: string): Promise<void> => {
    const rep = await fetchReplay(replayId);
    if (!rep) {
      showBanner('GHOST UNAVAILABLE', 'Could not download that replay', 2);
      return;
    }
    const g = new GhostRunner(playDef, runMirror, rep.inputs, name.slice(0, 10), '#90cdf4');
    g.stepTo(sim.ticks);
    ghost = g;
    showBanner('GHOST LOADED', `Racing ${name}`, 2);
  };

  // --- Restore save (v2 full state, or migrate the old position-only save) ---
  const restoreSave = (): void => {
    const saved = saveManager.load();
    if (
      saved &&
      saved.towerHash === currentHash() &&
      saved.preset === runPreset &&
      saved.mirror === runMirror
    ) {
      sim.restore(saved.sim);
      player.unstick(tileMap);
      if (player.state === 'charging') player.state = 'idle';
      const rec = saved.replayValid ? InputRecorder.decode(saved.replay) : null;
      recorder = rec ?? new InputRecorder();
      replayValid = Boolean(rec) && recorder.length === sim.ticks;
      runCheated = saved.cheated;
      runAssisted = saved.assisted;
      splits = Array.isArray(saved.splits) ? saved.splits.slice() : [];
      return;
    }
    if (saved && saved.towerHash === currentHash() && (saved.preset !== runPreset || saved.mirror !== runMirror)) {
      // Saved run used other options: continue it with those options
      runPreset = saved.preset === 'classic' ? 'classic' : 'crown';
      runMirror = saved.mirror;
      applyPhysicsPreset(runPreset);
      playDef = playDefFor(runMirror);
      sim.loadTower(playDef);
      sim.setModifiers({ mirror: runMirror });
      camera.setTotalScreens(tileMap.totalScreens);
      restoreSave();
      return;
    }
    const legacy = saveManager.loadLegacy();
    if (legacy && towerSource === 'default' && runPreset === 'crown' && !runMirror) {
      // v1 measured y from the top of the old 10-floor tower (220 rows)
      const shift = (tileMap.rows - 220) * GAME_CONFIG.TILE_SIZE;
      const y = legacy.y + shift;
      const maxY = tileMap.rows * GAME_CONFIG.TILE_SIZE - GAME_CONFIG.TILE_SIZE - PLAYER_PHYSICS.HEIGHT;
      if (y >= 16 && y <= maxY && legacy.x >= 16 && legacy.x <= 448) {
        sim.reset();
        player.teleport(legacy.x, y);
        player.facing = legacy.facing;
        player.jumps = legacy.jumps;
        player.falls = legacy.falls;
        player.unstick(tileMap);
        sim.ticks = Math.round(legacy.elapsedSeconds * GAME_CONFIG.FIXED_FPS);
        replayValid = false;
      }
      saveManager.clearLegacy();
    }
  };

  sim.reset();
  restoreSave();
  camera.follow(player.centerY);
  lastAnnouncedFloor = camera.floorNumber;
  void setupGhost();

  const resetRun = (): void => {
    saveManager.clear();
    sim.reset();
    recorder = new InputRecorder();
    replayValid = true;
    runCheated = areGameplayCheatsActive() || isPhysicsModified();
    runAssisted = false;
    runSharedWind = windSystem.usesSharedClock;
    splits = [];
    winTicks = null;
    victoryPb = null;
    victoryStatus = '';
    particles.clear();
    input.resetToggle();
    camera.follow(player.centerY);
    lastAnnouncedFloor = camera.floorNumber;
    showBanner(`FLOOR 1`, getFloorMeta(1).name, 2.2);
    screen = 'playing';
    ghost?.reset();
    void setupGhost();
  };

  /** Applies a new physics preset / mirror mode and starts a fresh run with it */
  const startNewRun = (preset: PhysicsPresetId, mirror: boolean): void => {
    runPreset = preset;
    runMirror = mirror && records.hasAnyWin();
    applyPhysicsPreset(runPreset);
    playDef = playDefFor(runMirror);
    sim.loadTower(playDef);
    sim.setModifiers({ mirror: runMirror });
    setActiveFloorMeta(playDef.floors);
    camera.setTotalScreens(tileMap.totalScreens);
    updateSettings({ preset: runPreset, mirror: runMirror });
    resetRun();
    showBanner(
      `NEW RUN — ${PHYSICS_PRESETS[runPreset].label.toUpperCase()} PHYSICS`,
      runMirror ? 'Mirror Tower (NG+): stronger wind, snow no longer cushions' : getFloorMeta(1).name,
      2.6
    );
  };

  // --- Settings ---
  const touchControlsRef: { current: TouchControls | null } = { current: null };
  const applySettings = (): void => {
    sound.setVolumes(settings.masterVolume, settings.sfxVolume, settings.musicVolume);
    input.setBindings(settings.bindings);
    input.toggleCharge = settings.assistToggleCharge;
    player.noSplat = settings.assistNoSplat;
    haptics.enabled = settings.haptics;
    Platform.autoFullscreen = settings.autoFullscreen;
    particles.reducedMotion = settings.reducedMotion;
    scenery.reducedMotion = settings.reducedMotion;
    windSystem.reducedMotion = settings.reducedMotion;
    tileMap.reducedMotion = settings.reducedMotion;
    if (tileMap.highContrast !== settings.highContrast) {
      tileMap.highContrast = settings.highContrast;
      tileMap.invalidateCache();
    }
    touchControlsRef.current?.setMode(settings.touchMode);
    touchControlsRef.current?.setLayout({
      scale: settings.touchScale,
      opacity: settings.touchOpacity,
      leftHanded: settings.leftHanded,
    });
    crisp.resize();
  };
  onSettingsChange((_s, changed) => {
    applySettings();
    if (changed.includes('ghost')) void setupGhost();
  });

  const settingsMenu = new SettingsMenu({
    onStartNewRun: (preset, mirror) => {
      settingsMenu.close();
      startNewRun(preset, mirror);
    },
    onClose: () => {
      input.blockUntilReleased('jump');
    },
    canUseMirror: () => records.hasAnyWin(),
    currentRun: () => ({ preset: runPreset, mirror: runMirror }),
  });

  const leaderboardModal = new LeaderboardModal();
  const openLeaderboard = (): void => {
    const rec = records.get(currentBoardKey());
    const pbText = rec.bestTicks !== null ? `Your best: ${formatTicks(rec.bestTicks)} (${rec.wins} wins)` : undefined;
    leaderboardModal.open(
      currentBoardKey(),
      `${baseDef.name} — ${PHYSICS_PRESETS[runPreset].label}${runMirror ? ' • Mirror' : ''}`,
      {
        onRaceGhost: (id, name) => {
          leaderboardModal.close();
          void raceGhost(id, name);
        },
        personalBestText: pbText,
      }
    );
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
  const mpRaceBtn = document.getElementById('mp-race') as HTMLButtonElement | null;
  if (settings.playerName) mpNameInput.value = settings.playerName;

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
    screen = screenBeforeMp === 'title' ? 'title' : screenBeforeMp === 'victory' ? 'victory' : 'playing';
    input.blockUntilReleased('jump');
  };

  const syncMpInfo = (): void => {
    mp.localInfo = {
      towerHash: currentHash(),
      preset: runPreset,
      mirror: runMirror,
      cheated: runCheated || runAssisted,
    };
  };

  mp.onWindClockOffset = (offsetMs) => {
    windSystem.setClockOffsetMs(offsetMs);
    if (offsetMs !== null) runSharedWind = true;
  };

  mp.onStatusChange = (status, connected) => {
    mpStatus.textContent = status;
    document.body.classList.toggle('in-room', connected);
    if (!connected) {
      mpCopyBtn.classList.add('hidden');
      mpLeaveBtn.classList.add('hidden');
      mpRaceBtn?.classList.add('hidden');
    }
  };

  mp.onRaceStart = (info) => {
    // Races use their own save slot so the solo run is untouched
    persistProgress();
    inRace = true;
    saveManager.setSlot('race');
    windSystem.setClockOffsetMs(null);
    const preset = info.preset === 'classic' ? 'classic' : 'crown';
    runPreset = preset;
    runMirror = info.mirror;
    applyPhysicsPreset(runPreset);
    playDef = playDefFor(runMirror);
    sim.loadTower(playDef);
    sim.setModifiers({ mirror: runMirror });
    camera.setTotalScreens(tileMap.totalScreens);
    if (mpModal && !mpModal.classList.contains('hidden')) closeMpModal();
    resetRun();
    runSharedWind = false;
    ghost = null;
    showBanner('RACE STARTING', 'Get ready…', 2);
  };

  const leaveRace = (): void => {
    if (!inRace) return;
    inRace = false;
    saveManager.setSlot(slotName());
    runPreset = settings.preset;
    runMirror = settings.mirror && records.hasAnyWin();
    applyPhysicsPreset(runPreset);
    playDef = playDefFor(runMirror);
    sim.loadTower(playDef);
    sim.setModifiers({ mirror: runMirror });
    camera.setTotalScreens(tileMap.totalScreens);
    sim.reset();
    restoreSave();
    camera.follow(player.centerY);
    lastAnnouncedFloor = camera.floorNumber;
    showBanner('BACK TO YOUR SOLO RUN', '', 2);
  };

  mpHostBtn.addEventListener('click', () => {
    syncMpInfo();
    updateSettings({ playerName: mpNameInput.value.trim().slice(0, 12) });
    void mp
      .hostRoom(mpNameInput.value, (msg) => {
        mpStatus.textContent = msg;
      })
      .then((code) => {
        mpCodeInput.value = code;
        mpCopyBtn.classList.remove('hidden');
        mpLeaveBtn.classList.remove('hidden');
        mpRaceBtn?.classList.remove('hidden');
      })
      .catch(() => {});
  });

  mpCopyBtn.addEventListener('click', () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${mp.roomCode}`;
    void navigator.clipboard?.writeText(inviteUrl);
    mpStatus.textContent = `Copied link for ${mp.roomCode}!`;
  });

  mpJoinBtn.addEventListener('click', () => {
    if (!mpCodeInput.value.trim()) return;
    syncMpInfo();
    updateSettings({ playerName: mpNameInput.value.trim().slice(0, 12) });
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

  mpRaceBtn?.addEventListener('click', () => {
    if (mp.role !== 'host') return;
    syncMpInfo();
    mp.startRace(3000);
  });

  mpLeaveBtn.addEventListener('click', () => {
    mp.disconnect();
    leaveRace();
    mpStatus.textContent = 'Left room (playing solo).';
  });

  mpCloseBtn.addEventListener('click', closeMpModal);

  // Save the exact state when the tab hides or closes (no refresh rewinds)
  const onPageHide = (): void => {
    if (screen !== 'title' && screen !== 'victory') persistProgress();
  };
  window.addEventListener('pagehide', () => {
    onPageHide();
    mp.disconnect();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      onPageHide();
      if (screen === 'playing' && !mp.isConnected) {
        pauseMenu.open();
        screen = 'paused';
      }
    }
  });

  // --- Teleport Modal ---
  const teleportModal = document.getElementById('teleport-modal') as HTMLDivElement;
  const teleportForm = document.getElementById('teleport-form') as HTMLFormElement;
  const teleportHint = document.getElementById('teleport-hint') as HTMLParagraphElement;
  const teleportInput = document.getElementById('teleport-input') as HTMLInputElement;
  const teleportCancel = document.getElementById('teleport-cancel') as HTMLButtonElement;

  const openTeleportModal = (): void => {
    if (!DEV_TOOLS_ENABLED) return;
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
    input.blockUntilReleased('jump');
  };

  const teleportPlayer = (x: number, y: number): void => {
    player.teleport(x, y);
    player.unstick(tileMap);
    camera.follow(player.centerY);
    markCheated();
    persistProgress();
  };

  const summitStandPoint = (): { x: number; y: number } => ({
    x: playDef.summit.x + playDef.summit.width / 2 - PLAYER_PHYSICS.WIDTH / 2,
    y: playDef.summit.y + 30,
  });

  teleportForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = teleportInput.value.trim().toLowerCase();
    const dest =
      raw === 'summit' || raw === 'top'
        ? summitStandPoint()
        : cheats.parseDestination(teleportInput.value, tileMap.totalScreens);
    if (dest) teleportPlayer(dest.x, dest.y);
    closeTeleportModal();
  });

  teleportCancel.addEventListener('click', closeTeleportModal);

  // --- Level editor helpers (undo/redo, rect fill, eyedropper) ---
  type TileChange = { col: number; row: number; from: string; to: string };
  const undoStack: TileChange[][] = [];
  const redoStack: TileChange[][] = [];
  let currentStroke: TileChange[] | null = null;
  let rectStart: { col: number; row: number } | null = null;

  const persistCustomTower = (): void => {
    baseDef = { ...baseDef, rows: runMirror ? mirrorTowerDef({ ...baseDef, rows: tileMap.exportAscii() }).rows : tileMap.exportAscii() };
    if (towerSource === 'default') towerSource = 'custom';
    saveCustomTowerDef(baseDef);
    replayValid = false;
    markCheated();
  };

  const setTileRecorded = (col: number, row: number, ch: string): boolean => {
    const from = tileMap.getCharAt(col, row);
    if (!tileMap.setTileByChar(col, row, ch)) return false;
    (currentStroke ??= []).push({ col, row, from, to: ch });
    return true;
  };

  const endStroke = (): void => {
    if (currentStroke && currentStroke.length > 0) {
      undoStack.push(currentStroke);
      if (undoStack.length > 200) undoStack.shift();
      redoStack.length = 0;
      persistCustomTower();
    }
    currentStroke = null;
  };

  const applyChanges = (changes: TileChange[], reverse: boolean): void => {
    const list = reverse ? [...changes].reverse() : changes;
    for (const c of list) tileMap.setTileByChar(c.col, c.row, reverse ? c.from : c.to);
    persistCustomTower();
  };

  const undo = (): void => {
    const s = undoStack.pop();
    if (!s) return;
    applyChanges(s, true);
    redoStack.push(s);
  };

  const redo = (): void => {
    const s = redoStack.pop();
    if (!s) return;
    applyChanges(s, false);
    undoStack.push(s);
  };

  const currentFloorIndex = (): number => camera.floorNumber - 1;

  // --- Developer Config Drawer ---
  const devPanel = new DevPanel({
    getTotalScreens: () => tileMap.totalScreens,
    getPlayerPosition: () => ({
      x: player.x,
      y: player.y,
      floor: camera.floorNumber,
    }),
    teleportTo: (x, y) => {
      teleportPlayer(x, y);
      if (screen === 'title' || screen === 'victory') screen = 'playing';
    },
    teleportFloor: (floor) => {
      const dest = cheats.parseDestination(`f${floor}`, tileMap.totalScreens);
      if (!dest) return;
      teleportPlayer(dest.x, dest.y);
      if (screen === 'title' || screen === 'victory') screen = 'playing';
    },
    teleportSummit: () => {
      const p = summitStandPoint();
      teleportPlayer(p.x, p.y);
      if (screen === 'title' || screen === 'victory') screen = 'playing';
    },
    triggerVictory: () => {
      markCheated();
      onVictory();
    },
    resetRun,
    addTopFloor: () => {
      tileMap.addTopFloor();
      player.y += GAME_CONFIG.VIRTUAL_HEIGHT;
      player.prevY = player.y;
      baseDef = { ...baseDef, floors: [...baseDef.floors, getFloorMeta(baseDef.floors.length + 1)] };
      camera.setTotalScreens(tileMap.totalScreens);
      camera.follow(player.centerY);
      persistCustomTower();
      sim.def = { ...playDef, rows: tileMap.exportAscii(), floors: baseDef.floors };
      playDef = sim.def;
      setActiveFloorMeta(playDef.floors);
      sim.refreshWindZones();
      persistProgress();
    },
    removeTopFloor: () => {
      if (!tileMap.removeTopFloor()) return;
      player.y = Math.max(32, player.y - GAME_CONFIG.VIRTUAL_HEIGHT);
      player.prevY = player.y;
      baseDef = { ...baseDef, floors: baseDef.floors.slice(0, tileMap.totalScreens) };
      camera.setTotalScreens(tileMap.totalScreens);
      camera.follow(player.centerY);
      persistCustomTower();
      sim.def = { ...playDef, rows: tileMap.exportAscii(), floors: baseDef.floors };
      playDef = sim.def;
      setActiveFloorMeta(playDef.floors);
      sim.refreshWindZones();
      persistProgress();
    },
    resetTower: () => {
      clearCustomTowerDef();
      towerSource = 'default';
      baseDef = defaultTowerDef();
      playDef = playDefFor(runMirror);
      sim.loadTower(playDef);
      setActiveFloorMeta(playDef.floors);
      camera.setTotalScreens(tileMap.totalScreens);
      saveManager.setSlot(slotName());
      resetRun();
    },
    copyTowerTs: async () => {
      await navigator.clipboard?.writeText(tileMap.exportTypeScript());
    },
    onClose: () => {
      if (screen === 'paused') screen = 'playing';
      input.blockUntilReleased('jump');
    },
    undo,
    redo,
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
    getFloorInfo: () => {
      const meta = getFloorMeta(camera.floorNumber);
      return { floor: camera.floorNumber, name: meta.name, wind: meta.windMultiplier };
    },
    setFloorInfo: (name, wind) => {
      const floors = [...baseDef.floors];
      floors[currentFloorIndex()] = { name: name.slice(0, 24) || `Floor ${camera.floorNumber}`, windMultiplier: Math.max(0, Math.min(2, wind)) };
      baseDef = { ...baseDef, floors };
      playDef = { ...playDef, floors };
      sim.def = playDef;
      setActiveFloorMeta(floors);
      sim.refreshWindZones();
      persistCustomTower();
    },
    getShareLink: async () => {
      const hash = currentHash();
      if (towerSource !== 'default' && !isTowerVerified(hash)) {
        return 'Beat this tower once from Floor 1 with no cheats to unlock sharing (clear check).';
      }
      const code = await encodeShareCode(baseDef);
      const url = `${window.location.origin}${window.location.pathname}?tower=${code}`;
      try {
        await navigator.clipboard?.writeText(url);
        return `Share link copied! (${code.length} chars)`;
      } catch {
        return url;
      }
    },
    importShareCode: async (codeOrUrl) => {
      const code = codeOrUrl.includes('tower=') ? new URL(codeOrUrl, window.location.href).searchParams.get('tower') ?? '' : codeOrUrl.trim();
      const def = await decodeShareCode(code);
      if (!def) return false;
      baseDef = def;
      towerSource = 'custom';
      saveCustomTowerDef(def);
      playDef = playDefFor(runMirror);
      sim.loadTower(playDef);
      setActiveFloorMeta(playDef.floors);
      camera.setTotalScreens(tileMap.totalScreens);
      saveManager.setSlot(slotName());
      resetRun();
      return true;
    },
    playFromHere: () => {
      devConfig.editor.tileEditMode = false;
      saveDevConfig();
      devPanel.close();
      screen = 'playing';
    },
  });

  if (DEV_TOOLS_ENABLED) {
    (window as unknown as Record<string, unknown>).__CROWN_DEV__ = {
      config: devConfig,
      saveConfig: saveDevConfig,
      resetConfig: resetDevConfig,
      openPanel: () => devPanel.open(),
      tp: (x: number, y: number) => teleportPlayer(x, y),
      floor: (f: number) => {
        const dest = cheats.parseDestination(`f${f}`, tileMap.totalScreens);
        if (dest) teleportPlayer(dest.x, dest.y);
      },
      exportTower: () => tileMap.exportTypeScript(),
      sim,
    };
  }

  // --- Pause Action Dispatcher ---
  const resumePlay = (): void => {
    screen = 'playing';
    input.blockUntilReleased('jump');
  };

  const executePauseAction = (action: PauseAction | null): void => {
    if (!action) return;
    sound.play('ui');
    if (action === 'resume') {
      resumePlay();
    } else if (action === 'settings') {
      settingsMenu.open();
    } else if (action === 'leaderboard') {
      openLeaderboard();
    } else if (action === 'toggle_mute') {
      sound.toggleMute();
    } else if (action === 'toggle_music') {
      sound.toggleMusic();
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

  const openPause = (): void => {
    pauseMenu.open();
    screen = 'paused';
  };

  const startFromTitle = (): void => {
    screen = 'playing';
    input.blockUntilReleased('jump');
    showBanner(`FLOOR ${camera.floorNumber}`, getFloorMeta(camera.floorNumber).name, 2.2);
  };

  const touchControls = new TouchControls(input, {
    onMenu: () => {
      if (screen === 'playing') {
        openPause();
      } else if (screen === 'paused') {
        resumePlay();
      } else if (screen === 'title') {
        startFromTitle();
      }
    },
    onMultiplayer: () => openMpModal(),
    onDevPanel: () => {
      if (DEV_TOOLS_ENABLED) devPanel.toggle();
    },
    onEmote: () => {
      const emotes = ['👋', '😂', '😱', '👑'];
      const e = emotes[Math.floor(visualClock * 7) % emotes.length];
      mp.sendEmote(e);
      localEmote = { text: e, until: visualClock + 2.5 };
    },
  });
  touchControlsRef.current = touchControls;
  applySettings();

  // --- Victory ---
  const onVictory = (): void => {
    sound.play('victory');
    haptics.pulse('relic');
    particles.emit('confetti', player.x + 8, player.y, { count: 80 });
    winTicks = sim.ticks;
    saveManager.clear();
    screen = 'victory';
    victoryLockUntil = performance.now() + 1200;
    victoryStatus = '';
    const relics = tileMap.relicCount;
    if (!runCheated) {
      records.addLifetime({ ticks: sim.ticks });
      victoryPb = runAssisted
        ? null
        : records.finishRun(currentBoardKey(), {
            ticks: sim.ticks,
            jumps: player.jumps,
            falls: player.falls,
            splits,
            relics,
          });
      if (victoryPb?.improved && replayValid) {
        try {
          window.localStorage.setItem(pbReplayKey(), recorder.encode());
        } catch {
          // ignore quota
        }
      }
      if (towerSource !== 'default' && !runAssisted && replayValid) {
        markTowerVerified(currentHash());
      }
    }
    if (inRace) mp.reportFinish();
  };

  const submitScore = async (): Promise<void> => {
    if (!runEligible() || winTicks === null) {
      victoryStatus = runCheated
        ? 'Cheats/dev tools were used — not eligible'
        : runAssisted
          ? 'Assisted run — not eligible for the global board'
          : 'This run cannot be verified (resumed from an old save or shared wind)';
      return;
    }
    let name = settings.playerName;
    if (!name) {
      name = (window.prompt('Name for the leaderboard (max 12):', 'Knight') ?? '').trim().slice(0, 12);
      if (!name) return;
      updateSettings({ playerName: name });
    }
    victoryStatus = 'Submitting… (the server re-plays your run)';
    const res = await submitRun({
      name,
      tower: baseDef,
      preset: runPreset,
      mirror: runMirror,
      inputs: recorder.encode(),
      ticks: winTicks,
    });
    victoryStatus = res.ok ? `Verified! Global rank #${res.rank ?? '?'}` : `Not accepted: ${res.reason ?? 'offline'}`;
  };

  const shareCard = async (): Promise<void> => {
    victoryStatus = await shareVictoryCard({
      time: formatTicks(winTicks ?? sim.ticks),
      jumps: player.jumps,
      falls: player.falls,
      relics: `${tileMap.relicCount}/${tileMap.relicTotal}`,
      preset: PHYSICS_PRESETS[runPreset].label,
      mirror: runMirror,
      towerName: baseDef.name,
      pb: Boolean(victoryPb?.improved),
    });
  };

  const handleVictoryAction = (id: string): void => {
    if (performance.now() < victoryLockUntil) return;
    sound.play('ui');
    if (id === 'again') resetRun();
    else if (id === 'share') void shareCard();
    else if (id === 'submit') void submitScore();
    else if (id === 'board') openLeaderboard();
  };

  // --- Editor painting ---
  const applyEditorPaint = (clientX: number, clientY: number, erase: boolean): void => {
    const pt = clientToLogical(clientX, clientY);
    const worldX = pt.x;
    const worldY = pt.y + camera.y;

    if (devConfig.editor.brush === 'TP' && !erase) {
      teleportPlayer(worldX - player.width / 2, worldY - player.height / 2);
      return;
    }

    const col = Math.floor(worldX / GAME_CONFIG.TILE_SIZE);
    const row = Math.floor(worldY / GAME_CONFIG.TILE_SIZE);
    hoverTile = { col, row };

    if (devConfig.editor.brush === 'PICK' && !erase) {
      const ch = tileMap.getCharAt(col, row);
      devConfig.editor.brush = ch as typeof devConfig.editor.brush;
      saveDevConfig();
      devPanel.setStatus(`Picked brush: ${ch}`);
      return;
    }

    if (devConfig.editor.rectMode) return; // filled on release
    const brushChar = erase ? '.' : devConfig.editor.brush;
    setTileRecorded(col, row, brushChar);
  };

  canvas.addEventListener('contextmenu', (e) => {
    if (devConfig.editor.tileEditMode) e.preventDefault();
  });

  canvas.addEventListener('pointerdown', (e) => {
    const pt = clientToLogical(e.clientX, e.clientY);

    if (screen === 'title') {
      startFromTitle();
      return;
    }
    if (screen === 'victory') {
      const hit = victoryButtons.find((b) => rectsOverlap({ x: pt.x, y: pt.y, width: 1, height: 1 }, b.rect));
      if (hit) handleVictoryAction(hit.id);
      return;
    }
    if (screen === 'paused') {
      executePauseAction(pauseMenu.handlePointer(pt.x, pt.y));
      return;
    }
    if (screen === 'playing' && devConfig.editor.tileEditMode && DEV_TOOLS_ENABLED) {
      e.preventDefault();
      isPainting = true;
      paintErase = e.button === 2;
      if (e.altKey) {
        const col = Math.floor(pt.x / GAME_CONFIG.TILE_SIZE);
        const row = Math.floor((pt.y + camera.y) / GAME_CONFIG.TILE_SIZE);
        devConfig.editor.brush = tileMap.getCharAt(col, row) as typeof devConfig.editor.brush;
        devPanel.setStatus(`Picked brush: ${devConfig.editor.brush}`);
        isPainting = false;
        return;
      }
      if (devConfig.editor.rectMode || e.shiftKey) {
        rectStart = {
          col: Math.floor(pt.x / GAME_CONFIG.TILE_SIZE),
          row: Math.floor((pt.y + camera.y) / GAME_CONFIG.TILE_SIZE),
        };
      }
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
    if (isPainting && !rectStart) {
      applyEditorPaint(e.clientX, e.clientY, paintErase);
    }
  });

  window.addEventListener('pointerup', () => {
    if (rectStart && hoverTile && devConfig.editor.tileEditMode) {
      const ch = paintErase ? '.' : devConfig.editor.brush;
      if (ch !== 'TP' && ch !== 'PICK') {
        const c0 = Math.min(rectStart.col, hoverTile.col);
        const c1 = Math.max(rectStart.col, hoverTile.col);
        const r0 = Math.min(rectStart.row, hoverTile.row);
        const r1 = Math.max(rectStart.row, hoverTile.row);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) setTileRecorded(c, r, ch);
      }
    }
    rectStart = null;
    if (isPainting) endStroke();
    isPainting = false;
  });

  const inviteRoom = params.get('room');
  if (inviteRoom) {
    mpCodeInput.value = inviteRoom.toUpperCase();
    mpStatus.textContent = 'Invite detected! Enter your name and click Join Room.';
    openMpModal();
  }
  if (DEV_TOOLS_ENABLED && params.has('dev')) {
    devPanel.open();
  }
  if (EDIT_MODE_REQUESTED) {
    devConfig.editor.tileEditMode = true;
    screen = 'playing';
    devPanel.open('levels');
  }
  if (towerSource === 'shared') {
    showBanner(`SHARED TOWER: ${baseDef.name.toUpperCase()}`, `${tileMap.totalScreens} floors`, 3.5);
  }

  const anyModalOpen = (): boolean =>
    settingsMenu.isOpen || leaderboardModal.isOpen || devPanel.isOpen;

  // --- Keyboard / gamepad menu dispatcher ---
  const handleMenuCode = (code: string, e?: KeyboardEvent): void => {
    const inField =
      e?.target instanceof HTMLInputElement ||
      e?.target instanceof HTMLTextAreaElement;

    if (DEV_TOOLS_ENABLED && !inField && (code === 'Backquote' || code === 'F2')) {
      e?.preventDefault();
      devPanel.toggle();
      return;
    }

    if (devPanel.isOpen) {
      if (code === 'Escape') devPanel.close();
      // Editor shortcuts
      if (e && (e.ctrlKey || e.metaKey) && code === 'KeyZ') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e && (e.ctrlKey || e.metaKey) && code === 'KeyY') {
        e.preventDefault();
        redo();
      }
      return;
    }
    if (settingsMenu.isOpen || leaderboardModal.isOpen) {
      if (code === 'Escape' && leaderboardModal.isOpen) leaderboardModal.close();
      return;
    }

    if (screen === 'playing' && devConfig.editor.tileEditMode && e && (e.ctrlKey || e.metaKey)) {
      if (code === 'KeyZ') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (code === 'KeyY') {
        e.preventDefault();
        redo();
        return;
      }
    }

    if (screen === 'playing' && code === 'Escape') {
      openPause();
      return;
    }

    if (screen === 'teleport' && code === 'Escape') {
      closeTeleportModal();
      return;
    }

    if (screen === 'multiplayer' && code === 'Escape') {
      closeMpModal();
      return;
    }

    if (screen === 'playing' && !inField) {
      if (mp.isConnected && /^Digit[1-4]$/.test(code)) {
        const e2 = ['👋', '😂', '😱', '👑'][Number(code.slice(5)) - 1];
        mp.sendEmote(e2);
        localEmote = { text: e2, until: visualClock + 2.5 };
        return;
      }
      if (DEV_TOOLS_ENABLED && e) {
        const trigger = cheats.handleKey(e.key);
        if (trigger === 'teleport') openTeleportModal();
        else if (trigger === 'open_dev') devPanel.open();
        else if (trigger) markCheated();
      }
      return;
    }

    if (screen === 'paused') {
      executePauseAction(pauseMenu.handleKeyDown(code));
      return;
    }

    if (screen === 'victory') {
      if (code === 'KeyR' || code === 'Enter') handleVictoryAction('again');
      else if (code === 'KeyS') handleVictoryAction('share');
      else if (code === 'KeyU') handleVictoryAction('submit');
      else if (code === 'KeyL') handleVictoryAction('board');
      return;
    }

    if (screen === 'title') {
      if (code === 'KeyP') openMpModal();
      else if (code === 'KeyO') settingsMenu.open();
      else if (code === 'KeyL') openLeaderboard();
      else if (code === 'Enter') startFromTitle();
    }
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    handleMenuCode(e.code, e);
  });

  // --- Event effects: sound, particles, haptics, saves, banners ---
  const handleSimEvents = (ev: SimEvents): void => {
    for (const pe of ev.player) {
      switch (pe.type) {
        case 'jump':
          sound.play('jump');
          haptics.pulse('jump');
          particles.emit('dust', pe.x, pe.y, { count: 4 + Math.round(pe.ratio * 6) });
          input.resetToggle();
          break;
        case 'charge-full':
          sound.play('charge-full');
          haptics.pulse('charge-full');
          break;
        case 'land': {
          const intensity = Math.min(1, pe.fallDistance / 220);
          sound.play('land', { intensity, surface: pe.surface });
          haptics.pulse('land');
          particles.emit(pe.surface === 'snow' ? 'snow' : pe.surface === 'ice' ? 'ice' : 'dust', pe.x, pe.y, {
            count: 4 + Math.round(intensity * 8),
          });
          persistProgress();
          break;
        }
        case 'splat':
          sound.play('splat');
          haptics.pulse('splat');
          particles.emit('splat', pe.x, pe.y, { count: 18 });
          if (!settings.reducedMotion) {
            shakeTime = 0.35;
            shakeMag = 4;
          }
          persistProgress();
          break;
        case 'bounce':
          sound.play('bounce');
          haptics.pulse('bounce');
          particles.emit('spark', pe.x, pe.y, { dir: pe.dir, count: 6 });
          break;
        case 'bonk':
          sound.play('bonk');
          particles.emit('debris', pe.x, pe.y, { count: 4 });
          if (!settings.reducedMotion) {
            shakeTime = Math.max(shakeTime, 0.12);
            shakeMag = Math.max(shakeMag, 1.5);
          }
          break;
        case 'spring':
          sound.play('spring');
          haptics.pulse('spring');
          particles.emit('spring', pe.x, pe.y, { count: 10 });
          break;
        case 'step':
          sound.play('step', { surface: pe.surface });
          if (pe.surface === 'snow') particles.emit('snow', pe.x, pe.y, { count: 2 });
          break;
        case 'recover':
          break;
      }
    }
    if (ev.decoy) sound.play('decoy');
    if (ev.crumble) {
      sound.play('crumble');
      particles.emit('debris', player.x + 8, player.y + player.height, { count: 6 });
    }
    if (ev.secret) {
      sound.play('secret');
      showBanner('HIDDEN PATH DISCOVERED!', 'An illusory wall gives way...', 2.2);
    }
    if (ev.relic) {
      sound.play('relic');
      haptics.pulse('relic');
      particles.emit('relic', player.x + 8, player.y + 8, { count: 16 });
      showBanner('RELIC FOUND!', `${tileMap.relicCount} / ${tileMap.relicTotal} relics`, 2);
      persistProgress();
    }
    if (ev.warp) {
      camera.follow(player.centerY);
      lastAnnouncedFloor = camera.floorNumber;
      sound.play('secret');
      showBanner('SECRET PASSAGE FOUND!', ev.warp.label, 3.2);
      persistProgress();
    }
  };

  // --- Main Fixed-Step Update ---
  let lastGustWarn = 0;
  const update = (dt: number): void => {
    gamepad.poll();
    input.setGamepadHeld(gamepad.held);
    for (const code of gamepad.consumeMenuEdges()) {
      if (screen !== 'playing' || code === 'Escape') handleMenuCode(code);
    }
    visualClock += dt;
    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    particles.update(dt);

    document.body.classList.toggle('screen-playing', screen === 'playing' && !anyModalOpen());
    document.body.classList.toggle('screen-menu', screen === 'title' || screen === 'paused' || screen === 'victory');
    wakeLock.setActive(screen === 'playing' && !document.hidden);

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
        winTime: winTicks === null ? null : winTicks / GAME_CONFIG.FIXED_FPS,
      });
    } else if (inRace) {
      leaveRace();
    }

    sound.updateMusic(dt, camera.floorNumber, screen === 'playing');

    if (screen === 'title') {
      input.update();
      if (input.wasJustPressed('jump')) startFromTitle();
      sound.setChargeTone(null);
      return;
    }

    if (screen !== 'playing' || anyModalOpen()) {
      // Input edges are NOT consumed while paused, so a jump released during a menu still launches correctly
      sound.setChargeTone(null);
      return;
    }

    // Race countdown: hold everyone at the start line
    if (inRace && mp.raceState === 'countdown') {
      input.update();
      return;
    }

    // Run integrity flags
    if (areGameplayCheatsActive() || isPhysicsModified()) runCheated = true;
    if (settings.assistSpeed < 1 || settings.assistNoSplat || settings.assistToggleCharge) runAssisted = true;
    if (windSystem.usesSharedClock) runSharedWind = true;

    input.update();
    recorder.push(packActions((a) => input.isDown(a)));
    const simDt = dt * devConfig.physics.timeScale * settings.assistSpeed;
    const ev = sim.step(simDt, input);
    handleSimEvents(ev);
    ghost?.stepTo(sim.ticks);

    sound.setChargeTone(player.state === 'charging' ? player.chargeRatio : null);

    // Wind warning whoosh shortly before a gust
    if (windSystem.isInWindZone(player.getBounds())) {
      const s = windSystem.secondsUntilGust();
      if (s > 0 && s < 0.6 && visualClock - lastGustWarn > 2) {
        lastGustWarn = visualClock;
        sound.play('gust');
      }
    }

    camera.follow(player.centerY);

    if (camera.floorNumber !== lastAnnouncedFloor) {
      const prevFloor = lastAnnouncedFloor;
      lastAnnouncedFloor = camera.floorNumber;
      const meta = getFloorMeta(camera.floorNumber);
      const fell = camera.floorNumber < prevFloor;
      let sub = fell ? 'Watch your footing...' : meta.windMultiplier > 0 ? 'Gale Winds Active!' : '';
      if (!fell && splits[camera.floorNumber - 1] === undefined) {
        splits[camera.floorNumber - 1] = sim.ticks;
        const delta = records.splitDelta(currentBoardKey(), camera.floorNumber, sim.ticks);
        if (delta !== null) sub = `${formatTicks(sim.ticks)}  (${formatDelta(delta)} vs PB)`;
      }
      showBanner(`FLOOR ${camera.floorNumber}: ${meta.name.toUpperCase()}`, sub, 2.1);
    }

    // Periodic safety save (mid-air included) so a refresh never rewinds progress
    saveTimer += dt;
    if (saveTimer >= 2) {
      saveTimer = 0;
      persistProgress();
    }

    if (ev.victory) onVictory();
  };

  // --- HUD helpers ---
  const hudScale = (): number => {
    const minCss = 9.5;
    const auto = minCss / (8.5 * Math.max(0.2, crisp.displayScale()));
    return Math.max(1, Math.min(2, Math.max(settings.hudScale, auto)));
  };

  const drawButton = (b: UiButton, highlight: boolean): void => {
    ctx.fillStyle = highlight ? 'rgba(39, 103, 73, 0.9)' : 'rgba(35, 44, 61, 0.92)';
    ctx.beginPath();
    ctx.roundRect(b.rect.x, b.rect.y, b.rect.width, b.rect.height, 6);
    ctx.fill();
    ctx.strokeStyle = highlight ? '#68d391' : '#4a5568';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '700 10px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    drawCrispText(ctx, b.label, b.rect.x + b.rect.width / 2, b.rect.y + b.rect.height / 2, '#f7fafc');
  };

  // --- Crisp HiDPI Render ---
  const render = (alpha: number): void => {
    applyTransform();

    let shakeX = 0;
    let shakeY = 0;
    if (shakeTime > 0) {
      const k = shakeTime / 0.35;
      shakeX = Math.sin(visualClock * 90) * shakeMag * k;
      shakeY = Math.cos(visualClock * 77) * shakeMag * k;
    }

    scenery.render(ctx, camera.floorNumber, visualClock);

    ctx.save();
    ctx.translate(shakeX, -camera.y + shakeY);
    tileMap.render(ctx, camera.y, visualClock, crisp.deviceScale());
    windSystem.render(ctx, camera.y);
    drawSummitCrown(ctx, visualClock, playDef.summit);
    ghost?.render(ctx, knightSheet, camera.y);
    mp.renderGhosts(ctx, knightSheet, camera.y, camera.floorNumber, alpha);
    player.render(ctx, screen === 'playing' ? alpha : 1);
    particles.render(ctx);

    if (localEmote && localEmote.until > visualClock) {
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(localEmote.text, player.x + 8, player.y - 14);
      ctx.textAlign = 'left';
    }

    // Drag-mode aim arrow
    if (touchControls.dragActive && player.state === 'charging' && touchControls.aimDir !== 0) {
      const dir = touchControls.aimDir;
      const ax = player.x + 8 + dir * 14;
      const ay = player.y + 4;
      ctx.fillStyle = 'rgba(246, 213, 92, 0.85)';
      ctx.beginPath();
      ctx.moveTo(ax + dir * 7, ay);
      ctx.lineTo(ax, ay - 5);
      ctx.lineTo(ax, ay + 5);
      ctx.closePath();
      ctx.fill();
    }

    if (devConfig.cheats.showHitboxes) {
      ctx.strokeStyle = '#f6d55c';
      ctx.lineWidth = 1;
      ctx.strokeRect(playDef.summit.x, playDef.summit.y, playDef.summit.width, playDef.summit.height);

      ctx.strokeStyle = 'rgba(99, 179, 237, 0.55)';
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
      if (rectStart && hoverTile) {
        const c0 = Math.min(rectStart.col, hoverTile.col);
        const r0 = Math.min(rectStart.row, hoverTile.row);
        ctx.strokeStyle = '#68d391';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(c0 * T, r0 * T, (Math.abs(hoverTile.col - rectStart.col) + 1) * T, (Math.abs(hoverTile.row - rectStart.row) + 1) * T);
      } else if (hoverTile) {
        ctx.strokeStyle = '#f6e05e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(hoverTile.col * T, hoverTile.row * T, T, T);
      }
    }

    ctx.restore();

    if (screen === 'playing') {
      const meta = getFloorMeta(camera.floorNumber);
      const inWind = windSystem.isInWindZone(player.getBounds());
      const windPhase = windSystem.getPhase();
      const windHud = inWind
        ? ` • WIND ${windPhase === 'right' ? '>>>' : windPhase === 'left' ? '<<<' : 'CALM'}`
        : '';
      const relicHud = tileMap.relicTotal > 0 ? ` • ◆${tileMap.relicCount}/${tileMap.relicTotal}` : '';
      const flags = [
        runPreset === 'classic' ? 'CLASSIC' : '',
        runMirror ? 'MIRROR' : '',
        runAssisted ? 'ASSIST' : '',
        runCheated ? '⚠ DEV' : '',
      ].filter(Boolean).join(' ');

      const hs = hudScale();
      ctx.save();
      ctx.scale(hs, hs);
      const hudText = `F${camera.floorNumber}/${tileMap.totalScreens} ${meta.name} • ${formatTime(elapsedSeconds())} • J:${player.jumps} F:${player.falls}${relicHud}${windHud}${flags ? ` • ${flags}` : ''}`;
      ctx.font = '600 8.5px "JetBrains Mono", ui-monospace, monospace';
      const maxW = GAME_CONFIG.VIRTUAL_WIDTH / hs - 16;
      const hudW = Math.min(maxW, ctx.measureText(hudText).width + 14);

      ctx.fillStyle = 'rgba(10, 14, 22, 0.72)';
      ctx.beginPath();
      ctx.roundRect(8, 7, hudW, 18, 5);
      ctx.fill();

      ctx.textBaseline = 'middle';
      ctx.save();
      ctx.beginPath();
      ctx.rect(8, 7, hudW, 18);
      ctx.clip();
      drawCrispText(ctx, hudText, 15, 16, '#edf2f7');
      ctx.restore();

      if (devConfig.cheats.showCoords || devConfig.editor.tileEditMode) {
        const badgeText = devConfig.editor.tileEditMode
          ? `EDIT [Brush: ${devConfig.editor.brush}${devConfig.editor.rectMode ? ' RECT' : ''}] — Drag paint • Right-click erase • Alt-click pick • Ctrl+Z undo`
          : `XY:(${Math.round(player.x)}, ${Math.round(player.y)}) V:(${Math.round(player.vx)}, ${Math.round(player.vy)}) ${player.state.toUpperCase()} [${player.currentSurface}]`;

        ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
        ctx.beginPath();
        ctx.roundRect(8, 28, Math.min(maxW, 400), 15, 4);
        ctx.fill();
        ctx.font = '600 8px "JetBrains Mono", ui-monospace, monospace';
        drawCrispText(ctx, badgeText, 14, 35.5, '#f6d55c');
      }
      ctx.restore();

      ctx.save();
      // Floor / Secret discovery fade banner
      if (bannerTimer > 0) {
        const a = Math.min(1, bannerTimer / 0.5);
        ctx.globalAlpha = a;
        const cx = GAME_CONFIG.VIRTUAL_WIDTH / 2;
        ctx.fillStyle = 'rgba(9, 13, 22, 0.78)';
        ctx.beginPath();
        ctx.roundRect(cx - 150, 48, 300, bannerSubtext ? 34 : 22, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(246, 213, 92, 0.55)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 10.5px "Inter", system-ui, sans-serif';
        drawCrispText(ctx, bannerText, cx, 59, '#f6d55c');
        if (bannerSubtext) {
          ctx.font = '500 8.5px "Inter", system-ui, sans-serif';
          drawCrispText(ctx, bannerSubtext, cx, 73, '#cbd5e0');
        }
        ctx.textAlign = 'left';
      }

      // Race countdown
      if (inRace && mp.raceState === 'countdown') {
        const left = Math.max(0, -mp.raceElapsedMs() / 1000);
        ctx.globalAlpha = 1;
        ctx.textAlign = 'center';
        ctx.font = '800 40px "Inter", system-ui, sans-serif';
        drawCrispText(ctx, left > 0.05 ? String(Math.ceil(left)) : 'GO!', GAME_CONFIG.VIRTUAL_WIDTH / 2, 170, '#f6d55c');
      }

      ctx.restore();
      mp.renderLeaderboard(ctx, camera.floorNumber, false, null);
      return;
    }

    if (screen === 'paused') {
      pauseMenu.render(ctx, sound.muted, sound.musicMuted);
      return;
    }

    if (screen === 'title' || screen === 'victory') {
      ctx.save();
      ctx.fillStyle = 'rgba(9, 12, 20, 0.78)';
      ctx.fillRect(0, 0, GAME_CONFIG.VIRTUAL_WIDTH, GAME_CONFIG.VIRTUAL_HEIGHT);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const cx = GAME_CONFIG.VIRTUAL_WIDTH / 2;

      if (screen === 'title') {
        ctx.font = '800 30px "Inter", system-ui, sans-serif';
        drawCrispText(ctx, 'CROWN CLIMB', cx, 92, '#f6d55c');

        ctx.font = '600 10.5px "Inter", system-ui, sans-serif';
        drawCrispText(
          ctx,
          `${tileMap.totalScreens} FLOORS  •  SPRINGS  •  GEARS  •  RELICS  •  STORM SUMMIT`,
          cx,
          120,
          '#90cdf4'
        );
        ctx.font = '600 9.5px "Inter", system-ui, sans-serif';
        drawCrispText(
          ctx,
          `${PHYSICS_PRESETS[runPreset].label} physics${runMirror ? ' • Mirror Tower (NG+)' : ''}${towerSource !== 'default' ? ` • ${baseDef.name}` : ''}`,
          cx,
          138,
          '#d6bcfa'
        );

        ctx.font = '500 11px "Inter", system-ui, sans-serif';
        drawCrispText(
          ctx,
          'A / D or Arrows: Move   •   SPACE: Hold to Charge Jump   •   Gamepad OK',
          cx,
          170,
          '#e2e8f0'
        );
        drawCrispText(
          ctx,
          `ESC: Menu  •  O: Settings  •  L: Leaderboard  •  P: Multiplayer${DEV_TOOLS_ENABLED ? '  •  ` / F2: Dev' : ''}`,
          cx,
          190,
          '#94a3b8'
        );

        const life = records.lifetime();
        if (life.wins > 0 || life.ticks > 0) {
          ctx.font = '500 9px "JetBrains Mono", monospace';
          drawCrispText(ctx, `Summits: ${life.wins}  •  Lifetime jumps: ${life.jumps}  •  Falls: ${life.falls}`, cx, 212, '#a0aec0');
        }

        ctx.font = '700 13px "Inter", system-ui, sans-serif';
        const hasRun = sim.ticks > 0;
        const cta = hasRun ? 'PRESS SPACE OR TAP TO CONTINUE' : 'PRESS SPACE OR TAP TO START';
        drawCrispText(ctx, cta, cx, 246, '#68d391');
      } else {
        ctx.font = '800 28px "Inter", system-ui, sans-serif';
        drawCrispText(ctx, 'SUMMIT REACHED!', cx, 54, '#f6d55c');

        const ticks = winTicks ?? sim.ticks;
        ctx.font = '600 12px "JetBrains Mono", monospace';
        drawCrispText(ctx, `TIME:  ${formatTicks(ticks)}`, cx, 92, '#edf2f7');
        drawCrispText(ctx, `JUMPS: ${player.jumps}   FALLS: ${player.falls}`, cx, 112, '#edf2f7');
        drawCrispText(ctx, `RELICS: ${tileMap.relicCount} / ${tileMap.relicTotal}`, cx, 132, '#d6bcfa');
        if (victoryPb) {
          const txt = victoryPb.improved
            ? victoryPb.deltaTicks === null
              ? 'FIRST CLEAR — NEW PERSONAL BEST!'
              : `NEW PERSONAL BEST! (${formatDelta(victoryPb.deltaTicks)})`
            : `PB ${formatDelta(victoryPb.deltaTicks ?? 0)}`;
          drawCrispText(ctx, txt, cx, 152, victoryPb.improved ? '#68d391' : '#feb2b2');
        } else if (runCheated || runAssisted) {
          drawCrispText(ctx, runCheated ? 'DEV/CHEAT RUN — not recorded' : 'ASSISTED RUN', cx, 152, '#fbd38d');
        }

        const bw = 104;
        const gap = 8;
        const total = bw * 4 + gap * 3;
        const x0 = cx - total / 2;
        victoryButtons = [
          { id: 'again', label: 'Play Again (R)', rect: { x: x0, y: 186, width: bw, height: 28 } },
          { id: 'share', label: 'Share Card (S)', rect: { x: x0 + (bw + gap), y: 186, width: bw, height: 28 } },
          { id: 'submit', label: 'Submit (U)', rect: { x: x0 + (bw + gap) * 2, y: 186, width: bw, height: 28 } },
          { id: 'board', label: 'Leaderboard (L)', rect: { x: x0 + (bw + gap) * 3, y: 186, width: bw, height: 28 } },
        ];
        const locked = performance.now() < victoryLockUntil;
        ctx.globalAlpha = locked ? 0.5 : 1;
        victoryButtons.forEach((b, i) => drawButton(b, i === 0));
        ctx.globalAlpha = 1;

        if (victoryStatus) {
          ctx.font = '600 10px "Inter", system-ui, sans-serif';
          drawCrispText(ctx, victoryStatus, cx, 236, '#f6e05e');
        }
        if (!records.hasAnyWin() || runMirror) {
          // nothing
        } else {
          ctx.font = '500 9px "Inter", system-ui, sans-serif';
          drawCrispText(ctx, 'Mirror Tower (NG+) unlocked — enable it in Settings', cx, 262, '#90cdf4');
        }
      }
      ctx.restore();
      mp.renderLeaderboard(ctx, camera.floorNumber, screen === 'victory', winTicks === null ? null : winTicks / GAME_CONFIG.FIXED_FPS);
    }
  };

  const loop = new GameLoop(update, render);
  loop.start();

  // Keep total screens in sync for helper modules that read ROWS_PER_SCREEN
  void ROWS_PER_SCREEN;
}

void bootstrap();
