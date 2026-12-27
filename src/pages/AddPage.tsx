import { useState } from 'react';
import { useApp } from '../app-context.tsx';
import { rangeLabel, surahName } from '../lib/i18n.ts';
import { getSurah, searchSurahs, type Surah } from '../lib/quran.ts';
import { isValidRange, rangeId, type Range, type Status } from '../lib/state.ts';
import { Icon } from '../ui/parts.tsx';

const whole = (id: number): Range => ({ surah: id, from: 1, to: getSurah(id).ayahs });

const PRESETS = [
  { name: 'presetPrayer', ranges: [1, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114].map(whole) },
  { name: 'presetKursi', ranges: [{ surah: 2, from: 255, to: 255 }] },
  { name: 'presetAmana', ranges: [{ surah: 2, from: 285, to: 286 }] },
  { name: 'presetHashr', ranges: [{ surah: 59, from: 22, to: 24 }] },
] as const;

export function AddPage() {
  const { state, dispatch, t, today } = useApp();
  const [status, setStatus] = useState<Status>('todo');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const [message, setMessage] = useState('');
  const results = searchSurahs(query);

  const add = (ranges: readonly Range[]) => {
    const fresh = ranges.filter((r) => !state.items.some((i) => i.id === rangeId(r)));
    for (const range of fresh) dispatch({ type: 'add', range, status, today });
    setMessage(t.added(fresh.length));
    setOpen(null);
  };

  return (
    <>
      <div className="page-head">
        <a className="chip" href="#/lists" aria-label={t.back}>
          <Icon name="back" />
        </a>
        <h1>{t.addTitle}</h1>
      </div>

      <h2 id="which-list">{t.whichList}</h2>
      <div className="segments" role="group" aria-labelledby="which-list">
        {(['memorized', 'learning', 'todo'] as const).map((s) => (
          <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)}>
            {t[s]}
          </button>
        ))}
      </div>

      <h2>{t.shortcuts}</h2>
      <div className="presets">
        {PRESETS.map((p) => (
          <button key={p.name} className="btn small quiet" onClick={() => add(p.ranges)}>
            <Icon name="plus" /> {t[p.name]}
          </button>
        ))}
      </div>

      <input
        className="search"
        type="search"
        placeholder={t.search}
        aria-label={t.search}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {results.length === 0 && <p className="note">{t.noResult}</p>}
      <ul className="surahs">
        {results.map((s) => (
          <li key={s.id}>
            <button
              className="surah-row"
              aria-expanded={open === s.id}
              onClick={() => setOpen(open === s.id ? null : s.id)}
            >
              <span className="num">{s.id}</span>
              <span className="grow">
                <strong>{surahName(s, state.lang)}</strong>
                <small>{rangeLabel(whole(s.id), s.ayahs, state.lang)}</small>
              </span>
              <span className="ar-name" lang="ar" dir="rtl">
                {s.ar}
              </span>
            </button>
            {open === s.id && <RangeForm surah={s} onAdd={(range) => add([range])} />}
          </li>
        ))}
      </ul>
      <p className={message ? 'toast shown' : 'toast'} role="status" onAnimationEnd={() => setMessage('')}>
        {message}
      </p>
    </>
  );
}

function RangeForm({ surah, onAdd }: { surah: Surah; onAdd: (range: Range) => void }) {
  const { state, t } = useApp();
  const [from, setFrom] = useState('1');
  const [to, setTo] = useState(String(surah.ayahs));
  const range = { surah: surah.id, from: Number(from), to: Number(to) };
  const valid = isValidRange(range);
  const exists = state.items.some((i) => i.id === rangeId(range));

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label>
      {label}
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={surah.ayahs}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );

  return (
    <form
      className="range"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !exists) onAdd(range);
      }}
    >
      {field(t.fromAyah, from, setFrom)}
      {field(t.toAyah, to, setTo)}
      <button className="btn" disabled={!valid || exists}>
        {t.addTo}
      </button>
      {(!valid || exists) && (
        <p className="hint" role="status">
          {valid ? t.alreadyThere : t.badRange(surah.ayahs)}
        </p>
      )}
    </form>
  );
}
