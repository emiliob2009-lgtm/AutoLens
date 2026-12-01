import { MAKES, POPULAR_MODELS } from './catalog';
import { norm } from './match';
import { lev } from './util';
import { looksLikeVin, cleanVin } from './vin';

export interface ParsedQuery {
  raw: string;
  vin: string | null;
  year: number | null;
  make: string | null;
  /** The user's words that are left after the year and make are taken out. */
  modelText: string;
  /** A model picked from the built-in index (e.g. "civic" → Honda Civic) when no make was typed. */
  guessedModel: string | null;
  corrections: { typed: string; meant: string }[];
}

const tolerance = (len: number) => (len >= 7 ? 2 : len >= 4 ? 1 : 0);
const close = (typed: string, target: string) => {
  if (typed === target) return true;
  const t = tolerance(Math.min(typed.length, target.length));
  return t > 0 && Math.abs(typed.length - target.length) <= t && lev(typed, target) <= t;
};

/** Find a make in the query. Tries 2-word then 1-word spans, aliases, then typos. */
const findMake = (tokens: string[]) => {
  const names = MAKES.flatMap((m) => [m.name, ...(m.alias ?? [])].map((n) => ({ key: norm(n), make: m.name, alias: n !== m.name })));
  for (const span of [2, 1]) {
    for (let i = 0; i + span <= tokens.length; i++) {
      const typed = tokens.slice(i, i + span).join('');
      const exact = names.find((n) => n.key === typed);
      if (exact) return { make: exact.make, at: i, span, typo: null as string | null };
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    const typed = tokens[i]!;
    if (typed.length < 4) continue;
    const hit = names.find((n) => !n.alias && close(typed, n.key));
    if (hit) return { make: hit.make, at: i, span: 1, typo: typed };
  }
  return null;
};

export const parseQuery = (raw: string): ParsedQuery => {
  const q = raw.trim();
  const out: ParsedQuery = { raw: q, vin: null, year: null, make: null, modelText: '', guessedModel: null, corrections: [] };
  if (!q) return out;
  if (looksLikeVin(q) && cleanVin(q).length >= 17) {
    out.vin = cleanVin(q);
    return out;
  }
  let tokens = q.toLowerCase().split(/[^a-z0-9.]+/).filter(Boolean);
  const yi = tokens.findIndex((t) => /^(19[89]\d|20\d\d)$/.test(t));
  if (yi >= 0) {
    out.year = +tokens[yi]!;
    tokens.splice(yi, 1);
  } else {
    const short = tokens.findIndex((t) => /^'?\d\d$/.test(t) && +t.replace("'", '') <= 40);
    if (short >= 0 && tokens.length > 1) {
      out.year = 2000 + +tokens[short]!.replace("'", '');
      tokens.splice(short, 1);
    }
  }
  const mk = findMake(tokens);
  if (mk) {
    out.make = mk.make;
    if (mk.typo) out.corrections.push({ typed: mk.typo, meant: mk.make });
    tokens = [...tokens.slice(0, mk.at), ...tokens.slice(mk.at + mk.span)];
  }
  out.modelText = tokens.join(' ');
  if (out.modelText) {
    const g = guessModel(out.modelText, out.make);
    if (g) {
      out.guessedModel = g.model;
      if (!out.make) out.make = g.make;
      if (g.typo) out.corrections.push({ typed: out.modelText, meant: g.model });
    }
  }
  return out;
};

/** Match free text to a model from the built-in index, tolerating typos ("rav 4", "camery"). */
export const guessModel = (text: string, make: string | null) => {
  const t = norm(text);
  if (!t) return null;
  const pool = POPULAR_MODELS.filter(([m]) => !make || m === make);
  const exact = pool.find(([, m]) => norm(m) === t);
  if (exact) return { make: exact[0], model: exact[1], typo: false };
  const tol = tolerance(t.length);
  let best: { make: string; model: string; d: number } | null = null;
  for (const [mk, m] of pool) {
    const d = lev(t, norm(m));
    if (d <= tol && (!best || d < best.d)) best = { make: mk, model: m, d };
  }
  return best ? { make: best.make, model: best.model, typo: true } : null;
};

/** Rank model names from vPIC against what the user typed. */
export const rankModels = (models: string[], text: string) => {
  const t = norm(text);
  if (!t) return models.slice().sort((a, b) => a.localeCompare(b));
  const scored = models
    .map((m) => {
      const n = norm(m);
      let s = 99;
      if (n === t) s = 0;
      else if (n.startsWith(t)) s = 1 + (n.length - t.length) / 100;
      else if (n.includes(t)) s = 2;
      else {
        const d = lev(t, n.slice(0, Math.max(t.length, 3)));
        if (d <= tolerance(t.length)) s = 3 + d;
      }
      return { m, s };
    })
    .filter((x) => x.s < 99)
    .sort((a, b) => a.s - b.s || a.m.localeCompare(b.m));
  return scored.map((x) => x.m);
};
