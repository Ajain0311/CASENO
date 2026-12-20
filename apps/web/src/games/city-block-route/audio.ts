import { playTone } from '../star-kit/tone';

export function playCitySound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(587, 0.08, 'triangle', volume * 0.36);
    playTone(988, 0.14, 'sine', volume * 0.32, 0.04);
  } else if (kind === 'score' || kind === 'good') {
    playTone(698, 0.09, 'triangle', volume * 0.3);
    playTone(1046, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'hit') {
    playTone(440, 0.06, 'sine', volume * 0.22);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
