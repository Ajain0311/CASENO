import { playTone } from '../star-kit/tone';

export function playVintageAlignSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(587, 0.08, 'triangle', volume * 0.36);
    playTone(1046, 0.16, 'sine', volume * 0.34, 0.04);
  } else if (kind === 'good') {
    playTone(659, 0.08, 'sine', volume * 0.3);
  } else if (kind === 'hit') {
    playTone(440, 0.08, 'triangle', volume * 0.28);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
