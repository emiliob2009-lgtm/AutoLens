import { vpicModels } from '../lib/api';
import { MAKES, defaultYear, yearOptions } from '../lib/catalog';
import { currentSeq, navigate, type Ctx } from '../lib/router';
import { parseQuery, rankModels } from '../lib/search';
import { bindSearch, searchBox } from '../lib/searchbox';
import { $, esc, slug } from '../lib/util';
import { refPath } from '../lib/vehicle';
import { card, hydrateCards } from './components';

const UNSUPPORTED = /\b(under|below|cheap|cheapest|budget|price|safest|best|reliable|suv|suvs|truck|trucks|sedan|ev|evs|electric|hybrid|family|mpg)\b/i;

export const searchPage = async ({ query }: Ctx) => {
  const q = query.get('q') ?? '';
  const p = parseQuery(q);
  if (p.vin) return navigate(`/vin/${p.vin}`, true);
  const year = p.year ?? defaultYear();
  const app = $('#app')!;
  const head = (title: string, extra = '') =>
    `<div class="wrap"><div style="padding-top:20px">${searchBox(q)}</div><div style="padding:24px 0 40px"><div class="rhead"><div><h1 style="font-size:24px">${title}</h1>${extra}</div>
    ${p.make ? `<label class="f" style="width:auto">Model year<select id="yrSel" style="width:auto">${yearOptions().map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>` : ''}</div>`;
  const notes: string[] = [];
  if (p.corrections.length)
    notes.push(`Showing results for ${p.corrections.map((c) => `<strong>${esc(c.meant)}</strong>`).join(', ')} (you typed “${esc(p.corrections.map((c) => c.typed).join(' '))}”).`);
  if (UNSUPPORTED.test(q) && !p.guessedModel)
    notes.push('AutoLens can’t yet filter by price, body style or fuel type across every car, because that needs a licensed data source. Search by make and model instead — for example “Toyota RAV4”.');
  const noteHtml = notes.length ? `<div class="notice" style="margin-bottom:14px"><p>${notes.join(' ')}</p></div>` : '';

  if (!p.make) {
    app.innerHTML =
      head(q ? `No match for “${esc(q)}”` : 'Search for a car') +
      `${noteHtml}<div class="empty card"><h2>Try a make and model</h2><p class="mute">For example “2024 Honda Civic”, “F-150” or a 17-character VIN. Or start from a make:</p>
      <div class="wraprow" style="justify-content:center">${MAKES.filter((m) => m.popular).map((m) => `<a class="chip" href="/browse/${slug(m.name)}">${esc(m.name)}</a>`).join('')}</div></div></div></div>`;
    bindSearch();
    return;
  }

  app.innerHTML = head(`Searching ${year} ${esc(p.make)}…`) + `<div class="grid">${'<div class="skel" style="height:220px"></div>'.repeat(4)}</div></div></div>`;
  const seq = currentSeq();
  let models: string[] = [];
  let failed = false;
  try {
    models = (await vpicModels(p.make, year)).map((m) => m.model);
  } catch {
    failed = true;
  }
  if (seq !== currentSeq()) return;
  const want = p.guessedModel ?? p.modelText;
  let list = want ? rankModels(models, want) : models;
  // vPIC down but we recognised the model: still offer it.
  if (failed && p.guessedModel) list = [p.guessedModel];
  const title = want ? `Results for “${esc(q)}”` : `${year} ${esc(p.make)} models`;
  const count = `<p class="mute sm" role="status">${list.length} ${list.length === 1 ? 'model' : 'models'} · model year ${year}</p>`;
  let body: string;
  if (failed && !list.length)
    body = `<div class="notice"><span class="ico" style="background:var(--r3)" aria-hidden="true">!</span><div><b>The model list is temporarily unavailable</b><span class="sm">NHTSA’s vPIC service didn’t respond. Try again in a minute.</span></div></div>`;
  else if (!list.length)
    body = `<div class="empty card"><h2>No ${year} ${esc(p.make)} model matches “${esc(want)}”</h2><p class="mute">Check the spelling or the year. ${
      models.length ? `${year} ${esc(p.make)} models include:` : ''
    }</p><div class="wraprow" style="justify-content:center">${models
      .slice(0, 12)
      .map((m) => `<a class="chip" href="${refPath({ year, make: p.make!, model: m })}">${esc(m)}</a>`)
      .join('')}</div></div>`;
  else body = `<div class="grid">${list.slice(0, 40).map((m) => card({ year, make: p.make!, model: m })).join('')}</div>`;
  app.innerHTML = head(title, count) + noteHtml + body + '</div></div>';
  bindSearch();
  hydrateCards();
  $<HTMLSelectElement>('#yrSel')?.addEventListener('change', (e) => {
    const y = (e.target as HTMLSelectElement).value;
    const rest = q.replace(/\b(19[89]\d|20\d\d)\b/, '').trim();
    navigate(`/search?q=${encodeURIComponent(`${y} ${rest}`)}`, true);
  });
};
