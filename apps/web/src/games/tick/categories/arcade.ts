import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for arcade tick games. Owned by the arcade category agent. */
export const ARCADE_CLIENT: Record<string, TickClientEntry> = {
  'snake-rush': {
    load: () => import('../arcade/SnakeRushGame'),
    orientation: 'portrait',
    howTo: [
      'Swipe, tap beside the snake\'s head or use the arrow keys to turn.',
      'Fruit scores 10 x level; eat again within 3.5 s for a combo bonus. Golden fruit is worth 50 x level but fades fast.',
      'You speed up with every bite. Walls, rocks and your own tail end the run.',
    ],
    art: '/artwork/snake-rush-banner.svg',
  },
};
