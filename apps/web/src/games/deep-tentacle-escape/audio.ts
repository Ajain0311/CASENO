import { playTone } from '../star-kit/tone';

export function playTentacleSound(kind: string, volume: number): void {
  if (volume <= 0) return;
  if (kind === 'score' || kind === 'good') {
    playTone(500, 0.1, 'sine', volume * 0.32);
    playTone(760, 0.14, 'triangle', volume * 0.28, 0.04);
  } else if (kind === 'clear') {
    playTone(190, 0.16, 'sawtooth', volume * 0.4);
    playTone(390, 0.18, 'sine', volume * 0.36, 0.05);
  } else if (kind === 'power') {
    playTone(380, 0.12, 'sine', volume * 0.36);
    playTone(760, 0.18, 'triangle', volume * 0.34, 0.05);
  } else if (kind === 'bad') {
    playTone(105, 0.24, 'sawtooth', volume * 0.48);
  }
}
