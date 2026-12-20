import { playTone } from '../star-kit/tone';

export function playFeatherSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'clear') {
    playTone(587, 0.08, 'sine', volume * 0.32);
    playTone(880, 0.1, 'triangle', volume * 0.34, 0.04);
    playTone(1174, 0.14, 'sine', volume * 0.32, 0.08);
  } else if (kind === 'score' || kind === 'good') {
    playTone(660, 0.09, 'sine', volume * 0.32);
    playTone(990, 0.12, 'triangle', volume * 0.28, 0.04);
  } else if (kind === 'power') {
    playTone(440, 0.1, 'triangle', volume * 0.34);
    playTone(660, 0.12, 'triangle', volume * 0.34, 0.05);
    playTone(990, 0.18, 'sine', volume * 0.38, 0.1);
  } else if (kind === 'bad') {
    playTone(135, 0.22, 'sawtooth', volume * 0.45);
  }
}
