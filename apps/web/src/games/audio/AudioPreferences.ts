export interface AudioPreferences {
  version: 1;
  masterMuted: boolean;
  musicEnabled: boolean;
  sfxEnabled: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  uiVolume: number;
}

const STORAGE_KEY = 'caseno.audio.prefs.v1';

export const DEFAULT_AUDIO_PREFERENCES: AudioPreferences = {
  version: 1,
  masterMuted: false,
  musicEnabled: true,
  sfxEnabled: true,
  masterVolume: 0.7,
  musicVolume: 0.25,
  sfxVolume: 0.65,
  ambientVolume: 0.3,
  uiVolume: 0.45,
};

const clamp01 = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback;

function loadPreferences(): AudioPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_AUDIO_PREFERENCES };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AUDIO_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<AudioPreferences>;
    if (parsed.version !== 1) return { ...DEFAULT_AUDIO_PREFERENCES };
    return {
      version: 1,
      masterMuted: Boolean(parsed.masterMuted),
      musicEnabled: parsed.musicEnabled !== false,
      sfxEnabled: parsed.sfxEnabled !== false,
      masterVolume: clamp01(parsed.masterVolume, DEFAULT_AUDIO_PREFERENCES.masterVolume),
      musicVolume: clamp01(parsed.musicVolume, DEFAULT_AUDIO_PREFERENCES.musicVolume),
      sfxVolume: clamp01(parsed.sfxVolume, DEFAULT_AUDIO_PREFERENCES.sfxVolume),
      ambientVolume: clamp01(parsed.ambientVolume, DEFAULT_AUDIO_PREFERENCES.ambientVolume),
      uiVolume: clamp01(parsed.uiVolume, DEFAULT_AUDIO_PREFERENCES.uiVolume),
    };
  } catch {
    return { ...DEFAULT_AUDIO_PREFERENCES };
  }
}

let current: AudioPreferences = loadPreferences();
const listeners = new Set<(prefs: AudioPreferences) => void>();

function persist(next: AudioPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function getAudioPreferences(): AudioPreferences {
  return current;
}

export function setAudioPreferences(patch: Partial<Omit<AudioPreferences, 'version'>>): AudioPreferences {
  current = {
    version: 1,
    masterMuted: patch.masterMuted ?? current.masterMuted,
    musicEnabled: patch.musicEnabled ?? current.musicEnabled,
    sfxEnabled: patch.sfxEnabled ?? current.sfxEnabled,
    masterVolume: clamp01(patch.masterVolume, current.masterVolume),
    musicVolume: clamp01(patch.musicVolume, current.musicVolume),
    sfxVolume: clamp01(patch.sfxVolume, current.sfxVolume),
    ambientVolume: clamp01(patch.ambientVolume, current.ambientVolume),
    uiVolume: clamp01(patch.uiVolume, current.uiVolume),
  };
  persist(current);
  listeners.forEach((cb) => cb(current));
  return current;
}

export function resetAudioPreferences(): AudioPreferences {
  current = { ...DEFAULT_AUDIO_PREFERENCES };
  persist(current);
  listeners.forEach((cb) => cb(current));
  return current;
}

export function subscribeAudioPreferences(cb: (prefs: AudioPreferences) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}
