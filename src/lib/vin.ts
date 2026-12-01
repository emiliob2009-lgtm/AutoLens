/** VIN validation per 49 CFR 565 (North American check digit). Pure; unit-tested. */

const TRANSLIT: Record<string, number> = {
  A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7, H: 8,
  J: 1, K: 2, L: 3, M: 4, N: 5, P: 7, R: 9,
  S: 2, T: 3, U: 4, V: 5, W: 6, X: 7, Y: 8, Z: 9,
};
const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export const vinCheckDigit = (vin: string) => {
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    const ch = vin[i]!;
    const v = /\d/.test(ch) ? +ch : TRANSLIT[ch] ?? 0;
    sum += v * WEIGHTS[i]!;
  }
  const r = sum % 11;
  return r === 10 ? 'X' : String(r);
};

export type VinResult =
  | { ok: true; vin: string; checkDigitOk: true }
  | { ok: false; vin: string; msg: string; checkDigitOnly?: boolean };

export const cleanVin = (raw: string) => raw.toUpperCase().replace(/[\s-]/g, '');

export const validateVin = (raw: string): VinResult => {
  const s = cleanVin(raw);
  if (s.length !== 17) return { ok: false, vin: s, msg: `VINs are 17 characters — this one has ${s.length}.` };
  if (/[IOQ]/.test(s)) return { ok: false, vin: s, msg: 'VINs never contain the letters I, O or Q (they look like 1 and 0). Check for a typo.' };
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(s)) return { ok: false, vin: s, msg: 'VINs use only letters and numbers.' };
  const cd = vinCheckDigit(s);
  if (s[8] !== cd)
    return { ok: false, vin: s, checkDigitOnly: true, msg: `The check digit (9th character) should be “${cd}”, so one character is probably mistyped.` };
  return { ok: true, vin: s, checkDigitOk: true };
};

/** True when the input looks like someone is typing a VIN (letters and digits, no spaces, 11+ chars). */
export const looksLikeVin = (q: string) => {
  const s = q.trim();
  return s.length >= 11 && !/\s/.test(s) && /^[a-z0-9]+$/i.test(s) && /\d/.test(s) && /[a-z]/i.test(s);
};
