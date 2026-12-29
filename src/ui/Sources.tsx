import { useApp } from '../app-context.tsx';

const TRANSLATION = {
  tr: { by: 'Ali Özek ve diğerleri', key: 'turkish_shahin', version: '1.0.1' },
  en: { by: 'Saheeh International', key: 'english_saheeh', version: '1.1.2' },
};

/** Whose texts and recordings the app uses. Their terms ask for this credit. */
export function Sources() {
  const { state, t } = useApp();
  const { by, key, version } = TRANSLATION[state.lang];
  return (
    <details className="sources">
      <summary>{t.sources}</summary>
      <ul>
        <li>
          {t.quranText}: <a href="https://tanzil.net">Tanzil</a>
        </li>
        <li>
          {t.ayahTranslation}: {by},{' '}
          <a href={`https://quranenc.com/${state.lang}/browse/${key}`}>QuranEnc.com</a> v{version}
        </li>
        <li>
          {t.hadiths}: <a href={`https://hadeethenc.com/${state.lang}/home`}>HadeethEnc.com</a>
        </li>
        <li>
          {t.recitations}: <a href="https://alquran.cloud">Islamic Network</a>
        </li>
      </ul>
    </details>
  );
}
