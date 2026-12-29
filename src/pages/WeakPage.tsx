import { useApp } from '../app-context.tsx';
import { surahName } from '../lib/i18n.ts';
import { ayahText, getSurah } from '../lib/quran.ts';
import { weakAyahs } from '../lib/state.ts';
import { Meaning, useTranslation } from '../ui/Meaning.tsx';
import { Icon, WithQuran } from '../ui/parts.tsx';

export function WeakPage() {
  const { state, dispatch, t } = useApp();
  const translation = useTranslation();
  const weak = weakAyahs(state);

  return (
    <>
      <div className="page-head">
        <a className="chip" href="#/" aria-label={t.back}>
          <Icon name="back" />
        </a>
        <h1>{t.weakTitle}</h1>
      </div>
      {weak.length === 0 ? (
        <div className="empty">
          <p>{t.weakEmpty}</p>
        </div>
      ) : (
        <>
          <p className="hint">{t.weakHelp}</p>
          <a className="btn wide" href="#/play/weak">
            {t.weakRound}
          </a>
          <WithQuran>
            {(text) => (
              <ul className="cards">
                {weak.map(({ surah, ayah }) => (
                  <li key={`${surah}:${ayah}`} className="weak-ayah">
                    <small>
                      {surahName(getSurah(surah), state.lang)} {surah}:{ayah}
                    </small>
                    <p className="quran" lang="ar" dir="rtl">
                      {ayahText(text, surah, ayah)}
                    </p>
                    <Meaning translation={translation} surah={surah} ayah={ayah} />
                    <button
                      className="btn small quiet"
                      onClick={() => dispatch({ type: 'setWeak', surah, ayah, weak: false })}
                    >
                      <Icon name="check" /> {t.weakDone}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </WithQuran>
        </>
      )}
    </>
  );
}
