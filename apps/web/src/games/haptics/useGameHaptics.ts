import { useEffect, useState } from 'react';
import { hapticEngine, type HapticEventId } from './HapticEngine';
import {
  getHapticPreferences,
  setHapticPreferences,
  subscribeHapticPreferences,
  type HapticPreferencesState,
} from './HapticPreferences';

export function useGameHaptics() {
  const [prefs, setPrefs] = useState<HapticPreferencesState>(() => getHapticPreferences());

  useEffect(() => {
    return subscribeHapticPreferences(setPrefs);
  }, []);

  return {
    prefs,
    supported: hapticEngine.isSupported(),
    trigger: (event: HapticEventId) => hapticEngine.trigger(event),
    stopAll: () => hapticEngine.stopAll(),
    updatePrefs: setHapticPreferences,
  };
}
