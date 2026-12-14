import { useEffect } from 'react';
import { ambientManager } from './AmbientManager';
import { audioEngine } from './AudioEngine';
import { audioMixer } from './AudioMixer';
import { getGameAudioSpec } from './GameAudioProfiles';
import { musicManager } from './MusicManager';

/**
 * Connects a mounted game host to the centralized audio engine, music manager,
 * and continuous ambience manager. Handles pause, runtime mute, page visibility,
 * and clean fade-out on unmount.
 */
export function useGameAudio(
  engineKey: string,
  opts: { paused: boolean; muted: boolean; musicAllowed?: boolean; ambienceAllowed?: boolean },
): void {
  const { paused, muted, musicAllowed = true, ambienceAllowed = true } = opts;

  useEffect(() => {
    audioMixer.setRuntimeMuted(muted);
  }, [muted]);

  useEffect(() => {
    if (!musicAllowed) {
      musicManager.stop(150);
      return;
    }
    musicManager.start(engineKey, 350);
    return () => {
      musicManager.stop(220);
    };
  }, [engineKey, musicAllowed]);

  useEffect(() => {
    const spec = getGameAudioSpec(engineKey);
    if (!spec || !ambienceAllowed) {
      ambientManager.stop(150);
      return;
    }
    ambientManager.start(spec.ambience, 380);
    return () => {
      ambientManager.stop(220);
    };
  }, [engineKey, ambienceAllowed]);

  useEffect(() => {
    if (paused) {
      musicManager.pause();
      ambientManager.pause();
    } else {
      musicManager.resume();
      ambientManager.resume();
    }
  }, [paused]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        musicManager.pause();
        ambientManager.pause();
      } else if (!paused) {
        musicManager.resume();
        ambientManager.resume();
      }
    };
    const onUnlock = () => audioEngine.unlock();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pointerdown', onUnlock, { once: true, passive: true });
    window.addEventListener('keydown', onUnlock, { once: true });
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointerdown', onUnlock);
      window.removeEventListener('keydown', onUnlock);
    };
  }, [paused]);
}
