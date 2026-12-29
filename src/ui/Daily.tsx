import { useEffect, useState, type ReactNode } from 'react';
import { useApp, useQuran } from '../app-context.tsx';
import { getDiyanetDaily, type Quote } from '../lib/api.ts';
import { arabicOf, loadDaily, pickFor, type Daily } from '../lib/daily.ts';
import { surahName } from '../lib/i18n.ts';
import { getSurah } from '../lib/quran.ts';

const TRANSLATION = {
  tr: { by: 'Ali Özek ve diğerleri', key: 'turkish_shahin', version: '1.0.1' },
  en: { by: 'Saheeh International', key: 'english_saheeh', version: '1.1.2' },
};

/** Ayah and hadith of the day. An extra: the page works without it, so a failed load shows nothing. */
export function DailySection() {
  const { lang } = useApp().state;
  const [diyanet, setDiyanet] = useState<Awaited<ReturnType<typeof getDiyanetDaily>> | null>(null);
  useEffect(() => {
    if (lang === 'tr') getDiyanetDaily().then(setDiyanet, () => {});
  }, [lang]);
  if (lang === 'en') return <PoolDaily />;
  // Once Diyanet is set up, no other Turkish source takes its place, not even while it is away.
  if (!diyanet?.open) return diyanet && <PoolDaily />;
  return diyanet.texts && <DiyanetDaily {...diyanet.texts} />;
}

function DiyanetDaily({ ayah, hadith }: { ayah: Quote; hadith: Quote }) {
  const { t } = useApp();
  const { text, failed } = useQuran();
  if (!text && !failed) return null;
  const site = <a href="https://www.diyanet.gov.tr">Diyanet İşleri Başkanlığı</a>;
  return (
    <>
      <Entry title={t.dailyAyah} ar={text && arabicOf(ayah.source, text)} text={ayah.text}>
        <b>{ayah.source}</b>
        <br />
        {t.translation}: {site}
      </Entry>
      <Entry title={t.dailyHadith} ar={null} text={hadith.text}>
        <b>{hadith.source}</b>
        <br />
        {t.textSource}: {site}
      </Entry>
    </>
  );
}

function PoolDaily() {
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
      <Entry title={t.dailyAyah} ar={ayah.ar} text={ayah[lang]}>
        <b>
          {surahName(getSurah(ayah.surah), lang)} {ayah.surah}:{ayah.ayah}
        </b>
        <br />
        {t.translation}: {source.by},{' '}
        <a href={`https://quranenc.com/${lang}/browse/${source.key}/${ayah.surah}`}>QuranEnc.com</a> v
        {source.version}
      </Entry>
      <Entry title={t.dailyHadith} ar={hadith.ar} text={hadith[lang]}>
        <b>{hadith.by[lang]}</b>
        <br />
        {t.authentic},{' '}
        <a href={`https://hadeethenc.com/${lang}/browse/hadith/${hadith.id}`}>HadeethEnc.com</a>
      </Entry>
    </>
  );
}

function Entry(props: { title: string; ar: string | null; text: string; children: ReactNode }) {
  return (
    <section>
      <h2>{props.title}</h2>
      <figure className="daily">
        <blockquote>
          {props.ar && (
            <p className="quran" lang="ar" dir="rtl">
              {props.ar}
            </p>
          )}
          <p>{props.text}</p>
        </blockquote>
        <figcaption>{props.children}</figcaption>
      </figure>
    </section>
  );
}
