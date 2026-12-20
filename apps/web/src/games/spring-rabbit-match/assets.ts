import { loadImageWithRetry } from '@/lib/retry';

export interface SpringRabbitAssets {
  world: HTMLImageElement;
  hero: HTMLImageElement;
  prop: HTMLImageElement;
}

export async function loadSpringRabbitAssets(): Promise<SpringRabbitAssets> {
  const [world, hero, prop] = await Promise.all([
    loadImageWithRetry('/games/spring-rabbit-match/world.webp'),
    loadImageWithRetry('/games/spring-rabbit-match/hero.webp'),
    loadImageWithRetry('/games/spring-rabbit-match/prop.webp'),
  ]);
  return { world, hero, prop };
}
