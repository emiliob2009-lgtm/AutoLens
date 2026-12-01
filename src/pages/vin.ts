import { decodeVin, recallsFor, type VinDecode } from '../lib/api';
import { currentSeq, type Ctx } from '../lib/router';
import { bindSearch, searchBox } from '../lib/searchbox';
import { src, tip } from '../lib/ui';
import { $, esc, fmtDate, num } from '../lib/util';
import { refName, refPath } from '../lib/vehicle';
import { validateVin } from '../lib/vin';

const where = `<p class="sm mute">Find the VIN on the driver-side dashboard (look through the windshield), the driver’s door-jamb sticker, or the registration and insurance cards.</p>`;

export const vinPage = async ({ params, query }: Ctx) => {
  const raw = params[0] ?? '';
  const app = $('#app')!;
  const r = validateVin(raw);
  const force = query.get('force') === '1';
  if (!r.ok && !(r.checkDigitOnly && force)) {
    app.innerHTML = `<div class="wrap" style="padding:32px 0;display:grid;gap:16px;max-width:760px"><h1>Check that ${tip('vin', 'VIN')}</h1>
    <div class="notice" role="alert"><span class="ico" style="background:var(--r1)" aria-hidden="true">!</span><div><b class="num" style="word-break:break-all">${esc(r.vin || raw)}</b><span>${esc(r.msg)}</span>${
      r.checkDigitOnly ? `<span class="sm" style="display:block;margin-top:6px">Some cars built outside North America don’t use a check digit. <a href="/vin/${esc(r.vin)}?force=1">Decode it anyway</a>.</span>` : ''
    }</div></div>${searchBox(r.vin || raw)}${where}</div>`;
    bindSearch();
    return;
  }
  const vin = r.vin;
  app.innerHTML = `<div class="wrap" style="padding:24px 0;display:grid;gap:16px" aria-busy="true"><div class="skel" style="height:200px"></div><div class="skel" style="height:160px"></div></div>`;
  const seq = currentSeq();
  let d: VinDecode | null = null;
  try {
    d = await decodeVin(vin);
  } catch {
    /* handled below */
  }
  if (seq !== currentSeq()) return;
  if (!d) {
    app.innerHTML = `<div class="wrap" style="padding:32px 0;display:grid;gap:16px;max-width:760px"><h1>VIN ${esc(vin)}</h1><div class="notice"><span class="ico" style="background:var(--r3)" aria-hidden="true">!</span><div><b>VIN decoding is temporarily unavailable</b><span class="sm">NHTSA’s vPIC service didn’t respond. Try again in a minute.</span></div></div>${searchBox(vin)}</div>`;
    bindSearch();
    return;
  }
  const decoded = !!(d.make && d.model && d.year);
  const field = (k: string, v: string | number | null | undefined) => `<div><span>${k}</span><b>${v == null || v === '' ? '—' : esc(v)}</b></div>`;
  const ref = decoded ? { year: d.year!, make: d.make, model: d.model } : null;
  const partial = d.errorCode && !/^0\b/.test(d.errorCode) && decoded;
  app.innerHTML = `<div class="wrap" style="padding:24px 0 8px;display:grid;gap:16px">
  <div class="card"><p class="sm mute">VIN report</p><h1 class="num" style="font-size:clamp(20px,3.6vw,28px);word-break:break-all">${esc(vin)}</h1>
  ${decoded ? `<p style="font-size:20px;font-weight:700;margin-top:6px">${esc(refName(ref!))}${d.trim ? ` ${esc(d.trim)}` : ''}</p>` : `<div class="notice" style="margin-top:10px"><div><b>NHTSA couldn’t fully decode this VIN</b><span class="sm">${esc(d.errorText || 'The manufacturer may not have reported this VIN pattern yet.')}</span></div></div>`}
  ${partial ? `<p class="cap mute" style="margin-top:6px">NHTSA note: ${esc(d.errorText.split(';')[0] ?? '')}</p>` : ''}
  <div class="decode">${field('Model year', d.year)}${field('Make', d.make)}${field('Model', d.model)}${field('Trim', d.trim || d.series)}
  ${field('Body', d.body)}${field('Engine', d.engine)}${field('Horsepower', d.hp ? `${num(d.hp)} hp` : null)}${field('Fuel', d.fuel)}
  ${field('Drivetrain', d.drive)}${field('Transmission', d.transmission)}${field('Doors', d.doors)}${field('Seats', d.seats)}
  ${field('GVWR', d.gvwr)}${field('Built in', d.plant)}${field('Manufacturer', d.manufacturer)}${field('Vehicle type', d.vehicleType)}</div>
  ${src(['vpic'], new Date())}
  ${ref ? `<div class="tools" style="margin:14px 0 0"><a class="btn pri" href="${refPath(ref)}">Full ${esc(refName(ref))} report →</a></div>` : ''}</div>
  <div class="card"><h2 style="font-size:20px">Open recalls on this car</h2>
  <p class="sm" style="margin-top:6px">NHTSA’s official lookup shows whether any recall is still unrepaired on this exact VIN.</p>
  <a class="btn pri" style="margin-top:12px" href="https://www.nhtsa.gov/recalls?vin=${encodeURIComponent(vin)}" target="_blank" rel="noopener">Check ${esc(vin)} on NHTSA.gov →</a>
  <div id="vinRecalls" style="margin-top:16px">${ref ? '<p class="sm mute">Loading model-year recalls…</p>' : ''}</div></div>
  ${searchBox('', 'Decode another VIN')}</div>`;
  bindSearch();
  if (ref) {
    const box = $('#vinRecalls')!;
    try {
      const list = await recallsFor(ref.year, ref.make, ref.model);
      if (seq !== currentSeq()) return;
      box.innerHTML = `<h3>${list.length ? `${list.length} recall${list.length > 1 ? 's' : ''}` : 'No recalls'} for the ${esc(refName(ref))}</h3><p class="cap mute">Model-year recalls may not all apply to this car — the NHTSA lookup above is definitive.</p>${list
        .slice(0, 10)
        .map((x) => `<article class="rec"><strong>${esc(x.component)}</strong><span class="sm mute">${fmtDate(x.date)} · Campaign ${esc(x.campaign)}</span><p class="sm">${esc(x.summary)}</p></article>`)
        .join('')}${list.length > 10 ? `<a href="${refPath(ref)}#recalls">See all ${list.length} →</a>` : ''}${src(['recalls'], new Date())}`;
    } catch {
      box.innerHTML = '<p class="sm mute">Model-year recall list temporarily unavailable — the NHTSA lookup above still works.</p>';
    }
  }
};
