import { playTone } from '../star-kit/tone';

export function playSnowfallSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score' || kind === 'clear') {
    playTone(587, 0.09, 'triangle', volume * 0.34);
    playTone(880, 0.12, 'sine', volume * 0.32, 0.04);
    playTone(1174, 0.14, 'sine', volume * 0.28, 0.08);
  } else if (kind === 'hit') {
    playTone(340, 0.06, 'sine', volume * 0.24);
  } else if (kind === 'bad') {
    playTone(115, 0.24, 'sawtooth', volume * 0.48);
  }
}
