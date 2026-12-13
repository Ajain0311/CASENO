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
  'rocket-dash': {
    load: () => import('../racing/RocketDashGame'),
    orientation: 'landscape',
    howTo: [
      'Hold anywhere (or Space / Up) to fire the thruster and climb; let go to drop.',
      'Thread the stars and rare gems; slipping close past pillars and mines scores a bonus.',
      'Walls and obstacles cost hull. The cave narrows and speeds up the further you fly.',
    ],
    art: '/artwork/rocket-dash-banner.svg',
  },
  'ninja-run': {
    load: () => import('../racing/NinjaRunGame'),
    orientation: 'landscape',
    howTo: [
      'Tap (or Space / Up) to jump; tap again in the air for a double jump.',
      'Swipe down, press SLIDE or Down to slide under high saws (in the air it dives).',
      'Spikes, saws and gaps cost a life. Grab shurikens and scrolls for bonus points.',
    ],
    art: '/artwork/ninja-run-banner.svg',
  },
  'bike-rush': {
    load: () => import('../racing/BikeRushGame'),
    orientation: 'landscape',
    howTo: [
      'Drag left/right, hold the on-screen arrows or Left/Right (A/D) to lean.',
      'Bends push you outward — lean against them. The shoulder is safe but slow.',
      'Overtake traffic (close passes score more), hit yellow ramps for air and collect orbs.',
    ],
    art: '/artwork/bike-rush-banner.svg',
  },
  'drift-master': {
    load: () => import('../racing/DriftMasterGame'),
    orientation: 'landscape',
    howTo: [
      'The car accelerates by itself. Hold the left/right half of the screen (or arrows, A/D) to turn.',
      'Turn hard at speed to slide: the drift chain grows, doubled on the yellow racing line.',
      'Chains bank when the slide ends; barriers wipe them and slow you. Laps add a bonus.',
    ],
    art: '/artwork/drift-master-banner.svg',
  },
  'traffic-escape': {
    load: () => import('../racing/TrafficEscapeGame'),
    orientation: 'portrait',
    howTo: [
      'Tap a vehicle or use its lane button or arrow key to hold or release it before the crossing.',
      'Every exit scores; uninterrupted vehicles, ambulances and quick exit streaks earn extra.',
      'Watch the patience bars. Held vehicles eventually restart and ambulances always proceed.',
    ],
    art: '/artwork/traffic-escape-banner.svg',
  },
};
