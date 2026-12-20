import { playTone } from '../star-kit/tone';

export function playOutbreakSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(540, 0.08, 'sine', volume * 0.42);
    playTone(1080, 0.18, 'triangle', volume * 0.36, 0.04);
  } else if (kind === 'clear' || kind === 'score') {
    playTone(440, 0.08, 'triangle', volume * 0.32);
    playTone(660, 0.11, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'good') {
    playTone(698, 0.1, 'sine', volume * 0.3);
    playTone(932, 0.12, 'triangle', volume * 0.28, 0.05);
  } else if (kind === 'bad') {
    playTone(92, 0.24, 'sawtooth', volume * 0.5);
  }
}
