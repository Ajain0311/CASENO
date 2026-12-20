import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'jade-toad-jump';

const PLOP_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 60,
  tones: [{ f0: 210, f1: 420, dur: 0.08, type: 'sine', gain: 0.14, attack: 0.004 }],
};

const TONGUE_RECIPE: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 70,
  tones: [{ f0: 540, f1: 980, dur: 0.065, type: 'triangle', gain: 0.12, attack: 0.003 }],
};

export function playToadSound(
  kind: 'hop' | 'dodge' | 'snatch' | 'tongue' | 'power' | 'bad',
  volume: number,
): void {
  if (volume <= 0) return;
  if (kind === 'hop') playRecipe(ID, PLOP_RECIPE, volume);
  else if (kind === 'tongue') playRecipe(ID, TONGUE_RECIPE, volume * 0.7);
  else if (kind === 'snatch') playSound('game.pickup', volume);
  else if (kind === 'dodge') playSound('game.combo', volume);
  else if (kind === 'power') playSound('game.levelUp', volume);
  else playSound('game.incorrect', volume);
}
