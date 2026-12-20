import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for arcade tick games. Owned by the arcade category agent. */
export const ARCADE_CLIENT: Record<string, TickClientEntry> = {
  'snake-rush': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/SnakeRushGame'), import('../../kit/materials').then(m => m.loadArt('snake-rush')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Swipe, tap beside the snake\'s head or use the arrow keys to turn.',
      'Fruit scores 10 x level; eat again within 3.5 s for a combo bonus. Golden fruit is worth 50 x level but fades fast.',
      'You speed up with every bite. Walls, rocks and your own tail end the run.',
    ],
    art: '/artwork/snake-rush-banner.png',
    preview: '/games/snake-rush/preview.webp',
  },
  'sky-hopper': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/SkyHopperGame'), import('../../kit/materials').then(m => m.loadArt('sky-hopper')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap, click or press Space to flap; let go to glide down.',
      'Each pillar cleared scores 10. Fly through the middle of the gap for a perfect-streak bonus, and grab coins for +15.',
      'Gaps narrow and the speed rises with every pillar. Touching a pillar or the ground ends the run.',
    ],
    art: '/artwork/sky-hopper-banner.png',
    preview: '/games/sky-hopper/preview.webp',
  },
  'stack-tower': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/StackTowerGame'), import('../../kit/materials').then(m => m.loadArt('stack-tower')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap, click or press Space to drop the sliding block onto the tower.',
      'Whatever hangs over the edge is sliced off. Line it up within a few pixels for a PERFECT and a streak bonus.',
      'Three perfects in a row grow the block back. Each block slides faster; miss the tower and the run ends.',
    ],
    art: '/artwork/stack-tower-banner.png',
    preview: '/games/stack-tower/preview.webp',
  },
  'ball-bounce': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/BallBounceGame'), import('../../kit/materials').then(m => m.loadArt('ball-bounce')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'landscape',
    howTo: [
      'The ball bounces by itself — drag across the screen or hold the arrow keys to steer it onto the next platform.',
      'Score 1 point per 5 m, plus points for every new platform (springs launch you higher) and each gem you grab.',
      'Sandy slabs crumble after one bounce. Falling into the void costs one of your 3 lives.',
    ],
    art: '/artwork/ball-bounce-banner.png',
    preview: '/games/ball-bounce/preview.webp',
  },
  'neon-runner': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/NeonRunnerGame'), import('../../kit/materials').then(m => m.loadArt('neon-runner')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Swipe left/right (or arrow keys) to switch lanes, swipe up to jump and down to slide. Tapping the sides also steers.',
      'Dodge walls, jump orange hurdles and slide under pink laser bars. Each crash costs one of your 3 lives.',
      'Score 1 point per metre and 5 per coin; grab a magnet to pull in coins from every lane.',
    ],
    art: '/artwork/neon-runner-banner.png',
    preview: '/games/neon-runner/preview.webp',
  },
  'coin-collector': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/CoinCollectorGame'), import('../../kit/materials').then(m => m.loadArt('coin-collector')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Drag anywhere to use the floating joystick, or steer with the arrow keys / WASD.',
      'Coins score 10, plus up to +20 when you chain them within 2 seconds. Magnets, shields, freeze crystals and gems help out.',
      'Drones, chasers and bouncers multiply over time — each touch costs one of your 3 lives.',
    ],
    art: '/artwork/coin-collector-banner.png',
    preview: '/games/coin-collector/preview.webp',
  },
  'jump-master': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/JumpMasterGame'), import('../../kit/materials').then(m => m.loadArt('jump-master')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Jumping is automatic — drag across the screen or hold the arrow keys to steer onto the next ledge.',
      'Score 1 point per metre climbed, plus coins and stomped spark mines. Springs launch you extra high.',
      'Cracked ledges crumble, blue ones slide, and mines are deadly unless you land on top. Falling off the bottom ends the run.',
    ],
    art: '/artwork/jump-master-banner.png',
    preview: '/games/jump-master/preview.webp',
  },
  'endless-road': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../arcade/EndlessRoadGame'), import('../../kit/materials').then(m => m.loadArt('endless-road')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap (or press Up / Space) to hop forward; swipe or tap the screen edges to sidestep, swipe down to hop back.',
      'Every new row scores 10 and coins on the grass 20. Cross water only on drifting logs, and watch the rail signals.',
      'Cars, trains, water and drifting off the edge end the run — and the dust storm behind you keeps closing in.',
    ],
    art: '/artwork/endless-road-banner.png',
    preview: '/games/endless-road/preview.webp',
  },
};
