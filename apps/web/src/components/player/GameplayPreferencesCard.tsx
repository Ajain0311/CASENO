import { useEffect, useState } from 'react';
import {
  getGraphicsPreferences,
  setGraphicsPreferences,
  subscribeGraphicsPreferences,
  type GraphicsPreferencesState,
  type GraphicsQualityMode,
} from '@/games/graphics/GraphicsPreferences';
import { hapticEngine } from '@/games/haptics/HapticEngine';
import {
  getHapticPreferences,
  setHapticPreferences,
  subscribeHapticPreferences,
  type HapticIntensity,
  type HapticPreferencesState,
} from '@/games/haptics/HapticPreferences';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function GameplayPreferencesCard() {
  const [haptic, setHaptic] = useState<HapticPreferencesState>(() => getHapticPreferences());
  const [gfx, setGfx] = useState<GraphicsPreferencesState>(() => getGraphicsPreferences());
  const vibrationSupported = hapticEngine.isSupported();

  useEffect(() => {
    const unsubH = subscribeHapticPreferences(setHaptic);
    const unsubG = subscribeGraphicsPreferences(setGfx);
    return () => {
      unsubH();
      unsubG();
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Gameplay Preferences</CardTitle>
        <CardDescription>
          Local device settings for haptic feedback, graphics quality, and battery-friendly rendering.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Haptic Feedback</p>
            <p className="text-xs text-[var(--text-muted)]">
              {vibrationSupported
                ? 'Subtle vibration on hits, matches, and confirmed rewards.'
                : 'Not supported on this browser or device.'}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={haptic.enabled}
            onClick={() => {
              const next = setHapticPreferences({ enabled: !haptic.enabled });
              if (next.enabled) hapticEngine.trigger('ui.confirm');
              else hapticEngine.stopAll();
            }}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              haptic.enabled ? 'bg-[var(--player-accent-electric)]' : 'bg-[var(--bg-surface-muted)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                haptic.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {haptic.enabled && (
          <div className="flex items-center justify-between gap-4">
            <span className="text-sm font-medium">Haptic Intensity</span>
            <div className="flex gap-1.5">
              {(['low', 'medium', 'high'] as HapticIntensity[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => {
                    setHapticPreferences({ intensity: level });
                    hapticEngine.trigger('ui.select');
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                    haptic.intensity === level
                      ? 'bg-[var(--player-accent-electric)] text-white'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Graphics Quality</span>
          <div className="flex gap-1.5">
            {(['auto', 'high', 'medium', 'low'] as GraphicsQualityMode[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setGraphicsPreferences({ quality: q })}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize ${
                  gfx.quality === q
                    ? 'bg-[var(--player-accent-electric)] text-white'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Frame Rate Preference</span>
          <div className="flex gap-1.5">
            {([60, 30] as const).map((fps) => (
              <button
                key={fps}
                type="button"
                onClick={() => setGraphicsPreferences({ targetFps: fps })}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  gfx.targetFps === fps
                    ? 'bg-[var(--player-accent-electric)] text-white'
                    : 'bg-[var(--bg-surface-muted)] text-[var(--text-secondary)]'
                }`}
              >
                {fps} FPS
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium">Power-Saving Mode</p>
            <p className="text-xs text-[var(--text-muted)]">
              Prefers 30 FPS rendering and reduced decorative effects.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={gfx.powerSaving}
            onClick={() => setGraphicsPreferences({ powerSaving: !gfx.powerSaving })}
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              gfx.powerSaving ? 'bg-[var(--player-accent-electric)]' : 'bg-[var(--bg-surface-muted)]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                gfx.powerSaving ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
