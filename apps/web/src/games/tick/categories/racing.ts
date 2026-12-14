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
  'boat-racing': {
    load: () => import('../racing/BoatRacingGame'),
    orientation: 'portrait',
    howTo: [
      'Hold the on-screen arrows or Left/Right (A/D) to steer through buoy gates.',
      'Clear gates in a row to build a streak. Hitting a bank costs hull and breaks the streak.',
      'Every third cleared gate earns a boost charge. Tap Boost or press Space to spend it.',
    ],
    art: '/artwork/boat-racing-banner.svg',
  },
  'hill-rider': {
    load: () => import('../racing/HillRiderGame'),
    orientation: 'landscape',
    howTo: [
      'Hold Up/W for throttle or Down/S to brake. Touch controls are on the track view.',
      'Lean with Left/A, Right/D or the lean pads. Match the wheels to the slope when landing.',
      'Reach the finish and bank clean landing bonuses along the way.',
    ],
    art: '/artwork/hill-rider-banner.svg',
  },
  'zombie-escape': {
    load: () => import('../racing/ZombieEscapeGame'),
    orientation: 'portrait',
    howTo: [
      'Use the arrows, WASD or the touch controls to move through the garden.',
      'Collect lanterns to open the exit. Cross it for a bonus and a fresh garden.',
      'Tap Flash or press Space to briefly stop nearby walkers.',
    ],
    art: '/artwork/zombie-escape-banner.svg',
  },
  'tank-battle': {
    load: () => import('../racing/TankBattleGame'),
    orientation: 'landscape',
    howTo: [
      'Move with the arrows, WASD or the drag pad.',
      'Tap the arena to launch a spring orb, or press Space to aim at a rival.',
      'Bounce orbs off walls and padded bumpers to earn bank-hit bonuses.',
    ],
    art: '/artwork/tank-battle-banner.svg',
  },
};
