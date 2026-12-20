import { playTone } from '../star-kit/tone';

export function playWingSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'hit') {
    playTone(620, 0.08, 'sawtooth', volume * 0.25);
  } else if (kind === 'clear') {
    playTone(170, 0.16, 'sawtooth', volume * 0.44);
    playTone(340, 0.14, 'triangle', volume * 0.35, 0.04);
  } else if (kind === 'score' || kind === 'good') {
    playTone(580, 0.11, 'triangle', volume * 0.35);
    playTone(870, 0.14, 'sine', volume * 0.3, 0.04);
  } else if (kind === 'power') {
    playTone(520, 0.12, 'sine', volume * 0.36);
    playTone(780, 0.18, 'triangle', volume * 0.4, 0.06);
  } else if (kind === 'bad') {
    playTone(125, 0.25, 'sawtooth', volume * 0.48);
  }
}
