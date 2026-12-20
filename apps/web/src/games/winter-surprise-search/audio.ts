import { playTone } from '../star-kit/tone';

export function playWinterSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(523, 0.08, 'triangle', volume * 0.36);
    playTone(784, 0.1, 'sine', volume * 0.34, 0.04);
    playTone(1046, 0.14, 'sine', volume * 0.3, 0.08);
  } else if (kind === 'score') {
    playTone(659, 0.09, 'triangle', volume * 0.34);
    playTone(987, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'hit') {
    playTone(330, 0.06, 'sine', volume * 0.24);
  } else if (kind === 'bad') {
    playTone(96, 0.26, 'sawtooth', volume * 0.5);
  }
}
