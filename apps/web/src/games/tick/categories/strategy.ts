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
  'mine-sweep': {
    load: () => import('../strategy/MineSweepGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a tile to reveal it; your first tap on every field is always safe.',
      'Numbers count neighbouring mines. Flag mines (Flag mode or long-press), then tap a number to open around it.',
      '10 points per safe tile, a big bonus per cleared field. A mine forfeits only that field\'s tile points.',
    ],
    art: '/artwork/mine-sweep-banner.svg',
  },
  'tic-tac-toe-plus': {
    load: () => import('../strategy/TicTacToePlusGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a square inside a glowing small board to place your cross.',
      'The square you pick sends the house to the matching small board; three in a row wins a small board.',
      'Win three small boards in a row. Wins, draws and every small board you take add points.',
    ],
    art: '/artwork/tic-tac-toe-plus-banner.svg',
  },
};
