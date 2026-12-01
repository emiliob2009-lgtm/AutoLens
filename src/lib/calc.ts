/** Pure calculations. Every input comes from government data or from the user — no invented prices. */

/** Monthly loan payment (standard amortization). */
export const pmt = (loan: number, aprPct: number, months: number) => {
  if (loan <= 0 || months <= 0) return 0;
  const r = aprPct / 1200;
  return r ? (loan * r) / (1 - Math.pow(1 + r, -months)) : loan / months;
};

export interface FuelInput {
  milesPerYear: number;
  years: number;
  fuelPrice: number; // $ per gallon
  elecPrice: number; // $ per kWh
}
export interface EffInput {
  kind: 'gas' | 'ev' | 'phev';
  mpg?: number | null; // combined MPG on gasoline
  kwhPer100?: number | null; // kWh per 100 mi
  /** Share of miles driven on electricity for plug-in hybrids (0–1). */
  evShare?: number;
}

/** Fuel or electricity cost over the period. Returns null when the efficiency figure is missing. */
export const fuelCost = (e: EffInput, a: FuelInput): number | null => {
  const miles = Math.max(a.milesPerYear, 0) * Math.max(a.years, 0);
  const gas = (m: number) => (e.mpg ? (m / e.mpg) * a.fuelPrice : null);
  const elec = (m: number) => (e.kwhPer100 ? (m * e.kwhPer100 * a.elecPrice) / 100 : null);
  if (e.kind === 'ev') return elec(miles);
  if (e.kind === 'phev') {
    const share = e.evShare ?? 0;
    const g = gas(miles * (1 - share));
    const el = share > 0 ? elec(miles * share) : 0;
    return g == null || el == null ? null : g + el;
  }
  return gas(miles);
};

export type Units = 'imp' | 'met';
export const mpgToL100 = (mpg: number) => 235.215 / mpg;
export const kwh100miToKm = (k: number) => k / 1.609344;
export const miToKm = (mi: number) => mi * 1.609344;
export const cuftToL = (c: number) => c * 28.3168;

export const fmtMpg = (mpg: number | null | undefined, u: Units) =>
  mpg == null || !mpg ? '—' : u === 'met' ? `${mpgToL100(mpg).toFixed(1)} L/100 km` : `${mpg} mpg`;
export const fmtRange = (mi: number | null | undefined, u: Units) =>
  mi == null || !mi ? '—' : u === 'met' ? `${Math.round(miToKm(mi))} km` : `${mi} mi`;
export const fmtKwh = (k: number | null | undefined, u: Units) =>
  k == null || !k ? '—' : u === 'met' ? `${kwh100miToKm(k).toFixed(1)} kWh/100 km` : `${k} kWh/100 mi`;
export const fmtVol = (c: number | null | undefined, u: Units) =>
  c == null || !c ? '—' : u === 'met' ? `${Math.round(cuftToL(c))} L` : `${c} cu ft`;
