import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import { ayahText, basmala } from '../lib/quran.ts';
import { dueItems, nextInterval, rangeAyahs, type Grade, type Item } from '../lib/state.ts';
import { ItemTitle, Star, WithQuran } from '../ui/parts.tsx';

export function ReviewPage() {
  const { state, t, today } = useApp();
  const due = dueItems(state.items, today);
  const item = due[0];

  if (!item) {
    return (
      <div className="finish">
        <Star value={1}>
          <b>✓</b>
        </Star>
        <h1>{t.reviewDone}</h1>
        <p>{t.reviewDoneText}</p>
        <a className="btn" href="#/">
          {t.toHome}
        </a>
      </div>
    );
  }
  return (
    <>
      <p className="hint">{t.remaining(due.length)}</p>
      <ReviewCard key={item.id} item={item} />
    </>
  );
}

function ReviewCard({ item }: { item: Item }) {
  const { dispatch, t, today } = useApp();
  const [shown, setShown] = useState(false);
  const grades: Grade[] = ['forgot', 'hard', 'easy'];

  return (
    <>
      <h1 className="review-title">
        <ItemTitle item={item} />
      </h1>
      <p>{t.recite}</p>
      <button className="btn quiet" aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? t.hide : t.show}
      </button>
      {shown && (
        <WithQuran>
          {(text) => (
            <div className="mushaf" dir="rtl" lang="ar">
              {item.from === 1 && basmala(text, item.surah) && (
                <p className="basmala">{basmala(text, item.surah)}</p>
              )}
              {rangeAyahs(item).map((n) => (
                <div className="ayah" key={n}>
                  <span className="ayah-mark">{n}</span>
                  <p>{ayahText(text, item.surah, n)}</p>
                </div>
              ))}
            </div>
          )}
        </WithQuran>
      )}
      <div className="grades" role="group" aria-label={t.howWas}>
        <p>{t.howWas}</p>
        {grades.map((grade) => (
          <button
            key={grade}
            className={`btn grade ${grade}`}
            onClick={() => {
              dispatch({ type: 'review', id: item.id, grade, today });
              scrollTo(0, 0);
            }}
          >
            {t[grade]}
            <small>{t.comesBack(nextInterval(item.interval, grade))}</small>
          </button>
        ))}
      </div>
    </>
  );
}
