import { daysBetween } from './dates.ts';
import { ayahText, SURAHS, type QuranText } from './quran.ts';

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

/** The Arabic of the ayahs a source such as "Bakara, 2/153-154" names, or null if it is not clear. */
export function arabicOf(source: string, text: QuranText): string | null {
  const match = /^[^\d]*(\d+)\s*\/\s*(\d+)(?:\s*[-–]\s*(\d+))?[^\d]*$/.exec(source);
  if (!match) return null;
  const [surah, from] = [Number(match[1]), Number(match[2])];
  const to = Number(match[3] ?? match[2]);
  if (from < 1 || to < from || to > (SURAHS[surah - 1]?.ayahs ?? 0)) return null;
  return Array.from({ length: to - from + 1 }, (_, i) => ayahText(text, surah, from + i)).join(' ');
}
