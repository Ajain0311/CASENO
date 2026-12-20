import { playTone } from '../star-kit/tone';

export function playGorillaSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'good') {
    playTone(392, 0.08, 'triangle', volume * 0.34);
    playTone(587, 0.1, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'hit') {
    playTone(260, 0.07, 'sine', volume * 0.26);
    playTone(440, 0.09, 'triangle', volume * 0.24, 0.03);
  } else if (kind === 'score' || kind === 'clear') {
    playTone(659, 0.09, 'triangle', volume * 0.34);
    playTone(987, 0.14, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'bad') {
    playTone(110, 0.24, 'sawtooth', volume * 0.48);
  }
}
