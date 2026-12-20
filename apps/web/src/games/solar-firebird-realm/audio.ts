import { playTone } from '../star-kit/tone';

export function playSolarFirebirdSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(587, 0.08, 'triangle', volume * 0.36);
    playTone(1046, 0.14, 'sine', volume * 0.32, 0.04);
  } else if (kind === 'power') {
    playTone(220, 0.2, 'sawtooth', volume * 0.35);
    playTone(698, 0.26, 'triangle', volume * 0.38, 0.05);
  } else if (kind === 'good' || kind === 'score') {
    playTone(659, 0.1, 'triangle', volume * 0.3);
    playTone(988, 0.14, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(105, 0.24, 'sawtooth', volume * 0.48);
  }
}
