import { rating, ratingModels, ratingVariants } from '../lib/api';
import { pickModels } from '../lib/match';
import { inCompare, isSaved, toggleCompare, toggleSaved } from '../lib/state';
import { type Body, BODY_NAME, ic, sil, stars } from '../lib/ui';
import { $$, esc } from '../lib/util';
import { type VehicleRef, bodyFrom, refKey, refName, refPath } from '../lib/vehicle';

/** A card for one make/model/year. Ratings load lazily after render (cached at the edge). */
export const card = (r: VehicleRef, extra = '') =>
  `<article class="vc" data-ref="${esc(refKey(r))}"><div class="im" data-sil>${sil('sedan', '')}</div><div class="bd">
  <a class="t" href="${refPath(r)}">${esc(refName(r))}</a>
  <div class="meta" data-meta><span class="sm">Loading safety rating…</span></div>
  <label class="cmpx"><input type="checkbox" data-cmp="${esc(refKey(r))}" ${inCompare(r) ? 'checked' : ''}> Compare</label>${extra}</div></article>`;

const summaryCache = new Map<string, Promise<{ overall: number | null; body: Body; rated: boolean }>>();
export const cardSummary = (r: VehicleRef) => {
  const k = refKey(r);
  if (!summaryCache.has(k))
    summaryCache.set(
      k,
      (async () => {
        const models = pickModels(await ratingModels(r.year, r.make), (x) => x, r.model).slice(0, 2);
        const variants = (await Promise.all(models.map((m) => ratingVariants(r.year, r.make, m)))).flat().slice(0, 3);
        const rs = (await Promise.all(variants.map((v) => rating(v.id).catch(() => null)))).filter((x) => !!x);
        const best = rs.reduce<number | null>((b, x) => (x!.overall != null && (b == null || x!.overall > b) ? x!.overall : b), null);
        return { overall: best, body: bodyFrom([], rs as never, variants.map((v) => v.description).join(' ') + ' ' + r.model), rated: variants.length > 0 };
      })()
    );
  return summaryCache.get(k)!;
};

export const hydrateCards = (root: ParentNode = document) => {
  $$<HTMLElement>('.vc[data-ref]', root).forEach(async (el) => {
    const [y, make, model] = el.dataset.ref!.split('|');
    const r = { year: +y!, make: make!, model: model! };
    const meta = el.querySelector('[data-meta]')!;
    try {
      const s = await cardSummary(r);
      el.querySelector('[data-sil]')!.innerHTML = sil(s.body, `${BODY_NAME[s.body]} silhouette — photos aren’t licensed yet`);
      meta.innerHTML = `<span>${stars(s.overall)}${s.overall != null ? ' <span class="sr">NHTSA overall</span>' : ''}</span><span>${s.rated ? BODY_NAME[s.body] : `No ${r.year} NHTSA rating yet`}</span>`;
    } catch {
      meta.innerHTML = '<span class="sm">Safety rating unavailable right now</span>';
    }
  });
  $$<HTMLInputElement>('input[data-cmp]', root).forEach((cb) =>
    cb.addEventListener('change', () => {
      const [y, make, model] = cb.dataset.cmp!.split('|');
      if (!toggleCompare({ year: +y!, make: make!, model: model! })) cb.checked = false;
    })
  );
};

export const actionButtons = (r: VehicleRef) => {
  const saved = isSaved(r),
    cmp = inCompare(r);
  return `<button class="btn" type="button" data-act="save" aria-pressed="${saved}">${ic('save')}<span>${saved ? 'Saved' : 'Save'}</span></button>
  <button class="btn" type="button" data-act="cmp" aria-pressed="${cmp}">${ic('cmp')}<span>Compare</span></button>
  <button class="btn" type="button" data-act="share">${ic('share')}<span>Share</span></button>`;
};
export const bindActions = (r: VehicleRef, root: ParentNode = document) => {
  root.querySelector('[data-act=save]')?.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLElement;
    const now = toggleSaved(r);
    b.setAttribute('aria-pressed', String(now));
    b.querySelector('span')!.textContent = now ? 'Saved' : 'Save';
  });
  root.querySelector('[data-act=cmp]')?.addEventListener('click', (e) => {
    const b = e.currentTarget as HTMLElement;
    if (toggleCompare(r)) b.setAttribute('aria-pressed', String(inCompare(r)));
  });
};

export const skeleton = () =>
  `<div class="wrap" aria-busy="true" aria-label="Loading vehicle"><div class="skel" style="height:44px;margin:14px 0;max-width:420px"></div><div class="ov"><div class="skel" style="height:260px"></div><div class="tiles">${'<div class="skel" style="height:92px"></div>'.repeat(
    8
  )}</div></div><div class="skel" style="height:44px;margin-bottom:24px"></div><div class="skel" style="height:320px"></div></div>`;

export const sec = (id: string, title: string, lede: string, body: string) =>
  `<section class="vs" id="${id}" aria-labelledby="h-${id}"><h2 id="h-${id}">${title}</h2>${lede ? `<p class="lede">${lede}</p>` : ''}${body}</section>`;
