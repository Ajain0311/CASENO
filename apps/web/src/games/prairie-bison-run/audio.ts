import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'prairie-bison-run';

const RALLY_HORN: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 120,
  tones: [
    { f0: 293.66, dur: 0.14, type: 'sawtooth', gain: 0.11, attack: 0.01 },
    { f0: 440, dur: 0.24, type: 'sawtooth', delay: 0.09, gain: 0.11, attack: 0.01 },
  ],
};

export function playPrairieSound(
  kind: 'formation' | 'power' | 'great' | 'clear' | 'bad',
  volume: number,
): void {
  if (volume <= 0) return;
  if (kind === 'formation') playSound('ui.toggle', volume);
  else if (kind === 'power') playRecipe(ID, RALLY_HORN, volume);
  else if (kind === 'great') playSound('game.combo', volume);
  else if (kind === 'clear') playSound('game.tileMove', volume * 0.55);
  else playSound('game.impactStrong', volume);
}
