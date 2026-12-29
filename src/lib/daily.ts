import { daysBetween } from './dates.ts';
import type { Lang } from './state.ts';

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

/** The collections in their usual order, as the Turkish attribution writes them. */
const BOOKS: [RegExp, Record<Lang, string>][] = [
  [/Buhârî|Muttefekun/, { tr: 'Buhârî', en: 'al-Bukhari' }],
  [/Müslim|Muttefekun/, { tr: 'Müslim', en: 'Muslim' }],
  [/Ebû Dâvûd/, { tr: 'Ebû Dâvûd', en: 'Abu Dawud' }],
  [/Tirmizî/, { tr: 'Tirmizî', en: 'at-Tirmidhi' }],
  [/Nesâî(?!.*Kübrâ)/, { tr: 'Nesâî', en: 'an-Nasa’i' }],
  [/Nesâî.*Kübrâ/, { tr: 'Nesâî (es-Sünenü’l-Kübrâ)', en: 'an-Nasa’i (as-Sunan al-Kubra)' }],
  [/İbn Mâce/, { tr: 'İbn Mâce', en: 'Ibn Majah' }],
  [/Ahmed/, { tr: 'Ahmed b. Hanbel', en: 'Ahmad' }],
  [/Dârimî/, { tr: 'Dârimî', en: 'ad-Darimi' }],
];

/** Where a hadith is recorded, such as "Buhârî, Müslim" (which scholars call "muttefekun aleyh"). */
export const booksOf = (hadith: DailyHadith, lang: Lang): string =>
  BOOKS.filter(([name]) => name.test(hadith.by.tr))
    .map(([, name]) => name[lang])
    .join(', ');
