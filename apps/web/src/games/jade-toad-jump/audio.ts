import { playTone } from '../star-kit/tone';

export function playToadSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'good' || kind === 'hit') {
    playTone(340, 0.1, 'triangle', volume * 0.34);
    playTone(510, 0.12, 'sine', volume * 0.28, 0.04);
  } else if (kind === 'score' || kind === 'power') {
    playTone(620, 0.1, 'sine', volume * 0.34);
    playTone(930, 0.16, 'triangle', volume * 0.36, 0.04);
  } else if (kind === 'bad') {
    playTone(130, 0.24, 'sawtooth', volume * 0.44);
  }
}
