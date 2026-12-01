import { compareList, compareParam, onStateChange, savedList, toggleSaved } from '../lib/state';
import { $, $$, esc } from '../lib/util';
import { refName } from '../lib/vehicle';
import { card, hydrateCards } from './components';

let bound = false;
export const garagePage = () => {
  const draw = () => {
    if (location.pathname !== '/garage') return;
    const saved = savedList(),
      cmp = compareList();
    $('#app')!.innerHTML = `<div class="wrap" style="padding:28px 0 40px;display:grid;gap:20px"><div><h1>Your garage</h1>
    <p class="mute" style="margin-top:6px">Saved cars live in this browser only — no account needed, and nothing is sent to us.</p></div>
    ${cmp.length >= 2 ? `<div class="notice"><div><b>Comparison in progress</b><span class="sm">${cmp.map((r) => esc(refName(r))).join(' · ')}</span></div><a class="btn" href="/compare?cars=${compareParam(cmp)}" style="margin-left:auto">Open →</a></div>` : ''}
    ${
      saved.length
        ? `<div class="grid">${saved.map((r) => card(r, `<button class="btn ghost sm rm" type="button" data-unsave="${esc(`${r.year}|${r.make}|${r.model}`)}">Remove from garage</button>`)).join('')}</div>`
        : `<div class="empty card"><h2>No saved cars yet</h2><p class="mute">Tap Save on any vehicle page to keep it here.</p><a class="btn pri" href="/">Find a car</a></div>`
    }</div>`;
    hydrateCards();
    $$('[data-unsave]').forEach((b) =>
      b.addEventListener('click', () => {
        const [y, make, model] = b.dataset.unsave!.split('|');
        toggleSaved({ year: +y!, make: make!, model: model! });
      })
    );
  };
  if (!bound) {
    onStateChange(draw);
    bound = true;
  }
  draw();
};
