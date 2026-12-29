export const HIDE_LEVELS = [0, 1, 2, 3] as const;
export type HideLevel = (typeof HIDE_LEVELS)[number];

const SHARE: Record<HideLevel, number> = { 0: 0, 1: 0.25, 2: 0.5, 3: 1 };

/** A stable, well-spread number for a word, so the same words are hidden on every visit. */
function scatter(seed: number, index: number): number {
  let h = Math.imul(seed + 1, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return (h ^ (h >>> 13)) >>> 0;
}

/** Which words to hide. Every level keeps the words the level below it hides, and adds more. */
export function hiddenWords(count: number, seed: number, level: HideLevel): Set<number> {
  const order = Array.from({ length: count }, (_, i) => i).sort(
    (a, b) => scatter(seed, a) - scatter(seed, b) || a - b,
  );
  return new Set(order.slice(0, Math.ceil(count * SHARE[level])));
}
