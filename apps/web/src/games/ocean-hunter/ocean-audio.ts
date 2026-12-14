import { ambientManager } from '../audio/AmbientManager';
import { playGameSound } from '../audio/GameSoundBank';
import { musicManager } from '../audio/MusicManager';
import { playSound } from '../audio/SoundLibrary';

/**
 * Centralized Web Audio adapter for Ocean Hunter sound effects and ambient underwater music.
 */
class OceanAudioEngine {
  fireCannon(muted: boolean, volume: number, _power: number): void {
    if (!muted && volume > 0) playGameSound('ocean-hunter', 'cannonFire', { volumeScale: volume });
  }

  hitFish(muted: boolean, volume: number): void {
    if (!muted && volume > 0) playGameSound('ocean-hunter', 'fishHit', { volumeScale: volume });
  }

  captureFish(muted: boolean, volume: number, tier: 'small' | 'medium' | 'large' | 'rare'): void {
    if (muted || volume <= 0) return;
    if (tier === 'rare') {
      playGameSound('ocean-hunter', 'rareReward', { volumeScale: volume });
    } else if (tier === 'large') {
      playGameSound('ocean-hunter', 'comboStep', { volumeScale: volume });
    } else {
      playGameSound('ocean-hunter', 'fishCapture', { volumeScale: volume });
    }
  }

  bossAlert(muted: boolean, volume: number): void {
    if (!muted && volume > 0) playGameSound('ocean-hunter', 'bossAlert', { volumeScale: volume });
  }

  bossDefeat(muted: boolean, volume: number): void {
    if (!muted && volume > 0) playGameSound('ocean-hunter', 'rareReward', { volumeScale: volume });
  }

  inkSquirt(muted: boolean, volume: number): void {
    if (!muted && volume > 0) playSound('game.incorrect', volume);
  }

  zap(muted: boolean, volume: number): void {
    if (!muted && volume > 0) playGameSound('ocean-hunter', 'comboStep', { volumeScale: volume });
  }

  levelUp(muted: boolean, volume: number): void {
    if (!muted && volume > 0) playSound('game.levelUp', volume);
  }

  startAmbientMusic(muted: boolean, enabled: boolean, volume: number): void {
    if (muted || !enabled || volume <= 0) {
      musicManager.stop(150);
      ambientManager.stop(150);
      return;
    }
    musicManager.start('ocean-hunter', 350);
    ambientManager.start('underwater-deep', 400);
  }

  stopAmbientMusic(): void {
    musicManager.stop(220);
    ambientManager.stop(220);
  }
}

export const oceanAudio = new OceanAudioEngine();
