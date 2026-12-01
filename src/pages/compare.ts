import type { Config } from '../lib/api';
import { vpicModels } from '../lib/api';
import { MAKES, defaultYear, yearOptions } from '../lib/catalog';
import { currentSeq, navigate, type Ctx } from '../lib/router';
import { compareList, compareParam, parseCompareParam, setCompare } from '../lib/state';
import { ic, sil, stars } from '../lib/ui';
import { $, $$, copy, esc, store } from '../lib/util';
import { type Vehicle, type VehicleRef, driveShort, loadVehicle, refKey, refName, refPath } from '../lib/vehicle';

const cache = new Map<string, Promise<Vehicle>>();
const get = (r: VehicleRef) => {
  const k = refKey(r);
  if (!cache.has(k)) cache.set(k, loadVehicle(r));
  return cache.get(k)!;
};

type Row = [label: string, value: (v: Vehicle) => number | string | null, dir: 'hi' | 'lo' | null, fmt?: (x: any) => string];
const bestCfg = (v: Vehicle, f: (c: Config) => number | null) => v.efficiency.data.reduce<number | null>((b, c) => ((f(c) ?? -1) > (b ?? -1) ? f(c) : b), null);
const minCfg = (v: Vehicle, f: (c: Config) => number | null) => v.efficiency.data.reduce<number | null>((b, c) => (f(c) != null && (b == null || f(c)! < b) ? f(c) : b), null);
const topSafety = (v: Vehicle) => v.safety.data[0];
const starFmt = (x: number | null) => (x == null ? 'Not rated' : `${x}★`);

const ROWS: [string, Row[]][] = [
  ['Safety (NHTSA)', [
    ['Overall', (v) => topSafety(v)?.overall ?? null, 'hi', starFmt],
    ['Frontal crash', (v) => topSafety(v)?.frontal ?? null, 'hi', starFmt],
    ['Side crash', (v) => topSafety(v)?.side ?? null, 'hi', starFmt],
    ['Rollover', (v) => topSafety(v)?.rollover ?? null, 'hi', starFmt],
    ['Rollover risk', (v) => topSafety(v)?.rolloverRisk ?? null, 'lo', (x) => (x == null ? '—' : `${(x * 100).toFixed(1)}%`)],
    ['Forward collision warning', (v) => topSafety(v)?.features.fcw ?? '—', null],
  ]],
  ['Efficiency (EPA)', [
    ['Best combined MPG', (v) => bestCfg(v, (c) => (c.kind === 'ev' ? null : c.mpg.comb)), 'hi', (x) => (x == null ? '—' : `${x} mpg`)],
    ['Longest EV range', (v) => bestCfg(v, (c) => c.rangeMi), 'hi', (x) => (x == null ? '—' : `${x} mi`)],
    ['Lowest fuel cost / year', (v) => minCfg(v, (c) => c.fuelCostYear), 'lo', (x) => (x == null ? '—' : `$${x.toLocaleString('en-US')}`)],
    ['Fuel types', (v) => [...new Set(v.efficiency.data.map((c) => c.fuelType))].join(', ') || '—', null],
    ['Drivetrains', (v) => [...new Set(v.efficiency.data.map((c) => driveShort(c.drive)))].join(', ') || '—', null],
    ['Configurations', (v) => v.efficiency.data.length || null, null, (x) => (x == null ? '—' : String(x))],
  ]],
  ['Recalls & complaints', [
    ['Recalls (model year)', (v) => (v.recalls.status === 'unavailable' ? null : v.recalls.data.length), 'lo', (x) => (x == null ? 'Unavailable' : String(x))],
    ['Owner complaints', (v) => topSafety(v)?.complaints ?? null, 'lo', (x) => (x == null ? '—' : x.toLocaleString('en-US'))],
  ]],
];

const picker = (have: VehicleRef[]) => `<form id="addf" class="card" style="display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(min(100%,160px),1fr));align-items:end">
  <label class="f">Year<select id="aYear">${yearOptions().map((y) => `<option ${y === defaultYear() ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
  <label class="f">Make<select id="aMake"><option value="">Choose…</option>${MAKES.map((m) => `<option>${esc(m.name)}</option>`).join('')}</select></label>
  <label class="f">Model<select id="aModel" disabled><option value="">Choose a make first</option></select></label>
  <button class="btn pri" type="submit" ${have.length >= 4 ? 'disabled' : ''}>Add car</button></form>`;

export const comparePage = async ({ query }: Ctx) => {
  let refs = parseCompareParam(query.get('cars'));
  if (!refs.length) refs = compareList();
  else setCompare(refs);
  const app = $('#app')!;
  const shell = (body: string) => `<div class="wrap" style="padding:24px 0 40px;display:grid;gap:16px">${body}</div>`;
  if (refs.length < 2) {
    app.innerHTML = shell(`<h1>Compare cars</h1><div class="empty card"><h2>${refs.length ? 'Add one more car' : 'Pick 2 to 4 cars'}</h2><p class="mute">Tick “Compare” on any car card or vehicle page, or add one here.</p>${
      refs.length ? `<p class="sm">Selected: ${refs.map((r) => esc(refName(r))).join(', ')}</p>` : ''
    }</div>${picker(refs)}`);
    bindPicker(refs);
    return;
  }
  if (!query.get('cars')) return navigate(`/compare?cars=${compareParam(refs)}`, true);
  app.innerHTML = shell(`<h1>Compare ${refs.length} cars</h1><div class="skel" style="height:420px" aria-busy="true"></div>`);
  const seq = currentSeq();
  const vs = await Promise.all(refs.map(get));
  if (seq !== currentSeq()) return;
  const hide = store.get('hideSame', false);
  const body = ROWS.map(
    ([g, rows]) =>
      `<tr class="grp"><th scope="rowgroup" colspan="${vs.length + 1}">${g}</th></tr>` +
      rows
        .map(([label, fn, dir, fmt]) => {
          const vals = vs.map(fn);
          const same = new Set(vals.map(String)).size === 1;
          const nums = vals.filter((x): x is number => typeof x === 'number');
          const best = dir && !same && nums.length > 1 ? (dir === 'hi' ? Math.max(...nums) : Math.min(...nums)) : null;
          return `<tr ${same && hide ? 'hidden' : ''} data-same="${same}"><th scope="row">${label}</th>${vals
            .map((x) => `<td class="${best != null && x === best ? 'win' : ''}">${fmt ? fmt(x) : esc(x ?? '—')}${best != null && x === best ? '<span class="sr"> (best)</span>' : ''}</td>`)
            .join('')}</tr>`;
        })
        .join('')
  ).join('');
  app.innerHTML = shell(`<div class="rhead"><div><h1>Compare ${vs.length} cars</h1><p class="sm mute">Best value in each row is tinted green with a ✓. Each car shows its best-rated and most efficient versions.</p></div>
  <div class="tools" style="margin:0"><label class="cmpx"><input type="checkbox" id="hideSame" ${hide ? 'checked' : ''}> Hide identical rows</label><button class="btn" type="button" id="shareCmp">${ic('share')} Copy link</button></div></div>
  <div class="cwrap"><table class="ctab"><thead><tr><th scope="col"><span class="sr">Attribute</span></th>${vs
    .map(
      (v) => `<th scope="col"><div style="width:100px;color:var(--mute)">${sil(v.body)}</div><a href="${refPath(v)}" style="font-weight:700;color:var(--ink)">${esc(refName(v))}</a>
    <div style="margin-top:4px">${stars(topSafety(v)?.overall ?? null)}</div><button class="btn ghost sm" type="button" data-rm="${esc(refKey(v))}" aria-label="Remove ${esc(refName(v))}">Remove</button></th>`
    )
    .join('')}</tr></thead><tbody>${body}</tbody></table></div>
  <p class="cap mute">Prices, values and ownership costs aren’t compared yet — they need a licensed pricing source. Data: NHTSA and EPA.</p>
  ${vs.length < 4 ? `<h2 style="font-size:18px">Add another car</h2>${picker(vs)}` : ''}`);
  $('#hideSame')!.addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    store.set('hideSame', on);
    $$<HTMLTableRowElement>('tr[data-same=true]').forEach((tr) => (tr.hidden = on));
  });
  $('#shareCmp')!.addEventListener('click', () => void copy(location.href, 'Link copied'));
  $$('[data-rm]').forEach((b) =>
    b.addEventListener('click', () => {
      const left = refs.filter((r) => refKey(r) !== b.dataset.rm);
      setCompare(left);
      navigate(left.length ? `/compare?cars=${compareParam(left)}` : '/compare', true);
    })
  );
  bindPicker(vs);
};

const bindPicker = (have: VehicleRef[]) => {
  const year = $<HTMLSelectElement>('#aYear'),
    make = $<HTMLSelectElement>('#aMake'),
    model = $<HTMLSelectElement>('#aModel');
  if (!year || !make || !model) return;
  const load = async () => {
    model.disabled = true;
    if (!make.value) {
      model.innerHTML = '<option value="">Choose a make first</option>';
      return;
    }
    model.innerHTML = '<option value="">Loading…</option>';
    try {
      const ms = await vpicModels(make.value, +year.value);
      model.innerHTML = `<option value="">Choose…</option>${ms.map((m) => `<option>${esc(m.model)}</option>`).join('')}`;
      model.disabled = false;
    } catch {
      model.innerHTML = '<option value="">Model list unavailable</option>';
    }
  };
  make.addEventListener('change', load);
  year.addEventListener('change', load);
  $('#addf')!.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!make.value || !model.value) return;
    const next = [...have, { year: +year.value, make: make.value, model: model.value }].slice(0, 4);
    setCompare(next);
    navigate(next.length >= 2 ? `/compare?cars=${compareParam(next)}` : '/compare', true);
  });
};
