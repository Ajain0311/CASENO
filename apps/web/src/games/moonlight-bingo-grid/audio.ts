import { playTone } from '../star-kit/tone';

export function playMoonlightSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(523, 0.1, 'triangle', volume * 0.36);
    playTone(784, 0.12, 'sine', volume * 0.36, 0.05);
    playTone(1046, 0.18, 'sine', volume * 0.32, 0.1);
  } else if (kind === 'score' || kind === 'good') {
    playTone(659, 0.09, 'triangle', volume * 0.3);
    playTone(880, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(98, 0.25, 'sawtooth', volume * 0.48);
  }
}
