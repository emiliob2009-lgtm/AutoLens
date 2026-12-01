import { defineConfig } from 'vitest/config';

// In local development (`npm run dev`) Vite forwards /api/* straight to the
// government APIs. In production the Cloudflare Pages Function in
// functions/api/[[path]].ts does the same job, plus allow-listing and caching.
export default defineConfig({
  plugins: [],
  server: {
    proxy: {
      '/api/vpic': {
        target: 'https://vpic.nhtsa.dot.gov',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/vpic/, '/api') + (p.includes('?') ? '&' : '?') + 'format=json',
      },
      '/api/nhtsa': { target: 'https://api.nhtsa.gov', changeOrigin: true, rewrite: (p) => p.replace(/^\/api\/nhtsa/, '') },
      '/api/epa': {
        target: 'https://www.fueleconomy.gov',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api\/epa/, '/ws/rest'),
        headers: { Accept: 'application/json' },
      },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
