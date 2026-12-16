import {
  getGraphicsPreferences,
  type GraphicsPreferencesState,
  type ResolvedGraphicsTier,
} from './GraphicsPreferences';

export function detectInitialQualityTier(): ResolvedGraphicsTier {
  if (typeof navigator === 'undefined') return 'high';
  const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
  const cores = navigator.hardwareConcurrency;
  if ((typeof mem === 'number' && mem <= 2) || (typeof cores === 'number' && cores <= 2)) {
    return 'low';
  }
  if ((typeof mem === 'number' && mem <= 4) || (typeof cores === 'number' && cores <= 4)) {
    return 'medium';
  }
  return 'high';
}

export function resolveEffectiveDpr(tier: ResolvedGraphicsTier): number {
  const nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  if (tier === 'low') return 1;
  if (tier === 'medium') return Math.min(1.5, nativeDpr);
  return Math.min(2, nativeDpr);
}

export function resolveParticleBudget(tier: ResolvedGraphicsTier, powerSaving: boolean): number {
  if (powerSaving || tier === 'low') return 0.35;
  if (tier === 'medium') return 0.65;
  return 1.0;
}

export function resolveEffectiveTargetFps(prefs: GraphicsPreferencesState): 60 | 30 {
  if (prefs.powerSaving) return 30;
  return prefs.targetFps;
}

export class AdaptiveQualityMonitor {
  private tier: ResolvedGraphicsTier;
  private slowStreak = 0;
  private fastStreak = 0;
  private samples: number[] = [];
  private longFrames = 0;

  constructor(initialTier?: ResolvedGraphicsTier) {
    this.tier = initialTier ?? detectInitialQualityTier();
  }

  getTier(prefs: GraphicsPreferencesState = getGraphicsPreferences()): ResolvedGraphicsTier {
    if (prefs.powerSaving) return 'low';
    if (prefs.quality !== 'auto') return prefs.quality;
    return this.tier;
  }

  recordFrame(deltaMs: number, prefs: GraphicsPreferencesState = getGraphicsPreferences()): ResolvedGraphicsTier {
    if (deltaMs > 0 && deltaMs < 250) {
      this.samples.push(deltaMs);
      if (this.samples.length > 120) this.samples.shift();
      if (deltaMs > 34) this.longFrames += 1;
    }

    if (prefs.quality === 'auto' && !prefs.powerSaving) {
      if (deltaMs > 28) {
        this.slowStreak += 1;
        this.fastStreak = 0;
        if (this.slowStreak >= 45) {
          this.slowStreak = 0;
          if (this.tier === 'high') this.tier = 'medium';
          else if (this.tier === 'medium') this.tier = 'low';
        }
      } else if (deltaMs < 19) {
        this.fastStreak += 1;
        this.slowStreak = Math.max(0, this.slowStreak - 1);
        if (this.fastStreak >= 180) {
          this.fastStreak = 0;
          if (this.tier === 'low') this.tier = 'medium';
          else if (this.tier === 'medium') this.tier = 'high';
        }
      }
    }

    return this.getTier(prefs);
  }

  getStats() {
    const count = this.samples.length;
    if (count === 0) {
      return { avgMs: 16.7, p95Ms: 16.7, fps: 60, longFrames: this.longFrames };
    }
    const sum = this.samples.reduce((a, b) => a + b, 0);
    const avgMs = sum / count;
    const sorted = [...this.samples].sort((a, b) => a - b);
    const p95Ms = sorted[Math.min(count - 1, Math.floor(count * 0.95))] ?? avgMs;
    const fps = avgMs > 0 ? Math.min(120, Math.round(1000 / avgMs)) : 60;
    return {
      avgMs: Math.round(avgMs * 10) / 10,
      p95Ms: Math.round(p95Ms * 10) / 10,
      fps,
      longFrames: this.longFrames,
    };
  }
}
