import { playTone } from '../star-kit/tone';

export function playBuccaneerSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(150, 0.14, 'sawtooth', volume * 0.4);
    playTone(523, 0.15, 'triangle', volume * 0.34, 0.04);
  } else if (kind === 'power') {
    playTone(196, 0.2, 'sawtooth', volume * 0.4);
    playTone(659, 0.25, 'triangle', volume * 0.36, 0.06);
  } else if (kind === 'good' || kind === 'score') {
    playTone(659, 0.1, 'triangle', volume * 0.3);
    playTone(988, 0.14, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
