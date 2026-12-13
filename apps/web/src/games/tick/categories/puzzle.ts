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
  'pair-flip': {
    load: () => import('../puzzle/PairFlipGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a card to flip it, then flip a second card (or use arrows and Enter).',
      'Matching symbols stay up and score; each match in a row raises your streak multiplier.',
      'A mismatch flips back and resets the streak. Clear the grid for a bonus and a bigger grid.',
    ],
    art: '/artwork/pair-flip-banner.svg',
  },
  'block-fit': {
    load: () => import('../puzzle/BlockFitGame'),
    orientation: 'portrait',
    howTo: [
      'Drag a tray piece onto the 8×8 board (or tap a piece, then tap the board; keys 1–3, arrows, Enter).',
      'Full rows and columns clear — several at once, or clears in a row, multiply the bonus.',
      'New pieces arrive when the tray is empty. The round ends when no piece fits.',
    ],
    art: '/artwork/block-fit-banner.svg',
  },
  'gem-swap': {
    load: () => import('../puzzle/GemSwapGame'),
    orientation: 'portrait',
    howTo: [
      'Drag a gem onto a neighbour (or tap both) to swap; the swap must line up 3+ of one colour.',
      'Cascades multiply points. Four in a line forges a line gem, five forges a nova gem.',
      'Swap a nova with any gem to clear that whole colour. No moves left? The board reshuffles.',
    ],
    art: '/artwork/gem-swap-banner.svg',
  },
  'liquid-sort': {
    load: () => import('../puzzle/LiquidSortGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a tube, then another tube to pour (keys 1–9/0, or arrows + Enter).',
      'Liquid pours only onto the same colour or into an empty tube. Fill each tube with one colour.',
      'Fast, efficient solves earn bonuses. Undo (U) or Restart (R) cost a few points.',
    ],
    art: '/artwork/liquid-sort-banner.svg',
  },
  'maze-escape': {
    load: () => import('../puzzle/MazeEscapeGame'),
    orientation: 'portrait',
    howTo: [
      'Swipe, tap a direction or use the arrow keys to run; corridors are followed automatically.',
      'Your runner waits at each junction for the next choice. Grab gems on the way.',
      'Reach the glowing exit fast for a speed bonus — each exit opens a bigger maze.',
    ],
    art: '/artwork/maze-escape-banner.svg',
  },
  'word-hunt': {
    load: () => import('../puzzle/WordHuntGame'),
    orientation: 'portrait',
    howTo: [
      'Drag from the first letter of a listed word to its last letter (or tap both ends).',
      'Words run in straight lines; later grids add diagonals and backwards words.',
      'Longer words score more. Find every word for a grid bonus that rewards speed.',
    ],
    art: '/artwork/word-hunt-banner.svg',
  },
  'slide-tiles': {
    load: () => import('../puzzle/SlideTilesGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a tile beside the gap or use arrow keys to move the gap.',
      'Arrange the numbers in order from top left to bottom right, with the gap last.',
      'Solve boards for points. Fewer moves and faster solves earn a bigger bonus.',
    ],
    art: '/artwork/slide-tiles-banner.svg',
  },
  'number-drop': {
    load: () => import('../puzzle/NumberDropGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a column or press 1–6 to drop the current capsule.',
      'Equal numbers joined along an edge fuse to double their value. Longer chains score more.',
      'Use the preview to plan drops. The game ends when all columns fill up.',
    ],
    art: '/artwork/number-drop-banner.svg',
  },
};
