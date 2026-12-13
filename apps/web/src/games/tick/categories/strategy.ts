import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for strategy tick games. Owned by the strategy category agent. */
export const STRATEGY_CLIENT: Record<string, TickClientEntry> = {
  'four-in-a-row': {
    load: () => import('../strategy/FourInARowGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a column (or use Left/Right + Space) to drop your gold disc.',
      'Line up four across, down or diagonally before the house does.',
      'Win = 1000 + bonuses for spare discs and speed; draws score 400. Play as many games as the clock allows.',
    ],
    art: '/artwork/four-in-a-row-banner.svg',
  },
};
