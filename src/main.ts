import './styles.css';
import { GLOSSARY, ic } from './lib/ui';
import { $, $$, store } from './lib/util';
import { route, setAfterRender, setNotFound, startRouter } from './lib/router';
import { compareList, compareParam, onStateChange, savedList, setCompare } from './lib/state';
import { home } from './pages/home';
import { searchPage } from './pages/search';
import { vehiclePage } from './pages/vehicle';
import { vinPage } from './pages/vin';
import { comparePage } from './pages/compare';
import { browsePage, browseMakePage } from './pages/browse';
import { garagePage } from './pages/garage';
import { staticPage, notFoundPage } from './pages/static';

/* ---------- theme ---------- */
const isDark = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
};
const applyTheme = () => {
  const t = store.get<string | null>('theme', null);
  if (t) document.documentElement.dataset.theme = t;
  else delete document.documentElement.dataset.theme;
  const dark = isDark();
  const b = $('#themeBtn')!;
  b.innerHTML = ic(dark ? 'sun' : 'moon');
  b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
};
$('#themeBtn')!.addEventListener('click', () => {
  store.set('theme', isDark() ? 'light' : 'dark');
  applyTheme();
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
applyTheme();

/* ---------- glossary tooltips (tap or click; Escape closes) ---------- */
const tipEl = $('#tip')!;
let tipFor: HTMLElement | null = null;
const hideTip = () => {
  tipEl.hidden = true;
  tipFor?.removeAttribute('aria-describedby');
  tipFor = null;
};
document.addEventListener('click', (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('.ti');
  if (!b) return hideTip();
  e.preventDefault();
  if (tipFor === b) return hideTip();
  hideTip();
  tipEl.textContent = GLOSSARY[b.dataset.tip!] ?? '';
  tipEl.hidden = false;
  const r = b.getBoundingClientRect();
  const w = Math.min(280, innerWidth - 24);
  tipEl.style.maxWidth = w + 'px';
  tipEl.style.left = Math.max(12, Math.min(r.left + scrollX - w / 2, innerWidth - w - 12)) + 'px';
  tipEl.style.top = r.bottom + scrollY + 8 + 'px';
  b.setAttribute('aria-describedby', 'tip');
  tipFor = b;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && tipFor) {
    const b = tipFor;
    hideTip();
    b.focus();
  }
});

/* ---------- header counts + compare tray ---------- */
const chrome = () => {
  const n = compareList().length,
    s = savedList().length;
  $('#navCmp')!.innerHTML = `Compare${n ? ` <span class="cnt">${n}</span>` : ''}`;
  $('#navGar')!.innerHTML = `Garage${s ? ` <span class="cnt">${s}</span>` : ''}`;
  const onCompare = location.pathname.startsWith('/compare');
  $('#tray')!.innerHTML =
    n && !onCompare
      ? `<div class="tray" role="region" aria-label="Compare tray"><span class="sm">${n} of 4 selected</span><button class="btn ghost" type="button" id="clearCmp">Clear</button><a class="btn" href="/compare?cars=${compareParam(compareList())}">Compare →</a></div>`
      : '';
  $('#clearCmp')?.addEventListener('click', () => setCompare([]));
  $$('.nav a').forEach((a) => a.toggleAttribute('aria-current', location.pathname.startsWith(a.getAttribute('href')!)));
  $$('.nav a[aria-current]').forEach((a) => a.setAttribute('aria-current', 'page'));
};
onStateChange(chrome);

/* ---------- routes ---------- */
route(/^\/$/, home);
route(/^\/search$/, searchPage);
route(/^\/car\/([^/]+)\/([^/]+)\/(\d{4})$/, vehiclePage);
route(/^\/vin\/([^/]+)$/, vinPage);
route(/^\/compare$/, comparePage);
route(/^\/browse$/, browsePage);
route(/^\/browse\/([^/]+)$/, browseMakePage);
route(/^\/garage$/, garagePage);
route(/^\/(methodology|about|privacy|terms)$/, staticPage);
setNotFound(notFoundPage);
setAfterRender(() => {
  chrome();
  const h1 = $('#app h1');
  if (h1) document.title = `${h1.textContent?.trim()} · AutoLens`;
  if (location.pathname === '/') document.title = 'AutoLens — type a car, get the full picture';
});
startRouter();
