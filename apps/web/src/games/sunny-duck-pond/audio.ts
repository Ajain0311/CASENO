import { playTone } from '../star-kit/tone';

export function playSunnySound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(587, 0.08, 'triangle', volume * 0.36);
    playTone(880, 0.12, 'sine', volume * 0.34, 0.04);
    playTone(1174, 0.16, 'sine', volume * 0.3, 0.08);
  } else if (kind === 'score' || kind === 'good') {
    playTone(659, 0.07, 'sine', volume * 0.28);
    playTone(987, 0.09, 'triangle', volume * 0.24, 0.03);
  } else if (kind === 'hit') {
    playTone(392, 0.06, 'sine', volume * 0.22);
  } else if (kind === 'bad') {
    playTone(105, 0.26, 'sawtooth', volume * 0.48);
  }
}
