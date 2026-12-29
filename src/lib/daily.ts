import { daysBetween } from './dates.ts';

export interface DailyAyah {
  surah: number;
  ayah: number;
  ar: string;
  tr: string;
  en: string;
}

export interface DailyHadith {
  /** Number of the hadith on HadeethEnc.com. */
  id: number;
  ar: string;
  tr: string;
  en: string;
  by: { tr: string; en: string };
}

export interface Daily {
  ayahs: DailyAyah[];
  hadiths: DailyHadith[];
}

export const loadDaily = (): Promise<Daily> =>
  import('../data/daily.json').then((m) => m.default);

/** The entry for a day: the same all day, a new one tomorrow, each once per cycle. */
export function pickFor<T>(list: T[], today: string): T {
  const day = daysBetween('2026-01-01', today);
  return list[((day % list.length) + list.length) % list.length]!;
}
