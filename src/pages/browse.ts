import { vpicModels } from '../lib/api';
import { MAKES, defaultYear, yearOptions } from '../lib/catalog';
import { currentSeq, navigate, type Ctx } from '../lib/router';
import { $, esc, slug, titleCase } from '../lib/util';
import { card, hydrateCards } from './components';

export const browsePage = () => {
  $('#app')!.innerHTML = `<div class="wrap" style="padding:28px 0 40px;display:grid;gap:20px"><div><h1>Browse by make</h1>
  <p class="mute" style="margin-top:6px">Pick a make to see every model for a year. Curated lists like “safest SUVs” and “best value” will come once AutoLens has licensed price data to rank them fairly.</p></div>
  <section aria-labelledby="pop"><h2 id="pop" style="font-size:20px;margin-bottom:12px">Popular makes</h2><div class="wraprow">${MAKES.filter((m) => m.popular)
    .map((m) => `<a class="chip" href="/browse/${slug(m.name)}">${esc(m.name)}</a>`)
    .join('')}</div></section>
  <section aria-labelledby="all"><h2 id="all" style="font-size:20px;margin-bottom:12px">All makes</h2><div class="wraprow">${MAKES.map((m) => `<a class="chip" href="/browse/${slug(m.name)}">${esc(m.name)}</a>`).join('')}</div>
  <p class="sm mute" style="margin-top:12px">Don’t see a make? <a href="/search">Search</a> for it by name.</p></section></div>`;
};

export const browseMakePage = async ({ params, query }: Ctx) => {
  const s = params[0]!;
  const make = MAKES.find((m) => slug(m.name) === s)?.name ?? titleCase(s.replace(/-/g, ' '));
  const year = +(query.get('year') ?? 0) || defaultYear();
  const app = $('#app')!;
  const head = `<div class="rhead"><div><p class="sm"><a href="/browse">← All makes</a></p><h1>${year} ${esc(make)} models</h1></div>
  <label class="f" style="width:auto">Model year<select id="yrSel" style="width:auto">${yearOptions().map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`).join('')}</select></label></div>`;
  app.innerHTML = `<div class="wrap" style="padding:24px 0 40px">${head}<div class="grid">${'<div class="skel" style="height:220px"></div>'.repeat(4)}</div></div>`;
  const seq = currentSeq();
  let body: string;
  try {
    const ms = await vpicModels(make, year);
    body = ms.length
      ? `<p class="mute sm" role="status" style="margin-bottom:12px">${ms.length} models listed with NHTSA</p><div class="grid">${ms.map((m) => card({ year, make, model: m.model })).join('')}</div>`
      : `<div class="empty card"><h2>No ${year} ${esc(make)} models on file</h2><p class="mute">NHTSA has no passenger cars, SUVs or trucks listed for this make and year. Try another year.</p></div>`;
  } catch {
    body = `<div class="notice"><span class="ico" style="background:var(--r3)" aria-hidden="true">!</span><div><b>The model list is temporarily unavailable</b><span class="sm">NHTSA’s vPIC service didn’t respond. Try again in a minute.</span></div></div>`;
  }
  if (seq !== currentSeq()) return;
  app.innerHTML = `<div class="wrap" style="padding:24px 0 40px">${head}${body}</div>`;
  hydrateCards();
  $<HTMLSelectElement>('#yrSel')!.addEventListener('change', (e) => navigate(`/browse/${s}?year=${(e.target as HTMLSelectElement).value}`, true));
};
