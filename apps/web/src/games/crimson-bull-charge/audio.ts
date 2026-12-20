import { playTone } from '../star-kit/tone';

export function playBullSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(130, 0.14, 'sawtooth', volume * 0.42);
    playTone(220, 0.12, 'triangle', volume * 0.35, 0.04);
  } else if (kind === 'score' || kind === 'good') {
    playTone(540, 0.12, 'triangle', volume * 0.35);
    playTone(810, 0.16, 'sine', volume * 0.3, 0.05);
  } else if (kind === 'power') {
    playTone(330, 0.12, 'sawtooth', volume * 0.36);
    playTone(495, 0.14, 'sawtooth', volume * 0.36, 0.06);
    playTone(660, 0.22, 'triangle', volume * 0.4, 0.12);
  } else if (kind === 'bad') {
    playTone(115, 0.24, 'sawtooth', volume * 0.48);
  }
}
