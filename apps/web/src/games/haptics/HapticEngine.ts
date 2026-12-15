import { getHapticPreferences, type HapticIntensity } from './HapticPreferences';

export type HapticEventId =
  | 'ui.select'
  | 'ui.confirm'
  | 'game.tilePlace'
  | 'game.match'
  | 'game.pickup'
  | 'game.ballImpact'
  | 'game.jumpLand'
  | 'game.collision'
  | 'game.invalid'
  | 'game.levelComplete'
  | 'game.victory'
  | 'game.reward';

interface HapticPatternDef {
  pattern: number | number[];
  cooldownMs: number;
}

const PATTERNS: Record<HapticEventId, HapticPatternDef> = {
  'ui.select': { pattern: 8, cooldownMs: 45 },
  'ui.confirm': { pattern: 12, cooldownMs: 60 },
  'game.tilePlace': { pattern: 10, cooldownMs: 60 },
  'game.match': { pattern: 15, cooldownMs: 90 },
  'game.pickup': { pattern: 12, cooldownMs: 90 },
  'game.ballImpact': { pattern: 15, cooldownMs: 80 },
  'game.jumpLand': { pattern: 12, cooldownMs: 110 },
  'game.collision': { pattern: 25, cooldownMs: 180 },
  'game.invalid': { pattern: [14, 35, 14], cooldownMs: 180 },
  'game.levelComplete': { pattern: [14, 40, 22], cooldownMs: 400 },
  'game.victory': { pattern: [12, 35, 18, 35, 28], cooldownMs: 600 },
  'game.reward': { pattern: [15, 30, 25], cooldownMs: 500 },
};

const INTENSITY_SCALE: Record<HapticIntensity, number> = {
  low: 0.65,
  medium: 1.0,
  high: 1.35,
};

function scalePattern(pattern: number | number[], scale: number): number | number[] {
  if (typeof pattern === 'number') {
    return Math.max(4, Math.round(pattern * scale));
  }
  return pattern.map((ms, idx) => (idx % 2 === 0 ? Math.max(4, Math.round(ms * scale)) : ms));
}

class HapticEngineImpl {
  private lastTriggeredAt = new Map<HapticEventId, number>();
  private activeUntil = 0;

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  trigger(event: HapticEventId): boolean {
    if (!this.isSupported()) return false;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;

    const prefs = getHapticPreferences();
    if (!prefs.enabled) return false;

    const def = PATTERNS[event];
    const now = performance.now();

    // Prevent overlapping vibration patterns
    if (now < this.activeUntil) return false;

    const last = this.lastTriggeredAt.get(event) ?? 0;
    if (now - last < def.cooldownMs) return false;

    const scaled = scalePattern(def.pattern, INTENSITY_SCALE[prefs.intensity]);
    const totalMs = Array.isArray(scaled) ? scaled.reduce((a, b) => a + b, 0) : scaled;

    try {
      const ok = navigator.vibrate(scaled);
      if (ok !== false) {
        this.lastTriggeredAt.set(event, now);
        this.activeUntil = now + totalMs;
        return true;
      }
    } catch {
      // Ignore blocked vibration calls (e.g. before user gesture)
    }
    return false;
  }

  stopAll(): void {
    this.activeUntil = 0;
    if (!this.isSupported()) return;
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

export const hapticEngine = new HapticEngineImpl();
