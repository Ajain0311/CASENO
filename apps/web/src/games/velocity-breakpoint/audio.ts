import { playTone } from '../star-kit/tone';

export function playVelocitySound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(440, 0.08, 'sawtooth', volume * 0.36);
    playTone(880, 0.16, 'triangle', volume * 0.34, 0.04);
  } else if (kind === 'score' || kind === 'good') {
    playTone(659, 0.08, 'triangle', volume * 0.32);
    playTone(987, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(98, 0.24, 'sawtooth', volume * 0.48);
  }
}
