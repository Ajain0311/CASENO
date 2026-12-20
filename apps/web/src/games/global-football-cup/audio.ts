import { playTone } from '../star-kit/tone';

export function playGlobalFootballSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear' || kind === 'score') {
    playTone(587, 0.08, 'triangle', volume * 0.35);
    playTone(1046, 0.14, 'sine', volume * 0.32, 0.04);
  } else if (kind === 'power') {
    playTone(392, 0.12, 'triangle', volume * 0.38);
    playTone(784, 0.22, 'sine', volume * 0.35, 0.05);
  } else if (kind === 'hit') {
    playTone(440, 0.06, 'sine', volume * 0.28);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
