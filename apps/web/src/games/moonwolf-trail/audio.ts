import { playTone } from '../star-kit/tone';

export function playWolfSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score' || kind === 'clear') {
    playTone(392, 0.14, 'triangle', volume * 0.36);
    playTone(587, 0.18, 'sine', volume * 0.34, 0.05);
    if (kind === 'clear') playTone(784, 0.22, 'sine', volume * 0.34, 0.1);
  } else if (kind === 'power') {
    playTone(440, 0.14, 'sawtooth', volume * 0.32);
    playTone(880, 0.2, 'sine', volume * 0.32, 0.06);
  } else if (kind === 'bad') {
    playTone(120, 0.24, 'sawtooth', volume * 0.45);
  }
}
