import { esc } from './util';

/* ---------- icons (Lucide-style, 1.8px stroke) ---------- */
const ICON: Record<string, string> = {
  shield: '<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/>',
  dollar: '<path d="M12 3v18M16.5 7.5c-.7-1.5-2.4-2.5-4.5-2.5-2.5 0-4.5 1.3-4.5 3.3 0 4.5 9 2.4 9 7 0 2-2 3.4-4.5 3.4-2.2 0-4-1-4.8-2.6"/>',
  engine: '<path d="M4 10h3l2-3h6v3h3v-2h2v8h-2v-2h-3v3H9l-2-3H4z"/>',
  fuel: '<path d="M5 20V5a2 2 0 012-2h6a2 2 0 012 2v15M4 20h12M15 9h2l2 2v6a1.5 1.5 0 01-3 0v-3h-1M8 7h4"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  drive: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/><path d="M12 4v6M5 16l5-3M19 16l-5-3"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  msg: '<path d="M4 5h16v11H8l-4 4z"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/>',
  share: '<path d="M10 14a4 4 0 005.6 0l3-3a4 4 0 00-5.6-5.6l-1 1M14 10a4 4 0 00-5.6 0l-3 3a4 4 0 005.6 5.6l1-1"/>',
  cmp: '<path d="M4 6h7v12H4zM13 6h7v12h-7z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 119.5 4a6.5 6.5 0 0010.5 10.5z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  leaf: '<path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15M5 19l7-7"/>',
};
export const ic = (n: string, label?: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" ${
    label ? `role="img" aria-label="${esc(label)}"` : 'aria-hidden="true"'
  }>${ICON[n] ?? ''}</svg>`;
export const iconPath = (n: string) => ICON[n] ?? '';

/* ---------- body-type silhouettes (no licensed photos yet) ---------- */
export type Body = 'sedan' | 'suv' | 'truck' | 'hatch' | 'van' | 'coupe' | 'wagon';
const SIL: Record<Body, { b: string; w: string }> = {
  sedan: { b: 'M8 72 L16 56 Q40 50 70 48 L96 30 Q122 23 152 27 L182 46 Q214 50 228 58 L232 72 Z', w: 'M80 47 L100 33 Q122 28 146 31 L168 47 Z' },
  coupe: { b: 'M8 72 L14 58 Q40 52 76 50 L106 32 Q130 27 154 31 L186 50 Q216 53 228 60 L232 72 Z', w: 'M92 49 L110 36 Q130 32 150 35 L172 49 Z' },
  suv: { b: 'M8 72 L10 50 Q18 42 48 40 L70 20 Q120 15 186 19 L214 40 Q228 44 232 54 L232 72 Z', w: 'M62 40 L78 25 Q120 21 180 24 L198 40 Z' },
  van: { b: 'M8 72 L8 46 Q12 38 36 36 L58 16 Q120 12 214 14 Q228 16 230 30 L232 72 Z', w: 'M54 34 L68 21 Q120 18 206 19 L210 34 Z' },
  truck: { b: 'M8 72 L8 48 Q10 43 30 42 L66 40 L84 18 L138 18 L146 42 L232 42 L232 72 Z', w: 'M78 39 L90 23 L132 23 L138 39 Z' },
  hatch: { b: 'M8 72 L12 56 Q34 47 66 44 L100 25 Q140 18 172 22 L216 52 Q228 56 232 64 L232 72 Z', w: 'M80 43 L104 29 Q138 24 164 27 L196 47 Z' },
  wagon: { b: 'M8 72 L12 56 Q34 48 64 45 L94 26 Q150 20 212 24 L224 48 Q230 54 232 62 L232 72 Z', w: 'M78 44 L98 30 Q150 25 206 28 L212 44 Z' },
};
export const sil = (t: Body, alt = '') => {
  const s = SIL[t] ?? SIL.sedan;
  return `<svg viewBox="0 0 240 96" class="mini" ${alt ? `role="img" aria-label="${esc(alt)}"` : 'aria-hidden="true"'}><ellipse cx="120" cy="88" rx="112" ry="5" fill="currentColor" opacity=".14"/><path d="${s.b}" fill="currentColor" opacity=".62"/><path d="${s.w}" fill="var(--surf)" opacity=".75"/><circle cx="62" cy="74" r="14" fill="var(--ink)"/><circle cx="62" cy="74" r="6" fill="var(--surf2)"/><circle cx="184" cy="74" r="14" fill="var(--ink)"/><circle cx="184" cy="74" r="6" fill="var(--surf2)"/></svg>`;
};
export const BODY_NAME: Record<Body, string> = { sedan: 'Car', coupe: 'Coupe', suv: 'SUV', van: 'Van / minivan', truck: 'Pickup truck', hatch: 'Hatchback', wagon: 'Wagon' };

/* ---------- glossary tooltips ---------- */
export const GLOSSARY: Record<string, string> = {
  hp: 'Horsepower — peak power. More means quicker acceleration, especially at highway speeds.',
  FWD: 'Front-wheel drive: the engine powers the front wheels. Efficient and fine in light snow.',
  RWD: 'Rear-wheel drive: power goes to the rear wheels. Common on trucks, sports cars and EVs.',
  AWD: 'All-wheel drive: power can go to all four wheels automatically, for better grip on wet or snowy roads.',
  '4WD': 'Four-wheel drive: a system for off-road and heavy snow; common on trucks and rugged SUVs.',
  rollover: 'NHTSA’s estimate of how likely the vehicle is to roll over in a single-vehicle crash. Lower is better.',
  overall: 'NHTSA’s overall score combines its frontal, side and rollover tests into one 1–5 star rating.',
  frontal: 'Frontal crash: a full-width crash into a barrier at 35 mph, measuring injury risk to the driver and front passenger.',
  side: 'Side crash: combines a barrier hitting the side at 38.5 mph and a side-pole crash at 20 mph.',
  esc: 'Electronic stability control helps keep the car from skidding or spinning out in a sharp turn or on slippery roads.',
  fcw: 'Forward collision warning alerts you when you’re closing in on a vehicle ahead too fast.',
  ldw: 'Lane departure warning alerts you if the car starts drifting out of its lane without a turn signal.',
  aeb: 'Automatic emergency braking applies the brakes if a crash with a vehicle ahead is likely.',
  cvt: 'A CVT (continuously variable transmission) has no fixed gears, so acceleration feels smooth and seamless.',
  mpg: 'Miles per gallon, as measured by the EPA. Combined is 55% city and 45% highway driving.',
  mpge: 'MPGe: miles per gallon equivalent — EPA’s way to compare an EV’s energy use with a gas car.',
  kwh: 'kWh per 100 miles is how much electricity an EV uses; lower is more efficient. It works like gallons for a gas car.',
  range: 'EPA-estimated distance on a full charge. Real range drops in cold weather and at high speed.',
  l2: 'Level 2 is 240-volt charging, like a home wall charger. EPA lists the hours to charge from empty.',
  fuelcost: 'EPA’s estimate of a year of fuel or electricity, at 15,000 miles a year and EPA’s national average prices.',
  complaints: 'Complaints owners have filed with NHTSA. A high number is a reason to look closer, not proof of a defect.',
  recall: 'A recall means the maker found a safety defect. The repair is always free at a dealer.',
  vclass: 'The EPA size class, based on interior volume for cars and on weight for trucks and SUVs.',
  config: 'A configuration is one engine, transmission and drivetrain combination as tested by the EPA. Trim names aren’t in government data.',
  gvwr: 'GVWR: the most the vehicle can safely weigh, including passengers and cargo.',
  vin: 'The 17-character Vehicle Identification Number on the dashboard, door jamb or registration.',
  apr: 'Annual percentage rate — the yearly cost of a loan, including interest.',
};
export const tip = (k: string, label: string) =>
  GLOSSARY[k]
    ? `<span class="tw">${label}<button type="button" class="ti" data-tip="${esc(k)}" aria-label="What does ${esc(label.replace(/<[^>]+>/g, ''))} mean?">i</button></span>`
    : label;

/* ---------- ratings ---------- */
const RL = ['', 'Poor', 'Below average', 'Average', 'Good', 'Excellent'];
const rc = (n: number) => ['', 'var(--r1)', 'var(--r2)', 'var(--r3)', 'var(--r4)', 'var(--r5)'][n];
export const stars = (n: number | null, big = false) =>
  n == null
    ? `<span class="stars"><span class="badge">Not rated</span></span>`
    : `<span class="stars ${big ? 'big' : ''}" role="img" aria-label="${n} out of 5 stars, ${RL[n]}"><span class="s" aria-hidden="true" style="color:${rc(n)}">${'★'.repeat(n)}<span>${'★'.repeat(5 - n)}</span></span><span class="rlabel" aria-hidden="true">${n}/5</span></span>`;
export const ratingWord = (n: number | null) => (n == null ? 'Not rated' : RL[n]!);

/* ---------- sources ---------- */
export const SOURCES = {
  nhtsa: ['NHTSA 5-Star Safety Ratings', 'https://www.nhtsa.gov/ratings'],
  recalls: ['NHTSA Recalls', 'https://www.nhtsa.gov/recalls'],
  complaints: ['NHTSA Complaints', 'https://www.nhtsa.gov/report-a-safety-problem'],
  epa: ['EPA / fueleconomy.gov', 'https://www.fueleconomy.gov'],
  vpic: ['NHTSA vPIC (makes, models & VIN decoding)', 'https://vpic.nhtsa.dot.gov/'],
  calc: ['Your inputs — see methodology', '/methodology'],
} as const;
export type SourceKey = keyof typeof SOURCES;
export const src = (keys: SourceKey[], when?: Date | null) =>
  `<p class="src">Source: ${keys
    .map((k) => {
      const [n, u] = SOURCES[k];
      return u.startsWith('/') ? `<a href="${u}" data-link>${n}</a>` : `<a href="${u}" target="_blank" rel="noopener">${n}</a>`;
    })
    .join(' · ')}${when ? ` · Retrieved ${when.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}` : ''}</p>`;

export const unavailable = (what: string, sourceName: string, url: string) =>
  `<div class="notice" role="status"><span class="ico" style="background:var(--r3)" aria-hidden="true">!</span><div><b>${esc(what)} is temporarily unavailable</b><span class="sm">${esc(
    sourceName
  )} didn’t respond. Everything else on this page is still current. Try again in a few minutes or check <a href="${url}" target="_blank" rel="noopener">${esc(
    url.replace(/^https?:\/\//, '')
  )}</a>.</span></div></div>`;

export const comingSoon = (title: string, body: string) =>
  `<div class="soon"><b>${esc(title)}</b><p class="sm mute">${body}</p></div>`;
