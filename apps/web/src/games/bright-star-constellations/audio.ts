import { playTone } from '../star-kit/tone';

export function playBrightSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'power') {
    playTone(720, 0.08, 'sawtooth', volume * 0.34);
    playTone(1240, 0.14, 'triangle', volume * 0.32, 0.04);
  } else if (kind === 'score') {
    playTone(587, 0.09, 'triangle', volume * 0.32);
    playTone(880, 0.14, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'bad') {
    playTone(96, 0.26, 'sawtooth', volume * 0.5);
  }
}
