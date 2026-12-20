import { playTone } from '../star-kit/tone';

export function playDuckySound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score' || kind === 'clear') {
    playTone(587, 0.08, 'triangle', volume * 0.34);
    playTone(880, 0.12, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'power') {
    playTone(392, 0.1, 'sine', volume * 0.32);
    playTone(784, 0.15, 'triangle', volume * 0.3, 0.05);
  } else if (kind === 'bad') {
    playTone(105, 0.24, 'sawtooth', volume * 0.48);
  }
}
