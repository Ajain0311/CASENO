import { playTone } from '../star-kit/tone';

export function playLeopardSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score') {
    playTone(520, 0.1, 'triangle', volume * 0.34);
    playTone(780, 0.14, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'clear') {
    playTone(440, 0.1, 'triangle', volume * 0.38);
    playTone(660, 0.12, 'triangle', volume * 0.38, 0.05);
    playTone(880, 0.18, 'sine', volume * 0.36, 0.10);
  } else if (kind === 'power') {
    playTone(587, 0.12, 'sine', volume * 0.4);
    playTone(1174, 0.24, 'triangle', volume * 0.4, 0.06);
  } else if (kind === 'bad') {
    playTone(150, 0.18, 'sawtooth', volume * 0.35);
  }
}
