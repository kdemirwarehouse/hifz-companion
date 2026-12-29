import { useApp } from '../app-context.tsx';
import { dueItems, nextInterval, type Grade, type Item } from '../lib/state.ts';
import { Mushaf } from '../ui/Mushaf.tsx';
import { ItemTitle, Star } from '../ui/parts.tsx';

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
  const { state, dispatch, t, today } = useApp();
  const grades: Grade[] = ['forgot', 'hard', 'easy'];

  return (
    <>
      <h1 className="review-title">
        <ItemTitle item={item} />
      </h1>
      <p>{t.recite}</p>
      <p className="hint">{t.flagHelp}</p>
      <Mushaf
        range={item}
        startLevel={3}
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
            </button>
          );
        }}
      />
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
