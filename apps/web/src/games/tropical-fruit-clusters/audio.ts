import { playTone } from '../star-kit/tone';

export function playTropicalSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(330, 0.14, 'triangle', volume * 0.36);
    playTone(880, 0.24, 'sine', volume * 0.34, 0.06);
  } else if (kind === 'clear') {
    playTone(587, 0.1, 'triangle', volume * 0.36);
    playTone(1046, 0.16, 'sine', volume * 0.34, 0.05);
  } else if (kind === 'score' || kind === 'good') {
    playTone(784, 0.09, 'triangle', volume * 0.3);
    playTone(1174, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
