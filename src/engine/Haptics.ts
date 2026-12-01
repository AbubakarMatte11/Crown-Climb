export type HapticKind =
  | 'jump'
  | 'land'
  | 'splat'
  | 'bounce'
  | 'charge-full'
  | 'relic'
  | 'spring'
  | 'ui';

const PATTERNS: Record<HapticKind, number | number[]> = {
  jump: 12,
  land: 8,
  splat: [30, 30, 50],
  bounce: 15,
  'charge-full': [10, 40, 10],
  relic: [20, 40, 20, 40, 40],
  spring: [8, 20, 18],
  ui: 6,
};

export const haptics = {
  enabled: true,
  pulse(kind: HapticKind): void {
    if (!haptics.enabled) return;
    try {
      if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
      navigator.vibrate(PATTERNS[kind]);
    } catch {
      // Ignore (iOS / blocked before user gesture)
    }
  },
};
