import '../config/load-env.js';
import { initializeDefaultGamesCatalog } from '../modules/gaming/catalog-seed.service.js';

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not configured. Deferring game catalog seed until database provisioning.');
    process.exitCode = 1;
    return;
  }

  const summary = await initializeDefaultGamesCatalog(null);
  console.log('CASENO Phase 8 Game Catalog Initialization Summary:', summary);
}

main().catch((err) => {
  console.error('Game catalog initialization failed:', err);
  process.exitCode = 1;
});
