import { playTone } from '../star-kit/tone';

export function playCavernSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear' || kind === 'score') {
    playTone(587, 0.08, 'triangle', volume * 0.36);
    playTone(988, 0.14, 'sine', volume * 0.34, 0.04);
  } else if (kind === 'power') {
    playTone(170, 0.16, 'sawtooth', volume * 0.4);
    playTone(659, 0.2, 'triangle', volume * 0.34, 0.05);
  } else if (kind === 'hit') {
    playTone(440, 0.06, 'sine', volume * 0.24);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
