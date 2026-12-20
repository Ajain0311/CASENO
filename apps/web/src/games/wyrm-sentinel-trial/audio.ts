import { playTone } from '../star-kit/tone';

export function playWyrmSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(130, 0.14, 'sawtooth', volume * 0.44);
    playTone(260, 0.16, 'triangle', volume * 0.36, 0.04);
  } else if (kind === 'power' || kind === 'good') {
    playTone(523, 0.1, 'triangle', volume * 0.34);
    playTone(784, 0.16, 'sine', volume * 0.32, 0.05);
  } else if (kind === 'score') {
    playTone(440, 0.08, 'triangle', volume * 0.3);
    playTone(660, 0.1, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.5);
  }
}
