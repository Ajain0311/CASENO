import { playTone } from '../star-kit/tone';

export function playGalaxySound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(587, 0.08, 'sine', volume * 0.36);
    playTone(1174, 0.18, 'triangle', volume * 0.32, 0.04);
  } else if (kind === 'score') {
    playTone(698, 0.08, 'triangle', volume * 0.32);
    playTone(1046, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'bad') {
    playTone(96, 0.24, 'sawtooth', volume * 0.48);
  }
}
