import { rangeAyahs, type Item, type State } from './state.ts';

/** What an account stores. Language, theme and sound stay with each device. */
const SAVED = ['items', 'activity', 'weak', 'dailyGoal', 'bestRound'] as const;

/** Text that does not depend on the order of the fields, or on counts of 0 being written out. */
const stable = (value: unknown) =>
  JSON.stringify(value, (_, v: unknown) =>
    typeof v === 'object' && v !== null && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v)
            .filter(([, n]) => n !== 0)
            .sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : v,
  );
const same = (a: unknown, b: unknown) => a === b || stable(a) === stable(b);

export const sameLists = (a: State, b: State): boolean =>
  SAVED.every((key) => same(a[key], b[key]));

/** The side that changed since `base`; `both` decides when the two changed differently. */
function pick<T>(base: T, here: T, there: T, both: () => T): T {
  if (same(here, there) || same(there, base)) return here;
  return same(here, base) ? there : both();
}

function mergeItem(base: Item | undefined, here: Item, there: Item): Item {
  const known = rangeAyahs(here).filter((n) =>
    pick(base?.known.includes(n) ?? false, here.known.includes(n), there.known.includes(n), () => true),
  );
  const complete = known.length === here.to - here.from + 1;
  const [a, b] = [here, there].filter((i) => i.status === 'memorized');
  // Two reviews of the same entry: the later one is the one with the later date.
  if (complete && a) return b && b.due! > a.due! ? b : a;
  if (complete) return { ...here, known };
  const started = known.length > 0 || here.status !== 'todo' || there.status !== 'todo';
  return { ...here, known, status: started ? 'learning' : 'todo', interval: 0, due: null };
}

function mergeItems(base: Item[], here: Item[], there: Item[]): Item[] {
  const find = (items: Item[], id: string) => items.find((i) => i.id === id);
  // The order is the user's own: follow the side that rearranged it.
  const ids = (items: Item[]) => items.map((i) => i.id);
  const [first, second] = same(ids(here), ids(base)) ? [there, here] : [here, there];
  return [...new Set([...ids(first), ...ids(second)])].flatMap((id) => {
    const [old, a, b] = [find(base, id), find(here, id), find(there, id)];
    const merged = pick(old, a, b, () => (a && b ? mergeItem(old, a, b) : (a ?? b)));
    return merged ? [merged] : [];
  });
}

function mergeCounts(
  base: Record<string, number>,
  here: Record<string, number>,
  there: Record<string, number>,
  both: (base: number, here: number, there: number) => number,
): Record<string, number> {
  const merged: Record<string, number> = {};
  for (const key of new Set([...Object.keys(here), ...Object.keys(there)])) {
    const [old, a, b] = [base[key] ?? 0, here[key] ?? 0, there[key] ?? 0];
    const count = both(old, a, b);
    if (count > 0) merged[key] = count;
  }
  return merged;
}

/**
 * Brings together what this device and another one did since they last agreed on `base`.
 * Without a base (the first sign-in on a device) nothing is dropped from either side.
 */
export function mergeStates(base: State | null, here: State, there: State): State {
  return {
    ...here,
    items: mergeItems(base?.items ?? [], here.items, there.items),
    // Steps on two devices add up, but only once it is known which of them are new.
    activity: mergeCounts(base?.activity ?? {}, here.activity, there.activity, (old, a, b) =>
      base ? Math.max(0, a + b - old) : Math.max(a, b),
    ),
    weak: mergeCounts(base?.weak ?? {}, here.weak, there.weak, (old, a, b) =>
      pick(old, a, b, () => Math.max(a, b)),
    ),
    dailyGoal: base
      ? pick(base.dailyGoal, here.dailyGoal, there.dailyGoal, () => here.dailyGoal)
      : there.dailyGoal,
    bestRound: Math.max(here.bestRound, there.bestRound),
  };
}
