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
};
