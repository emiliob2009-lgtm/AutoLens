import type { Config, SafetyVariant } from '../lib/api';
import { vpicModels } from '../lib/api';
import { fuelCost, fmtKwh, fmtMpg, fmtRange, fmtVol, pmt, type Units } from '../lib/calc';
import { yearOptions } from '../lib/catalog';
import { currentSeq, navigate, type Ctx } from '../lib/router';
import { pushRecent } from '../lib/state';
import { BODY_NAME, comingSoon, ic, sil, src, stars, tip, unavailable, ratingWord } from '../lib/ui';
import { $, $$, clamp, copy, esc, fmtDate, money, num, store } from '../lib/util';
import {
  type Vehicle, type VehicleRef, KIND_NAME, driveShort, effText, engineText, loadVehicle, refKey, refName, refPath, resolveRef, transShort,
} from '../lib/vehicle';
import { actionButtons, bindActions, sec, skeleton } from './components';

const cache = new Map<string, Promise<Vehicle>>();
const getVehicle = (r: VehicleRef) => {
  const k = refKey(r);
  if (!cache.has(k)) cache.set(k, loadVehicle(r));
  return cache.get(k)!;
};

interface Prefs {
  units: Units;
  miles: number;
  gas: number;
  elec: number;
  years: number;
  price: number | null;
  down: number;
  apr: number;
  term: number;
}
const prefs = (): Prefs => ({ units: 'imp', miles: 12000, gas: 3.2, elec: 0.17, years: 5, price: null, down: 20, apr: 7.5, term: 60, ...store.get<Partial<Prefs>>('prefs', {}) });
const savePrefs = (p: Prefs) => store.set('prefs', { ...p, price: null });

export const vehiclePage = async ({ params, query, samePath }: Ctx) => {
  const [makeSlug, modelSlug, y] = params as [string, string, string];
  const app = $('#app')!;
  if (!samePath) app.innerHTML = skeleton();
  const seq = currentSeq();
  const ref = await resolveRef(makeSlug, modelSlug, +y);
  const v = await getVehicle(ref);
  if (seq !== currentSeq()) return;
  pushRecent(ref);
  draw(v, query);
};

const draw = (v: Vehicle, query: URLSearchParams) => {
  const app = $('#app')!;
  const P = prefs();
  const configs = v.efficiency.data;
  const cfgId = +(query.get('config') ?? 0);
  const ci = Math.max(0, configs.findIndex((c) => c.id === cfgId));
  const c: Config | undefined = configs[ci];
  const variants = v.safety.data;
  const vi = Math.max(0, variants.findIndex((s) => s.id === +(query.get('variant') ?? 0)));
  const sv: SafetyVariant | undefined = variants[vi];
  const recalls = v.recalls.data;
  const name = refName(v);
  const noData = v.efficiency.status === 'empty' && v.safety.status === 'empty' && v.recalls.status !== 'unavailable' && !recalls.length;

  /* ---------- header ---------- */
  const head = `<div class="vhead"><div class="wrap"><h1>${esc(name)}</h1>
  ${configs.length > 1 ? `<label class="sr" for="cfgSel">Configuration</label><select id="cfgSel" title="Engine, transmission and drivetrain as tested by the EPA">${configs.map((x, i) => `<option value="${x.id}" ${i === ci ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select>` : ''}
  <label class="sr" for="yearSel">Model year</label><select id="yearSel">${yearOptions().map((y) => `<option ${y === v.year ? 'selected' : ''}>${y}</option>`).join('')}</select>
  <div class="acts">${actionButtons(v)}</div></div></div>`;
  const navs: [string, string][] = [
    ['overview', 'Overview'], ['safety', 'Safety'], ['performance', 'Engine & Performance'], ['specs', 'Specs'], ['pricing', 'Pricing'], ['costs', 'Ownership Costs'],
    ['recalls', `Recalls${v.recalls.status === 'unavailable' ? '' : ` (${recalls.length})`}`], ['similar', 'More models'],
  ];

  /* ---------- overview ---------- */
  const tile = (icn: string, k: string, val: string, sub = '') =>
    `<div class="tile"><span class="k">${ic(icn)}${k}</span><span class="hero-n">${val}</span>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;
  const best = (f: (x: Config) => number | null) => configs.reduce<Config | null>((b, x) => ((f(x) ?? 0) > (b ? f(b) ?? 0 : 0) ? x : b), null);
  const summary = (() => {
    const s: string[] = [];
    const cls = c?.vclass ? c.vclass.replace(/\s*(2WD|4WD|AWD|-\s*\dWD)$/i, '').toLowerCase() : BODY_NAME[v.body].toLowerCase();
    if (c) s.push(`The ${esc(name)} is ${/^[aeiou]/i.test(cls) ? 'an' : 'a'} ${esc(cls)} with ${configs.length} EPA-tested configuration${configs.length > 1 ? 's' : ''}.`);
    else if (v.efficiency.status === 'empty') s.push(`The EPA has no fuel-economy listing for the ${esc(name)}.`);
    if (sv?.overall) s.push(`NHTSA gives it ${sv.overall} out of 5 stars overall${variants.length > 1 ? ` (${esc(sv.description.replace(/^\d{4}\s+/, ''))})` : ''}.`);
    else if (v.safety.status === 'empty') s.push('NHTSA hasn’t crash-tested this model year.');
    const bm = best((x) => x.mpg.comb),
      br = best((x) => x.rangeMi);
    if (br) s.push(`EPA range is up to ${br.rangeMi} miles.`);
    else if (bm) s.push(`The most efficient version gets ${bm.mpg.comb} mpg combined.`);
    if (v.recalls.status !== 'unavailable') s.push(recalls.length ? `There ${recalls.length === 1 ? 'is 1 recall' : `are ${recalls.length} recalls`} for this model year.` : 'There are no recalls for this model year.');
    return s.join(' ');
  })();
  const ov = `<div id="overview" class="ov"><div class="plinth">${sil(v.body, `${BODY_NAME[v.body]} silhouette for the ${name}`)}<p class="cap" style="text-align:center">Photos coming once licensed · body-type outline shown</p>
  <div class="card" style="box-shadow:none;background:var(--surf2);padding:14px"><p style="color:var(--ink)">${summary}</p><p class="cap" style="margin-top:6px">Summary written from the government data on this page.</p></div></div>
  <div style="display:grid;gap:10px"><div class="tiles">
  ${tile('shield', 'Safety (NHTSA)', v.safety.status === 'unavailable' ? '—' : sv?.overall ? `${sv.overall}★` : 'Not rated', v.safety.status === 'unavailable' ? 'Temporarily unavailable' : sv?.overall ? ratingWord(sv.overall) + ' overall' : 'No government crash test yet')}
  ${c?.kind === 'ev' ? tile('bolt', tip('range', 'EPA range'), fmtRange(c.rangeMi, P.units), c.mpge ? `${c.mpge} MPGe` : '') : tile('fuel', tip('mpg', 'MPG combined'), c?.mpg.comb ? fmtMpg(c.mpg.comb, P.units) : '—', c?.mpg.city ? `${c.mpg.city} city / ${c.mpg.hwy} hwy` : v.efficiency.status === 'unavailable' ? 'Temporarily unavailable' : 'Not in EPA data')}
  ${tile('engine', 'Engine', c ? esc(c.kind === 'ev' ? 'Electric' : [c.engine.displL ? `${c.engine.displL.toFixed(1)}L` : '', c.engine.cyl ? `${c.engine.cyl}-cyl` : ''].filter(Boolean).join(' ') || '—') : '—', c ? esc([KIND_NAME[c.kind], c.engine.turbo ? 'turbo' : c.engine.supercharged ? 'supercharged' : ''].filter(Boolean).join(' · ')) : '')}
  ${tile('drive', 'Drivetrain', c ? tip(driveShort(c.drive), driveShort(c.drive)) : '—', c ? esc(c.drive) : '')}
  ${tile('cog', 'Transmission', c ? esc(transShort(c.transmission)) : '—', c ? esc(c.transmission) : '')}
  ${tile('dollar', tip('fuelcost', 'Fuel cost / year'), c?.fuelCostYear ? money(c.fuelCostYear) : '—', '<span class="est">EPA estimate</span>')}
  ${tile('alert', tip('recall', 'Recalls'), v.recalls.status === 'unavailable' ? '—' : String(recalls.length), `${v.year} model year`)}
  ${tile('msg', tip('complaints', 'Owner complaints'), sv?.complaints != null ? num(sv.complaints) : '—', 'Filed with NHTSA')}
  </div><p class="cap mute">Figures for the selected configuration. Prices and market values aren’t shown yet — see <a href="#pricing">Pricing</a>.</p></div></div>`;

  /* ---------- safety ---------- */
  const nhCell = (l: string, n: SafetyVariant['overall'], k?: string, big = false) =>
    `<div><div class="sm mute">${k ? tip(k, l) : l}</div>${stars(n, big)}</div>`;
  const nhtsaCard =
    v.safety.status === 'unavailable'
      ? unavailable('Government crash-test data', 'NHTSA', 'https://www.nhtsa.gov/ratings')
      : !sv
        ? `<div class="notice"><span class="ico" style="background:var(--mute)" aria-hidden="true">?</span><div><b>Not rated yet</b><span class="sm">NHTSA hasn’t published 5-Star crash ratings for the ${esc(name)}. Not every model is tested every year. Try <a href="${refPath({ ...v, year: v.year - 1 })}">${v.year - 1}</a>.</span></div></div>`
        : `${variants.length > 1 ? `<label class="f" style="margin-bottom:12px">Tested version<select id="varSel">${variants.map((x, i) => `<option value="${x.id}" ${i === vi ? 'selected' : ''}>${esc(x.description)}</option>`).join('')}</select></label>` : `<p class="sm mute" style="margin-bottom:12px">${esc(sv.description)}</p>`}
        <div class="nh">${nhCell('Overall', sv.overall, 'overall', true)}${nhCell('Frontal crash', sv.frontal, 'frontal')}${nhCell('Side crash', sv.side, 'side')}${nhCell('Rollover', sv.rollover, 'rollover')}</div>
        ${sv.rolloverRisk != null ? `<p class="sm" style="margin-top:12px">${tip('rollover', 'Rollover risk')}: <strong>${(sv.rolloverRisk * 100).toFixed(1)}%</strong> chance in a single-vehicle crash.</p>` : ''}
        <table class="dtable" style="margin-top:14px"><thead><tr><th>Seat</th><th>Frontal</th><th>Side</th></tr></thead><tbody>
        <tr><td>Driver</td><td>${sv.frontDriver ?? '—'}${sv.frontDriver ? '★' : ''}</td><td>${sv.sideDriver ?? '—'}${sv.sideDriver ? '★' : ''}</td></tr>
        <tr><td>Front passenger</td><td>${sv.frontPassenger ?? '—'}${sv.frontPassenger ? '★' : ''}</td><td>${sv.sidePassenger ?? '—'}${sv.sidePassenger ? '★' : ''}</td></tr>
        ${sv.sidePole ? `<tr><td>Side pole test</td><td>—</td><td>${sv.sidePole}★</td></tr>` : ''}</tbody></table>`;
  const featRow = (label: string, k: string, val: string) => {
    const m: Record<string, [string, string]> = { Standard: ['✓', 'var(--r5)'], Optional: ['○', 'var(--r3)'], 'Not available': ['✕', 'var(--r1)'] };
    const [i, col] = m[val] ?? ['?', 'var(--mute)'];
    return `<tr><td>${tip(k, label)}</td><td><span class="ico" style="background:${col}" aria-hidden="true">${i}</span> ${esc(val)}</td></tr>`;
  };
  const safety = sec(
    'safety',
    'Safety',
    'Crash tests show how well the car protects the people inside. These are the U.S. government’s 5-Star ratings.',
    `<div class="cols"><div class="card"><h3>Government crash tests</h3><p class="sm mute" style="margin:4px 0 14px">NHTSA 5-Star Safety Ratings</p>${nhtsaCard}${src(['nhtsa'], v.safety.fetched)}</div>
    <div style="display:grid;gap:16px;align-content:start"><div class="card"><h3>Safety technology</h3>${
      sv
        ? `<table class="feat" style="margin-top:8px"><thead><tr><th>Feature</th><th>Status</th></tr></thead><tbody>${featRow('Electronic stability control', 'esc', sv.features.esc)}${featRow('Forward collision warning', 'fcw', sv.features.fcw)}${featRow('Lane departure warning', 'ldw', sv.features.ldw)}</tbody></table><p class="cap mute" style="margin-top:8px">As reported to NHTSA for the tested version. Availability can differ by trim — check the window sticker.</p>${src(['nhtsa'])}`
        : `<p class="sm mute" style="margin-top:8px">Feature data comes with NHTSA’s rating, which isn’t available for this model year.</p>`
    }</div>
    <div class="card"><h3>Independent crash tests</h3>${comingSoon('Independent ratings coming soon', 'Ratings from the Insurance Institute for Highway Safety (IIHS) need a licence, which AutoLens doesn’t have yet. Until then you can check them free at <a href="https://www.iihs.org/ratings" target="_blank" rel="noopener">iihs.org/ratings</a>.')}</div></div></div>`
  );

  /* ---------- engine & performance ---------- */
  const groups = [...new Map(configs.map((x) => [`${engineText(x)}|${x.transmission}|${x.drive}|${x.kind}`, x])).values()];
  const perf = sec(
    'performance',
    'Engine & Performance',
    configs.length ? `${groups.length} powertrain${groups.length > 1 ? 's' : ''} tested by the EPA. The selected configuration is outlined.` : '',
    v.efficiency.status === 'unavailable'
      ? unavailable('Engine and fuel-economy data', 'The EPA’s fueleconomy.gov', 'https://www.fueleconomy.gov')
      : !configs.length
        ? `<p class="mute">The EPA has no powertrain listings for the ${esc(name)}. Heavy-duty pickups and vans over 8,500 lb aren’t rated by the EPA.</p>`
        : `<div class="eng">${groups
            .map(
              (x) => `<div class="card ${x.id === c?.id || (engineText(x) === engineText(c!) && x.drive === c!.drive && x.transmission === c!.transmission) ? 'on' : ''}"><h3>${esc(engineText(x))}</h3><p class="sm mute">${esc(KIND_NAME[x.kind])} · ${esc(x.epaModel)}</p>
        <dl class="kv">${x.engine.displL ? `<dt>Displacement</dt><dd>${x.engine.displL.toFixed(1)} L</dd>` : ''}${x.engine.cyl ? `<dt>Cylinders</dt><dd>${x.engine.cyl}</dd>` : ''}
        ${x.engine.turbo || x.engine.supercharged ? `<dt>Forced induction</dt><dd>${x.engine.turbo ? 'Turbocharged' : 'Supercharged'}</dd>` : ''}
        ${x.engine.evMotor ? `<dt>${x.kind === 'ev' ? 'Motor' : 'Electric system'}</dt><dd>${esc(x.engine.evMotor)}</dd>` : ''}
        <dt>Transmission</dt><dd>${/CVT/.test(transShort(x.transmission)) ? tip('cvt', 'CVT') : esc(transShort(x.transmission))}</dd>
        <dt>Drivetrain</dt><dd>${tip(driveShort(x.drive), driveShort(x.drive))}</dd><dt>Fuel</dt><dd>${esc(x.fuelType || KIND_NAME[x.kind])}</dd>
        ${x.kind === 'ev' ? `<dt>${tip('range', 'EPA range')}</dt><dd>${fmtRange(x.rangeMi, P.units)}</dd><dt>${tip('kwh', 'Efficiency')}</dt><dd>${fmtKwh(x.kwhPer100, P.units)}</dd>${x.charge240h ? `<dt>${tip('l2', 'Level 2 charge')}</dt><dd>${x.charge240h} h</dd>` : ''}` : `<dt>${tip('mpg', 'Combined')}</dt><dd>${fmtMpg(x.mpg.comb, P.units)}</dd>`}
        ${x.startStop != null ? `<dt>Auto start-stop</dt><dd>${x.startStop ? 'Yes' : 'No'}</dd>` : ''}</dl></div>`
            )
            .join('')}</div>
        <div class="notice" style="margin-top:16px"><div><b>Horsepower and 0–60 times</b><span class="sm">Government data doesn’t publish horsepower by model, and AutoLens doesn’t guess. <a href="#recalls" data-go-vin>Decode a VIN</a> to see the engine rating recorded for that exact car, when the maker reported it.</span></div></div>
        ${src(['epa'], v.efficiency.fetched)}`
  );

  /* ---------- specs ---------- */
  const u = P.units;
  const specRows: [string, (x: Config) => string, string?][] = [
    ['Fuel type', (x) => esc(x.fuelType || KIND_NAME[x.kind])],
    ['City', (x) => (x.kind === 'ev' ? '—' : fmtMpg(x.mpg.city, u)), 'mpg'],
    ['Highway', (x) => (x.kind === 'ev' ? '—' : fmtMpg(x.mpg.hwy, u)), 'mpg'],
    ['Combined', (x) => (x.kind === 'ev' ? (x.mpge ? `${x.mpge} MPGe` : '—') : fmtMpg(x.mpg.comb, u)), 'mpg'],
    ['EPA range', (x) => fmtRange(x.rangeMi, u), 'range'],
    ['Electricity use', (x) => fmtKwh(x.kwhPer100, u), 'kwh'],
    ['Level 2 charge time', (x) => (x.charge240h ? `${x.charge240h} h` : '—'), 'l2'],
    ['Drivetrain', (x) => esc(driveShort(x.drive))],
    ['Transmission', (x) => esc(transShort(x.transmission))],
    ['EPA size class', (x) => esc(x.vclass || '—'), 'vclass'],
    ['Passenger volume', (x) => fmtVol(x.passengerCuFt, u)],
    ['Luggage volume', (x) => fmtVol(x.luggageCuFt, u)],
    ['Tailpipe CO₂', (x) => (x.co2gpm != null && x.co2gpm >= 0 ? `${Math.round(u === 'met' ? x.co2gpm / 1.609 : x.co2gpm)} g/${u === 'met' ? 'km' : 'mi'}` : '—')],
    ['EPA fuel economy score', (x) => (x.feScore ? `${x.feScore} / 10` : '—')],
  ];
  const usedRows = specRows.filter(([, f]) => configs.some((x) => f(x) !== '—'));
  const specs = sec(
    'specs',
    'Specs',
    configs.length > 1 ? `Every ${tip('config', 'configuration')} side by side. The selected one is highlighted.` : 'Official figures from the EPA.',
    !configs.length
      ? v.efficiency.status === 'unavailable'
        ? unavailable('Spec data', 'The EPA’s fueleconomy.gov', 'https://www.fueleconomy.gov')
        : '<p class="mute">No EPA spec listings for this model year.</p>'
      : `<div class="tools"><div class="seg" role="group" aria-label="Units"><button type="button" data-unit="imp" aria-pressed="${u === 'imp'}">U.S.</button><button type="button" data-unit="met" aria-pressed="${u === 'met'}">Metric</button></div>
      <button class="btn" type="button" id="copySpecs">${ic('copy')} Copy specs</button></div>
      <div class="card" style="padding:8px 0"><div class="scroll"><table class="dtable" style="margin:0;min-width:${Math.min(220 + configs.length * 150, 1400)}px"><thead><tr><th scope="col" style="padding-left:16px">Spec</th>${configs
        .map((x) => `<th scope="col">${esc(x.label.replace(' · ', ' — '))}</th>`)
        .join('')}</tr></thead><tbody>${usedRows
        .map(([l, f, g]) => `<tr><th scope="row" style="text-align:left;padding-left:16px;font-weight:500">${g ? tip(g, l) : l}</th>${configs.map((x, i) => `<td style="${i === ci ? 'background:var(--accSoft);font-weight:700' : ''}">${f(x)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div></div>
      <p class="cap mute" style="margin-top:10px">Dimensions, weights, towing and seating aren’t in free government data by model. They’ll arrive with a licensed spec source; for one specific car, a <a href="/vin/" data-vin-link>VIN decode</a> shows doors, seats and GVWR.</p>
      ${src(['epa'], v.efficiency.fetched)}`
  );

  /* ---------- pricing ---------- */
  const pricing = sec(
    'pricing',
    'Pricing',
    'Sticker prices, market values and price history need a licensed pricing source. AutoLens shows nothing rather than a made-up number.',
    `<div class="cols"><div class="card"><h3>Prices and values</h3><div style="display:grid;gap:10px;margin-top:10px">
    ${comingSoon('MSRP by trim — coming soon', 'Manufacturer prices aren’t in government data.')}
    ${comingSoon('Market value and “Is this a good price?” — coming soon', 'These need recent sale and listing prices from a licensed provider.')}
    ${comingSoon('Price history and future value — coming soon', 'Depreciation forecasts will be added with the same pricing source.')}</div></div>
    <div class="card"><h3>Monthly payment calculator</h3><p class="sm mute">Enter a price you’ve been quoted. Nothing is stored or sent anywhere.</p>
    <form class="form2" id="payf" style="margin-top:12px">
      <label class="f">Price ($)<input type="number" inputmode="numeric" id="pPrice" min="0" placeholder="e.g. 32000" value="${P.price ?? ''}"></label>
      <label class="f">Down payment (%)<input type="number" inputmode="decimal" id="pDown" min="0" max="100" value="${P.down}"></label>
      <label class="f">${tip('apr', 'APR (%)')}<input type="number" inputmode="decimal" step="0.1" min="0" id="pApr" value="${P.apr}"></label>
      <label class="f">Loan term<select id="pTerm">${[36, 48, 60, 72, 84].map((m) => `<option value="${m}" ${P.term === m ? 'selected' : ''}>${m} months</option>`).join('')}</select></label></form>
    <div class="notice" style="margin-top:14px"><div><span class="sm mute">Monthly payment</span><span class="big-out" id="pmtOut" style="display:block">—</span><span class="cap mute" id="pmtSub">Enter a price to calculate.</span></div></div>
    <p class="src">Standard loan math — <a href="/methodology#payment">how it’s calculated</a>. Excludes tax, title and fees.</p></div></div>`
  );

  /* ---------- ownership costs ---------- */
  const costs = sec(
    'costs',
    'Ownership costs',
    'Fuel or charging is the one running cost we can calculate from official data today. Change any number and the totals update.',
    !configs.length
      ? '<p class="mute">Fuel costs need EPA fuel-economy data, which isn’t available for this model year.</p>'
      : `<div class="cols"><div class="card"><p class="sm mute">Fuel ${c?.kind === 'ev' ? 'and charging ' : ''}cost for the selected configuration</p><div class="big-out" id="fcTot">—</div><p class="sm" id="fcSub"></p>
      <h3 style="margin-top:18px;font-size:16px">All configurations</h3><div id="fcBars" style="margin-top:8px"></div><p class="src"><a href="/methodology#fuel">How this is calculated</a></p></div>
      <div class="card"><h3>Your assumptions</h3><form class="form2" id="fcf" style="margin-top:12px">
        <label class="f">Miles per year<input type="number" inputmode="numeric" id="fMiles" min="0" value="${P.miles}"></label>
        <label class="f">Years<select id="fYears">${[1, 3, 5, 7, 10].map((n) => `<option ${P.years === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="f">Gas price ($/gal)<input type="number" inputmode="decimal" step="0.05" min="0" id="fGas" value="${P.gas}"></label>
        <label class="f">Electricity ($/kWh)<input type="number" inputmode="decimal" step="0.01" min="0" id="fElec" value="${P.elec}"></label></form>
      <div style="margin-top:14px;display:grid;gap:8px">${comingSoon('Depreciation, insurance, maintenance and repairs — coming soon', 'These need licensed data. A full 5-year cost to own will be added when they’re available.')}</div></div></div>`
  );

  /* ---------- recalls ---------- */
  const recallsHtml = sec(
    'recalls',
    'Recalls & complaints',
    `Official safety recalls for the ${esc(name)}. A recall repair is always free at a dealer.`,
    v.recalls.status === 'unavailable'
      ? unavailable('Recall data', 'NHTSA’s recalls service', 'https://www.nhtsa.gov/recalls')
      : `<div class="cols"><div class="card"><h3>${recalls.length ? `${recalls.length} recall${recalls.length === 1 ? '' : 's'}` : 'No recalls'} for the ${v.year} model year</h3>
      ${recalls.length ? '' : '<p class="sm mute" style="margin-top:6px">NHTSA has no recall campaigns on file for this make, model and year.</p>'}
      ${recalls
        .map(
          (r) => `<article class="rec"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><strong>${esc(r.component || 'Recall')}</strong>${r.date ? `<time class="sm mute num" datetime="${r.date.toISOString().slice(0, 10)}">${fmtDate(r.date)}</time>` : ''}</div>
          ${r.parkIt || r.parkOutside || r.overTheAir ? `<div class="flags">${r.parkIt ? '<span class="badge" style="background:var(--r1);color:#fff">Do not drive</span>' : ''}${r.parkOutside ? '<span class="badge" style="background:var(--r2);color:#fff">Park outside</span>' : ''}${r.overTheAir ? '<span class="badge">Over-the-air fix</span>' : ''}</div>` : ''}
          <p class="sm">${esc(r.summary)}</p>${r.consequence ? `<p class="sm"><span class="mute">Risk:</span> ${esc(r.consequence)}</p>` : ''}${r.remedy ? `<p class="sm"><span class="mute">Remedy:</span> ${esc(r.remedy)}</p>` : ''}
          ${r.campaign ? `<a class="sm" href="https://www.nhtsa.gov/recalls?nhtsaId=${encodeURIComponent(r.campaign)}" target="_blank" rel="noopener">NHTSA campaign ${esc(r.campaign)} →</a>` : ''}</article>`
        )
        .join('')}${src(['recalls'], v.recalls.fetched)}</div>
      <div style="display:grid;gap:16px;align-content:start"><div class="card"><h3>Check a specific car</h3><p class="sm mute">Recalls apply to some cars, not all. Enter a VIN to decode it, then check its open recalls on NHTSA’s official lookup.</p>
      <form id="rvinf" style="display:flex;gap:8px;margin-top:12px"><label class="sr" for="rvin">VIN</label><input type="text" id="rvin" maxlength="17" autocapitalize="characters" spellcheck="false" placeholder="17-character VIN"><button class="btn pri" type="submit">Check</button></form><p id="rvinOut" aria-live="polite" class="sm" style="margin-top:8px"></p></div>
      <div class="card"><h3>${tip('complaints', 'Complaints & investigations')}</h3>${
        sv
          ? `<dl class="kv"><dt>Owner complaints</dt><dd>${sv.complaints != null ? num(sv.complaints) : '—'}</dd><dt>Defect investigations</dt><dd>${sv.investigations != null ? num(sv.investigations) : '—'}</dd></dl><p class="cap mute" style="margin-top:8px">Counts reported by NHTSA for the tested version.</p>${src(['complaints'])}`
          : '<p class="sm mute" style="margin-top:6px">Counts come with NHTSA’s rating record, which isn’t available for this model year.</p>'
      }</div>
      <div class="card"><h3>Reliability</h3><p class="sm mute" style="margin-top:6px">Reliability scores come from licensed owner surveys, so this card stays empty until AutoLens has one — no guesses.</p></div></div></div>`
  );

  const similar = sec('similar', `More ${v.year} ${esc(v.make)} models`, '', `<div class="row" id="simRow"><span class="sm mute">Loading…</span></div><a class="btn" style="margin-top:12px" href="/browse/${encodeURIComponent(v.make.toLowerCase().replace(/[^a-z0-9]+/g, '-'))}?year=${v.year}">All ${esc(v.make)} models</a>`);
  const foot = `<section class="vs" aria-label="Data sources"><h2 style="font-size:18px">Where this data comes from</h2><p class="sm mute" style="margin:8px 0">Safety ratings, complaints and recalls: NHTSA · Fuel economy, range and powertrains: EPA (fueleconomy.gov) · Makes, models and VIN decoding: NHTSA vPIC. All free public data from U.S. government agencies, refreshed daily (recalls every 6 hours).</p>
  <p class="sm"><strong>Always verify</strong> equipment, history and recall status with the dealer or seller. <a href="/methodology">Read the methodology</a>.</p><button class="btn noprint" type="button" id="printBtn" style="margin-top:12px">Print-friendly view</button></section>`;

  const empty = noData
    ? `<div class="notice" style="margin-top:16px"><span class="ico" style="background:var(--mute)" aria-hidden="true">?</span><div><b>No government data found for the ${esc(name)}</b><span class="sm">Check the model year — try <a href="${refPath({ ...v, year: v.year - 1 })}">${v.year - 1}</a>${v.year < new Date().getFullYear() + 1 ? ` or <a href="${refPath({ ...v, year: v.year + 1 })}">${v.year + 1}</a>` : ''} — or <a href="/search?q=${encodeURIComponent(`${v.year} ${v.make}`)}">see every ${v.year} ${esc(v.make)} model</a>.</span></div></div>`
    : '';

  app.innerHTML =
    head +
    `<nav class="snav" aria-label="Sections"><div class="wrap">${navs.map(([id, l]) => `<button type="button" data-go="${id}">${l}</button>`).join('')}</div></nav><div class="wrap">${empty}${ov}${safety}${perf}${specs}${pricing}${costs}${recallsHtml}${similar}${foot}</div>`;

  bindDetail(v, configs, ci, P);
};

const bindDetail = (v: Vehicle, configs: Config[], ci: number, P: Prefs) => {
  const setQ = (k: string, val: string) => {
    const q = new URLSearchParams(location.search);
    q.set(k, val);
    navigate(`${location.pathname}?${q}`, true);
  };
  $<HTMLSelectElement>('#cfgSel')?.addEventListener('change', (e) => setQ('config', (e.target as HTMLSelectElement).value));
  $<HTMLSelectElement>('#varSel')?.addEventListener('change', (e) => setQ('variant', (e.target as HTMLSelectElement).value));
  $<HTMLSelectElement>('#yearSel')!.addEventListener('change', (e) => navigate(refPath({ ...v, year: +(e.target as HTMLSelectElement).value })));
  bindActions(v);
  $('[data-act=share]')?.addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: `${refName(v)} · AutoLens`, url: location.href });
        return;
      } catch {
        /* cancelled → fall back to copy */
      }
    }
    void copy(location.href, 'Link copied');
  });
  $('#printBtn')?.addEventListener('click', () => {
    $$<HTMLDetailsElement>('details').forEach((d) => (d.open = true));
    print();
  });
  $$('[data-unit]').forEach((b) =>
    b.addEventListener('click', () => {
      savePrefs({ ...prefs(), units: b.dataset.unit as Units });
      draw(v, new URLSearchParams(location.search));
      document.getElementById('specs')?.scrollIntoView();
    })
  );
  $('#copySpecs')?.addEventListener('click', () => {
    const rows = $$<HTMLTableRowElement>('#specs table tr').map((tr) => [...tr.children].map((td) => (td as HTMLElement).innerText.trim()).join('\t'));
    void copy(`${refName(v)}\n${rows.join('\n')}`, 'Specs copied');
  });
  $$<HTMLAnchorElement>('[data-vin-link], [data-go-vin]').forEach((a) =>
    a.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('recalls')?.scrollIntoView();
      setTimeout(() => $('#rvin')?.focus(), 300);
    })
  );

  /* section nav */
  const nb = $$<HTMLButtonElement>('.snav button');
  nb.forEach((b) => b.addEventListener('click', () => document.getElementById(b.dataset.go!)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })));
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && nb.forEach((b) => b.classList.toggle('on', b.dataset.go === e.target.id))), { rootMargin: '-140px 0px -60% 0px' });
  nb.forEach((b) => {
    const el = document.getElementById(b.dataset.go!);
    if (el) io.observe(el);
  });

  /* payment calculator */
  const pay = () => {
    const price = +$<HTMLInputElement>('#pPrice')!.value || 0;
    const down = clamp(+$<HTMLInputElement>('#pDown')!.value || 0, 0, 100);
    const apr = Math.max(+$<HTMLInputElement>('#pApr')!.value || 0, 0);
    const term = +$<HTMLSelectElement>('#pTerm')!.value;
    savePrefs({ ...prefs(), down, apr, term });
    if (!price) {
      $('#pmtOut')!.textContent = '—';
      $('#pmtSub')!.textContent = 'Enter a price to calculate.';
      return;
    }
    const loan = price * (1 - down / 100),
      m = pmt(loan, apr, term);
    $('#pmtOut')!.textContent = `${money(m)}/mo`;
    $('#pmtSub')!.textContent = `${money(loan)} financed over ${term} months at ${apr}% APR · ${money(m * term - loan)} total interest`;
  };
  $('#payf')?.addEventListener('input', pay);
  if ($('#payf')) pay();

  /* fuel cost calculator */
  const fc = () => {
    if (!$('#fcf')) return;
    const a = {
      milesPerYear: Math.max(+$<HTMLInputElement>('#fMiles')!.value || 0, 0),
      years: +$<HTMLSelectElement>('#fYears')!.value,
      fuelPrice: Math.max(+$<HTMLInputElement>('#fGas')!.value || 0, 0),
      elecPrice: Math.max(+$<HTMLInputElement>('#fElec')!.value || 0, 0),
    };
    savePrefs({ ...prefs(), miles: a.milesPerYear, years: a.years, gas: a.fuelPrice, elec: a.elecPrice });
    const costOf = (x: Config) => fuelCost({ kind: x.kind === 'ev' ? 'ev' : 'gas', mpg: x.mpg.comb, kwhPer100: x.kwhPer100 }, a);
    const sel = configs[ci]!;
    const mine = costOf(sel);
    $('#fcTot')!.textContent = mine == null ? '—' : money(mine);
    $('#fcSub')!.innerHTML =
      mine == null
        ? 'Not enough EPA data to calculate.'
        : `${money(mine / Math.max(a.years * 12, 1))} a month over ${a.years} year${a.years > 1 ? 's' : ''} at ${num(a.milesPerYear)} miles a year.${sel.kind === 'phev' ? ' Plug-in hybrid shown at gasoline-only MPG; charging at home lowers this.' : ''}`;
    const rows = configs.map((x) => ({ x, v: costOf(x) })).filter((r) => r.v != null) as { x: Config; v: number }[];
    const max = Math.max(...rows.map((r) => r.v), 1);
    $('#fcBars')!.innerHTML = rows
      .sort((p, q) => p.v - q.v)
      .map(
        (r) =>
          `<div class="hb"><span class="sm" style="${r.x.id === sel.id ? 'font-weight:700' : ''}" title="${esc(r.x.label)}">${esc(r.x.label.split(' · ')[0]!)} <span class="mute">${esc(effText(r.x))}</span></span><div class="tr" aria-hidden="true"><i style="width:${(r.v / max) * 100}%;${r.x.id === sel.id ? '' : 'opacity:.45'}"></i></div><strong class="num sm">${money(r.v)}</strong></div>`
      )
      .join('');
  };
  $('#fcf')?.addEventListener('input', fc);
  fc();

  /* VIN check */
  $('#rvinf')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = $<HTMLInputElement>('#rvin')!.value.trim();
    if (val) navigate(`/vin/${encodeURIComponent(val.toUpperCase().replace(/\s/g, ''))}`);
  });

  /* more models from this make */
  vpicModels(v.make, v.year)
    .then((ms) => {
      const row = $('#simRow');
      if (!row) return;
      const others = ms.filter((m) => m.model !== v.model).slice(0, 24);
      row.innerHTML = others.length
        ? others.map((m) => `<a class="chip" href="${refPath({ year: v.year, make: v.make, model: m.model })}">${esc(m.model)}</a>`).join('')
        : '<span class="sm mute">No other models found.</span>';
    })
    .catch(() => {
      const row = $('#simRow');
      if (row) row.innerHTML = '<span class="sm mute">Model list temporarily unavailable.</span>';
    });
  void P;
};
