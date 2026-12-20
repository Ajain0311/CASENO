import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for puzzle tick games. Owned by the puzzle category agent. */
export const PUZZLE_CLIENT: Record<string, TickClientEntry> = {
  'merge-tiles': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/MergeTilesGame'), import('../../kit/materials').then(m => m.loadArt('merge-tiles')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Swipe (or use the arrow keys) to slide every tile at once.',
      'Equal tiles that meet fuse into one; their new value is added to your score.',
      'A new tile appears after each move. The round ends when no move is possible.',
    ],
    art: '/artwork/merge-tiles-banner.png',
  },
  'sudoku-sprint': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/SudokuSprintGame'), import('../../kit/materials').then(m => m.loadArt('sudoku-sprint')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a cell, then a number (or use arrows and keys 1–9). Each row, column and 3×3 box holds 1–9 once.',
      'Correct digits score; wrong ones cost points. Three mistakes forfeit the board.',
      'Completed rows, columns and boxes earn bonuses — solve the board for a big bonus and a harder next board.',
    ],
    art: '/artwork/sudoku-sprint-banner.png',
  },
  'pair-flip': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/PairFlipGame'), import('../../kit/materials').then(m => m.loadArt('pair-flip')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a card to flip it, then flip a second card (or use arrows and Enter).',
      'Matching symbols stay up and score; each match in a row raises your streak multiplier.',
      'A mismatch flips back and resets the streak. Clear the grid for a bonus and a bigger grid.',
    ],
    art: '/artwork/pair-flip-banner.png',
  },
  'block-fit': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/BlockFitGame'), import('../../kit/materials').then(m => m.loadArt('block-fit')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Drag a tray piece onto the 8×8 board (or tap a piece, then tap the board; keys 1–3, arrows, Enter).',
      'Full rows and columns clear — several at once, or clears in a row, multiply the bonus.',
      'New pieces arrive when the tray is empty. The round ends when no piece fits.',
    ],
    art: '/artwork/block-fit-banner.png',
  },
  'gem-swap': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/GemSwapGame'), import('../../kit/materials').then(m => m.loadArt('gem-swap')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Drag a gem onto a neighbour (or tap both) to swap; the swap must line up 3+ of one colour.',
      'Cascades multiply points. Four in a line forges a line gem, five forges a nova gem.',
      'Swap a nova with any gem to clear that whole colour. No moves left? The board reshuffles.',
    ],
    art: '/artwork/gem-swap-banner.png',
  },
  'liquid-sort': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/LiquidSortGame'), import('../../kit/materials').then(m => m.loadArt('liquid-sort')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a tube, then another tube to pour (keys 1–9/0, or arrows + Enter).',
      'Liquid pours only onto the same colour or into an empty tube. Fill each tube with one colour.',
      'Fast, efficient solves earn bonuses. Undo (U) or Restart (R) cost a few points.',
    ],
    art: '/artwork/liquid-sort-banner.png',
  },
  'maze-escape': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/MazeEscapeGame'), import('../../kit/materials').then(m => m.loadArt('maze-escape')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Swipe, tap a direction or use the arrow keys to run; corridors are followed automatically.',
      'Your runner waits at each junction for the next choice. Grab gems on the way.',
      'Reach the glowing exit fast for a speed bonus — each exit opens a bigger maze.',
    ],
    art: '/artwork/maze-escape-banner.png',
  },
  'word-hunt': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/WordHuntGame'), import('../../kit/materials').then(m => m.loadArt('word-hunt')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Drag from the first letter of a listed word to its last letter (or tap both ends).',
      'Words run in straight lines; later grids add diagonals and backwards words.',
      'Longer words score more. Find every word for a grid bonus that rewards speed.',
    ],
    art: '/artwork/word-hunt-banner.png',
  },
  'slide-tiles': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/SlideTilesGame'), import('../../kit/materials').then(m => m.loadArt('slide-tiles')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a tile beside the gap or use arrow keys to move the gap.',
      'Arrange the numbers in order from top left to bottom right, with the gap last.',
      'Solve boards for points. Fewer moves and faster solves earn a bigger bonus.',
    ],
    art: '/artwork/slide-tiles-banner.png',
  },
  'number-drop': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../puzzle/NumberDropGame'), import('../../kit/materials').then(m => m.loadArt('number-drop')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a column or press 1–6 to drop the current capsule.',
      'Equal numbers joined along an edge fuse to double their value. Longer chains score more.',
      'Use the preview to plan drops. The game ends when all columns fill up.',
    ],
    art: '/artwork/number-drop-banner.png',
  },
};
