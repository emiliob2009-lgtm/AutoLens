/**
 * Source adapters. Each talks to /api/<source>/… (our Cloudflare proxy) and returns
 * normalized data. Parsing is defensive: government APIs return strings for numbers,
 * single objects where you expect arrays, and "Not Rated" where you expect a digit.
 */
import { titleCase } from './util';

export class SourceError extends Error {
  constructor(public source: string, msg: string) {
    super(msg);
  }
}

const memo = new Map<string, Promise<unknown>>();

export const getJSON = async <T = any>(path: string, source: string, timeoutMs = 10000): Promise<T> => {
  const hit = memo.get(path);
  if (hit) return hit as Promise<T>;
  const p = (async () => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(path, { signal: ctl.signal, headers: { Accept: 'application/json' } });
      if (!r.ok) throw new SourceError(source, `HTTP ${r.status}`);
      const txt = await r.text();
      return (txt ? JSON.parse(txt) : {}) as T;
    } catch (e) {
      memo.delete(path);
      throw e instanceof SourceError ? e : new SourceError(source, String((e as Error)?.message ?? e));
    } finally {
      clearTimeout(t);
    }
  })();
  memo.set(path, p);
  return p;
};

const enc = encodeURIComponent;
export const toNum = (v: unknown): number | null => {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : parseFloat(String(v).replace(/[^0-9.\-]/g, ''));
  return Number.isFinite(n) ? n : null;
};
const arr = <T>(v: T | T[] | undefined | null): T[] => (v == null ? [] : Array.isArray(v) ? v : [v]);
const str = (v: unknown) => (v == null ? '' : String(v).trim());

/* ============================ vPIC ============================ */
export interface VpicModel {
  make: string;
  model: string;
}
export const vpicModels = async (make: string, year: number): Promise<VpicModel[]> => {
  const types = ['car', 'mpv', 'truck'];
  const lists = await Promise.allSettled(
    types.map((t) => getJSON(`/api/vpic/vehicles/GetModelsForMakeYear/make/${enc(make)}/modelyear/${year}/vehicletype/${t}`, 'vpic'))
  );
  if (lists.every((l) => l.status === 'rejected')) throw new SourceError('vpic', 'All model lookups failed');
  const seen = new Map<string, VpicModel>();
  for (const l of lists) {
    if (l.status !== 'fulfilled') continue;
    for (const r of arr<any>((l.value as any)?.Results)) {
      const model = str(r.Model_Name);
      if (model && !seen.has(model.toLowerCase())) seen.set(model.toLowerCase(), { make: titleCase(str(r.Make_Name) || make), model });
    }
  }
  return [...seen.values()].sort((a, b) => a.model.localeCompare(b.model));
};

export interface VinDecode {
  vin: string;
  year: number | null;
  make: string;
  model: string;
  trim: string;
  series: string;
  body: string;
  vehicleType: string;
  engine: string;
  hp: number | null;
  displacementL: number | null;
  cylinders: number | null;
  fuel: string;
  electrification: string;
  drive: string;
  transmission: string;
  doors: number | null;
  seats: number | null;
  gvwr: string;
  plant: string;
  manufacturer: string;
  errorCode: string;
  errorText: string;
}
export const decodeVin = async (vin: string): Promise<VinDecode> => {
  const j = await getJSON(`/api/vpic/vehicles/DecodeVinValuesExtended/${enc(vin)}`, 'vpic');
  const r = arr<any>(j?.Results)[0] ?? {};
  const plant = [r.PlantCity, r.PlantState, r.PlantCountry].map((x) => str(x).replace(/\s*\(.*?\)/g, '')).filter(Boolean).map((x) => titleCase(x.toLowerCase())).join(', ');
  const engineBits = [
    toNum(r.DisplacementL) ? `${(+toNum(r.DisplacementL)!).toFixed(1)}L` : '',
    toNum(r.EngineCylinders) ? `${toNum(r.EngineCylinders)}-cylinder` : '',
    str(r.Turbo) && /yes/i.test(str(r.Turbo)) ? 'turbo' : '',
    str(r.ElectrificationLevel),
  ].filter(Boolean);
  return {
    vin,
    year: toNum(r.ModelYear),
    make: titleCase(str(r.Make)),
    model: str(r.Model),
    trim: [str(r.Trim), str(r.Trim2)].filter(Boolean).join(' '),
    series: [str(r.Series), str(r.Series2)].filter(Boolean).join(' '),
    body: str(r.BodyClass),
    vehicleType: titleCase(str(r.VehicleType).toLowerCase()),
    engine: engineBits.join(' ') || str(r.EngineModel),
    hp: toNum(r.EngineHP),
    displacementL: toNum(r.DisplacementL),
    cylinders: toNum(r.EngineCylinders),
    fuel: [str(r.FuelTypePrimary), str(r.FuelTypeSecondary)].filter(Boolean).join(' / '),
    electrification: str(r.ElectrificationLevel),
    drive: str(r.DriveType),
    transmission: [str(r.TransmissionStyle), toNum(r.TransmissionSpeeds) ? `${toNum(r.TransmissionSpeeds)}-speed` : ''].filter(Boolean).join(', '),
    doors: toNum(r.Doors),
    seats: toNum(r.Seats),
    gvwr: str(r.GVWR),
    plant,
    manufacturer: titleCase(str(r.Manufacturer)),
    errorCode: str(r.ErrorCode),
    errorText: str(r.ErrorText),
  };
};

/* ============================ EPA ============================ */
export type FuelKind = 'gas' | 'diesel' | 'hybrid' | 'phev' | 'ev' | 'ffv' | 'cng' | 'fcv';
export interface Config {
  id: number;
  epaModel: string;
  label: string;
  kind: FuelKind;
  fuelType: string;
  mpg: { city: number | null; hwy: number | null; comb: number | null };
  mpge: number | null;
  rangeMi: number | null;
  kwhPer100: number | null;
  charge240h: number | null;
  engine: { displL: number | null; cyl: number | null; turbo: boolean; supercharged: boolean; desc: string; evMotor: string };
  transmission: string;
  drive: string;
  vclass: string;
  passengerCuFt: number | null;
  luggageCuFt: number | null;
  fuelCostYear: number | null;
  co2gpm: number | null;
  feScore: number | null;
  startStop: boolean | null;
}

export const epaModels = async (year: number, make: string): Promise<string[]> => {
  const j = await getJSON(`/api/epa/vehicle/menu/model?year=${year}&make=${enc(make)}`, 'epa');
  return arr<any>(j?.menuItem).map((m) => str(m.value ?? m.text)).filter(Boolean);
};
export const epaOptions = async (year: number, make: string, model: string) => {
  const j = await getJSON(`/api/epa/vehicle/menu/options?year=${year}&make=${enc(make)}&model=${enc(model)}`, 'epa');
  return arr<any>(j?.menuItem)
    .map((m) => ({ id: toNum(m.value)!, text: str(m.text) }))
    .filter((m) => m.id);
};

const kindOf = (atv: string, fuel: string): FuelKind => {
  const a = atv.toLowerCase();
  if (a === 'ev') return 'ev';
  if (a.includes('plug-in')) return 'phev';
  if (a.includes('hybrid')) return 'hybrid';
  if (a === 'diesel' || /diesel/i.test(fuel)) return 'diesel';
  if (a === 'ffv') return 'ffv';
  if (a === 'cng' || /natural gas/i.test(fuel)) return 'cng';
  if (a.includes('fcv') || /hydrogen/i.test(fuel)) return 'fcv';
  if (/electricity/i.test(fuel) && !/gas/i.test(fuel)) return 'ev';
  return 'gas';
};

export const parseEpaVehicle = (v: any, label = ''): Config => {
  const atv = str(v.atvType);
  const fuelType = str(v.fuelType);
  const kind = kindOf(atv, fuelType);
  const nz = (x: unknown) => {
    const n = toNum(x);
    return n && n > 0 ? n : null;
  };
  return {
    id: toNum(v.id)!,
    epaModel: str(v.model),
    label,
    kind,
    fuelType,
    mpg: kind === 'ev' ? { city: null, hwy: null, comb: null } : { city: nz(v.city08), hwy: nz(v.highway08), comb: nz(v.comb08) },
    mpge: kind === 'ev' ? nz(v.comb08) : kind === 'phev' ? nz(v.combA08) : null,
    rangeMi: kind === 'ev' ? nz(v.range) : null,
    kwhPer100: kind === 'ev' || kind === 'phev' ? nz(v.combE) : null,
    charge240h: nz(v.charge240),
    engine: {
      displL: kind === 'ev' ? null : nz(v.displ),
      cyl: kind === 'ev' ? null : nz(v.cylinders),
      turbo: str(v.tCharger) === 'T' || str(v.tCharger) === 'true',
      supercharged: str(v.sCharger) === 'S',
      desc: str(v.eng_dscr),
      evMotor: str(v.evMotor),
    },
    transmission: str(v.trany),
    drive: str(v.drive),
    vclass: str(v.VClass),
    passengerCuFt: nz(v.pv4) ?? nz(v.hpv) ?? nz(v.pv2),
    luggageCuFt: nz(v.lv4) ?? nz(v.hlv) ?? nz(v.lv2),
    fuelCostYear: nz(v.fuelCost08),
    co2gpm: toNum(v.co2TailpipeGpm),
    feScore: (() => {
      const n = toNum(v.feScore);
      return n && n > 0 ? n : null;
    })(),
    startStop: str(v.startStop) === 'Y' ? true : str(v.startStop) === 'N' ? false : null,
  };
};
export const epaVehicle = async (id: number, label = '') => parseEpaVehicle(await getJSON(`/api/epa/vehicle/${id}`, 'epa'), label);

/* ============================ NHTSA ratings ============================ */
export type Star = 1 | 2 | 3 | 4 | 5 | null;
export interface SafetyVariant {
  id: number;
  description: string;
  overall: Star;
  frontal: Star;
  frontDriver: Star;
  frontPassenger: Star;
  side: Star;
  sideDriver: Star;
  sidePassenger: Star;
  sidePole: Star;
  rollover: Star;
  rolloverRisk: number | null;
  features: { esc: string; fcw: string; ldw: string };
  complaints: number | null;
  recalls: number | null;
  investigations: number | null;
}
const star = (v: unknown): Star => {
  const n = toNum(v);
  return n && n >= 1 && n <= 5 ? (Math.round(n) as Star) : null;
};
export const ratingModels = async (year: number, make: string): Promise<string[]> => {
  const j = await getJSON(`/api/nhtsa/SafetyRatings/modelyear/${year}/make/${enc(make)}`, 'nhtsa');
  return arr<any>(j?.Results).map((r) => str(r.Model)).filter(Boolean);
};
export const ratingVariants = async (year: number, make: string, model: string) => {
  const j = await getJSON(`/api/nhtsa/SafetyRatings/modelyear/${year}/make/${enc(make)}/model/${enc(model)}`, 'nhtsa');
  return arr<any>(j?.Results).map((r) => ({ id: toNum(r.VehicleId)!, description: str(r.VehicleDescription) })).filter((r) => r.id);
};
const feat = (v: unknown) => {
  const s = str(v);
  return /^standard$/i.test(s) ? 'Standard' : /^optional$/i.test(s) ? 'Optional' : /^no$/i.test(s) ? 'Not available' : s || 'Not reported';
};
export const parseRating = (r: any): SafetyVariant => ({
  id: toNum(r.VehicleId)!,
  description: str(r.VehicleDescription),
  overall: star(r.OverallRating),
  frontal: star(r.OverallFrontCrashRating),
  frontDriver: star(r.FrontCrashDriversideRating),
  frontPassenger: star(r.FrontCrashPassengersideRating),
  side: star(r.OverallSideCrashRating),
  sideDriver: star(r.SideCrashDriversideRating),
  sidePassenger: star(r.SideCrashPassengersideRating),
  sidePole: star(r.SidePoleCrashRating),
  rollover: star(r.RolloverRating),
  rolloverRisk: (() => {
    const n = toNum(r.RolloverPossibility);
    return n != null && n > 0 && n < 1 ? n : null;
  })(),
  features: {
    esc: feat(r.NHTSAElectronicStabilityControl),
    fcw: feat(r.NHTSAForwardCollisionWarning),
    ldw: feat(r.NHTSALaneDepartureWarning),
  },
  complaints: toNum(r.ComplaintsCount),
  recalls: toNum(r.RecallsCount),
  investigations: toNum(r.InvestigationCount),
});
export const rating = async (id: number) => {
  const j = await getJSON(`/api/nhtsa/SafetyRatings/VehicleId/${id}`, 'nhtsa');
  const r = arr<any>(j?.Results)[0];
  return r ? parseRating(r) : null;
};

/* ============================ NHTSA recalls ============================ */
export interface Recall {
  campaign: string;
  date: Date | null;
  component: string;
  summary: string;
  consequence: string;
  remedy: string;
  notes: string;
  parkIt: boolean;
  parkOutside: boolean;
  overTheAir: boolean;
  manufacturer: string;
}
/** NHTSA dates arrive as "14/03/2024" (day first), ISO strings, or "/Date(…)/". */
export const parseNhtsaDate = (s: unknown): Date | null => {
  const v = str(s);
  if (!v) return null;
  let m = v.match(/^\/Date\((\d+)/);
  if (m) return new Date(+m[1]!);
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const [a, b, y] = [+m[1]!, +m[2]!, +m[3]!];
    // NHTSA's recalls API is day-first; fall back to month-first only when day-first is impossible.
    return a > 12 || b <= 12 ? new Date(y, b - 1, a, 12) : new Date(y, a - 1, b, 12);
  }
  const d = new Date(v);
  return isNaN(+d) ? null : d;
};
const yes = (v: unknown) => v === true || /^(true|yes|y)$/i.test(str(v));
export const parseRecall = (r: any): Recall => ({
  campaign: str(r.NHTSACampaignNumber),
  date: parseNhtsaDate(r.ReportReceivedDate),
  component: titleCase(str(r.Component).toLowerCase().replace(/\s*:\s*/g, ' › ')),
  summary: str(r.Summary),
  consequence: str(r.Consequence ?? r.Conequence),
  remedy: str(r.Remedy),
  notes: str(r.Notes),
  parkIt: yes(r.parkIt ?? r.ParkIt),
  parkOutside: yes(r.parkOutSide ?? r.ParkOutSide),
  overTheAir: yes(r.overTheAirUpdate ?? r.OverTheAirUpdate),
  manufacturer: str(r.Manufacturer),
});
export const recallsFor = async (year: number, make: string, model: string): Promise<Recall[]> => {
  const j = await getJSON(
    `/api/nhtsa/recalls/recallsByVehicle?make=${enc(make)}&model=${enc(model)}&modelYear=${year}`,
    'recalls'
  );
  const list = arr<any>(j?.results ?? j?.Results).map(parseRecall);
  const seen = new Set<string>();
  return list
    .filter((r) => (r.campaign ? !seen.has(r.campaign) && (seen.add(r.campaign), true) : true))
    .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
};
