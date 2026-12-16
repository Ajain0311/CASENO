export type HapticIntensity = 'low' | 'medium' | 'high';

export interface HapticPreferencesState {
  enabled: boolean;
  intensity: HapticIntensity;
}

const STORAGE_KEY = 'caseno.haptic.prefs.v1';
const DEFAULT_PREFS: HapticPreferencesState = {
  enabled: true,
  intensity: 'medium',
};

type Listener = (prefs: HapticPreferencesState) => void;
const listeners = new Set<Listener>();

let cached: HapticPreferencesState | null = null;

function readStorage(): HapticPreferencesState {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<HapticPreferencesState>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PREFS.enabled,
      intensity:
        parsed.intensity === 'low' || parsed.intensity === 'medium' || parsed.intensity === 'high'
          ? parsed.intensity
          : DEFAULT_PREFS.intensity,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function getHapticPreferences(): HapticPreferencesState {
  if (!cached) cached = readStorage();
  return { ...cached };
}

export function setHapticPreferences(patch: Partial<HapticPreferencesState>): HapticPreferencesState {
  const next: HapticPreferencesState = {
    ...getHapticPreferences(),
    ...patch,
  };
  cached = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }
  for (const fn of listeners) fn(next);
  return next;
}

export function subscribeHapticPreferences(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
