export const $ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => root.querySelector<T>(s as never) as T | null;
export const $$ = <T extends Element = HTMLElement>(s: string, root: ParentNode = document) => [...root.querySelectorAll<T>(s as never)] as T[];

export const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
export const num = (n: number, d = 0) => n.toLocaleString('en-US', { maximumFractionDigits: d });
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Title-case names that arrive in upper case from NHTSA ("TOYOTA" -> "Toyota", keeps "BMW"). */
const KEEP_UPPER = new Set(['BMW', 'GMC', 'RAM', 'MINI', 'FIAT', 'KIA', 'AMG', 'GT', 'RS', 'SRT', 'EV', 'AWD', 'FWD', 'RWD', '4WD', '2WD', 'XL', 'XLT', 'LX', 'EX', 'SE', 'LE', 'XLE', 'SEL', 'HEV', 'PHEV', 'CX', 'MX', 'HR', 'CR', 'RDX', 'MDX', 'TLX', 'ILX', 'NSX', 'GLA', 'GLB', 'GLC', 'GLE', 'GLS', 'EQS', 'EQE', 'II', 'III', 'IV']);
export const titleCase = (s: string) =>
  s
    .split(/(\s+|-|\/)/)
    .map((w) => {
      if (!/[a-z]/i.test(w)) return w;
      if (KEEP_UPPER.has(w.toUpperCase()) && w === w.toUpperCase()) return w.toUpperCase();
      if (/\d/.test(w) || (w !== w.toUpperCase() && w !== w.toLowerCase())) return w; // RAV4, iX, eGolf
      return w[0]!.toUpperCase() + w.slice(1).toLowerCase();
    })
    .join('');

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Levenshtein distance, for typo tolerance. */
export const lev = (a: string, b: string) => {
  const m = a.length,
    n = b.length;
  if (!m) return n;
  if (!n) return m;
  let p = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    for (let j = 1; j <= n; j++) c[j] = Math.min(p[j]! + 1, c[j - 1]! + 1, p[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[n]!;
};

export const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem('al-' + k);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem('al-' + k, JSON.stringify(v));
    } catch {
      /* storage unavailable (private mode) — features degrade quietly */
    }
  },
};

export const toast = (m: string) => {
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = m;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
};
export const copy = async (txt: string, msg = 'Copied') => {
  try {
    await navigator.clipboard.writeText(txt);
    toast(msg);
  } catch {
    toast('Copy blocked here — select and copy manually');
  }
};

export const fmtDate = (d: Date | null) =>
  d && !isNaN(+d) ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
