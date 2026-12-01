/**
 * AutoLens data proxy. The browser never calls a third party directly: every request goes to
 * /api/<source>/<path>, which is forwarded to one of three free, public U.S. government APIs.
 *
 *   /api/vpic/...   -> https://vpic.nhtsa.dot.gov/api/...      (makes, models, VIN decode)
 *   /api/nhtsa/...  -> https://api.nhtsa.gov/...               (5-Star ratings, recalls)
 *   /api/epa/...    -> https://www.fueleconomy.gov/ws/rest/... (fuel economy, EV range)
 *
 * Only an allow-listed set of paths is forwarded, so this is not an open proxy.
 */
interface Upstream {
  base: string;
  allow: RegExp;
  ttl: (path: string) => number;
  headers?: Record<string, string>;
}

const HOUR = 3600;
const DAY = 24 * HOUR;

const UPSTREAMS: Record<string, Upstream> = {
  vpic: {
    base: 'https://vpic.nhtsa.dot.gov/api/',
    allow: /^vehicles\/(GetModelsForMakeYear|GetModelsForMake|GetMakesForVehicleType|GetAllMakes|DecodeVinValuesExtended|DecodeVinValues)\b/i,
    ttl: (p) => (/DecodeVin/i.test(p) ? 30 * DAY : DAY),
  },
  nhtsa: {
    base: 'https://api.nhtsa.gov/',
    allow: /^(SafetyRatings(\/|$)|recalls\/recallsByVehicle|complaints\/complaintsByVehicle)/i,
    ttl: (p) => (/^recalls/i.test(p) ? 6 * HOUR : DAY),
  },
  epa: {
    base: 'https://www.fueleconomy.gov/ws/rest/',
    allow: /^vehicle\/(menu\/(year|make|model|options)|\d+$)/i,
    ttl: () => DAY,
    headers: { Accept: 'application/json' },
  },
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

/**
 * Forward /api/<source>/<path> to an allow-listed government API, with edge caching.
 * Shared by the Cloudflare Worker (worker/index.ts) and the Pages Function (functions/api/[[path]].ts).
 */
export const handleApi = async (request: Request, waitUntil: (p: Promise<unknown>) => void): Promise<Response> => {
  if (request.method !== 'GET' && request.method !== 'HEAD') return json(405, { error: 'Method not allowed' });
  const inUrl = new URL(request.url);
  const parts = inUrl.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map((s) => decodeURIComponent(s));
  const [source, ...rest] = parts;
  const up = source ? UPSTREAMS[source] : undefined;
  if (!up || !up.allow.test(rest.join('/'))) return json(404, { error: 'Unknown data route' });

  const target = new URL(up.base + rest.map(encodeURIComponent).join('/'));
  inUrl.searchParams.forEach((v, k) => target.searchParams.set(k, v));
  if (source === 'vpic' && !target.searchParams.has('format')) target.searchParams.set('format', 'json');

  const ttl = up.ttl(rest.join('/'));
  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(target.toString(), { method: 'GET' });
  const hit = await cache.match(cacheKey);
  if (hit) return hit;

  let res: Response;
  try {
    res = await fetch(target.toString(), {
      headers: { 'User-Agent': 'AutoLens/0.1 (+https://github.com/emiliob2009-lgtm/autolens)', ...(up.headers ?? {}) },
      signal: AbortSignal.timeout(9000),
      cf: { cacheTtl: ttl, cacheEverything: true },
    } as RequestInit);
  } catch {
    return json(504, { error: `${source} did not respond` });
  }

  // fueleconomy.gov answers 204/empty for unknown combinations; normalise to an empty JSON object.
  const text = res.status === 204 ? '' : await res.text();
  if (!res.ok && res.status !== 404) return json(502, { error: `${source} returned ${res.status}` });

  const out = new Response(text || (res.status === 404 ? '{"Results":[],"results":[]}' : '{}'), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${Math.min(ttl, 6 * HOUR)}, s-maxage=${ttl}, stale-while-revalidate=${DAY}`,
      'X-AutoLens-Source': source!,
      'X-AutoLens-Fetched': new Date().toISOString(),
    },
  });
  waitUntil(cache.put(cacheKey, out.clone()));
  return out;
};
