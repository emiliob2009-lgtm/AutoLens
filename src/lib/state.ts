import { store, toast } from './util';
import { type VehicleRef, refKey, parseKey } from './vehicle';

/** Saved cars, the compare list and recently viewed cars live in localStorage — no account needed. */
const listeners = new Set<() => void>();
export const onStateChange = (f: () => void) => listeners.add(f);
const emit = () => listeners.forEach((f) => f());

const read = (k: string) => store.get<string[]>(k, []).map(parseKey).filter((x): x is VehicleRef => !!x);
const write = (k: string, refs: VehicleRef[]) => store.set(k, refs.map(refKey));

export const compareList = () => read('cmp');
export const savedList = () => read('saved');
export const recentList = () => read('recent');

export const inCompare = (r: VehicleRef) => compareList().some((x) => refKey(x) === refKey(r));
export const isSaved = (r: VehicleRef) => savedList().some((x) => refKey(x) === refKey(r));

export const toggleCompare = (r: VehicleRef): boolean => {
  const l = compareList();
  const i = l.findIndex((x) => refKey(x) === refKey(r));
  if (i >= 0) l.splice(i, 1);
  else {
    if (l.length >= 4) {
      toast('You can compare up to 4 cars');
      return false;
    }
    l.push(r);
  }
  write('cmp', l);
  emit();
  return true;
};
export const setCompare = (refs: VehicleRef[]) => {
  write('cmp', refs.slice(0, 4));
  emit();
};
export const toggleSaved = (r: VehicleRef) => {
  const l = savedList();
  const i = l.findIndex((x) => refKey(x) === refKey(r));
  if (i >= 0) l.splice(i, 1);
  else l.unshift(r);
  write('saved', l);
  emit();
  return i < 0;
};
export const pushRecent = (r: VehicleRef) => {
  const l = recentList().filter((x) => refKey(x) !== refKey(r));
  l.unshift(r);
  write('recent', l.slice(0, 8));
};

/** Compare URLs: /compare?cars=2024~toyota~rav4,2024~honda~cr-v (readable, shareable). */
export const compareParam = (refs: VehicleRef[]) =>
  refs.map((r) => [r.year, r.make, r.model].map((s) => encodeURIComponent(String(s)).replace(/%20/g, '+')).join('~')).join(',');
export const parseCompareParam = (p: string | null): VehicleRef[] =>
  (p ?? '')
    .split(',')
    .map((s) => s.split('~').map((x) => decodeURIComponent(x.replace(/\+/g, ' '))))
    .filter((a) => a.length === 3 && +a[0]!)
    .map(([y, make, model]) => ({ year: +y!, make: make!, model: model! }))
    .slice(0, 4);
