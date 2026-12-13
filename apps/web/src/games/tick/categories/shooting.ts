import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for shooting tick games. Owned by the shooting category agent. */
export const SHOOTING_CLIENT: Record<string, TickClientEntry> = {
  'galaxy-defender': {
    load: () => import('../shooting/GalaxyDefenderGame'),
    orientation: 'portrait',
    howTo: [
      'Touch and hold anywhere to aim the planet turret and fire (or arrow keys + Space).',
      'Watch the heat ring: overheating locks the gun until it cools. Shoot pods for shield, triple shot or a nova.',
      'Survive the waves and the mothership; leftover shield and novas add a bonus at the end.',
    ],
    art: '/artwork/galaxy-defender-banner.svg',
  },
  'alien-attack': {
    load: () => import('../shooting/AlienAttackGame'),
    orientation: 'portrait',
    howTo: [
      'Drag (or use the arrow keys) to slide the cannon; hold to fire (Space). Two shots fly at once.',
      'The formation speeds up as it thins and drops a row at each wall. Divers are worth double.',
      'Bunkers shield you but crumble. Hit the saucer for a bonus; do not let the aliens land.',
    ],
    art: '/artwork/alien-attack-banner.svg',
  },
};
