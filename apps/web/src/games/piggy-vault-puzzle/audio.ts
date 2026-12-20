import { playRecipe, playSound, type SoundRecipe } from '../audio/SoundLibrary';

const ID = 'piggy-vault-puzzle';

const COIN_CLINK: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 55,
  tones: [
    { f0: 1320, f1: 1480, dur: 0.055, type: 'triangle', gain: 0.14, attack: 0.002 },
    { f0: 2140, dur: 0.09, type: 'sine', delay: 0.015, gain: 0.09, attack: 0.002 },
  ],
};

const VAULT_CRACK: SoundRecipe = {
  channel: 'sfx',
  cooldownMs: 90,
  tones: [
    { f0: 523.25, dur: 0.08, type: 'triangle', gain: 0.15, attack: 0.004 },
    { f0: 659.25, dur: 0.09, type: 'triangle', delay: 0.05, gain: 0.14, attack: 0.004 },
    { f0: 1046.5, dur: 0.18, type: 'sine', delay: 0.1, gain: 0.14, attack: 0.004 },
  ],
};

export function playPiggySound(
  kind: 'drop' | 'clear' | 'bullion' | 'bad',
  volume: number,
  streak = 1,
): void {
  if (volume <= 0) return;
  if (kind === 'drop') {
    playRecipe(ID, COIN_CLINK, volume);
  } else if (kind === 'clear') {
    const pitch = 1 + (streak - 1) * 0.05;
    playRecipe(
      ID,
      { ...VAULT_CRACK, tones: VAULT_CRACK.tones?.map((t) => ({ ...t, f0: t.f0 * pitch })) },
      volume,
    );
  } else if (kind === 'bullion') {
    playSound('game.pickup', volume);
  } else {
    playSound('game.incorrect', volume);
  }
}
