import { playTone } from '../star-kit/tone';

export function playCoralSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(587, 0.1, 'sine', volume * 0.36);
    playTone(1174, 0.16, 'triangle', volume * 0.32, 0.04);
  } else if (kind === 'score' || kind === 'clear') {
    playTone(659, 0.09, 'triangle', volume * 0.32);
    playTone(987, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(95, 0.26, 'sawtooth', volume * 0.5);
  }
}
