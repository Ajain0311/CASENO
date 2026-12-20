import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'moonwolf-trail';

const CRUNCH_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 70,
  noise: [{ dur: 0.065, filterFreq: 1650, filterType: 'bandpass', q: 1.2, gain: 0.13 }],
  tones: [{ f0: 360, f1: 480, dur: 0.07, type: 'sine', gain: 0.09 }],
};

const HOWL_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 120,
  tones: [
    { f0: 293.66, f1: 440, dur: 0.18, type: 'sine', gain: 0.14, attack: 0.02 },
    { f0: 440, f1: 587.33, dur: 0.24, type: 'triangle', delay: 0.08, gain: 0.12, attack: 0.02 },
  ],
};

const GUST_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 300,
  noise: [{ dur: 0.35, filterFreq: 720, filterType: 'bandpass', q: 0.9, gain: 0.12 }],
};

export function playMoonwolfSound(
  kind: 'step' | 'clear' | 'power' | 'gust' | 'bad',
  volume: number,
  step = 1,
): void {
  if (volume <= 0) return;
  if (kind === 'step') {
    const pitch = 1 + (step - 1) * 0.12;
    playRecipe(
      ID,
      { ...CRUNCH_RECIPE, tones: CRUNCH_RECIPE.tones?.map((t) => ({ ...t, f0: t.f0 * pitch, f1: (t.f1 ?? t.f0) * pitch })) },
      volume,
    );
  } else if (kind === 'clear') {
    playRecipe(ID, HOWL_RECIPE, volume);
  } else if (kind === 'power') {
    playSound('game.levelUp', volume);
  } else if (kind === 'gust') {
    playRecipe(ID, GUST_RECIPE, volume);
  } else {
    playSound('game.incorrect', volume);
  }
}
