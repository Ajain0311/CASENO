import { playTone } from '../star-kit/tone';

export function playTrackerSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score' || kind === 'clear') {
    playTone(698, 0.08, 'triangle', volume * 0.34);
    playTone(1046, 0.12, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'power') {
    playTone(440, 0.1, 'sine', volume * 0.32);
    playTone(880, 0.14, 'triangle', volume * 0.3, 0.05);
  } else if (kind === 'hit') {
    playTone(330, 0.06, 'sine', volume * 0.24);
  } else if (kind === 'bad') {
    playTone(110, 0.24, 'sawtooth', volume * 0.48);
  }
}
