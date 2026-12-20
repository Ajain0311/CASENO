import { playTone } from '../star-kit/tone';

export function playHauntedSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(587, 0.08, 'sine', volume * 0.42);
    playTone(1174, 0.2, 'triangle', volume * 0.36, 0.04);
  } else if (kind === 'score' || kind === 'clear') {
    playTone(494, 0.08, 'triangle', volume * 0.32);
    playTone(740, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'good') {
    playTone(659, 0.1, 'sine', volume * 0.3);
    playTone(987, 0.14, 'triangle', volume * 0.28, 0.05);
  } else if (kind === 'bad') {
    playTone(92, 0.26, 'sawtooth', volume * 0.5);
  }
}
