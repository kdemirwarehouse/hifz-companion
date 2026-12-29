import { useEffect, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { loadDaily, pickFor, type Daily } from '../lib/daily.ts';
import { surahName } from '../lib/i18n.ts';
import { getSurah } from '../lib/quran.ts';

const TRANSLATION = {
  tr: { by: 'Ali Özek ve diğerleri', key: 'turkish_shahin', version: '1.0.1' },
  en: { by: 'Saheeh International', key: 'english_saheeh', version: '1.1.2' },
};

/** Ayah and hadith of the day. An extra: the page works without it, so a failed load shows nothing. */
export function DailySection() {
  const { state, t, today } = useApp();
  const { lang } = state;
  const [daily, setDaily] = useState<Daily | null>(null);
  useEffect(() => {
    loadDaily().then(setDaily, () => {});
  }, []);
  if (!daily) return null;

  const ayah = pickFor(daily.ayahs, today);
  const hadith = pickFor(daily.hadiths, today);
  const source = TRANSLATION[lang];

  return (
    <>
      <section>
        <h2>{t.dailyAyah}</h2>
        <figure className="daily">
          <blockquote>
            <p className="quran" lang="ar" dir="rtl">
              {ayah.ar}
            </p>
            <p>{ayah[lang]}</p>
          </blockquote>
          <figcaption>
            <b>
              {surahName(getSurah(ayah.surah), lang)} {ayah.surah}:{ayah.ayah}
            </b>
            <br />
            {t.translation}: {source.by},{' '}
            <a href={`https://quranenc.com/${lang}/browse/${source.key}/${ayah.surah}`}>
              QuranEnc.com
            </a>{' '}
            v{source.version}
          </figcaption>
        </figure>
      </section>
      <section>
        <h2>{t.dailyHadith}</h2>
        <figure className="daily">
          <blockquote>
            <p className="quran" lang="ar" dir="rtl">
              {hadith.ar}
            </p>
            <p>{hadith[lang]}</p>
          </blockquote>
          <figcaption>
            <b>{hadith.by[lang]}</b>
            <br />
            {t.authentic},{' '}
            <a href={`https://hadeethenc.com/${lang}/browse/hadith/${hadith.id}`}>HadeethEnc.com</a>
          </figcaption>
        </figure>
      </section>
    </>
  );
}
