import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import { rangeLabel, surahName } from '../lib/i18n.ts';
import { ayahText, basmala, getSurah } from '../lib/quran.ts';
import { rangeAyahs, type Status } from '../lib/state.ts';
import { go } from '../router.ts';
import { Icon, ItemProgress, WithQuran } from '../ui/parts.tsx';

/** The last ayah can be marked anywhere in a long surah, so bring the message into view. */
const scrollToMessage = (element: HTMLElement | null) => {
  element?.scrollIntoView({ block: 'nearest' });
};

export function ItemPage({ id }: { id: string }) {
  const { state, dispatch, t, today } = useApp();
  const item = state.items.find((i) => i.id === id);
  const [hidden, setHidden] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [upTo, setUpTo] = useState('');
  // Celebrate only what is completed on this visit, not entries opened already memorized.
  const [wasUnfinished, setWasUnfinished] = useState(false);
  if (item && item.status !== 'memorized' && !wasUnfinished) setWasUnfinished(true);

  if (!item) {
    return (
      <div className="empty">
        <p>{t.notFound}</p>
        <a className="btn" href="#/lists">
          {t.lists}
        </a>
      </div>
    );
  }

  const surah = getSurah(item.surah);
  const name = surahName(surah, state.lang);
  const range = rangeLabel(item, surah.ayahs, state.lang);
  const isWhole = item.from === 1 && item.to === surah.ayahs;
  const setStatus = (status: Status) => dispatch({ type: 'setStatus', id, status, today });
  const limit = Number(upTo);
  const limitOk = Number.isInteger(limit) && limit >= item.from && limit <= item.to;

  return (
    <>
      <div className="page-head">
        <a className="chip" href="#/lists" aria-label={t.back}>
          <Icon name="back" />
        </a>
        <h1>
          {name}
          <small>{range}</small>
        </h1>
        <span className="ar-name big" lang="ar" dir="rtl">
          {surah.ar}
        </span>
      </div>

      {item.status !== 'memorized' && <ItemProgress item={item} />}

      <div className="row">
        <p className="hint grow">{t.tapAyah}</p>
        <button className="btn small quiet" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>
          {hidden ? t.show : t.hide}
        </button>
      </div>

      <WithQuran>
        {(text) => (
          <div className={hidden ? 'mushaf veiled' : 'mushaf'} dir="rtl" lang="ar">
            {item.from === 1 && basmala(text, item.surah) && (
              <p className="basmala">{basmala(text, item.surah)}</p>
            )}
            {rangeAyahs(item).map((n) => (
              <div className="ayah" key={n}>
                <button
                  className="ayah-mark"
                  aria-pressed={item.known.includes(n)}
                  aria-label={t.ayahKnown(n)}
                  onClick={() => dispatch({ type: 'toggleAyah', id, ayah: n, today })}
                >
                  {n}
                </button>
                <p>{ayahText(text, item.surah, n)}</p>
              </div>
            ))}
          </div>
        )}
      </WithQuran>

      {item.status !== 'memorized' && item.to > item.from && (
        <form
          className="upto"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (!limitOk) return;
            dispatch({ type: 'knowUpTo', id, ayah: limit, today });
            setUpTo('');
          }}
        >
          <label>
            {t.knowUpTo}
            <input
              type="number"
              inputMode="numeric"
              placeholder={String(item.to)}
              min={item.from}
              max={item.to}
              value={upTo}
              onChange={(e) => setUpTo(e.target.value)}
            />
          </label>
          <button className="btn small quiet" disabled={!limitOk}>
            {t.apply}
          </button>
        </form>
      )}

      <div className="stack">
        {item.status === 'memorized' && wasUnfinished && (
          <p className="celebrate" role="status" ref={scrollToMessage}>
            {t.completed(isWhole ? name : `${name}, ${range}`)}
          </p>
        )}
        {item.status === 'todo' && (
          <button className="btn" onClick={() => setStatus('learning')}>
            {t.start}
          </button>
        )}
        {item.status === 'learning' && (
          <button className="btn quiet" onClick={() => setStatus('todo')}>
            {t.toTodo}
          </button>
        )}
        {item.status === 'memorized' ? (
          <button className="btn quiet" onClick={() => setStatus('learning')}>
            {t.backToLearning}
          </button>
        ) : (
          <button className="btn quiet" onClick={() => setStatus('memorized')}>
            {t.markMemorized}
          </button>
        )}
        {confirming ? (
          <div className="row">
            <button
              className="btn danger grow"
              onClick={() => {
                go('/lists');
                dispatch({ type: 'remove', id });
              }}
            >
              {t.removeSure}
            </button>
            <button className="btn quiet" onClick={() => setConfirming(false)}>
              {t.cancel}
            </button>
          </div>
        ) : (
          <button className="btn plain" onClick={() => setConfirming(true)}>
            {t.remove}
          </button>
        )}
      </div>
    </>
  );
}
