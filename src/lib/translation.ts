import type { Lang } from './state.ts';

export interface Translation {
  /** text[surah - 1][ayah - 1], verbatim. "[7]" in it refers to the note with that number. */
  text: string[][];
  /** The translator's notes, keyed "surah:ayah". */
  notes: Record<string, string>;
}

const FILES: Record<Lang, () => Promise<{ default: unknown }>> = {
  tr: () => import('../data/translation.tr.json'),
  en: () => import('../data/translation.en.json'),
};

export const loadTranslation = (lang: Lang): Promise<Translation> =>
  FILES[lang]().then((m) => m.default as Translation);
