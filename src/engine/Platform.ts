/** Platform helpers: touch detection, fullscreen, orientation, wake lock, PWA. All no-throw. */

export function isTouchDevice(): boolean {
  try {
    return (
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches ||
      document.body.classList.contains('is-touch')
    );
  } catch {
    return false;
  }
}

function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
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
  autoFullscreen: true,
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
  private wanted = false;
  private listening = false;

  public setActive(active: boolean): void {
    this.wanted = active;
    if (!this.listening) {
      this.listening = true;
      document.addEventListener('visibilitychange', this.handleVisibility);
    }
    if (active) void this.acquire();
    else void this.release();
  }

  private readonly handleVisibility = (): void => {
    if (document.visibilityState === 'visible' && this.wanted) void this.acquire();
  };

  private async acquire(): Promise<void> {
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

/** CSS px to keep free around the canvas so touch controls don't cover gameplay. */
export function getLayoutReserve(): { left: number; right: number; top: number; bottom: number } {
  const zero = { left: 0, right: 0, top: 0, bottom: 0 };
  if (!isTouchDevice()) return zero;
  if (document.body.classList.contains('touch-mode-drag')) return zero;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const scale = readTouchScale();
  if (w >= h) {
    let side = 175 * scale;
    // Keep at least 55% of the width for the game
    const maxSide = (w * 0.45) / 2;
    if (side > maxSide) side = Math.max(0, maxSide);
    return { left: Math.round(side), right: Math.round(side), top: 0, bottom: 0 };
  }
  let bottom = 210 * scale;
  if (bottom > h * 0.45) bottom = h * 0.45;
  return { left: 0, right: 0, top: 0, bottom: Math.round(bottom) };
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
