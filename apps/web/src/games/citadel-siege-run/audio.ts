import { playTone } from '../star-kit/tone';

export function playCitadelSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(110, 0.16, 'sawtooth', volume * 0.45);
    playTone(220, 0.12, 'square', volume * 0.28, 0.04);
    playTone(392, 0.15, 'triangle', volume * 0.3, 0.08);
  } else if (kind === 'score' || kind === 'good') {
    playTone(587, 0.11, 'triangle', volume * 0.32);
    playTone(880, 0.14, 'sine', volume * 0.28, 0.05);
  } else if (kind === 'power') {
    playTone(392, 0.12, 'triangle', volume * 0.38);
    playTone(523, 0.14, 'triangle', volume * 0.38, 0.06);
    playTone(784, 0.22, 'sine', volume * 0.42, 0.12);
  } else if (kind === 'bad') {
    playTone(98, 0.26, 'sawtooth', volume * 0.5);
    playTone(74, 0.22, 'triangle', volume * 0.35, 0.06);
  }
}
