import { playTone } from '../star-kit/tone';

export function playSerpentSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(170, 0.14, 'sawtooth', volume * 0.4);
    playTone(587, 0.14, 'triangle', volume * 0.34, 0.04);
  } else if (kind === 'power') {
    playTone(392, 0.12, 'triangle', volume * 0.36);
    playTone(784, 0.2, 'sine', volume * 0.34, 0.06);
  } else if (kind === 'score' || kind === 'good') {
    playTone(659, 0.09, 'triangle', volume * 0.3);
    playTone(988, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
