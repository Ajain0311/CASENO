import { playTone } from '../star-kit/tone';

export function playBisonSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'good') {
    playTone(280, 0.1, 'triangle', volume * 0.34);
  } else if (kind === 'score' || kind === 'clear') {
    playTone(340, 0.12, 'sawtooth', volume * 0.36);
    playTone(540, 0.16, 'triangle', volume * 0.36, 0.04);
  } else if (kind === 'bad') {
    playTone(105, 0.25, 'sawtooth', volume * 0.48);
  }
}
