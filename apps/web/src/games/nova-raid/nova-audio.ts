import { playGameSound } from '../audio/GameSoundBank';
import { playSound } from '../audio/SoundLibrary';

/** Centralized Web Audio adapter for Nova Raid. */
class NovaAudio {
  shoot(m: boolean, v: number): void {
    if (!m && v > 0) playGameSound('nova-raid', 'laserFire', { volumeScale: v * 0.85 });
  }
  explode(m: boolean, v: number, big: boolean): void {
    if (!m && v > 0) playGameSound('nova-raid', 'enemyExplode', { volumeScale: big ? v : v * 0.72 });
  }
  hurt(m: boolean, v: number): void {
    if (!m && v > 0) playSound('game.incorrect', v);
  }
  pickup(m: boolean, v: number): void {
    if (!m && v > 0) playGameSound('nova-raid', 'energyPickup', { volumeScale: v });
  }
  shield(m: boolean, v: number): void {
    if (!m && v > 0) playGameSound('nova-raid', 'shieldActivate', { volumeScale: v });
  }
  bomb(m: boolean, v: number): void {
    if (!m && v > 0) playGameSound('nova-raid', 'enemyExplode', { volumeScale: v });
  }
  alert(m: boolean, v: number): void {
    if (!m && v > 0) playGameSound('nova-raid', 'bossAlert', { volumeScale: v });
  }
}

export const novaAudio = new NovaAudio();
