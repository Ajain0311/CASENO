export type GraphicsQualityMode = 'auto' | 'high' | 'medium' | 'low';
export type ResolvedGraphicsTier = 'high' | 'medium' | 'low';

export interface GraphicsPreferencesState {
  quality: GraphicsQualityMode;
  targetFps: 60 | 30;
  powerSaving: boolean;
}

const STORAGE_KEY = 'caseno.graphics.prefs.v1';
const DEFAULT_PREFS: GraphicsPreferencesState = {
  quality: 'auto',
  targetFps: 60,
  powerSaving: false,
};

type Listener = (prefs: GraphicsPreferencesState) => void;
const listeners = new Set<Listener>();
let cached: GraphicsPreferencesState | null = null;

function readStorage(): GraphicsPreferencesState {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<GraphicsPreferencesState>;
    return {
      quality:
        parsed.quality === 'auto' ||
        parsed.quality === 'high' ||
        parsed.quality === 'medium' ||
        parsed.quality === 'low'
          ? parsed.quality
          : DEFAULT_PREFS.quality,
      targetFps: parsed.targetFps === 30 ? 30 : 60,
      powerSaving: typeof parsed.powerSaving === 'boolean' ? parsed.powerSaving : DEFAULT_PREFS.powerSaving,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function getGraphicsPreferences(): GraphicsPreferencesState {
  if (!cached) cached = readStorage();
  return { ...cached };
}

export function setGraphicsPreferences(
  patch: Partial<GraphicsPreferencesState>,
): GraphicsPreferencesState {
  const next: GraphicsPreferencesState = {
    ...getGraphicsPreferences(),
    ...patch,
  };
  cached = next;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  for (const fn of listeners) fn(next);
  return next;
}

export function subscribeGraphicsPreferences(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
