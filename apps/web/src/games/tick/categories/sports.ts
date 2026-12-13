import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for sports tick games. Owned by the sports category agent. */
export const SPORTS_CLIENT: Record<string, TickClientEntry> = {
  'hoop-shot': {
    load: () => import('../sports/HoopShotGame'),
    orientation: 'portrait',
    howTo: [
      'Drag upward and release to throw — direction aims, length sets the power.',
      'Swishes earn a bonus, streaks of 3 and 6 multiply points, the money ball pays double.',
      'Later racks add wind (shown at the top) and a moving hoop.',
    ],
    art: '/artwork/hoop-shot-banner.svg',
  },
  'darts-pro': {
    load: () => import('../sports/DartsProGame'),
    orientation: 'portrait',
    howTo: [
      'Move the aim over the board, then press and hold to steady your hand.',
      'Release while the reticle is green — the sway returns if you hold too long.',
      'Real scoring (doubles, trebles, bull). The round’s target number counts double.',
    ],
    art: '/artwork/darts-pro-banner.svg',
  },
};
