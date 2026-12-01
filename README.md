# AutoLens

**Type a car, get the full picture.** Crash ratings, recalls, fuel economy and specs for any U.S. car, all from free government data, on one page. You can also paste a VIN to decode it.

AutoLens is a static site with a small data proxy, built to run free on **Cloudflare Pages**.

## What's in this version

| Page | What it shows | Data source |
| --- | --- | --- |
| Home / Search | Typo-tolerant search ("toyta rav 4"), autocomplete, VIN auto-detect | Built-in make index + NHTSA vPIC |
| Vehicle page `/car/toyota/rav4/2025` | At-a-glance tiles, NHTSA 5-Star ratings by tested version, safety tech, every EPA configuration, specs (U.S./metric), fuel-cost and payment calculators, recalls, complaints | NHTSA, EPA |
| VIN `/vin/…` | Check-digit validation with plain-English errors, decoded year/make/model/trim/engine/hp/plant, link to NHTSA's official open-recall lookup | NHTSA vPIC, NHTSA recalls |
| Compare `/compare?cars=…` | 2–4 cars, best value tinted per row, shareable link | NHTSA, EPA |
| Browse, Garage, Methodology, About, Privacy, Terms, 404 | | |

**Not shown yet, on purpose:** MSRP, market value, price history, depreciation, IIHS ratings, photos, reliability and the overall AutoLens Score. Each of these needs a licensed data provider. The site labels each one "coming soon" and never shows a made-up number. Because every page also lists its sources, a licensed provider can be added later behind the same section layout.

## How it works

```
browser ──/api/vpic/…──►  Cloudflare Pages Function  ──► vpic.nhtsa.dot.gov/api/…
        ──/api/nhtsa/…─►  functions/api/[[path]].ts  ──► api.nhtsa.gov/…   (5-Star ratings, recalls)
        ──/api/epa/…───►  (allow-list + edge cache)  ──► fueleconomy.gov/ws/rest/…
```

- The browser never calls a government API directly. The function only forwards an allow-list of paths, so it isn't an open proxy. It caches answers at Cloudflare's edge: 24 h for most data, 6 h for recalls and 30 days per VIN.
- Each section of a vehicle page loads on its own. If one agency is down, only that section shows "temporarily unavailable" and the rest of the page still works.
- Model names are matched across agencies, which spell the same model differently. For example, NHTSA's "F-150" is "F150 Pickup 4WD" at the EPA. See `src/lib/match.ts`.
- Saved cars, the compare list and calculator inputs stay in the visitor's browser (localStorage). There are no accounts and no tracking.

```
src/
  main.ts            app shell: routes, theme, tooltips, compare tray
  styles.css         design system tokens from the spec
  lib/               api adapters, aggregator (vehicle.ts), search, VIN, calculations, router
  pages/             one file per page
functions/api/[[path]].ts   Cloudflare Pages Function (data proxy)
scripts/mock-server.mjs     offline test server with fixture data (testing only)
tests/                      Vitest unit tests
```

## Deploy to Cloudflare Pages (free)

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com) (a free account works).
2. Go to **Workers & Pages → Create → Pages → Connect to Git**, and pick `emiliob2009-lgtm/AutoLens`.
3. Use these build settings:
   - Framework preset: **None**
   - Build command: `npm run build`
   - Build output directory: `dist`
   - Environment variable: `NODE_VERSION` = `20` (or newer)
4. Click **Save and Deploy**. Cloudflare finds the `functions/` folder and deploys the data proxy automatically. Your site goes live at `https://<project>.pages.dev`.

From then on, every push to `main` redeploys the site, and pull requests get preview URLs. You can add a custom domain under the project's **Custom domains** tab.

## Develop locally

```bash
npm install
npm run dev        # http://localhost:5173 — Vite proxies /api/* to the real government APIs
npm test           # unit tests (VIN, search, matching, parsers, calculators)
npm run build      # type-check + production build into dist/
```

To run the site offline with fixture data, for layout testing only:

```bash
npm run build && node scripts/mock-server.mjs 4173            # all sources up
node scripts/mock-server.mjs 4174 --fail=recalls              # simulate an outage
```

To run the real Pages Function locally, use `npx wrangler pages dev dist` after building.

## Data sources

- NHTSA 5-Star Safety Ratings API: crash ratings, safety technology, complaint and investigation counts
- NHTSA Recalls API: recalls by make, model and year
- NHTSA vPIC: makes, models and VIN decoding
- EPA fueleconomy.gov web services: MPG, EV range, powertrains, size class and annual fuel cost

All four are free, public U.S. government data. AutoLens isn't affiliated with NHTSA, the EPA or any carmaker.
