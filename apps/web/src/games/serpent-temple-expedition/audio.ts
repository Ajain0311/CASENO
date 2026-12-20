import { playTone } from '../star-kit/tone';

export function playSerpentExpSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(165, 0.14, 'sawtooth', volume * 0.42);
    playTone(494, 0.15, 'triangle', volume * 0.34, 0.04);
  } else if (kind === 'power') {
    playTone(440, 0.12, 'triangle', volume * 0.38);
    playTone(880, 0.22, 'sine', volume * 0.36, 0.07);
  } else if (kind === 'score' || kind === 'good') {
    playTone(622, 0.1, 'triangle', volume * 0.3);
    playTone(932, 0.14, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(95, 0.24, 'sawtooth', volume * 0.48);
  }
}
