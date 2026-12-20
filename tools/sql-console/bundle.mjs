// Run in tools/sql-console. Only the API imports this server-only artifact.
import { build } from 'esbuild';
import { readFileSync, copyFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
const require = createRequire(import.meta.url);
const wasm = join(dirname(require.resolve('libpg-query')), 'libpg-query.wasm');
copyFileSync(wasm, 'libpg-query.wasm');
await build({
  entryPoints: ['integrated.mjs'],
  outfile: 'integrated.cjs',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  external: ['pg-native'],
  define: {
    'import.meta.url': 'moduleURL',
    STUDIO_SQL: JSON.stringify(readFileSync('../../scripts/three-minute-games.sql', 'utf8')),
  },
  banner: { js: "const moduleURL = require('node:url').pathToFileURL(__filename).href;" },
});
const { handle } = await import('./integrated.cjs');
if (typeof handle !== 'function') throw Error('SQL Studio server bundle unavailable');
