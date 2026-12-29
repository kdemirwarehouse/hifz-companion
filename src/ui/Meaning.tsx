import { useEffect, useState } from 'react';
import { useApp } from '../app-context.tsx';
import type { Lang } from '../lib/state.ts';
import { loadTranslation, type Translation } from '../lib/translation.ts';

/** The translation in the current language while it is switched on. Pages work without it too. */
export function useTranslation(): Translation | null {
  const { lang, translation: shown } = useApp().state;
  const [loaded, setLoaded] = useState<{ lang: Lang; data: Translation } | null>(null);
  useEffect(() => {
    if (!shown) return;
    let current = true;
    loadTranslation(lang).then(
      (data) => current && setLoaded({ lang, data }),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [lang, shown]);
  return shown && loaded?.lang === lang ? loaded.data : null;
}

interface Props {
  translation: Translation | null;
  surah: number;
  ayah: number;
}

/** What an ayah means, under its Arabic. */
export function Meaning({ translation, surah, ayah }: Props) {
  const { state, t } = useApp();
  const text = translation?.text[surah - 1]?.[ayah - 1];
  const notes = translation?.notes[`${surah}:${ayah}`];
  if (!text) return null;
  return (
    <div className="meaning" lang={state.lang} dir="ltr">
      <p>{text}</p>
      {notes && (
        <details>
          <summary>{t.notes}</summary>
          <p>{notes}</p>
        </details>
      )}
    </div>
  );
}
