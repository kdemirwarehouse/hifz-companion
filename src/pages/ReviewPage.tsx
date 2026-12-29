import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import type { HideLevel } from '../lib/hide.ts';
import { dueItems, nextInterval, rangeAyahs, type Grade, type Item } from '../lib/state.ts';
import { Mushaf } from '../ui/Mushaf.tsx';
import { Icon, ItemTitle, SessionHead, Star } from '../ui/parts.tsx';

export function ReviewPage() {
  const { state, t, today } = useApp();
  const due = dueItems(state.items, today);
  const item = due[0];
  // Grows if a review is undone; what is no longer waiting has been done.
  const [most, setMost] = useState(due.length);
  if (due.length > most) setMost(due.length);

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
      <SessionHead
        exit={
          <a className="chip" href="#/" aria-label={t.back}>
            <Icon name="back" />
          </a>
        }
        value={most - due.length}
        max={most}
        label={t.remaining(due.length)}
      />
      <ReviewCard key={item.id} item={item} />
    </>
  );
}

function ReviewCard({ item }: { item: Item }) {
  const { state, dispatch, perform, t, today } = useApp();
  const grades: Grade[] = ['forgot', 'hard', 'easy'];
  const [level, setLevel] = useState<HideLevel>(3);
  // Grading comes after checking the text, and stays available if it is hidden again.
  const [checked, setChecked] = useState(false);
  const changeLevel = (next: HideLevel) => {
    setLevel(next);
    if (next === 0) setChecked(true);
  };
  const flagged = rangeAyahs(item).filter((n) => `${item.surah}:${n}` in state.weak).length;

  return (
    <>
      <h1 className="review-title">
        <ItemTitle item={item} />
      </h1>
      <p>{checked ? t.flagHelp : t.recite}</p>
      <Mushaf
        range={item}
        level={level}
        onLevel={changeLevel}
        mark={(n) => {
          const weak = `${item.surah}:${n}` in state.weak;
          return (
            <button
              className="ayah-mark flag"
              aria-pressed={weak}
              aria-label={t.ayahWeak(n)}
              onClick={() => dispatch({ type: 'setWeak', surah: item.surah, ayah: n, weak: !weak })}
            >
              {n}
              <Icon name="flag" />
            </button>
          );
        }}
      />
      {!checked ? (
        <div className="grades">
          <button className="btn reveal" onClick={() => changeLevel(0)}>
            {t.revealAll}
          </button>
        </div>
      ) : (
        <div className="grades" role="group" aria-label={t.howWas}>
          <p>
            {t.howWas}
            {flagged > 0 && <small>{t.flagged(flagged)}</small>}
          </p>
          {grades.map((grade) => (
            <button
              key={grade}
              className={`btn grade ${grade}`}
              onClick={() => {
                perform({ type: 'review', id: item.id, grade, today }, t.graded);
                scrollTo(0, 0);
              }}
            >
              {t[grade]}
              <small>{t.comesBack(nextInterval(item.interval, grade))}</small>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
