// Cloudflare Worker entry: used when AutoLens is deployed as a Workers project (`wrangler deploy`).
// /api/* goes to the data proxy; everything else is served from the built site in dist/,
// with index.html as the fallback so clean URLs like /car/toyota/rav4/2025 work.
import { handleApi } from '../server/proxy';

interface Env {
  ASSETS: Fetcher;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, (p) => ctx.waitUntil(p));
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
