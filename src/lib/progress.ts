import { addDays } from './dates.ts';
import { SURAHS } from './quran.ts';
import type { State } from './state.ts';

export interface Progress {
  /** Distinct ayahs known, however many list entries cover them. */
  ayahs: number;
  /** Known ayahs per surah, index 0 = surah 1. */
  perSurah: number[];
  completeSurahs: number;
  streak: number;
  longestStreak: number;
  today: number;
}

export function currentStreak(activity: Record<string, number>, today: string): number {
  // Today does not break the streak until it is over.
  let day = activity[today] ? today : addDays(today, -1);
  let streak = 0;
  while (activity[day]) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export function longestStreak(activity: Record<string, number>): number {
  let longest = 0;
  let run = 0;
  let previous = '';
  for (const day of Object.keys(activity).filter((d) => activity[d]).sort()) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = day;
  }
  return longest;
}

export function getProgress(state: State, today: string): Progress {
  const known = SURAHS.map(() => new Set<number>());
  for (const item of state.items) for (const n of item.known) known[item.surah - 1]!.add(n);
  const perSurah = known.map((s) => s.size);
  return {
    perSurah,
    ayahs: perSurah.reduce((a, b) => a + b, 0),
    completeSurahs: SURAHS.filter((s, i) => perSurah[i] === s.ayahs).length,
    streak: currentStreak(state.activity, today),
    longestStreak: longestStreak(state.activity),
    today: state.activity[today] ?? 0,
  };
}

export const AYAH_MILESTONES = [1, 10, 25, 50, 100, 250, 500, 1000, 2000, 3000, 4500, 6236];

export function nextMilestone(ayahs: number): { from: number; to: number } | null {
  const index = AYAH_MILESTONES.findIndex((m) => m > ayahs);
  if (index < 0) return null;
  return { from: AYAH_MILESTONES[index - 1] ?? 0, to: AYAH_MILESTONES[index]! };
}

export interface Badge {
  kind: 'ayahs' | 'surahs' | 'streak' | 'round';
  goal: number;
  value: number;
}

export function getBadges(progress: Progress, bestRound: number): Badge[] {
  const list = (kind: Badge['kind'], value: number, goals: number[]) =>
    goals.map((goal) => ({ kind, goal, value }));
  return [
    ...list('ayahs', progress.ayahs, [1, 50, 250, 1000]),
    ...list('surahs', progress.completeSurahs, [1, 5, 10, 37]),
    ...list('streak', progress.longestStreak, [3, 7, 30, 100]),
    ...list('round', bestRound, [5, 7, 9, 10]),
  ];
}
