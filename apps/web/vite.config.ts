import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'sql-studio',
      generateBundle() {
        const read = (name: string) =>
          readFileSync(path.resolve(__dirname, '../../tools/sql-console/public', name), 'utf8');
        this.emitFile({ type: 'asset', fileName: 'dispdata.html', source: read('index.html') });
        for (const name of ['style.css', 'app.js']) {
          this.emitFile({ type: 'asset', fileName: 'studio/' + name, source: read(name) });
        }
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (
            id.includes('/react/') ||
            id.includes('\\react\\') ||
            id.includes('/react-dom/') ||
            id.includes('\\react-dom\\') ||
            id.includes('/react-router-dom/') ||
            id.includes('\\react-router-dom\\')
          ) {
            return 'vendor-react';
          }
          if (id.includes('@tanstack/react-query') || id.includes('zustand')) {
            return 'vendor-query';
          }
          if (
            id.includes('@radix-ui') ||
            id.includes('lucide-react') ||
            id.includes('class-variance-authority') ||
            id.includes('clsx') ||
            id.includes('tailwind-merge')
          ) {
            return 'vendor-ui';
          }
          if (
            id.includes('react-hook-form') ||
            id.includes('@hookform/resolvers') ||
            id.includes('/zod/') ||
            id.includes('\\zod\\')
          ) {
            return 'vendor-forms';
          }
          return undefined;
        },
      },
    },
  },
});
