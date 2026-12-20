import { playTone } from '../star-kit/tone';

export function playTigerSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'good') {
    playTone(190, 0.08, 'sawtooth', volume * 0.34);
    playTone(280, 0.1, 'triangle', volume * 0.28, 0.03);
  } else if (kind === 'score' || kind === 'clear') {
    playTone(587, 0.09, 'triangle', volume * 0.36);
    playTone(880, 0.14, 'sine', volume * 0.32, 0.04);
  } else if (kind === 'bad') {
    playTone(120, 0.24, 'sawtooth', volume * 0.48);
  }
}
