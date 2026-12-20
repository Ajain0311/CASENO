import { playTone } from '../star-kit/tone';

export function playRiverSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(587, 0.08, 'triangle', volume * 0.36);
    playTone(880, 0.12, 'sine', volume * 0.34, 0.04);
    playTone(1174, 0.16, 'sine', volume * 0.3, 0.08);
  } else if (kind === 'power') {
    playTone(440, 0.1, 'triangle', volume * 0.34);
    playTone(660, 0.14, 'sine', volume * 0.32, 0.05);
  } else if (kind === 'score' || kind === 'good') {
    playTone(523, 0.09, 'triangle', volume * 0.3);
    playTone(784, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(105, 0.24, 'sawtooth', volume * 0.48);
  }
}
