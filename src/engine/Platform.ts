/** Platform helpers: touch detection, fullscreen, orientation, wake lock, PWA. All no-throw. */

/**
 * True when touch is the primary input (phones, tablets). Touchscreen laptops with a mouse/trackpad are
 * not touch-first; TouchControls switches them over (body.is-touch) on their first real touch.
 */
export function detectTouchPrimary(): boolean {
  try {
    if (window.matchMedia('(pointer: coarse)').matches) return true;
    const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    return hasTouch && !window.matchMedia('(any-pointer: fine)').matches;
  } catch {
    return false;
  }
}

/** Single source of truth for 'touch controls are shown' (mirrors body.is-touch set by TouchControls). */
export function isTouchDevice(): boolean {
  try {
    return document.body.classList.contains('is-touch') || detectTouchPrimary();
  } catch {
    return false;
  }
}

export function isIOS(): boolean {
  try {
    const ua = navigator.userAgent;
    return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  } catch {
    return false;
  }
}

/** Whether the Fullscreen API can be used at all (not on iPhone Safari). */
export function canFullscreen(): boolean {
  try {
    if (isIOS()) return false;
    const el = document.documentElement as FsElement;
    return typeof el.requestFullscreen === 'function' || typeof el.webkitRequestFullscreen === 'function';
  } catch {
    return false;
  }
}

/** Whether navigator.vibrate exists (Android browsers; not iOS Safari). */
export function canVibrate(): boolean {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  } catch {
    return false;
  }
}

type FsElement = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
type FsDocument = Document & { webkitFullscreenElement?: Element | null };

export async function requestFullscreen(): Promise<void> {
  try {
    if (isIOS()) return;
    const doc = document as FsDocument;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) return;
    const el = document.documentElement as FsElement;
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
  } catch {
    // Ignore (user gesture missing, not allowed, etc.)
  }
}

export function lockLandscape(): void {
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    };
    const p = orientation?.lock?.('landscape');
    if (p && typeof p.catch === 'function') p.catch(() => undefined);
  } catch {
    // Ignore
  }
}

export const Platform = {
  autoFullscreen: false,
  requestFullscreen,
  lockLandscape,
};

interface WakeLockSentinelLike {
  released: boolean;
  release(): Promise<void>;
  addEventListener(type: 'release', cb: () => void): void;
}

export class WakeLockManager {
  private sentinel: WakeLockSentinelLike | null = null;
  private pending: Promise<void> | null = null;
  private wanted = false;
  private listening = false;

  /** Cheap to call every frame: only acts when the wanted state changes. */
  public setActive(active: boolean): void {
    if (!this.listening) {
      this.listening = true;
      document.addEventListener('visibilitychange', this.handleVisibility);
    }
    if (active === this.wanted) return;
    this.wanted = active;
    if (active) void this.acquire();
    else void this.release();
  }

  private readonly handleVisibility = (): void => {
    if (document.visibilityState === 'visible' && this.wanted) void this.acquire();
  };

  private acquire(): Promise<void> {
    if (this.pending) return this.pending;
    this.pending = this.doAcquire().finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async doAcquire(): Promise<void> {
    try {
      if (this.sentinel && !this.sentinel.released) return;
      const wl = (navigator as Navigator & {
        wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
      }).wakeLock;
      if (!wl || document.visibilityState !== 'visible') return;
      const s = await wl.request('screen');
      if (!this.wanted) {
        void s.release().catch(() => undefined);
        return;
      }
      this.sentinel = s;
      s.addEventListener('release', () => {
        if (this.sentinel === s) this.sentinel = null;
      });
    } catch {
      // Ignore
    }
  }

  private async release(): Promise<void> {
    const s = this.sentinel;
    this.sentinel = null;
    try {
      if (s && !s.released) await s.release();
    } catch {
      // Ignore
    }
  }
}

export function installRotatePrompt(): void {
  try {
    if (document.getElementById('rotate-overlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'rotate-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Rotate device');
    overlay.innerHTML = `
      <div class="rotate-card">
        <div class="rotate-icon" aria-hidden="true">&#x1F4F1;</div>
        <p class="rotate-text">Rotate your phone for the best view</p>
        <button type="button" class="rotate-btn">Play in portrait</button>
      </div>`;
    overlay.querySelector('.rotate-btn')?.addEventListener('click', () => {
      document.body.classList.add('portrait-ok');
      window.dispatchEvent(new Event('resize'));
    });
    document.body.appendChild(overlay);
  } catch {
    // Ignore
  }
}

function readTouchScale(): number {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--touch-scale').trim();
    const v = parseFloat(raw);
    return Number.isFinite(v) && v > 0 ? v : 1;
  } catch {
    return 1;
  }
}

let safeProbe: HTMLDivElement | null = null;

/** Current env(safe-area-inset-*) values in CSS px (notches, home indicator). */
export function getSafeAreaInsets(): { left: number; right: number; top: number; bottom: number } {
  try {
    if (!safeProbe || !safeProbe.isConnected) {
      safeProbe = document.createElement('div');
      safeProbe.setAttribute('aria-hidden', 'true');
      safeProbe.style.cssText =
        'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
        'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);';
      document.body.appendChild(safeProbe);
    }
    const cs = getComputedStyle(safeProbe);
    const px = (v: string): number => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : 0;
    };
    return { left: px(cs.paddingLeft), right: px(cs.paddingRight), top: px(cs.paddingTop), bottom: px(cs.paddingBottom) };
  } catch {
    return { left: 0, right: 0, top: 0, bottom: 0 };
  }
}

/**
 * CSS px to keep free around the canvas so touch controls don't cover gameplay.
 * Mirrors the geometry in src/assets/mobile.css (button sizes, offsets, safe areas). Call on resize only.
 */
export function getLayoutReserve(): { left: number; right: number; top: number; bottom: number } {
  const zero = { left: 0, right: 0, top: 0, bottom: 0 };
  if (!isTouchDevice()) return zero;
  if (document.body.classList.contains('touch-mode-drag')) return zero;
  const vv = window.visualViewport;
  const w = vv?.width ?? window.innerWidth;
  const h = vv?.height ?? window.innerHeight;
  const s = readTouchScale();
  const safe = getSafeAreaInsets();
  const leftHanded = document.body.classList.contains('left-handed');
  const MARGIN = 8;

  if (w >= h) {
    const narrow = w <= 440;
    const dir = (narrow ? 64 : 72) * s;
    const jumpSize = (narrow ? 80 : 90) * s;
    const moveW = 14 + dir * 2 + 12 * s + MARGIN; // .touch-group--move
    const jumpW = 16 + jumpSize + MARGIN; // .touch-group--jump
    const topW = 10 + 66 + MARGIN; // .touch-group--top (column on the right in landscape)
    let left = (leftHanded ? jumpW : moveW) + safe.left;
    let right = Math.max(leftHanded ? moveW : jumpW, topW) + safe.right;
    // Keep at least 55% of the width for the game
    const maxTotal = w * 0.45;
    if (left + right > maxTotal) {
      const k = maxTotal / (left + right);
      left *= k;
      right *= k;
    }
    return { left: Math.round(left), right: Math.round(right), top: 0, bottom: 0 };
  }
  // Portrait: move/jump row at the bottom with the top group stacked just above it
  let bottom = 16 + 100 * s + 44 + MARGIN + safe.bottom;
  if (bottom > h * 0.45) bottom = h * 0.45;
  return { left: 0, right: 0, top: Math.round(safe.top), bottom: Math.round(bottom) };
}

export function registerServiceWorker(): void {
  try {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    const register = (): void => {
      navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  } catch {
    // Ignore
  }
}
