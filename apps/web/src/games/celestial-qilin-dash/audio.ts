import { playTone } from '../star-kit/tone';

export function playQilinSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score') {
    playTone(587, 0.14, 'triangle', volume * 0.38);
    playTone(880, 0.18, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'clear') {
    playTone(523, 0.14, 'sine', volume * 0.38);
    playTone(659, 0.14, 'sine', volume * 0.38, 0.05);
    playTone(784, 0.2, 'triangle', volume * 0.4, 0.10);
  } else if (kind === 'good' || kind === 'power') {
    playTone(440, 0.12, 'triangle', volume * 0.34);
    playTone(660, 0.15, 'sine', volume * 0.32, 0.05);
  } else if (kind === 'bad') {
    playTone(145, 0.24, 'sawtooth', volume * 0.45);
  }
}
