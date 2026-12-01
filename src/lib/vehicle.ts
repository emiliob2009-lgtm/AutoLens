/**
 * Aggregator: one call per vehicle page. Every source runs in parallel and succeeds or
 * fails on its own, so one slow agency degrades one section, never the whole page.
 */
import {
  type Config, type Recall, type SafetyVariant, SourceError,
  epaModels, epaOptions, epaVehicle, ratingModels, ratingVariants, rating, recallsFor, vpicModels,
} from './api';
import { MAKES } from './catalog';
import { pickModels, norm } from './match';
import type { Body } from './ui';
import { slug, titleCase } from './util';

export type Status = 'ok' | 'empty' | 'unavailable';
export interface Section<T> {
  status: Status;
  data: T;
  fetched: Date;
}
export interface VehicleRef {
  year: number;
  make: string;
  model: string;
}
export interface Vehicle extends VehicleRef {
  body: Body;
  efficiency: Section<Config[]>;
  safety: Section<SafetyVariant[]>;
  recalls: Section<Recall[]>;
}

export const refName = (r: VehicleRef) => `${r.year} ${r.make} ${r.model}`;
export const refPath = (r: VehicleRef) => `/car/${slug(r.make)}/${slug(r.model)}/${r.year}`;
export const refKey = (r: VehicleRef) => `${r.year}|${r.make}|${r.model}`;
export const parseKey = (k: string): VehicleRef | null => {
  const [y, make, model] = k.split('|');
  return y && make && model && +y ? { year: +y, make, model } : null;
};

/** Turn URL slugs back into real names, using vPIC's model list for that make and year. */
export const resolveRef = async (makeSlug: string, modelSlug: string, year: number): Promise<VehicleRef> => {
  const known = MAKES.find((m) => slug(m.name) === makeSlug);
  let make = known?.name ?? titleCase(makeSlug.replace(/-/g, ' '));
  let model = titleCase(modelSlug.replace(/-/g, ' '));
  try {
    const models = await vpicModels(make, year);
    const hit = models.find((m) => slug(m.model) === modelSlug) ?? models.find((m) => norm(m.model) === norm(modelSlug));
    if (hit) {
      model = hit.model;
      if (!known) make = hit.make;
    }
  } catch {
    /* vPIC down: fall back to the slug, other sources match loosely anyway */
  }
  return { year, make, model };
};

const settle = async <T>(p: Promise<T>, isEmpty: (t: T) => boolean, empty: T): Promise<Section<T>> => {
  try {
    const data = await p;
    return { status: isEmpty(data) ? 'empty' : 'ok', data, fetched: new Date() };
  } catch (e) {
    if (!(e instanceof SourceError)) console.error(e);
    return { status: 'unavailable', data: empty, fetched: new Date() };
  }
};

/** EPA: find the EPA model names for this nameplate, then every configuration under them. */
export const loadEfficiency = async (r: VehicleRef): Promise<Config[]> => {
  const models = pickModels(await epaModels(r.year, r.make), (x) => x, r.model).slice(0, 8);
  const opts = (await Promise.all(models.map(async (m) => (await epaOptions(r.year, r.make, m)).map((o) => ({ ...o, model: m }))))).flat();
  const uniq = [...new Map(opts.map((o) => [o.id, o])).values()].slice(0, 16);
  const configs = await Promise.allSettled(uniq.map((o) => epaVehicle(o.id, `${o.model} · ${o.text}`)));
  const ok = configs.flatMap((c) => (c.status === 'fulfilled' ? [c.value] : []));
  if (uniq.length && !ok.length) throw new SourceError('epa', 'No configuration details loaded');
  return ok.sort((a, b) => (b.mpg.comb ?? b.mpge ?? 0) - (a.mpg.comb ?? a.mpge ?? 0));
};

/** NHTSA 5-Star: match the model name, then fetch each tested variant (body style / drive). */
export const loadSafety = async (r: VehicleRef): Promise<SafetyVariant[]> => {
  const models = pickModels(await ratingModels(r.year, r.make), (x) => x, r.model).slice(0, 4);
  const variants = (await Promise.all(models.map((m) => ratingVariants(r.year, r.make, m)))).flat().slice(0, 8);
  const rs = await Promise.allSettled(variants.map((v) => rating(v.id)));
  const ok = rs.flatMap((x) => (x.status === 'fulfilled' && x.value ? [x.value] : []));
  if (variants.length && !ok.length) throw new SourceError('nhtsa', 'No rating details loaded');
  // Rated variants first, best overall first.
  return ok.sort((a, b) => (b.overall ?? 0) - (a.overall ?? 0));
};

export const bodyFrom = (configs: Config[], safety: SafetyVariant[], model: string): Body => {
  const txt = [...configs.map((c) => c.vclass), ...safety.map((s) => s.description), model].join(' ').toLowerCase();
  if (/pickup|truck|\bcab\b|crew|\bpu\b/.test(txt)) return 'truck';
  if (/minivan|\bvan\b|passenger van|cargo van/.test(txt)) return 'van';
  if (/sport utility|suv|special purpose/.test(txt)) return 'suv';
  if (/wagon/.test(txt)) return 'wagon';
  if (/hatchback|hb\b/.test(txt)) return 'hatch';
  if (/two seaters|coupe|convertible|minicompact/.test(txt)) return 'coupe';
  return 'sedan';
};

export const loadVehicle = async (r: VehicleRef): Promise<Vehicle> => {
  const [efficiency, safety, recalls] = await Promise.all([
    settle(loadEfficiency(r), (d) => !d.length, [] as Config[]),
    settle(loadSafety(r), (d) => !d.length, [] as SafetyVariant[]),
    settle(recallsFor(r.year, r.make, r.model), () => false, [] as Recall[]),
  ]);
  return { ...r, body: bodyFrom(efficiency.data, safety.data, r.model), efficiency, safety, recalls };
};

/* ---------- presentation helpers ---------- */
export const KIND_NAME: Record<Config['kind'], string> = {
  gas: 'Gas', diesel: 'Diesel', hybrid: 'Hybrid', phev: 'Plug-in hybrid', ev: 'Electric', ffv: 'Flex fuel', cng: 'Natural gas', fcv: 'Hydrogen fuel cell',
};
export const driveShort = (d: string) => {
  const s = d.toLowerCase();
  if (s.includes('all')) return 'AWD';
  if (s.includes('4-wheel') || s.includes('4wd') || s.includes('four')) return '4WD';
  if (s.includes('front')) return 'FWD';
  if (s.includes('rear')) return 'RWD';
  if (s.includes('2-wheel')) return '2WD';
  return d || '—';
};
export const transShort = (t: string) => {
  const m = t.match(/\(([^)]+)\)/);
  const code = m?.[1] ?? '';
  if (/AV|CVT/i.test(code)) return 'CVT';
  if (/^A1$/i.test(code)) return '1-speed direct drive';
  const n = code.match(/(\d+)/)?.[1];
  if (/manual/i.test(t)) return `${t.match(/(\d+)/)?.[1] ?? ''}-speed manual`.replace(/^-/, '');
  if (n) return `${n}-speed automatic`;
  return t || '—';
};
export const engineText = (c: Config) => {
  if (c.kind === 'ev') return c.engine.evMotor ? `Electric · ${c.engine.evMotor}` : 'Electric motor';
  const parts = [c.engine.displL ? `${c.engine.displL.toFixed(1)}L` : '', c.engine.cyl ? `${c.engine.cyl}-cylinder` : ''];
  if (c.engine.turbo) parts.push('turbo');
  if (c.engine.supercharged) parts.push('supercharged');
  if (c.kind === 'hybrid') parts.push('hybrid');
  if (c.kind === 'phev') parts.push('plug-in hybrid');
  if (c.kind === 'diesel') parts.push('diesel');
  return parts.filter(Boolean).join(' ') || '—';
};
export const effText = (c: Config) =>
  c.kind === 'ev' ? (c.rangeMi ? `${c.rangeMi} mi range` : c.mpge ? `${c.mpge} MPGe` : '—') : c.mpg.comb ? `${c.mpg.comb} mpg` : '—';
