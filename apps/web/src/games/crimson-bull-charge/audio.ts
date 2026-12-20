import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'crimson-bull-charge';

const TIMBER_SMASH: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 70,
  noise: [{ dur: 0.12, filterFreq: 1100, filterType: 'bandpass', q: 0.9, gain: 0.18 }],
  tones: [{ f0: 140, f1: 72, dur: 0.11, type: 'sawtooth', gain: 0.12 }],
};

export function playBullSound(
  kind: 'smash' | 'banner' | 'power' | 'clear' | 'bad',
  volume: number,
): void {
  if (volume <= 0) return;
  if (kind === 'smash') playRecipe(ID, TIMBER_SMASH, volume);
  else if (kind === 'banner') playSound('game.combo', volume);
  else if (kind === 'power') playSound('game.levelUp', volume);
  else if (kind === 'clear') playSound('game.tileMove', volume * 0.6);
  else playSound('game.impactStrong', volume);
}
