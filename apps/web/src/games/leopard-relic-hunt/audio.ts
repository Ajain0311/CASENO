import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'leopard-relic-hunt';

const BRUSH_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 60,
  noise: [{ dur: 0.08, filterFreq: 2100, filterType: 'bandpass', q: 1.4, gain: 0.14 }],
  tones: [{ f0: 260, f1: 380, dur: 0.06, type: 'triangle', gain: 0.06 }],
};

const SUNLIT_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 80,
  tones: [
    { f0: 523.25, dur: 0.09, type: 'triangle', gain: 0.14, attack: 0.004 },
    { f0: 659.25, dur: 0.1, type: 'sine', delay: 0.045, gain: 0.13, attack: 0.004 },
    { f0: 783.99, dur: 0.15, type: 'sine', delay: 0.09, gain: 0.12, attack: 0.004 },
  ],
};

const CHARM_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 120,
  tones: [
    { f0: 440, f1: 880, dur: 0.18, type: 'triangle', gain: 0.16, attack: 0.006 },
    { f0: 1046.5, dur: 0.24, type: 'sine', delay: 0.07, gain: 0.14, attack: 0.006 },
  ],
};

export function playLeopardSound(
  kind: 'brush' | 'good' | 'sunlit' | 'power' | 'bad',
  volume: number,
  streak = 1,
): void {
  if (volume <= 0) return;
  if (kind === 'brush') {
    playRecipe(ID, BRUSH_RECIPE, volume);
  } else if (kind === 'sunlit') {
    const pitchBoost = 1 + (streak - 1) * 0.06;
    playRecipe(
      ID,
      {
        ...SUNLIT_RECIPE,
        tones: SUNLIT_RECIPE.tones?.map((t) => ({ ...t, f0: t.f0 * pitchBoost })),
      },
      volume,
    );
  } else if (kind === 'power') {
    playRecipe(ID, CHARM_RECIPE, volume);
  } else if (kind === 'good') {
    playSound('game.match', volume);
  } else {
    playSound('game.incorrect', volume);
  }
}
