import { playTone } from '../star-kit/tone';

export function playBladeSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(698, 0.08, 'triangle', volume * 0.36);
    playTone(1046, 0.12, 'sine', volume * 0.34, 0.04);
    playTone(1397, 0.16, 'sine', volume * 0.3, 0.08);
  } else if (kind === 'score') {
    playTone(587, 0.07, 'sine', volume * 0.28);
    playTone(880, 0.1, 'triangle', volume * 0.24, 0.03);
  } else if (kind === 'bad') {
    playTone(98, 0.26, 'sawtooth', volume * 0.5);
  }
}
