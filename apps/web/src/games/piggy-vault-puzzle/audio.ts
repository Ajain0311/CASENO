import { playTone } from '../star-kit/tone';

export function playPiggySound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'hit') {
    playTone(210, 0.08, 'triangle', volume * 0.32);
  } else if (kind === 'good') {
    playTone(540, 0.08, 'sine', volume * 0.28);
  } else if (kind === 'score') {
    playTone(680, 0.1, 'triangle', volume * 0.34);
    playTone(1020, 0.14, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'power' || kind === 'clear') {
    playTone(440, 0.12, 'sawtooth', volume * 0.38);
    playTone(880, 0.2, 'triangle', volume * 0.4, 0.05);
  } else if (kind === 'bad') {
    playTone(110, 0.25, 'sawtooth', volume * 0.45);
  }
}
