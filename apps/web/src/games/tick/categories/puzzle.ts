import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for puzzle tick games. Owned by the puzzle category agent. */
export const PUZZLE_CLIENT: Record<string, TickClientEntry> = {
  'merge-tiles': {
    load: () => import('../puzzle/MergeTilesGame'),
    orientation: 'portrait',
    howTo: [
      'Swipe (or use the arrow keys) to slide every tile at once.',
      'Equal tiles that meet fuse into one; their new value is added to your score.',
      'A new tile appears after each move. The round ends when no move is possible.',
    ],
    art: '/artwork/merge-tiles-banner.svg',
  },
  'sudoku-sprint': {
    load: () => import('../puzzle/SudokuSprintGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a cell, then a number (or use arrows and keys 1–9). Each row, column and 3×3 box holds 1–9 once.',
      'Correct digits score; wrong ones cost points. Three mistakes forfeit the board.',
      'Completed rows, columns and boxes earn bonuses — solve the board for a big bonus and a harder next board.',
    ],
    art: '/artwork/sudoku-sprint-banner.svg',
  },
};
