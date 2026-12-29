import { useEffect, useState } from 'react';
import { useApp } from '../app-context.tsx';
import { booksOf, loadDaily, pickFor, type Daily } from '../lib/daily.ts';
import { surahName } from '../lib/i18n.ts';
import { getSurah } from '../lib/quran.ts';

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
            <b>{booksOf(hadith, lang)}</b>
          </figcaption>
        </figure>
      </section>
    </>
  );
}
