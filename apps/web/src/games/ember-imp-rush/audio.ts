import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'ember-imp-rush';

const THRUST_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 110,
  noise: [{ dur: 0.09, filterFreq: 680, filterType: 'bandpass', q: 1.1, gain: 0.1 }],
  tones: [{ f0: 150, f1: 240, dur: 0.08, type: 'sawtooth', gain: 0.06 }],
};

const POT_SHATTER: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 60,
  noise: [{ dur: 0.09, filterFreq: 3200, filterType: 'highpass', gain: 0.14 }],
  tones: [
    { f0: 980, f1: 1420, dur: 0.07, type: 'triangle', gain: 0.12 },
    { f0: 1760, dur: 0.09, type: 'sine', delay: 0.02, gain: 0.08 },
  ],
};

export function playEmberImpSound(
  kind: 'thrust' | 'pot' | 'skim' | 'spark' | 'power' | 'smash' | 'clear' | 'bad',
  volume: number,
): void {
  if (volume <= 0) return;
  if (kind === 'thrust') playRecipe(ID, THRUST_RECIPE, volume);
  else if (kind === 'pot') playRecipe(ID, POT_SHATTER, volume);
  else if (kind === 'skim' || kind === 'spark') playSound('game.pickup', volume);
  else if (kind === 'power') playSound('game.levelUp', volume);
  else if (kind === 'smash') playSound('game.impactStrong', volume);
  else if (kind === 'clear') playSound('game.combo', volume * 0.75);
  else playSound('game.incorrect', volume);
}
