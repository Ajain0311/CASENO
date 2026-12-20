import { playTone } from '../star-kit/tone';

export function playImpSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score' || kind === 'good') {
    playTone(540, 0.09, 'triangle', volume * 0.3);
    playTone(790, 0.12, 'sine', volume * 0.25, 0.03);
  } else if (kind === 'clear' || kind === 'milestone') {
    playTone(180, 0.14, 'sawtooth', volume * 0.42);
    playTone(360, 0.18, 'triangle', volume * 0.35, 0.05);
  } else if (kind === 'power') {
    playTone(440, 0.12, 'sawtooth', volume * 0.38);
    playTone(880, 0.18, 'triangle', volume * 0.36, 0.06);
  } else if (kind === 'bad') {
    playTone(115, 0.22, 'sawtooth', volume * 0.45);
  }
}
