import { playTone } from '../star-kit/tone';

export function playSkeletonRockSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear' || kind === 'power') {
    playTone(587, 0.1, 'triangle', volume * 0.36);
    playTone(1046, 0.16, 'sine', volume * 0.34, 0.05);
  } else if (kind === 'score') {
    playTone(698, 0.08, 'triangle', volume * 0.3);
    playTone(988, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'hit') {
    playTone(392, 0.08, 'sine', volume * 0.26);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
