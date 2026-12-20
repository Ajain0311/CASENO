import { playTone } from '../star-kit/tone';

export function playPolarSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(280, 0.16, 'triangle', volume * 0.36);
    playTone(784, 0.24, 'sine', volume * 0.34, 0.06);
  } else if (kind === 'clear') {
    playTone(185, 0.14, 'sawtooth', volume * 0.38);
    playTone(587, 0.14, 'triangle', volume * 0.32, 0.04);
  } else if (kind === 'good' || kind === 'score') {
    playTone(784, 0.09, 'triangle', volume * 0.3);
    playTone(1174, 0.14, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(92, 0.24, 'sawtooth', volume * 0.48);
  }
}
