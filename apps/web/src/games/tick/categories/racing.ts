import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for racing tick games. Owned by the racing category agent. */
export const RACING_CLIENT: Record<string, TickClientEntry> = {
  'highway-racer': {
    load: () => import('../racing/HighwayRacerGame'),
    orientation: 'portrait',
    howTo: [
      'Tap left/right of your car, swipe or drag (or use the arrow keys) to change lanes.',
      'Pass close to cars in the next lane for near-miss combos; grab stars, fuel and nitro.',
      'Nitro (N2O button, Space or Up) smashes through traffic. Crashes cost a life; watch your fuel.',
    ],
    art: '/artwork/highway-racer-banner.svg',
  },
};
