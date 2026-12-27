import surahData from '../data/surahs.json';

export interface Surah {
  id: number;
  ar: string;
  en: string;
  tr: string;
  ayahs: number;
}

/** text[surah - 1][ayah - 1], verbatim from the source file */
export type QuranText = string[][];

export const SURAHS: Surah[] = surahData;
export const TOTAL_AYAHS = SURAHS.reduce((n, s) => n + s.ayahs, 0);

export function getSurah(id: number): Surah {
  const surah = SURAHS[id - 1];
  if (!surah) throw new RangeError(`No surah ${id}`);
  return surah;
}

let pending: Promise<QuranText> | null = null;

export function loadQuran(): Promise<QuranText> {
  pending ??= import('../data/quran.json').then(
    (m) => m.default as QuranText,
    (error) => {
      pending = null; // let the next call retry
      throw error;
    },
  );
  return pending;
}

const BASMALA_WORDS = 4;

/** The source joins the basmala to the first ayah of every surah except 1 and 9. */
const hasJoinedBasmala = (surah: number) => surah !== 1 && surah !== 9;

export function basmala(text: QuranText, surah: number): string | null {
  if (!hasJoinedBasmala(surah)) return null;
  return text[surah - 1]![0]!.split(' ').slice(0, BASMALA_WORDS).join(' ');
}

export function ayahText(text: QuranText, surah: number, ayah: number): string {
  const raw = text[surah - 1]?.[ayah - 1];
  if (raw === undefined) throw new RangeError(`No ayah ${surah}:${ayah}`);
  return ayah === 1 && hasJoinedBasmala(surah)
    ? raw.split(' ').slice(BASMALA_WORDS).join(' ')
    : raw;
}

/** Letters only, so spelling marks never make two equal phrases look different. */
export function skeleton(s: string): string {
  return s
    .replace(/[ٱآأإ]/g, 'ا')
    .replace(/[^\u0621-\u063a\u0641-\u064a ]/g, '')
    .replace(/ +/g, ' ')
    .trim();
}

const foldName = (s: string) =>
  s
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z0-9\u0621-\u064a]/g, '');

export function searchSurahs(query: string): Surah[] {
  const q = foldName(query);
  if (!q) return SURAHS;
  if (/^\d+$/.test(q)) return SURAHS.filter((s) => String(s.id).startsWith(q));
  return SURAHS.filter((s) => [s.tr, s.en, s.ar].some((name) => foldName(name).includes(q)));
}
