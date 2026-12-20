import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for shooting tick games. Owned by the shooting category agent. */
export const SHOOTING_CLIENT: Record<string, TickClientEntry> = {
  'galaxy-defender': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/GalaxyDefenderGame'), import('../../kit/materials').then(m => m.loadArt('galaxy-defender')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Touch and hold anywhere to aim the planet turret and fire (or arrow keys + Space).',
      'Watch the heat ring: overheating locks the gun until it cools. Shoot pods for shield, triple shot or a nova.',
      'Survive the waves and the mothership; leftover shield and novas add a bonus at the end.',
    ],
    art: '/artwork/galaxy-defender-banner.png',
    preview: '/games/galaxy-defender/preview.webp',
  },
  'alien-attack': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/AlienAttackGame'), import('../../kit/materials').then(m => m.loadArt('alien-attack')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Drag (or use the arrow keys) to slide the cannon; hold to fire (Space). Two shots fly at once.',
      'The formation speeds up as it thins and drops a row at each wall. Divers are worth double.',
      'Bunkers shield you but crumble. Hit the saucer for a bonus; do not let the aliens land.',
    ],
    art: '/artwork/alien-attack-banner.png',
    preview: '/games/alien-attack/preview.webp',
  },
  'bubble-burst': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/BubbleBurstGame'), import('../../kit/materials').then(m => m.loadArt('bubble-burst')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Drag to aim (the dotted guide shows wall bounces) and release to fire. Tap the spare bubble to swap.',
      'Three or more touching bubbles of one colour pop; anything left hanging drops for a big bonus.',
      'The ceiling lowers over time. Keep the bubbles above the red line; clear the board for a fresh one.',
    ],
    art: '/artwork/bubble-burst-banner.png',
    preview: '/games/bubble-burst/preview.webp',
  },
  'asteroid-blast': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/AsteroidBlastGame'), import('../../kit/materials').then(m => m.loadArt('asteroid-blast')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'landscape',
    howTo: [
      'Arrows rotate and thrust, Space fires, H jumps to hyperspace. On touch, hold to aim and auto-fire; hold far away to fly there.',
      'Big rocks split into smaller, faster pieces. The screen wraps at every edge.',
      'Saucers shoot back; small hunters aim at you but are worth 1000. Spare ships add a bonus.',
    ],
    art: '/artwork/asteroid-blast-banner.png',
    preview: '/games/asteroid-blast/preview.webp',
  },
  'shark-hunter': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/SharkHunterGame'), import('../../kit/materials').then(m => m.loadArt('shark-hunter')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'landscape',
    howTo: [
      'Tap to fire your single tethered harpoon (or aim with the arrow keys and press Space). Lead moving sharks.',
      'Wait for the harpoon to reel home before the next shot; big catches reel in slower.',
      'Big sharks take several hits. Never hit a diver: it costs points and jams the gun.',
    ],
    art: '/artwork/shark-hunter-banner.png',
    preview: '/games/shark-hunter/preview.webp',
  },
  'target-master': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/TargetMasterGame'), import('../../kit/materials').then(m => m.loadArt('target-master')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'landscape',
    howTo: [
      'Tap a target to shoot it instantly. Bullseye 100, then 60, 40 and 20 by ring; pop-ups score 1.5x, clay discs 150+.',
      'Hits in a row build a streak bonus; a miss resets it.',
      'Watch your magazine: tap the ammo panel (or press R) to reload. Accuracy pays a bonus at the end.',
    ],
    art: '/artwork/target-master-banner.png',
    preview: '/games/target-master/preview.webp',
  },
  'submarine-battle': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/SubmarineBattleGame'), import('../../kit/materials').then(m => m.loadArt('submarine-battle')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'landscape',
    howTo: [
      'Tap the water to throw a depth charge: it sinks to the depth you tapped and explodes. Drag along the sky to steer.',
      'Deeper subs score more, and sunk subs explode into neighbours for chain multipliers.',
      'Dodge rising torpedoes and floating mines, or blow them up. Keep your hull for an end bonus.',
    ],
    art: '/artwork/submarine-battle-banner.png',
    preview: '/games/submarine-battle/preview.webp',
  },
  'deep-sea-dive': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../shooting/DeepSeaDiveGame'), import('../../kit/materials').then(m => m.loadArt('deep-sea-dive')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a destination, drag to steer or use the arrow keys. Swim into shells, fossils and crystals to pick them up.',
      'Return to the surface dock to unload cargo for points and refill your air.',
      'Deep water and orange thermal vents use air faster. If your tank empties, only banked cargo counts.',
    ],
    art: '/artwork/deep-sea-dive-banner.png',
    preview: '/games/deep-sea-dive/preview.webp',
  },
};
