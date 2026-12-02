export type HapticKind =
  | 'jump'
  | 'land'
  | 'splat'
  | 'bounce'
  | 'charge-full'
  | 'victory'
  /** @deprecated Relics were removed; alias of 'victory' kept so older callers still type-check. */
  | 'relic'
  | 'spring'
  | 'ui';

const VICTORY: number[] = [20, 40, 20, 40, 40];

const PATTERNS: Record<HapticKind, number | number[]> = {
  jump: 12,
  land: 8,
  splat: [30, 30, 50],
  bounce: 15,
  'charge-full': [10, 40, 10],
  victory: VICTORY,
  relic: VICTORY,
  spring: [8, 20, 18],
  ui: 6,
};

export const haptics = {
  enabled: true,
  pulse(kind: HapticKind): void {
    if (!haptics.enabled) return;
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      // Vibration before any user gesture is blocked (and logs an intervention warning in Chrome)
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua && !ua.hasBeenActive) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      navigator.vibrate(PATTERNS[kind]);
    } catch {
      // Ignore (iOS / blocked before user gesture)
    }
  },
};
