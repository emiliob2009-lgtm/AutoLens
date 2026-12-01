import { vpicModels } from './api';
import { MAKES, POPULAR_MODELS, defaultYear } from './catalog';
import { norm } from './match';
import { navigate } from './router';
import { guessModel, parseQuery, rankModels } from './search';
import { iconPath } from './ui';
import { $, esc, lev, slug, store } from './util';
import { refPath } from './vehicle';
import { cleanVin, looksLikeVin } from './vin';

interface Suggestion {
  label: string;
  sub: string;
  go: string;
  icon: 'search' | 'shield' | 'car';
}

export const searchBox = (value = '', placeholder = '2024 Toyota RAV4') =>
  `<div class="sbox"><form role="search" id="sform" autocomplete="off"><label for="q" class="sr">Search any car or paste a VIN</label>
  <input id="q" type="search" role="combobox" aria-expanded="false" aria-controls="aclist" aria-autocomplete="list" placeholder="${esc(placeholder)}" value="${esc(value)}" enterkeyhint="search" spellcheck="false">
  <button class="btn pri" type="submit">Search</button></form><ul class="ac" id="aclist" role="listbox" aria-label="Suggestions" hidden></ul></div>`;

/** Instant suggestions from the built-in index, refined with vPIC's live model list once a make is known. */
const suggest = async (raw: string): Promise<Suggestion[]> => {
  const s = raw.trim();
  if (s.length < 2) return [];
  const out: Suggestion[] = [];
  if (looksLikeVin(s)) {
    const v = cleanVin(s);
    out.push({ label: `Look up VIN ${v}`, sub: v.length === 17 ? '17 characters — ready to decode' : `${v.length} of 17 characters`, go: `/vin/${v}`, icon: 'shield' });
  }
  const p = parseQuery(s);
  const year = p.year ?? defaultYear();
  if (p.make) {
    let models: string[] = [];
    try {
      models = (await vpicModels(p.make, year)).map((m) => m.model);
    } catch {
      models = POPULAR_MODELS.filter(([m]) => m === p.make).map(([, m]) => m);
    }
    const isPopular = (m: string) => POPULAR_MODELS.some(([mk, pm]) => mk === p.make && norm(pm) === norm(m));
    const list = (
      p.modelText ? rankModels(models, p.guessedModel ?? p.modelText) : [...models.filter(isPopular), ...models.filter((m) => !isPopular(m))]
    ).slice(0, 5);
    for (const m of list) out.push({ label: `${year} ${p.make} ${m}`, sub: p.year ? 'Safety, recalls, fuel economy' : `Model year ${year} · change it on the next page`, go: refPath({ year, make: p.make, model: m }), icon: 'car' });
    if (!p.modelText) out.push({ label: `All ${year} ${p.make} models`, sub: 'Browse the lineup', go: `/browse/${slug(p.make)}?year=${year}`, icon: 'search' });
  } else {
    // No make yet: prefix-match makes, and popular models by name.
    const t = norm(s);
    MAKES.filter((m) => norm(m.name).startsWith(t) || (t.length >= 4 && lev(t, norm(m.name).slice(0, t.length)) <= 1))
      .slice(0, 3)
      .forEach((m) => out.push({ label: m.name, sub: 'See all models', go: `/browse/${slug(m.name)}`, icon: 'search' }));
    const g = guessModel(s, null);
    POPULAR_MODELS.filter(([, m]) => norm(m).startsWith(t) || (g && g.model === m))
      .slice(0, 4)
      .forEach(([mk, m]) => out.push({ label: `${year} ${mk} ${m}`, sub: 'Safety, recalls, fuel economy', go: refPath({ year, make: mk, model: m }), icon: 'car' }));
  }
  out.push({ label: `Search “${s}”`, sub: 'See all matches', go: `/search?q=${encodeURIComponent(s)}`, icon: 'search' });
  return out.slice(0, 8);
};

const carIcon = '<svg viewBox="0 0 24 24" width="24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 15l2-6h14l2 6v3H3z"/><circle cx="7.5" cy="18" r="1.6"/><circle cx="16.5" cy="18" r="1.6"/></svg>';

export const submitQuery = (q: string) => {
  q = q.trim();
  if (!q) return;
  store.set('lastq', q);
  const c = cleanVin(q);
  if (looksLikeVin(q) && c.length === 17) return navigate(`/vin/${c}`);
  navigate(`/search?q=${encodeURIComponent(q)}`);
};

export const bindSearch = () => {
  const inp = $<HTMLInputElement>('#q'),
    ul = $<HTMLUListElement>('#aclist');
  if (!inp || !ul) return;
  let opts: Suggestion[] = [],
    ix = -1,
    seq = 0;
  const close = () => {
    ul.hidden = true;
    inp.setAttribute('aria-expanded', 'false');
    inp.removeAttribute('aria-activedescendant');
    ix = -1;
  };
  const open = async () => {
    const my = ++seq;
    const res = await suggest(inp.value);
    if (my !== seq) return; // a newer keystroke won
    opts = res;
    if (!opts.length || document.activeElement !== inp) return close();
    ix = -1;
    ul.innerHTML = opts
      .map(
        (o, i) =>
          `<li role="option" id="ac${i}" aria-selected="false" data-i="${i}"><span class="th">${
            o.icon === 'car' ? carIcon : `<svg viewBox="0 0 24 24" width="24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${iconPath(o.icon)}</svg>`
          }</span><span><b>${esc(o.label)}</b><small>${esc(o.sub)}</small></span></li>`
      )
      .join('');
    ul.hidden = false;
    inp.setAttribute('aria-expanded', 'true');
  };
  let deb: ReturnType<typeof setTimeout>;
  const mark = () => {
    [...ul.children].forEach((li, i) => li.setAttribute('aria-selected', String(i === ix)));
    if (ix >= 0) {
      inp.setAttribute('aria-activedescendant', 'ac' + ix);
      ul.children[ix]?.scrollIntoView({ block: 'nearest' });
    }
  };
  const go = (o: Suggestion) => {
    store.set('lastq', inp.value);
    close();
    navigate(o.go);
  };
  inp.addEventListener('input', () => {
    clearTimeout(deb);
    deb = setTimeout(open, 120);
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (ul.hidden) void open();
      ix = Math.min(ix + 1, opts.length - 1);
      mark();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      ix = Math.max(ix - 1, 0);
      mark();
    } else if (e.key === 'Escape') close();
    else if (e.key === 'Enter' && ix >= 0 && !ul.hidden) {
      e.preventDefault();
      go(opts[ix]!);
    }
  });
  ul.addEventListener('mousedown', (e) => {
    const li = (e.target as HTMLElement).closest('li');
    if (!li) return;
    e.preventDefault();
    go(opts[+li.dataset.i!]!);
  });
  inp.addEventListener('blur', () => setTimeout(close, 120));
  $('#sform')!.addEventListener('submit', (e) => {
    e.preventDefault();
    close();
    submitQuery(inp.value);
  });
};
