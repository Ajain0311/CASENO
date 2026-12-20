import { playTone } from '../star-kit/tone';

export function playSavannaSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score' || kind === 'good') {
    playTone(523, 0.1, 'triangle', volume * 0.34);
    playTone(784, 0.14, 'sine', volume * 0.28, 0.05);
  } else if (kind === 'power') {
    playTone(240, 0.12, 'sawtooth', volume * 0.34);
    playTone(480, 0.18, 'triangle', volume * 0.38, 0.06);
  } else if (kind === 'clear') {
    playTone(360, 0.12, 'triangle', volume * 0.36);
    playTone(540, 0.16, 'sine', volume * 0.32, 0.05);
  } else if (kind === 'bad') {
    playTone(105, 0.24, 'sawtooth', volume * 0.48);
  }
}
