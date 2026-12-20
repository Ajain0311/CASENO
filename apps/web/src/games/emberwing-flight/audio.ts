import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'emberwing-flight';

const MIST_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 80,
  noise: [{ dur: 0.14, filterFreq: 2600, filterType: 'bandpass', q: 1.5, gain: 0.14 }],
  tones: [{ f0: 660, f1: 880, dur: 0.11, type: 'sine', gain: 0.1 }],
};

export function playEmberwingSound(
  kind: 'ring' | 'cool' | 'skim' | 'power' | 'bad',
  volume: number,
): void {
  if (volume <= 0) return;
  if (kind === 'ring') playSound('game.combo', volume);
  else if (kind === 'cool') playRecipe(ID, MIST_RECIPE, volume);
  else if (kind === 'skim') playSound('game.pickup', volume);
  else if (kind === 'power') playSound('game.levelUp', volume);
  else playSound('game.incorrect', volume);
}
