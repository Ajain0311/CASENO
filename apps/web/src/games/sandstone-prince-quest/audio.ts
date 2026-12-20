import { playTone } from '../star-kit/tone';

export function playSandstoneSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(587, 0.1, 'triangle', volume * 0.36);
    playTone(988, 0.16, 'sine', volume * 0.34, 0.05);
  } else if (kind === 'good') {
    playTone(440, 0.08, 'triangle', volume * 0.3);
    playTone(659, 0.1, 'sine', volume * 0.25, 0.03);
  } else if (kind === 'hit') {
    playTone(330, 0.09, 'sine', volume * 0.26);
  } else if (kind === 'bad') {
    playTone(96, 0.24, 'sawtooth', volume * 0.48);
  }
}
