import { MAKES, defaultYear } from '../lib/catalog';
import { bindSearch, searchBox } from '../lib/searchbox';
import { recentList } from '../lib/state';
import { $, esc, slug, store } from '../lib/util';
import { refName, refPath } from '../lib/vehicle';
import { card, hydrateCards } from './components';

const PH = ['2024 Toyota RAV4', 'Honda Civic', 'Paste a 17-character VIN…', 'F-150', 'toyta prius', 'Tesla Model Y'];
let phTimer: ReturnType<typeof setInterval> | undefined;

/** A real, publicly documented example VIN (2003 Honda Accord) used to demo decoding. */
export const SAMPLE_VIN = '1HGCM82633A004352';

const POPULAR: [string, string][] = [
  ['Toyota', 'RAV4'], ['Honda', 'CR-V'], ['Ford', 'F-150'], ['Toyota', 'Camry'],
  ['Tesla', 'Model Y'], ['Honda', 'Civic'], ['Chevrolet', 'Equinox'], ['Hyundai', 'Tucson'],
];

export const home = () => {
  const y = defaultYear();
  const rec = recentList();
  $('#app')!.innerHTML = `<div class="wrap"><section class="hero"><h1>Type a car. Get the full picture.</h1>
  <p>Crash ratings, recalls, fuel economy and specs — from official government data, in seconds.</p>${searchBox(store.get('lastq', ''), PH[0])}
  <p class="sm mute" style="margin-top:14px">Or try decoding a sample VIN: <a class="btn link sm" href="/vin/${SAMPLE_VIN}" style="min-height:44px;font-weight:600">${SAMPLE_VIN}</a></p></section>
  <section class="sec" aria-labelledby="hb"><h2 id="hb" class="sr">Browse by make</h2><div class="row">${MAKES.filter((m) => m.popular)
    .map((m) => `<a class="chip" href="/browse/${slug(m.name)}">${esc(m.name)}</a>`)
    .join('')}<a class="chip" href="/browse">All makes</a></div></section>
  <section class="sec" aria-labelledby="hp"><h2 id="hp">Popular ${y} models</h2><div class="grid">${POPULAR.map(([make, model]) => card({ year: y, make, model })).join('')}</div></section>
  ${rec.length ? `<section class="sec" aria-labelledby="hr"><h2 id="hr">Recently viewed</h2><div class="row">${rec.map((r) => `<a class="chip" href="${refPath(r)}">${esc(refName(r))}</a>`).join('')}</div></section>` : ''}</div>`;
  bindSearch();
  hydrateCards();
  let i = 0;
  clearInterval(phTimer);
  const inp = $<HTMLInputElement>('#q')!;
  phTimer = setInterval(() => {
    if (!document.body.contains(inp)) return clearInterval(phTimer);
    if (document.activeElement !== inp && !inp.value) inp.placeholder = PH[(i = (i + 1) % PH.length)]!;
  }, 2800);
};
