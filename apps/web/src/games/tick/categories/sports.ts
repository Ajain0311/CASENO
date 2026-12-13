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
  'archery-pro': {
    load: () => import('../sports/ArcheryProGame'),
    orientation: 'landscape',
    howTo: [
      'Press and drag back, away from the target, to draw; release to loose.',
      'Arrows drop with gravity and drift with the wind shown at the top.',
      'Rings score 10–100, the X adds +5 and moving targets pay ×1.5.',
    ],
    art: '/artwork/archery-pro-banner.svg',
  },
  'penalty-kick': {
    load: () => import('../sports/PenaltyKickGame'),
    orientation: 'portrait',
    howTo: [
      'Your kick: hold to run the power meter, aim the reticle in the goal and release.',
      'Too much power lifts the ball; the keeper guesses early and needs time to react.',
      'In goal: drag the keeper toward the ball before it crosses the line.',
    ],
    art: '/artwork/penalty-kick-banner.svg',
  },
  'bowling-strike': {
    load: () => import('../sports/BowlingStrikeGame'),
    orientation: 'portrait',
    howTo: [
      'Drag the ball sideways to set your start, pick a spin, then swipe up to roll.',
      'Spin only bites past the oil line, so the ball hooks late into the pins.',
      'Real 10-frame scoring: strikes and spares carry bonus balls, 300 is perfect.',
    ],
    art: '/artwork/bowling-strike-banner.svg',
  },
  'mini-golf': {
    load: () => import('../sports/MiniGolfGame'),
    orientation: 'portrait',
    howTo: [
      'Pull back from anywhere and release to putt — longer pull, harder putt.',
      'Walls bounce, yellow slopes push the ball, water costs a stroke.',
      'Par scores 120 per hole, ±45 per stroke; a hole-in-one adds 150.',
    ],
    art: '/artwork/mini-golf-banner.svg',
  },
  'cricket-hit': {
    load: () => import('../sports/CricketHitGame'),
    orientation: 'portrait',
    howTo: [
      'Watch the line: tap the left or right half to play the ball to that side.',
      'Swing as the ball reaches the bat — perfect timing is a six, good a four.',
      'Miss a ball on the stumps and you are bowled; three wickets end the innings.',
    ],
    art: '/artwork/cricket-hit-banner.svg',
  },
  'air-hockey': {
    load: () => import('../sports/AirHockeyGame'),
    orientation: 'portrait',
    howTo: [
      'Drag your mallet around the bottom half — it follows your finger or mouse.',
      'Bank the puck off the rails into the top slot; harder shots score more.',
      'The AI has a top speed and reaction time and gets quicker as you score.',
    ],
    art: '/artwork/air-hockey-banner.svg',
  },
  'table-tennis': {
    load: () => import('../sports/TableTennisGame'),
    orientation: 'portrait',
    howTo: [
      'Drag your paddle behind your end of the table to meet the ball.',
      'Centre contact goes straight, the edges angle it; step in to smash.',
      'Shots that miss the table lose the point. Games are played to 11.',
    ],
    art: '/artwork/table-tennis-banner.svg',
  },
  'pool-shot': {
    load: () => import('../sports/PoolShotGame'),
    orientation: 'landscape',
    howTo: [
      'Pull back away from your target and release — longer pull, harder shot.',
      'The guide shows first contact and where the object ball will travel.',
      'Clear each rack within the shot limit; streaks and combos score extra.',
    ],
    art: '/artwork/pool-shot-banner.svg',
  },
};
