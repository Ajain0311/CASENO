import { playTone } from '../star-kit/tone';

export function playOutpostSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(880, 0.08, 'sawtooth', volume * 0.34);
    playTone(1320, 0.14, 'triangle', volume * 0.34, 0.04);
  } else if (kind === 'power') {
    playTone(320, 0.12, 'sawtooth', volume * 0.42);
    playTone(640, 0.16, 'triangle', volume * 0.38, 0.05);
    playTone(960, 0.22, 'sine', volume * 0.36, 0.1);
  } else if (kind === 'hit' || kind === 'score') {
    playTone(720, 0.07, 'triangle', volume * 0.28);
  } else if (kind === 'bad') {
    playTone(110, 0.26, 'sawtooth', volume * 0.5);
  }
}
