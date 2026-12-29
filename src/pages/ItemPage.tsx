import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import type { HideLevel } from '../lib/hide.ts';
import { dueLabel, rangeLabel, surahName } from '../lib/i18n.ts';
import { getSurah } from '../lib/quran.ts';
import { rangeAyahs, type Status } from '../lib/state.ts';
import { cameFromHome, go } from '../router.ts';
import { Mushaf } from '../ui/Mushaf.tsx';
import { Celebration, Icon, ItemProgress } from '../ui/parts.tsx';

export function ItemPage({ id }: { id: string }) {
  const { state, dispatch, perform, t, today } = useApp();
  const item = state.items.find((i) => i.id === id);
  const [confirming, setConfirming] = useState(false);
  const [backTo] = useState(() => (cameFromHome() ? '#/' : '#/lists'));
  const [showOptions, setShowOptions] = useState(false);
  const [level, setLevel] = useState<HideLevel>(0);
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
  const setStatus = (status: Status) => {
    dispatch({ type: 'setStatus', id, status, today });
    setShowOptions(false);
  };
  const nextAyah =
    item.known.length > 0 ? rangeAyahs(item).find((n) => !item.known.includes(n)) : undefined;
  const weak = item.known.filter((n) => `${item.surah}:${n}` in state.weak).length;
  const limit = Number(upTo);
  const limitOk = Number.isInteger(limit) && limit >= item.from && limit <= item.to;

  return (
    <>
      <div className="page-head">
        <a className="chip" href={backTo} aria-label={t.back}>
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

      <div className="row">
        <div className="grow">
          {item.status === 'memorized' ? (
            <p className="note">
              {[dueLabel(item, today, t), ...(weak > 0 ? [t.flagged(weak)] : [])].join(' · ')}
            </p>
          ) : (
            <ItemProgress item={item} />
          )}
        </div>
        {item.status === 'todo' && (
          <button className="btn small" onClick={() => setStatus('learning')}>
            {t.start}
          </button>
        )}
        <button
          className="btn small quiet"
          aria-expanded={showOptions}
          onClick={() => setShowOptions(!showOptions)}
        >
          {t.options}
        </button>
      </div>

      {showOptions && (
        <div className="panel">
          {item.status !== 'memorized' && item.to > item.from && (
            <form
              className="upto"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (!limitOk) return;
                perform({ type: 'knowUpTo', id, ayah: limit, today }, t.marked);
                setUpTo('');
                setShowOptions(false);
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
            <button
              className="btn quiet"
              onClick={() => {
                perform({ type: 'setStatus', id, status: 'memorized', today }, t.marked);
                setShowOptions(false);
              }}
            >
              {t.markMemorized}
            </button>
          )}
        </div>
      )}
      {item.status === 'memorized' && wasUnfinished && (
        <Celebration>{t.completed(isWhole ? name : `${name}, ${range}`)}</Celebration>
      )}

      {item.known.length === 0 && <p className="hint">{t.tapAyah}</p>}
      {nextAyah !== undefined && nextAyah > item.from + 2 && (
        <button
          className="btn small quiet"
          onClick={() => document.getElementById(`ayah-${nextAyah}`)?.scrollIntoView()}
        >
          {t.goToAyah(nextAyah)}
        </button>
      )}

      <Mushaf
        range={item}
        level={level}
        onLevel={setLevel}
        mark={(n) => (
          <button
            className="ayah-mark"
            aria-pressed={item.known.includes(n)}
            aria-label={t.ayahKnown(n)}
            onClick={() => dispatch({ type: 'toggleAyah', id, ayah: n, today })}
          >
            {n}
          </button>
        )}
      />

      <div className="remove">
        {confirming ? (
          <div className="row">
            <button className="btn quiet grow" onClick={() => setConfirming(false)}>
              {t.cancel}
            </button>
            <button
              className="btn danger"
              onClick={() => {
                go('/lists');
                dispatch({ type: 'remove', id });
              }}
            >
              {t.removeSure}
            </button>
          </div>
        ) : (
          <button className="btn plain wide" onClick={() => setConfirming(true)}>
            {t.remove}
          </button>
        )}
      </div>
    </>
  );
}
