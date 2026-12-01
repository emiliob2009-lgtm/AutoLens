/**
 * Model-name matching across sources. vPIC, NHTSA ratings and the EPA spell the same model
 * differently ("F-150" vs "F150 Pickup 4WD", "CR-V" vs "CR-V Hybrid AWD"). A source name matches
 * when its leading words, joined without punctuation, equal the target model.
 */
export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

export const modelMatches = (candidate: string, target: string) => {
  const t = norm(target);
  if (!t) return false;
  const w = words(candidate);
  let acc = '';
  for (const x of w) {
    acc += x;
    if (acc === t) return true;
    if (acc.length >= t.length) return false;
  }
  return false;
};

/** Exact match first; otherwise candidates that start with the target model. */
export const pickModels = <T>(items: T[], name: (x: T) => string, target: string): T[] => {
  const exact = items.filter((x) => norm(name(x)) === norm(target));
  const prefix = items.filter((x) => modelMatches(name(x), target));
  return [...new Set([...exact, ...prefix])];
};
